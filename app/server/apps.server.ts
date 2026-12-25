/** Adding, editing, proving and launching an app. */
import { and, asc, eq, isNotNull, isNull, ne, sql } from "drizzle-orm"

import {
  apps,
  appScreenshots,
  companies,
  companyMembers,
  users,
} from "~/db/client.server"
import type { App, Db, Proof } from "~/db/client.server"
import { addDays, sastDay, startOfSastDay } from "~/lib/dates"
import { newId, slugify } from "~/lib/ids"
import { outcomeFor } from "~/lib/live"
import { MAX_SCREENSHOTS } from "~/lib/options"
import { urlKey } from "~/lib/url"

import { recordCheck } from "./checks.server"
import type { CheckResult } from "./checks.server"
import { removeCompanyVotes } from "./votes.server"

export const MAX_DRAFTS = 10
export const LAUNCH_HORIZON_DAYS = 90

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string }

export async function createDraft(
  db: Db,
  input: {
    ownerId: string
    url: URL
    name: string
    description: string
    logoKey: string | null
    previewKey: string | null
    now: number
  }
): Promise<App> {
  const { now } = input
  const name = input.name || input.url.hostname.replace(/^www\./, "")
  const slug = await freeSlug(db, name)
  const [app] = await db
    .insert(apps)
    .values({
      id: newId(),
      slug,
      ownerId: input.ownerId,
      url: input.url.toString(),
      urlKey: urlKey(input.url),
      name: name.slice(0, 60),
      tagline: firstSentence(input.description),
      pitch: input.description,
      logoKey: input.logoKey,
      previewKey: input.previewKey,
      verifyToken: newId(24),
      createdAt: now,
      updatedAt: now,
    })
    .returning()
  return app!
}

function firstSentence(text: string): string {
  const sentence = text.split(/(?<=[.!?])\s/)[0] ?? ""
  if (sentence.length <= 80) return sentence
  return `${sentence.slice(0, 79).replace(/\s+\S*$/, "")}…`
}

/** Says no early, before anything is fetched. */
export async function canAddUrl(
  db: Db,
  input: { ownerId: string; url: URL }
): Promise<Result<{ existingSlug?: string }>> {
  const key = urlKey(input.url)
  const [mine, claimed, drafts] = await Promise.all([
    db
      .select({ slug: apps.slug })
      .from(apps)
      .where(and(eq(apps.ownerId, input.ownerId), eq(apps.urlKey, key)))
      .limit(1),
    db
      .select({ name: apps.name })
      .from(apps)
      .where(and(eq(apps.urlKey, key), isNotNull(apps.verifiedAt)))
      .limit(1),
    db
      .select({ count: sql<number>`count(*)` })
      .from(apps)
      .where(and(eq(apps.ownerId, input.ownerId), isNull(apps.verifiedAt))),
  ])
  if (mine[0]) return { ok: true, existingSlug: mine[0].slug }
  if (claimed[0]) {
    return {
      ok: false,
      message: `${claimed[0].name} is already on Built By, and its owner has proved it's theirs.`,
    }
  }
  if ((drafts[0]?.count ?? 0) >= MAX_DRAFTS) {
    return {
      ok: false,
      message: `You have ${MAX_DRAFTS} unverified apps. Finish or delete one first.`,
    }
  }
  return { ok: true }
}

async function freeSlug(db: Db, name: string): Promise<string> {
  const base = slugify(name) || "app"
  const reserved = base === "new"
  const [taken] = await db
    .select({ id: apps.id })
    .from(apps)
    .where(eq(apps.slug, base))
    .limit(1)
  return taken || reserved ? `${base}-${newId(5)}` : base
}

