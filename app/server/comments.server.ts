import { and, asc, eq, gt, sql } from "drizzle-orm"

import { apps, comments, users } from "~/db/client.server"
import type { Db, User } from "~/db/client.server"
import { newId } from "~/lib/ids"

import { queueEmail } from "./email/queue.server"
import { replyEmail } from "./email/templates"

const MAX_PER_HOUR = 20

export interface CommentView {
  id: string
  body: string
  createdAt: number
  deleted: boolean
  isMaker: boolean
  author: {
    id: string
    name: string
    handle: string
    avatarKey: string | null
  } | null
  replies: CommentView[]
}

export async function listComments(
  db: Db,
  app: { id: string; ownerId: string }
): Promise<CommentView[]> {
  const rows = await db
    .select({
      comment: comments,
      name: users.name,
      handle: users.handle,
      avatarKey: users.avatarKey,
    })
    .from(comments)
    .leftJoin(users, eq(users.id, comments.userId))
    .where(eq(comments.appId, app.id))
    .orderBy(asc(comments.createdAt))
    .limit(500)

  const byId = new Map<string, CommentView>()
  const roots: CommentView[] = []
  for (const { comment, name, handle, avatarKey } of rows) {
    const deleted = comment.deletedAt !== null
    const view: CommentView = {
      id: comment.id,
      body: deleted ? "" : comment.body,
      createdAt: comment.createdAt,
      deleted,
      isMaker: !deleted && comment.userId === app.ownerId,
      author:
        !deleted && comment.userId && name && handle
          ? { id: comment.userId, name, handle, avatarKey }
          : null,
      replies: [],
    }
    byId.set(view.id, view)
    if (comment.parentId) byId.get(comment.parentId)?.replies.push(view)
    else roots.push(view)
  }
  // A removed comment only stays as a placeholder while it has replies.
  return roots
    .map((root) => ({
      ...root,
      replies: root.replies.filter((r) => !r.deleted),
    }))
    .filter((root) => !root.deleted || root.replies.length > 0)
}

export type CommentResult =
  { ok: true; id: string } | { ok: false; message: string }

export async function addComment(
  db: Db,
  input: {
    app: { id: string; slug: string; name: string; ownerId: string }
    author: User
    body: string
    replyTo: string | null
    now: number
    appUrl: string
  }
): Promise<CommentResult> {
  const { app, author, now } = input
  const [recent] = await db
    .select({ count: sql<number>`count(*)` })
    .from(comments)
    .where(
      and(
        eq(comments.userId, author.id),
        gt(comments.createdAt, now - 3_600_000)
      )
    )
  if ((recent?.count ?? 0) >= MAX_PER_HOUR) {
    return {
      ok: false,
      message: "That's a lot of comments. Take a short break and try again.",
    }
  }

  let parentId: string | null = null
  let answered: string | null = null
  if (input.replyTo) {
    const [target] = await db
      .select()
      .from(comments)
      .where(and(eq(comments.id, input.replyTo), eq(comments.appId, app.id)))
      .limit(1)
    if (!target || target.deletedAt) {
      return {
        ok: false,
        message: "That comment was removed, so you can't reply to it.",
      }
    }
    // Replies are one level deep: answering a reply joins the same thread.
    parentId = target.parentId ?? target.id
    answered = target.userId
  }

  const id = newId()
  await db.insert(comments).values({
    id,
    appId: app.id,
    userId: author.id,
    parentId,
    body: input.body,
    createdAt: now,
  })

  const href = `${input.appUrl}/apps/${app.slug}#comment-${id}`
  const email = (isReply: boolean) =>
    replyEmail({
      author: author.name,
      appName: app.name,
      body: input.body,
      href,
      isReply,
    })
  if (answered && answered !== author.id) {
    await queueEmail(
      db,
      { id: `reply:${id}`, kind: "reply", content: email(true) },
      [answered],
      now
    )
  }
  if (app.ownerId !== author.id && app.ownerId !== answered) {
    await queueEmail(
      db,
      { id: `comment:${id}`, kind: "reply", content: email(false) },
      [app.ownerId],
      now
    )
  }
  return { ok: true, id }
}

/** Authors remove their own comments; admins can remove any. */
export async function removeComment(
  db: Db,
  input: { id: string; userId: string | null; isAdmin: boolean; now: number }
): Promise<boolean> {
  const [comment] = await db
    .select({ id: comments.id, userId: comments.userId })
    .from(comments)
    .where(eq(comments.id, input.id))
    .limit(1)
  if (!comment) return false
  if (!input.isAdmin && (!input.userId || comment.userId !== input.userId))
    return false
  await db
    .update(comments)
    .set({ body: "", deletedAt: input.now })
    .where(eq(comments.id, input.id))
  return true
}

export async function findCommentApp(db: Db, commentId: string) {
  const [row] = await db
    .select({ slug: apps.slug })
    .from(comments)
    .innerJoin(apps, eq(apps.id, comments.appId))
    .where(eq(comments.id, commentId))
    .limit(1)
  return row ?? null
}
