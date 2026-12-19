/** What the cron triggers do. Times and schedules: cloudflare.config.ts. */
import { and, desc, eq, gte, isNull, lt, sql } from "drizzle-orm"

import { apps, awards, updates, users } from "~/db/client.server"
import type { Db } from "~/db/client.server"
import { addDays, DAY, weekRange, weekStart } from "~/lib/dates"
import { formatDay, plural } from "~/lib/format"
import { rankByVotes, weeklyWinners } from "~/lib/ranking"

import { appImageKeys } from "./apps.server"
import { queueEmail } from "./email/queue.server"
import { awardEmail, launchEmail, weeklyEmail } from "./email/templates"
import { isListed, listWeek } from "./feed.server"

/** Tells followers about apps whose launch moment has passed. */
export async function announceLaunches(db: Db, now: number, appUrl: string) {
  const launched = await db
    .select({
      id: apps.id,
      slug: apps.slug,
      name: apps.name,
      tagline: apps.tagline,
      ownerId: apps.ownerId,
      launchAt: apps.launchAt,
      maker: users.name,
    })
    .from(apps)
    .innerJoin(users, eq(users.id, apps.ownerId))
    .where(and(isListed(now), isNull(apps.launchNotifiedAt)))
    .limit(10)
  for (const app of launched) {
    // After an outage, don't announce something from days ago as new.
    if ((app.launchAt ?? 0) > now - 2 * DAY) {
      await queueEmail(
        db,
        {
          id: `launch:${app.id}`,
          kind: "launch",
          content: launchEmail({
            maker: app.maker,
            appName: app.name,
            tagline: app.tagline,
            href: `${appUrl}/apps/${app.slug}`,
          }),
        },
        sql`SELECT follower_id FROM user_follows WHERE followed_id = ${app.ownerId}`,
        now
      )
    }
    await db
      .update(apps)
      .set({ launchNotifiedAt: now })
      .where(eq(apps.id, app.id))
  }
  return launched.length
}

/**
 * Monday: gives last week's top three their badges. Counts only votes that
 * counted before the week ended. Safe to run twice.
 */
export async function awardWeek(db: Db, now: number, appUrl: string) {
  const monday = addDays(weekStart(now), -7)
  const { to } = weekRange(monday)
  const [existing] = await db
    .select({ place: awards.place })
    .from(awards)
    .where(eq(awards.weekStart, monday))
    .limit(1)
  if (existing) return []

  const launched = await listWeek(db, monday, { now: to - 1, viewerId: null })
  const winners = weeklyWinners(launched)
  for (const { place, app } of winners) {
    await db
      .insert(awards)
      .values({
        weekStart: monday,
        place,
        appId: app.id,
        votes: app.votes,
        createdAt: now,
      })
      .onConflictDoNothing()
    await queueEmail(
      db,
      {
        id: `award:${monday}:${app.id}`,
        kind: "account",
        content: awardEmail({
          appName: app.name,
          place,
          votes: app.votes,
          week: formatDay(monday),
          href: `${appUrl}/apps/${app.slug}`,
        }),
      },
      [app.ownerId],
      now
    )
  }
  return winners.map(({ place, app }) => ({ place, appId: app.id }))
}

/** Monday morning: "Built in SA this week", for people who asked for it. */
export async function queueWeeklyEmail(db: Db, now: number, appUrl: string) {
  const monday = addDays(weekStart(now), -7)
  const { from, to } = weekRange(monday)
  const launched = rankByVotes(
    await listWeek(db, monday, { now, viewerId: null })
  )
  const shipped = await db
    .select({ title: updates.title, name: apps.name, slug: apps.slug })
    .from(updates)
    .innerJoin(apps, eq(apps.id, updates.appId))
    .innerJoin(users, eq(users.id, apps.ownerId))
    .where(
      and(
        isListed(now),
        gte(updates.createdAt, from),
        lt(updates.createdAt, to)
      )
    )
    .orderBy(desc(updates.createdAt))
    .limit(5)
  if (launched.length === 0 && shipped.length === 0) return false

  const item = (app: (typeof launched)[number]) => ({
    title: app.name,
    detail: `${app.tagline.replace(/[.!?]?$/, (end) => end || ".")} By ${app.makerName}. ${plural(app.votes, "vote")}.`,
    href: `${appUrl}/apps/${app.slug}`,
  })
  const winners = weeklyWinners(launched).map(({ app }) => app)
  const winnerIds = new Set(winners.map((app) => app.id))
  await queueEmail(
    db,
    {
      id: `weekly:${monday}`,
      kind: "weekly",
      content: weeklyEmail({
        week: formatDay(monday),
        winners: winners.map(item),
        launches: launched
          .filter((app) => !winnerIds.has(app.id))
          .slice(0, 10)
          .map(item),
        updates: shipped.map((u) => ({
          title: u.title,
          detail: u.name,
          href: `${appUrl}/apps/${u.slug}#updates`,
        })),
        href: `${appUrl}/week`,
      }),
    },
    sql`SELECT id FROM users WHERE notify_weekly = 1`,
    now
  )
  return true
}

/**
 * Drafts nobody came back to are cleared, so addresses aren't held forever.
 * Returns the images to delete. Apps that ever launched are never touched.
 */
export async function purgeAbandonedDrafts(db: Db, now: number) {
  const abandoned = await db
    .select({ id: apps.id })
    .from(apps)
    .where(
      and(
        isNull(apps.verifiedAt),
        isNull(apps.launchNotifiedAt),
        lt(apps.updatedAt, now - 60 * DAY)
      )
    )
    .limit(10)
  const images: (string | null)[] = []
  for (const { id } of abandoned) {
    images.push(...(await appImageKeys(db, "app", id)))
    await db.delete(apps).where(eq(apps.id, id))
  }
  return images
}
