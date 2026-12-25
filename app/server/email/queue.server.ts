/**
 * The email queue. Anything that sends mail adds to it; the 15-minute cron
 * empties it, most urgent first, without passing the provider's daily limit.
 */
import { and, asc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm"
import type { SQL } from "drizzle-orm"

import { emailDeliveries, emailMessages, users } from "~/db/client.server"
import type { Db, EmailKind, User } from "~/db/client.server"
import { sastDay, startOfSastDay } from "~/lib/dates"

import type { EmailSender, OutgoingEmail } from "./sender.server"
import { UNSUBSCRIBE } from "./templates"
import type { EmailContent } from "./templates"

const PRIORITY: Record<EmailKind, number> = {
  admin: 0,
  account: 1,
  reply: 2,
  launch: 5,
  weekly: 9,
}

export const MAX_ATTEMPTS = 5

/** Which switch in someone's settings controls each kind of email. */
export const PREFERENCE = {
  reply: "notifyReplies",
  launch: "notifyLaunches",
  weekly: "notifyWeekly",
} as const satisfies Partial<Record<EmailKind, keyof User>>

export type OptionalKind = keyof typeof PREFERENCE

const wanted: Record<OptionalKind, SQL> = {
  reply: sql`users.notify_replies = 1`,
  launch: sql`users.notify_launches = 1`,
  weekly: sql`users.notify_weekly = 1`,
}

/**
 * Queues one message. `to` is a list of user ids, a query that selects user
 * ids, or "admins". People who switched this kind off are skipped. Using an id
 * that was queued before does nothing for anyone who already got it.
 */
export async function queueEmail(
  db: Db,
  message: { id: string; kind: EmailKind; content: EmailContent },
  to: string[] | SQL | "admins",
  now: number
) {
  const { id, kind, content } = message
  const insertMessage = db
    .insert(emailMessages)
    .values({ id, kind, priority: PRIORITY[kind], ...content, createdAt: now })
    .onConflictDoNothing()

  if (to === "admins") {
    await db.batch([
      insertMessage,
      db
        .insert(emailDeliveries)
        .values({ messageId: id, recipient: "admin", createdAt: now })
        .onConflictDoNothing(),
    ])
    return
  }
  if (Array.isArray(to) && to.length === 0) return

  const who = Array.isArray(to)
    ? sql`(${sql.join(
        to.map((userId) => sql`${userId}`),
        sql`, `
      )})`
    : sql`(${to})`
  const preference =
    kind in wanted ? sql`AND ${wanted[kind as OptionalKind]}` : sql``
  await insertMessage
  await db.run(sql`
    INSERT OR IGNORE INTO email_deliveries (message_id, recipient, user_id, created_at)
    SELECT ${id}, users.id, users.id, ${now} FROM users
    WHERE users.id IN ${who} AND users.suspended_at IS NULL ${preference}
  `)
}

export async function sendQueuedEmail(
  db: Db,
  options: {
    sender: EmailSender
    dailyLimit: number
    adminEmails: string[]
    unsubscribeUrl: (userId: string, kind: OptionalKind) => Promise<string>
    now: number
  }
): Promise<{ sent: number; failed: number }> {
  const { now } = options
  const today = startOfSastDay(sastDay(now))
  const [used] = await db
    .select({ count: sql<number>`count(*)` })
    .from(emailDeliveries)
    .where(gte(emailDeliveries.sentAt, today))
  const room = Math.min(50, options.dailyLimit - (used?.count ?? 0))
  if (room <= 0) return { sent: 0, failed: 0 }

  const queued = await db
    .select({
      messageId: emailDeliveries.messageId,
      recipient: emailDeliveries.recipient,
      attempts: emailDeliveries.attempts,
      kind: emailMessages.kind,
      subject: emailMessages.subject,
      html: emailMessages.html,
      text: emailMessages.text,
      email: users.email,
    })
    .from(emailDeliveries)
    .innerJoin(emailMessages, eq(emailMessages.id, emailDeliveries.messageId))
    .leftJoin(users, eq(users.id, emailDeliveries.userId))
    .where(
      and(
        isNull(emailDeliveries.sentAt),
        lt(emailDeliveries.attempts, MAX_ATTEMPTS)
      )
    )
    .orderBy(
      asc(emailMessages.priority),
      asc(emailDeliveries.attempts),
      asc(emailDeliveries.createdAt)
    )
    .limit(room)
  if (queued.length === 0) return { sent: 0, failed: 0 }

  type Job = { row: (typeof queued)[number]; emails: OutgoingEmail[] }
  const jobs: Job[] = await Promise.all(
    queued.map(async (row) => {
      const addresses =
        row.recipient === "admin" ? options.adminEmails : [row.email ?? ""]
      const unsubscribeUrl =
        row.kind in PREFERENCE
          ? await options.unsubscribeUrl(
              row.recipient,
              row.kind as OptionalKind
            )
          : undefined
      return {
        row,
        emails: addresses.filter(Boolean).map((to) => ({
          to,
          subject: row.subject,
          html: row.html.replaceAll(UNSUBSCRIBE, unsubscribeUrl ?? ""),
          text: row.text.replaceAll(UNSUBSCRIBE, unsubscribeUrl ?? ""),
          unsubscribeUrl,
        })),
      }
    })
  )

  // A batch fails as a whole if one address is bad, so anything that has
  // failed before goes alone and can't hold the others back.
  const groups = [
    jobs.filter((job) => job.row.attempts === 0),
    ...jobs.filter((job) => job.row.attempts > 0).map((job) => [job]),
  ].filter((group) => group.length > 0)

  let sent = 0
  let failed = 0
  for (const group of groups.slice(0, 10)) {
    const same = group.map(({ row }) => [row.messageId, row.recipient] as const)
    // One statement however many there are: the free plan limits how many
    // queries a run may make.
    const touch = (set: { sentAt?: number; lastError?: string }) =>
      db
        .update(emailDeliveries)
        .set({ ...set, attempts: sql`${emailDeliveries.attempts} + 1` })
        .where(
          sql`(${emailDeliveries.messageId}, ${emailDeliveries.recipient}) IN (
            SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]')
            FROM json_each(${JSON.stringify(same)}))`
        )
    try {
      await options.sender.send(
        group.flatMap((job) => job.emails),
        await batchKey(same)
      )
      await touch({ sentAt: now })
      sent += group.length
    } catch (error) {
      console.error("Email batch failed", error)
      await touch({ lastError: String(error).slice(0, 300) })
      failed += group.length
    }
  }
  return { sent, failed }
}

async function batchKey(ids: (readonly [string, string])[]) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(ids))
  )
  return Array.from(new Uint8Array(digest).slice(0, 16), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("")
}

/** Email text can quote people, so it isn't kept once it has done its job. */
export async function purgeOldEmail(db: Db, now: number) {
  await db
    .delete(emailMessages)
    .where(lt(emailMessages.createdAt, now - 30 * 24 * 60 * 60 * 1000))
}

export async function turnOff(db: Db, userId: string, kind: OptionalKind) {
  await db
    .update(users)
    .set({ [PREFERENCE[kind]]: false })
    .where(eq(users.id, userId))
  // Drop anything already waiting, so "unsubscribe" means now.
  await db
    .delete(emailDeliveries)
    .where(
      and(
        eq(emailDeliveries.userId, userId),
        isNull(emailDeliveries.sentAt),
        inArray(
          emailDeliveries.messageId,
          db
            .select({ id: emailMessages.id })
            .from(emailMessages)
            .where(eq(emailMessages.kind, kind))
        )
      )
    )
}
