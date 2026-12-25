/**
 * Every list of apps. Queries here pick the apps; ranking.ts alone decides
 * the order. People come first: each row leads with its maker, and a company
 * is only ever a secondary line.
 */
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  like,
  lt,
  lte,
  or,
  sql,
} from "drizzle-orm"
import type { SQL } from "drizzle-orm"

import { apps, awards, companies, updates, users } from "~/db/client.server"
import type { Db } from "~/db/client.server"
import { addDays, DAY, weekRange, weekStart } from "~/lib/dates"
import type { Category, Province, Stage } from "~/lib/options"
import { rankByVotes, rankTrending, TRENDING_WINDOW_DAYS } from "~/lib/ranking"

export const PAGE_SIZE = 20

/** Launched, owned, not hidden for being down, not removed by an admin. */
export const isListed = (now: number) =>
  and(
    isNotNull(apps.verifiedAt),
    lte(apps.launchAt, now),
    isNull(apps.hiddenAt),
    isNull(apps.removedAt),
    isNull(users.suspendedAt)
  )

export const countedVotes = (now: number) =>
  sql<number>`(SELECT count(*) FROM votes WHERE votes.app_id = ${apps.id} AND votes.counts_from <= ${now})`

const hasVoted = (viewerId: string | null) =>
  viewerId
    ? sql<number>`EXISTS (SELECT 1 FROM votes WHERE votes.app_id = ${apps.id} AND votes.user_id = ${viewerId})`
    : sql<number>`0`

export const cardFields = (now: number, viewerId: string | null) => ({
  id: apps.id,
  slug: apps.slug,
  name: apps.name,
  tagline: apps.tagline,
  url: apps.url,
  logoKey: apps.logoKey,
  previewKey: apps.previewKey,
  category: apps.category,
  stage: apps.stage,
  priceCents: apps.priceCents,
  pricePeriod: apps.pricePeriod,
  launchAt: sql<number>`${apps.launchAt}`,
  lastOutcome: apps.lastOutcome,
  lastCheckedAt: apps.lastCheckedAt,
  ownerId: apps.ownerId,
  makerName: users.name,
  makerHandle: users.handle,
  makerAvatarKey: users.avatarKey,
  companyName: companies.name,
  companySlug: companies.slug,
  votes: countedVotes(now),
  voted: hasVoted(viewerId).mapWith(Boolean),
  comments: sql<number>`(SELECT count(*) FROM comments WHERE comments.app_id = ${apps.id} AND comments.deleted_at IS NULL)`,
})

/** One app's count, and whether the viewer is part of it. */
export async function voteState(
  db: Db,
  appId: string,
  { now, viewerId }: FeedOptions
) {
  const [row] = await db
    .select({
      votes: countedVotes(now),
      voted: hasVoted(viewerId).mapWith(Boolean),
    })
    .from(apps)
    .where(eq(apps.id, appId))
  return { votes: row?.votes ?? 0, voted: row?.voted ?? false }
}

const selectCards = (db: Db, now: number, viewerId: string | null) =>
  db
    .select(cardFields(now, viewerId))
    .from(apps)
    .innerJoin(users, eq(users.id, apps.ownerId))
    .leftJoin(
      companies,
      and(eq(companies.id, apps.companyId), isNull(companies.removedAt))
    )

export type AppCard = Awaited<ReturnType<typeof listTrending>>[number]

export interface FeedOptions {
  now: number
  viewerId: string | null
}

export async function listTrending(db: Db, { now, viewerId }: FeedOptions) {
  const candidates = await selectCards(db, now, viewerId)
    .where(
      and(isListed(now), gte(apps.launchAt, now - TRENDING_WINDOW_DAYS * DAY))
    )
    .orderBy(desc(apps.launchAt))
    .limit(300)
  return rankTrending(candidates, now).slice(0, 30)
}

/** Apps launched in the Monday-to-Sunday week that starts on `monday`. */
export async function listWeek(
  db: Db,
  monday: string,
  { now, viewerId }: FeedOptions
) {
  const { from, to } = weekRange(monday)
  const launched = await selectCards(db, now, viewerId)
    .where(and(isListed(now), gte(apps.launchAt, from), lt(apps.launchAt, to)))
    .limit(300)
  return rankByVotes(launched)
}

export type LatestEntry =
  | { kind: "launch"; at: number; app: AppCard }
  | {
      kind: "update"
      at: number
      app: AppCard
      update: { id: string; title: string; body: string }
    }