/** Records the proof and the first live check together. */
export async function markVerified(
  db: Db,
  input: {
    app: App
    method: Proof
    check: CheckResult
    now: number
    appUrl: string
  }
): Promise<Result> {
  const { app, method, check, now } = input
  if (outcomeFor(check.status) === "down") {
    return {
      ok: false,
      message: check.status
        ? `The app is yours, but it answered with an error (${check.status}). Only working apps can be listed. Fix it and try again.`
        : "The app is yours, but it didn't answer. Only working apps can be listed. Try again once it's up.",
    }
  }
  const [other] = await db
    .select({ id: apps.id })
    .from(apps)
    .where(
      and(
        eq(apps.urlKey, app.urlKey),
        isNotNull(apps.verifiedAt),
        ne(apps.id, app.id)
      )
    )
    .limit(1)
  if (other) {
    return {
      ok: false,
      message:
        "Someone else has already proved they own this app. If that's wrong, report it and we'll look.",
    }
  }
  // If the launch day came and went before the proof did, the app launches
  // now. An app that has launched before keeps its original moment.
  const missedLaunch =
    app.launchAt !== null && app.launchAt < now && app.launchNotifiedAt === null
  await db
    .update(apps)
    .set({
      verifiedAt: now,
      verifiedBy: method,
      ...(missedLaunch ? { launchAt: now } : {}),
    })
    .where(eq(apps.id, app.id))
  await recordCheck(db, app, check, now, input.appUrl)
  return { ok: true }
}

export function hasLaunched(
  app: Pick<App, "verifiedAt" | "launchAt" | "launchNotifiedAt">,
  now: number
) {
  return (
    app.launchNotifiedAt !== null ||
    (app.verifiedAt !== null && app.launchAt !== null && app.launchAt <= now)
  )
}

/** Today launches straight away; any other day launches at midnight SAST. */
export function launchMoment(day: string, now: number): Result<{ at: number }> {
  const today = sastDay(now)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day))) {
    return { ok: false, message: "Pick a launch day." }
  }
  if (day < today)
    return { ok: false, message: "That day has passed. Pick today or later." }
  if (day > addDays(today, LAUNCH_HORIZON_DAYS)) {
    return {
      ok: false,
      message: `Pick a day within the next ${LAUNCH_HORIZON_DAYS} days.`,
    }
  }
  return { ok: true, at: day === today ? now : startOfSastDay(day) }
}

export async function setLaunchDay(
  db: Db,
  app: App,
  day: string,
  now: number
): Promise<Result<{ at: number }>> {
  if (hasLaunched(app, now)) {
    return {
      ok: false,
      message: "This app has launched, so its launch day is fixed.",
    }
  }
  if (!isDescribed(app)) {
    return { ok: false, message: "Finish the app's details first." }
  }
  const moment = launchMoment(day, now)
  if (moment.ok) {
    await db
      .update(apps)
      .set({ launchAt: moment.at, updatedAt: now })
      .where(eq(apps.id, app.id))
  }
  return moment
}

export const isDescribed = (app: Pick<App, "tagline" | "pitch">) =>
  app.tagline.length >= 10 && app.pitch.length >= 30

/**
 * Moving to another address means proving ownership again, with one exception:
 * a DNS record or a file at the root proves the whole domain, so it still
 * covers another page there. A link only proves the page it was on. On a shared address such as
 * sites.example.com/yours, the next page along belongs to someone else.
 */
export async function changeUrl(db: Db, app: App, url: URL, now: number) {
  const key = urlKey(url)
  const sameHost = key.split("/")[0] === app.urlKey.split("/")[0]
  const wholeSite = app.verifiedBy === "dns" || app.verifiedBy === "file"
  const stillProven = key === app.urlKey || (sameHost && wholeSite)
  if (stillProven && app.verifiedAt !== null && key !== app.urlKey) {
    const [taken] = await db
      .select({ id: apps.id })
      .from(apps)
      .where(
        and(
          eq(apps.urlKey, key),
          isNotNull(apps.verifiedAt),
          ne(apps.id, app.id)
        )
      )
      .limit(1)
    if (taken) {
      return {
        ok: false as const,
        message: "Another app on Built By already uses that address.",
      }
    }
  }
  const launched = hasLaunched(app, now)
  await db
    .update(apps)
    .set({
      url: url.toString(),
      urlKey: key,
      updatedAt: now,
      ...(stillProven
        ? {}
        : {
            verifiedAt: null,
            verifiedBy: null,
            // The same domain keeps its code, so a DNS record that is
            // already there works straight away.
            ...(sameHost ? {} : { verifyToken: newId(24) }),
            // Remember it has launched, so this can't be used to relaunch.
            launchNotifiedAt: app.launchNotifiedAt ?? (launched ? now : null),
          }),
    })
    .where(eq(apps.id, app.id))
  return {
    ok: true as const,
    needsProof: !stillProven && app.verifiedAt !== null,
  }
}

