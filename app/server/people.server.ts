/** Builders' accounts and personal pages. */
import { and, eq, ne } from "drizzle-orm"

import { users } from "~/db/client.server"
import type { Db, User } from "~/db/client.server"

import type { Claims } from "./token.server"

export async function isHandleFree(db: Db, handle: string, exceptUserId = "") {
  const [taken] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.handle, handle), ne(users.id, exceptUserId)))
    .limit(1)
  return !taken
}

/** Turns "Thandi Mokoena" or "thandi_dev" into something usable to start with. */
export function suggestHandle(
  claims: Pick<Claims, "userName" | "name">
): string {
  return (claims.userName ?? claims.name ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
}

export async function createUser(
  db: Db,
  claims: Claims,
  values: Pick<
    User,
    | "handle"
    | "name"
    | "based"
    | "province"
    | "city"
    | "country"
    | "notifyWeekly"
  > & { avatarKey: string | null },
  now: number
) {
  await db
    .insert(users)
    .values({
      id: claims.sub,
      email: claims.email,
      ...values,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: users.id })
}

export async function updateUser(
  db: Db,
  id: string,
  values: Partial<Omit<User, "id" | "email" | "createdAt" | "suspendedAt">>,
  now: number
) {
  await db
    .update(users)
    .set({ ...values, updatedAt: now })
    .where(eq(users.id, id))
}

export async function findPerson(db: Db, handle: string) {
  const [person] = await db
    .select()
    .from(users)
    .where(eq(users.handle, handle.toLowerCase()))
    .limit(1)
  return person && !person.suspendedAt ? person : null
}
