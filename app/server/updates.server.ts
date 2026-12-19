/** "Shipped" posts: short changelog entries on an app's page. */
import { and, desc, eq, sql } from "drizzle-orm"

import { updates } from "~/db/client.server"
import type { App, Db } from "~/db/client.server"
import { sastDay } from "~/lib/dates"
import { newId } from "~/lib/ids"

import { hasLaunched } from "./apps.server"
import { queueEmail } from "./email/queue.server"
import { shippedEmail } from "./email/templates"

export async function postUpdate(
  db: Db,
  input: { app: App; title: string; body: string; now: number; appUrl: string }
): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const { app, title, body, now } = input
  if (!hasLaunched(app, now)) {
    return { ok: false, message: "Launch the app first, then post updates." }
  }
  const id = newId()
  const inserted = await db
    .insert(updates)
    .values({
      id,
      appId: app.id,
      title,
      body,
      shippedOn: sastDay(now),
      createdAt: now,
    })
    .onConflictDoNothing()
    .returning({ id: updates.id })
  if (inserted.length === 0) {
    return {
      ok: false,
      message:
        "One update a day keeps Latest fair. Post the next one tomorrow.",
    }
  }
  await queueEmail(
    db,
    {
      id: `update:${id}`,
      kind: "launch",
      content: shippedEmail({
        appName: app.name,
        title,
        body,
        href: `${input.appUrl}/apps/${app.slug}#updates`,
      }),
    },
    sql`SELECT user_id FROM app_follows WHERE app_id = ${app.id}`,
    now
  )
  return { ok: true, id }
}

export async function listUpdates(db: Db, appId: string, limit = 20) {
  return db
    .select()
    .from(updates)
    .where(eq(updates.appId, appId))
    .orderBy(desc(updates.createdAt))
    .limit(limit)
}

export async function removeUpdate(db: Db, appId: string, id: string) {
  await db
    .delete(updates)
    .where(and(eq(updates.id, id), eq(updates.appId, appId)))
}
