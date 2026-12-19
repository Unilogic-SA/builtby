/** Saving votes. The rules themselves are in ~/lib/votes.ts. */
import { and, eq, gt, isNull, sql } from "drizzle-orm"

import {
  adminAlerts,
  apps,
  companyMembers,
  users,
  votes,
} from "~/db/client.server"
import type { Db, User } from "~/db/client.server"
import { sastDay } from "~/lib/dates"
import { newId } from "~/lib/ids"
import {
  BURST_WINDOW,
  isSuspiciousBurst,
  voteCountsFrom,
  voteRefusalMessage,
  whyVoteRefused,
} from "~/lib/votes"

import { adminEmail } from "./email/templates"
import { queueEmail } from "./email/queue.server"
import { countedVotes, isListed } from "./feed.server"

export type VoteResult =
  | { ok: true; voted: boolean; votes: number; countsFrom: number | null }
  | { ok: false; message: string }

export async function setVote(
  db: Db,
  input: {
    appId: string
    voter: User
    up: boolean
    now: number
    appUrl: string
  }
): Promise<VoteResult> {
  const { appId, voter, up, now } = input
  const [app] = await db
    .select({
      id: apps.id,
      name: apps.name,
      ownerId: apps.ownerId,
      companyId: apps.companyId,
      listed: sql<number>`${isListed(now)}`,
    })
    .from(apps)
    .innerJoin(users, eq(users.id, apps.ownerId))
    .where(eq(apps.id, appId))
    .limit(1)
  if (!app) return { ok: false, message: "That app doesn't exist any more." }

  let countsFrom: number | null = null
  if (up) {
    const refusal = whyVoteRefused({
      voterId: voter.id,
      ownerId: app.ownerId,
      companyMemberIds: app.companyId
        ? await activeMemberIds(db, app.companyId, voter.id)
        : [],
      isLaunched: Boolean(app.listed),
    })
    if (refusal) return { ok: false, message: voteRefusalMessage[refusal] }

    countsFrom = voteCountsFrom(now, voter.createdAt)
    await db
      .insert(votes)
      .values({ appId, userId: voter.id, createdAt: now, countsFrom })
      .onConflictDoNothing()
    if (countsFrom > now) await checkForBurst(db, app, now, input.appUrl)
  } else {
    await db
      .delete(votes)
      .where(and(eq(votes.appId, appId), eq(votes.userId, voter.id)))
  }

  const [tally] = await db
    .select({ votes: countedVotes(now) })
    .from(apps)
    .innerJoin(users, eq(users.id, apps.ownerId))
    .where(eq(apps.id, appId))
  return { ok: true, voted: up, votes: tally?.votes ?? 0, countsFrom }
}

/** Only asks about the voter, so a big company costs no more than a small one. */
async function activeMemberIds(db: Db, companyId: string, userId: string) {
  const rows = await db
    .select({ id: companyMembers.userId })
    .from(companyMembers)
    .where(
      and(
        eq(companyMembers.companyId, companyId),
        eq(companyMembers.userId, userId),
        eq(companyMembers.status, "active")
      )
    )
  return rows.map((row) => row.id)
}

async function checkForBurst(
  db: Db,
  app: { id: string; name: string },
  now: number,
  appUrl: string
) {
  const recent = await db
    .select({ votedAt: votes.createdAt, accountCreatedAt: users.createdAt })
    .from(votes)
    .innerJoin(users, eq(users.id, votes.userId))
    .where(
      and(eq(votes.appId, app.id), gt(votes.createdAt, now - BURST_WINDOW))
    )
    .limit(200)
  if (!isSuspiciousBurst(recent, now)) return

  const title = `Unusual voting on ${app.name}`
  const message = `${app.name} got votes from several accounts under three days old within an hour. Those votes don't count yet. Check them before they do.`
  const dedupeKey = `burst:${app.id}:${sastDay(now)}` // once a day per app
  await db
    .insert(adminAlerts)
    .values({
      id: newId(),
      kind: "vote-burst",
      appId: app.id,
      message,
      dedupeKey,
      createdAt: now,
    })
    .onConflictDoNothing()
  await queueEmail(
    db,
    {
      id: dedupeKey,
      kind: "admin",
      content: adminEmail({ title, detail: message, href: `${appUrl}/admin` }),
    },
    "admins",
    now
  )
}

/** Removes votes that stopped being allowed when someone joined a company. */
export async function removeCompanyVotes(db: Db, companyId: string) {
  await db.run(sql`
    DELETE FROM votes
    WHERE app_id IN (SELECT id FROM apps WHERE company_id = ${companyId})
      AND user_id IN (
        SELECT user_id FROM company_members
        WHERE company_id = ${companyId} AND status = 'active'
      )
  `)
}

/** Admin action: drop every vote on an app that hasn't started to count. */
export async function voidUncountedVotes(db: Db, appId: string, now: number) {
  await db
    .delete(votes)
    .where(and(eq(votes.appId, appId), gt(votes.countsFrom, now)))
  await db
    .update(adminAlerts)
    .set({ resolvedAt: now })
    .where(and(eq(adminAlerts.appId, appId), isNull(adminAlerts.resolvedAt)))
}
