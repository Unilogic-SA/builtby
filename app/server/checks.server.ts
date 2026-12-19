/** The daily live check. The rules are in ~/lib/live.ts. */
import { and, asc, eq, isNotNull, isNull, lt, ne, or, sql } from "drizzle-orm"

import { apps, liveChecks } from "~/db/client.server"
import type { App, Db } from "~/db/client.server"
import { addDays, sastDay } from "~/lib/dates"
import { applyCheck, outcomeFor } from "~/lib/live"

import { queueEmail } from "./email/queue.server"
import { hiddenEmail } from "./email/templates"

/**
 * The free plan allows 50 outgoing requests per run, and redirects count. 20
 * apps every 30 minutes is 960 apps a day, with room for redirects. Past that,
 * check on every run (see cron.server.ts) or move to a paid plan.
 */
export const CHECK_BATCH = 20
/** An app that looked down is tried again, so one blip doesn't stick all day. */
const RETRY_AFTER = 3 * 60 * 60 * 1000
export const KEEP_CHECKS_DAYS = 120

export interface CheckResult {
  status: number | null
  ms: number
}

type CheckedApp = Pick<
  App,
  "id" | "slug" | "name" | "url" | "ownerId" | "downSince" | "hiddenAt"
>

export async function appsDueForCheck(
  db: Db,
  now: number,
  limit = CHECK_BATCH
) {
  const today = sastDay(now)
  return db
    .select({
      id: apps.id,
      slug: apps.slug,
      name: apps.name,
      url: apps.url,
      ownerId: apps.ownerId,
      downSince: apps.downSince,
      hiddenAt: apps.hiddenAt,
    })
    .from(apps)
    .where(
      and(
        isNotNull(apps.verifiedAt),
        isNull(apps.removedAt),
        or(
          isNull(apps.lastCheckedOn),
          ne(apps.lastCheckedOn, today),
          and(
            eq(apps.lastOutcome, "down"),
            lt(apps.lastCheckedAt, now - RETRY_AFTER)
          )
        )
      )
    )
    .orderBy(asc(apps.lastCheckedAt))
    .limit(limit)
}

export async function recordCheck(
  db: Db,
  app: CheckedApp,
  result: CheckResult,
  now: number,
  appUrl: string
) {
  const outcome = outcomeFor(result.status)
  const next = applyCheck(app, outcome, now)
  const day = sastDay(now)
  const check = {
    checkedAt: now,
    outcome,
    status: result.status,
    responseMs: Math.round(result.ms),
  }
  await db.batch([
    db
      .insert(liveChecks)
      .values({ appId: app.id, checkedOn: day, ...check })
      .onConflictDoUpdate({
        target: [liveChecks.appId, liveChecks.checkedOn],
        set: check,
      }),
    db
      .update(apps)
      .set({
        lastCheckedAt: now,
        lastCheckedOn: day,
        lastStatus: result.status,
        lastResponseMs: check.responseMs,
        lastOutcome: outcome,
        downSince: next.downSince,
        hiddenAt: next.hiddenAt,
      })
      .where(eq(apps.id, app.id)),
  ])
  if (next.justHidden) {
    await queueEmail(
      db,
      {
        id: `hidden:${app.id}:${next.downSince}`,
        kind: "account",
        content: hiddenEmail({
          appName: app.name,
          url: app.url,
          status: result.status,
          href: `${appUrl}/apps/${app.slug}/manage`,
        }),
      },
      [app.ownerId],
      now
    )
  }
  return { outcome, ...next }
}

export async function runLiveChecks(
  db: Db,
  options: {
    now: number
    appUrl: string
    check: (url: string) => Promise<CheckResult>
  }
) {
  const due = await appsDueForCheck(db, options.now)
  // Workers allow six connections at a time; the rest would only queue.
  for (let i = 0; i < due.length; i += 5) {
    const group = due.slice(i, i + 5)
    const results = await Promise.all(
      group.map((app) => options.check(app.url))
    )
    await Promise.all(
      group.map((app, index) =>
        recordCheck(db, app, results[index]!, options.now, options.appUrl)
      )
    )
  }
  return due.length
}

export async function purgeOldChecks(db: Db, now: number) {
  await db
    .delete(liveChecks)
    .where(lt(liveChecks.checkedOn, addDays(sastDay(now), -KEEP_CHECKS_DAYS)))
}

/** The last `days` days, oldest first, with gaps as null. */
export async function checkHistory(
  db: Db,
  appId: string,
  now: number,
  days = 30
) {
  const today = sastDay(now)
  const from = addDays(today, -(days - 1))
  const rows = await db
    .select()
    .from(liveChecks)
    .where(
      and(eq(liveChecks.appId, appId), sql`${liveChecks.checkedOn} >= ${from}`)
    )
  const byDay = new Map(rows.map((row) => [row.checkedOn, row]))
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(from, i)
    const row = byDay.get(day)
    return {
      day,
      outcome: row?.outcome ?? null,
      status: row?.status ?? null,
      responseMs: row?.responseMs ?? null,
    }
  })
}
