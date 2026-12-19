/** Company pages. People create them, ask to join them, and run them. */
import { and, asc, eq, sql } from "drizzle-orm"

import { apps, companies, companyMembers, users } from "~/db/client.server"
import type { Company, Db } from "~/db/client.server"
import { newId, slugify } from "~/lib/ids"

import { removeCompanyVotes } from "./votes.server"

const MAX_COMPANIES_CREATED = 5

export async function createCompany(
  db: Db,
  input: {
    userId: string
    now: number
    values: Pick<
      Company,
      "name" | "about" | "url" | "province" | "city" | "logoKey"
    >
  }
): Promise<{ ok: true; slug: string } | { ok: false; message: string }> {
  const { userId, now, values } = input
  const [mine] = await db
    .select({ count: sql<number>`count(*)` })
    .from(companyMembers)
    .where(
      and(eq(companyMembers.userId, userId), eq(companyMembers.role, "admin"))
    )
  if ((mine?.count ?? 0) >= MAX_COMPANIES_CREATED) {
    return {
      ok: false,
      message: `You already run ${MAX_COMPANIES_CREATED} companies here.`,
    }
  }
  const base = slugify(values.name) || "company"
  const [taken] = await db
    .select({ id: companies.id })
    .from(companies)
    .where(eq(companies.slug, base))
    .limit(1)
  const slug = taken || base === "new" ? `${base}-${newId(5)}` : base
  const id = newId()
  await db.batch([
    db
      .insert(companies)
      .values({ id, slug, ...values, createdAt: now, updatedAt: now }),
    db.insert(companyMembers).values({
      companyId: id,
      userId,
      role: "admin",
      status: "active",
      createdAt: now,
    }),
  ])
  return { ok: true, slug }
}

export async function findCompany(db: Db, slug: string) {
  const [company] = await db
    .select()
    .from(companies)
    .where(eq(companies.slug, slug))
    .limit(1)
  return company ?? null
}

export async function listMembers(db: Db, companyId: string) {
  return db
    .select({
      id: users.id,
      name: users.name,
      handle: users.handle,
      avatarKey: users.avatarKey,
      role: companyMembers.role,
      status: companyMembers.status,
    })
    .from(companyMembers)
    .innerJoin(users, eq(users.id, companyMembers.userId))
    .where(eq(companyMembers.companyId, companyId))
    .orderBy(asc(companyMembers.createdAt))
    .limit(200)
}

export async function listMemberships(db: Db, userId: string) {
  return db
    .select({ id: companies.id, name: companies.name, slug: companies.slug })
    .from(companyMembers)
    .innerJoin(companies, eq(companies.id, companyMembers.companyId))
    .where(
      and(
        eq(companyMembers.userId, userId),
        eq(companyMembers.status, "active")
      )
    )
    .orderBy(asc(companies.name))
}

export async function askToJoin(
  db: Db,
  companyId: string,
  userId: string,
  now: number
) {
  await db
    .insert(companyMembers)
    .values({ companyId, userId, createdAt: now })
    .onConflictDoNothing()
}

export async function approveMember(db: Db, companyId: string, userId: string) {
  await db
    .update(companyMembers)
    .set({ status: "active" })
    .where(
      and(
        eq(companyMembers.companyId, companyId),
        eq(companyMembers.userId, userId)
      )
    )
  await removeCompanyVotes(db, companyId)
}

export async function makeAdmin(db: Db, companyId: string, userId: string) {
  await db
    .update(companyMembers)
    .set({ role: "admin" })
    .where(
      and(
        eq(companyMembers.companyId, companyId),
        eq(companyMembers.userId, userId),
        eq(companyMembers.status, "active")
      )
    )
}

/** Leaving, being removed, or having a request turned down. */
export async function removeMember(
  db: Db,
  companyId: string,
  userId: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const members = await listMembers(db, companyId)
  const admins = members.filter((m) => m.role === "admin")
  if (admins.length === 1 && admins[0]!.id === userId) {
    return {
      ok: false,
      message: "A company needs an admin. Make someone else admin first.",
    }
  }
  await db.batch([
    db
      .delete(companyMembers)
      .where(
        and(
          eq(companyMembers.companyId, companyId),
          eq(companyMembers.userId, userId)
        )
      ),
    db
      .update(apps)
      .set({ companyId: null })
      .where(and(eq(apps.companyId, companyId), eq(apps.ownerId, userId))),
  ])
  return { ok: true }
}