/** Launches and shipped updates together, newest first. */
export async function listLatest(
  db: Db,
  { now, viewerId, before }: FeedOptions & { before?: number }
): Promise<{ entries: LatestEntry[]; nextBefore: number | null }> {
  const until = before ?? now + 1
  const [launches, shipped] = await Promise.all([
    selectCards(db, now, viewerId)
      .where(and(isListed(now), lt(apps.launchAt, until)))
      .orderBy(desc(apps.launchAt))
      .limit(PAGE_SIZE + 1),
    db
      .select({
        app: cardFields(now, viewerId),
        update: {
          id: updates.id,
          title: updates.title,
          body: sql<string>`substr(${updates.body}, 1, 280)`,
          at: updates.createdAt,
        },
      })
      .from(updates)
      .innerJoin(apps, eq(apps.id, updates.appId))
      .innerJoin(users, eq(users.id, apps.ownerId))
      .leftJoin(
        companies,
        and(eq(companies.id, apps.companyId), isNull(companies.removedAt))
      )
      .where(and(isListed(now), lt(updates.createdAt, until)))
      .orderBy(desc(updates.createdAt))
      .limit(PAGE_SIZE + 1),
  ])
  const entries: LatestEntry[] = [
    ...launches.map((app) => ({
      kind: "launch" as const,
      at: app.launchAt,
      app,
    })),
    ...shipped.map(({ app, update: { at, ...update } }) => ({
      kind: "update" as const,
      at,
      app,
      update,
    })),
  ].sort((a, b) => b.at - a.at)
  const page = entries.slice(0, PAGE_SIZE)
  return {
    entries: page,
    nextBefore: entries.length > PAGE_SIZE ? (page.at(-1)?.at ?? null) : null,
  }
}

export interface DirectoryFilters {
  province?: Province | "abroad"
  category?: Category
  stage?: Stage
  q?: string
  page: number
}

/** Newest launch first. Filters narrow the list and never re-rank it. */
export async function listDirectory(
  db: Db,
  filters: DirectoryFilters,
  { now, viewerId }: FeedOptions
) {
  const conditions: (SQL | undefined)[] = [isListed(now)]
  if (filters.province === "abroad") conditions.push(eq(users.based, "abroad"))
  else if (filters.province) {
    conditions.push(eq(users.based, "sa"), eq(users.province, filters.province))
  }
  if (filters.category) conditions.push(eq(apps.category, filters.category))
  if (filters.stage) conditions.push(eq(apps.stage, filters.stage))
  if (filters.q) {
    const term = `%${filters.q.replace(/[%_]/g, " ").trim()}%`
    conditions.push(
      or(
        like(apps.name, term),
        like(apps.tagline, term),
        like(apps.tags, term),
        like(apps.builtWith, term),
        like(users.name, term),
        like(companies.name, term)
      )
    )
  }
  const rows = await selectCards(db, now, viewerId)
    .where(and(...conditions))
    .orderBy(desc(apps.launchAt))
    .limit(PAGE_SIZE + 1)
    .offset((filters.page - 1) * PAGE_SIZE)
  return { apps: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE }
}

export async function listByMaker(
  db: Db,
  ownerId: string,
  options: FeedOptions
) {
  return selectCards(db, options.now, options.viewerId)
    .where(and(isListed(options.now), eq(apps.ownerId, ownerId)))
    .orderBy(desc(apps.launchAt))
    .limit(60)
}

export async function listByCompany(
  db: Db,
  companyId: string,
  options: FeedOptions
) {
  return selectCards(db, options.now, options.viewerId)
    .where(and(isListed(options.now), eq(apps.companyId, companyId)))
    .orderBy(desc(apps.launchAt))
    .limit(60)
}

export interface Award {
  weekStart: string
  place: 1 | 2 | 3
  votes: number
}

export async function awardsFor(db: Db, appIds: string[]) {
  const found = new Map<string, Award[]>()
  if (appIds.length === 0) return found
  const rows = await db
    .select()
    .from(awards)
    .where(inArray(awards.appId, appIds.slice(0, 90)))
    .orderBy(desc(awards.weekStart))
  for (const { appId, weekStart, place, votes } of rows) {
    found.set(appId, [...(found.get(appId) ?? []), { weekStart, place, votes }])
  }
  return found
}

/** The most recent finished week that has winners. */
export async function lastWinners(db: Db, now: number) {
  const monday = addDays(weekStart(now), -7)
  return db
    .select({
      place: awards.place,
      votes: awards.votes,
      weekStart: awards.weekStart,
      slug: apps.slug,
      name: apps.name,
      logoKey: apps.logoKey,
      makerName: users.name,
      makerHandle: users.handle,
    })
    .from(awards)
    .innerJoin(apps, eq(apps.id, awards.appId))
    .innerJoin(users, eq(users.id, apps.ownerId))
    .where(and(eq(awards.weekStart, monday), isListed(now)))
    .orderBy(awards.place)
}