export async function saveApp(
  db: Db,
  app: App,
  values: Partial<typeof apps.$inferInsert> & { companyId: string | null },
  now: number
): Promise<Result> {
  if (values.companyId && values.companyId !== app.companyId) {
    const [member] = await db
      .select({ status: companyMembers.status })
      .from(companyMembers)
      .where(
        and(
          eq(companyMembers.companyId, values.companyId),
          eq(companyMembers.userId, app.ownerId),
          eq(companyMembers.status, "active")
        )
      )
      .limit(1)
    if (!member)
      return {
        ok: false,
        message: "You can only attach an app to a company you belong to.",
      }
  }
  await db
    .update(apps)
    .set({ ...values, updatedAt: now })
    .where(eq(apps.id, app.id))
  if (values.companyId && values.companyId !== app.companyId) {
    await removeCompanyVotes(db, values.companyId)
  }
  return { ok: true }
}

export async function findApp(db: Db, slug: string) {
  const [row] = await db
    .select({
      app: apps,
      maker: {
        id: users.id,
        name: users.name,
        handle: users.handle,
        avatarKey: users.avatarKey,
        accent: users.accent,
        based: users.based,
        province: users.province,
        city: users.city,
        country: users.country,
        suspendedAt: users.suspendedAt,
      },
      company: { id: companies.id, name: companies.name, slug: companies.slug },
    })
    .from(apps)
    .innerJoin(users, eq(users.id, apps.ownerId))
    .leftJoin(
      companies,
      and(eq(companies.id, apps.companyId), isNull(companies.removedAt))
    )
    .where(eq(apps.slug, slug))
    .limit(1)
  return row ?? null
}

export async function listScreenshots(db: Db, appId: string) {
  return db
    .select({ id: appScreenshots.id, key: appScreenshots.imageKey })
    .from(appScreenshots)
    .where(eq(appScreenshots.appId, appId))
    .orderBy(asc(appScreenshots.position), asc(appScreenshots.createdAt))
}

export async function addScreenshots(
  db: Db,
  appId: string,
  keys: string[],
  now: number
) {
  const existing = await listScreenshots(db, appId)
  const room = Math.max(0, MAX_SCREENSHOTS - existing.length)
  const added = keys.slice(0, room)
  for (const [i, imageKey] of added.entries()) {
    await db.insert(appScreenshots).values({
      id: newId(),
      appId,
      imageKey,
      position: existing.length + i,
      createdAt: now,
    })
  }
  return { added, rejected: keys.slice(room) }
}

export async function removeScreenshot(db: Db, appId: string, id: string) {
  const [row] = await db
    .delete(appScreenshots)
    .where(and(eq(appScreenshots.id, id), eq(appScreenshots.appId, appId)))
    .returning({ key: appScreenshots.imageKey })
  return row?.key ?? null
}

/** Everything an app keeps in R2, for when it is deleted. */
export async function appImageKeys(db: Db, where: "app" | "owner", id: string) {
  const match = where === "app" ? eq(apps.id, id) : eq(apps.ownerId, id)
  const [own, shots] = await Promise.all([
    db
      .select({
        logo: apps.logoKey,
        preview: apps.previewKey,
        card: apps.cardKey,
      })
      .from(apps)
      .where(match),
    db
      .select({ key: appScreenshots.imageKey })
      .from(appScreenshots)
      .innerJoin(apps, eq(apps.id, appScreenshots.appId))
      .where(match),
  ])
  return [
    ...own.flatMap((a) => [a.logo, a.preview, a.card]),
    ...shots.map((s) => s.key),
  ]
}
