/** POPIA: everything we hold about someone, and removing all of it. */
import { and, eq, or, sql } from "drizzle-orm"

import {
  appFollows,
  apps,
  appScreenshots,
  comments,
  companies,
  companyMembers,
  emailDeliveries,
  emailMessages,
  liveChecks,
  reports,
  updates,
  userFollows,
  users,
  votes,
} from "~/db/client.server"
import type { Db } from "~/db/client.server"

import { appImageKeys } from "./apps.server"

export async function exportAccount(db: Db, userId: string, now: number) {
  const [profile] = await db.select().from(users).where(eq(users.id, userId))
  const mine = eq(apps.ownerId, userId)
  const [
    myApps,
    screenshots,
    checks,
    myUpdates,
    myComments,
    myVotes,
    follows,
    followedApps,
    memberships,
    myReports,
    emails,
  ] = await Promise.all([
    db.select().from(apps).where(mine),
    db
      .select({ app: apps.slug, image: appScreenshots.imageKey })
      .from(appScreenshots)
      .innerJoin(apps, eq(apps.id, appScreenshots.appId))
      .where(mine),
    db
      .select({
        app: apps.slug,
        day: liveChecks.checkedOn,
        outcome: liveChecks.outcome,
        status: liveChecks.status,
        responseMs: liveChecks.responseMs,
      })
      .from(liveChecks)
      .innerJoin(apps, eq(apps.id, liveChecks.appId))
      .where(mine),
    db
      .select({
        app: apps.slug,
        title: updates.title,
        body: updates.body,
        at: updates.createdAt,
      })
      .from(updates)
      .innerJoin(apps, eq(apps.id, updates.appId))
      .where(mine),
    db
      .select({ app: apps.slug, body: comments.body, at: comments.createdAt })
      .from(comments)
      .innerJoin(apps, eq(apps.id, comments.appId))
      .where(eq(comments.userId, userId)),
    db
      .select({
        app: apps.slug,
        at: votes.createdAt,
        countsFrom: votes.countsFrom,
      })
      .from(votes)
      .innerJoin(apps, eq(apps.id, votes.appId))
      .where(eq(votes.userId, userId)),
    db
      .select({ handle: users.handle, at: userFollows.createdAt })
      .from(userFollows)
      .innerJoin(users, eq(users.id, userFollows.followedId))
      .where(eq(userFollows.followerId, userId)),
    db
      .select({ app: apps.slug, at: appFollows.createdAt })
      .from(appFollows)
      .innerJoin(apps, eq(apps.id, appFollows.appId))
      .where(eq(appFollows.userId, userId)),
    db
      .select({
        company: companies.slug,
        role: companyMembers.role,
        status: companyMembers.status,
      })
      .from(companyMembers)
      .innerJoin(companies, eq(companies.id, companyMembers.companyId))
      .where(eq(companyMembers.userId, userId)),
    db
      .select({
        type: reports.targetType,
        path: reports.targetPath,
        reason: reports.reason,
        details: reports.details,
        at: reports.createdAt,
      })
      .from(reports)
      .where(eq(reports.reporterId, userId)),
    db
      .select({
        subject: emailMessages.subject,
        queuedAt: emailDeliveries.createdAt,
        sentAt: emailDeliveries.sentAt,
      })
      .from(emailDeliveries)
      .innerJoin(emailMessages, eq(emailMessages.id, emailDeliveries.messageId))
      .where(eq(emailDeliveries.userId, userId)),
  ])
  return {
    exportedAt: new Date(now).toISOString(),
    note: "Everything Built By holds about you. Times are Unix milliseconds. Images are at builtby.co.za/media/<key>.",
    profile,
    apps: myApps,
    screenshots,
    liveChecks: checks,
    updates: myUpdates,
    comments: myComments,
    votes: myVotes,
    following: { people: follows, apps: followedApps },
    companies: memberships,
    reports: myReports,
    emails,
  }
}

/** Deletes the account and returns the image keys left to remove from R2. */
export async function deleteAccount(db: Db, userId: string, now: number) {
  const [profile] = await db
    .select({
      avatar: users.avatarKey,
      banner: users.bannerKey,
      card: users.cardKey,
    })
    .from(users)
    .where(eq(users.id, userId))
  const keys = await appImageKeys(db, "owner", userId)

  // Companies that only this person runs pass to the longest-standing member,
  // or go too if nobody else is there.
  const soleAdmin = sql`
    SELECT company_id FROM company_members GROUP BY company_id
    HAVING sum(role = 'admin' AND user_id <> ${userId}) = 0
       AND sum(user_id = ${userId}) = 1`
  const orphans = await db
    .select({ id: companies.id, logo: companies.logoKey })
    .from(companies)
    .where(
      sql`${companies.id} IN (${soleAdmin}) AND NOT EXISTS (
        SELECT 1 FROM company_members m
        WHERE m.company_id = ${companies.id} AND m.user_id <> ${userId} AND m.status = 'active')`
    )
  const handovers = await db.all<{ company_id: string; user_id: string }>(sql`
    SELECT company_id, user_id, min(created_at) FROM company_members
    WHERE company_id IN (${soleAdmin}) AND user_id <> ${userId} AND status = 'active'
    GROUP BY company_id`)
  for (const { company_id, user_id } of handovers) {
    await db
      .update(companyMembers)
      .set({ role: "admin" })
      .where(
        and(
          eq(companyMembers.companyId, company_id),
          eq(companyMembers.userId, user_id)
        )
      )
  }
  for (const { id } of orphans)
    await db.delete(companies).where(eq(companies.id, id))

  await db.batch([
    // Email can quote this person, so drop anything about them. This goes first:
    // it finds those emails through the rows deleted below.
    db
      .delete(emailMessages)
      .where(
        or(
          sql`${emailMessages.kind} = 'account' AND ${emailMessages.id} IN (SELECT message_id FROM email_deliveries WHERE recipient = ${userId})`,
          sql`${emailMessages.id} IN (SELECT 'launch:' || id FROM apps WHERE owner_id = ${userId})`,
          sql`${emailMessages.id} IN (SELECT 'update:' || updates.id FROM updates JOIN apps ON apps.id = updates.app_id WHERE apps.owner_id = ${userId})`,
          sql`${emailMessages.id} IN (SELECT 'reply:' || id FROM comments WHERE user_id = ${userId})`,
          sql`${emailMessages.id} IN (SELECT 'comment:' || id FROM comments WHERE user_id = ${userId})`
        )
      ),
    // Comments other people answered stay as an empty "removed" line so the
    // replies still make sense. The rest are deleted outright.
    db
      .delete(comments)
      .where(
        and(
          eq(comments.userId, userId),
          sql`NOT EXISTS (SELECT 1 FROM comments r WHERE r.parent_id = ${comments.id} AND r.user_id <> ${userId})`
        )
      ),
    db
      .update(comments)
      .set({ body: "", deletedAt: now, userId: null })
      .where(eq(comments.userId, userId)),
    db.delete(users).where(eq(users.id, userId)),
  ])
  return [
    ...keys,
    profile?.avatar,
    profile?.banner,
    profile?.card,
    ...orphans.map((o) => o.logo),
  ]
}
