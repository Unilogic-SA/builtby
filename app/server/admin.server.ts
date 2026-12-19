/** What admins can do. Everything is reversible except removing votes. */
import { and, eq, isNotNull, isNull } from "drizzle-orm"

import {
  adminAlerts,
  apps,
  companies,
  reports,
  updates,
  users,
} from "~/db/client.server"
import type { Db } from "~/db/client.server"

import { removeComment } from "./comments.server"

type Target = { type: string; id: string }

/** Takes something down, or puts it back. Comments and updates only go. */
export async function setTakenDown(
  db: Db,
  { type, id }: Target,
  down: boolean,
  now: number
) {
  const at = down ? now : null
  if (type === "app")
    await db.update(apps).set({ removedAt: at }).where(eq(apps.id, id))
  if (type === "user")
    await db.update(users).set({ suspendedAt: at }).where(eq(users.id, id))
  if (type === "company")
    await db
      .update(companies)
      .set({ removedAt: at })
      .where(eq(companies.id, id))
  if (type === "comment" && down)
    await removeComment(db, { id, userId: null, isAdmin: true, now })
  if (type === "update" && down)
    await db.delete(updates).where(eq(updates.id, id))
}

/** Closes every open report about the same thing. */
export async function resolveReports(
  db: Db,
  { type, id }: Target,
  now: number
) {
  await db
    .update(reports)
    .set({ resolvedAt: now })
    .where(
      and(
        eq(reports.targetType, type as "app"),
        eq(reports.targetId, id),
        isNull(reports.resolvedAt)
      )
    )
}

export async function resolveAlert(db: Db, id: string, now: number) {
  await db
    .update(adminAlerts)
    .set({ resolvedAt: now })
    .where(eq(adminAlerts.id, id))
}

/** Everything that is down right now, so it can be put back. */
export async function listTakenDown(db: Db) {
  const [removedApps, suspended, removedCompanies] = await Promise.all([
    db
      .select({ id: apps.id, name: apps.name, at: apps.removedAt })
      .from(apps)
      .where(isNotNull(apps.removedAt))
      .limit(100),
    db
      .select({ id: users.id, name: users.name, at: users.suspendedAt })
      .from(users)
      .where(isNotNull(users.suspendedAt))
      .limit(100),
    db
      .select({
        id: companies.id,
        name: companies.name,
        at: companies.removedAt,
      })
      .from(companies)
      .where(isNotNull(companies.removedAt))
      .limit(100),
  ])
  return [
    ...removedApps.map((row) => ({ type: "app", ...row })),
    ...suspended.map((row) => ({ type: "user", ...row })),
    ...removedCompanies.map((row) => ({ type: "company", ...row })),
  ]
}
