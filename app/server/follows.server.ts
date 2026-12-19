import { and, eq, sql } from "drizzle-orm"

import { appFollows, userFollows } from "~/db/client.server"
import type { Db } from "~/db/client.server"

export async function setUserFollow(
  db: Db,
  input: { followerId: string; followedId: string; on: boolean; now: number }
) {
  const { followerId, followedId, on, now } = input
  if (followerId === followedId) return
  if (on) {
    await db
      .insert(userFollows)
      .values({ followerId, followedId, createdAt: now })
      .onConflictDoNothing()
  } else {
    await db
      .delete(userFollows)
      .where(
        and(
          eq(userFollows.followerId, followerId),
          eq(userFollows.followedId, followedId)
        )
      )
  }
}

export async function setAppFollow(
  db: Db,
  input: { userId: string; appId: string; on: boolean; now: number }
) {
  const { userId, appId, on, now } = input
  if (on) {
    await db
      .insert(appFollows)
      .values({ userId, appId, createdAt: now })
      .onConflictDoNothing()
  } else {
    await db
      .delete(appFollows)
      .where(and(eq(appFollows.userId, userId), eq(appFollows.appId, appId)))
  }
}

export async function userFollowState(
  db: Db,
  userId: string,
  viewerId: string | null
) {
  const [row] = await db
    .select({
      followers: sql<number>`count(*)`,
      following: sql<number>`coalesce(max(${userFollows.followerId} = ${viewerId ?? ""}), 0)`,
    })
    .from(userFollows)
    .where(eq(userFollows.followedId, userId))
  return { followers: row?.followers ?? 0, following: Boolean(row?.following) }
}

export async function appFollowState(
  db: Db,
  appId: string,
  viewerId: string | null
) {
  const [row] = await db
    .select({
      followers: sql<number>`count(*)`,
      following: sql<number>`coalesce(max(${appFollows.userId} = ${viewerId ?? ""}), 0)`,
    })
    .from(appFollows)
    .where(eq(appFollows.appId, appId))
  return { followers: row?.followers ?? 0, following: Boolean(row?.following) }
}
