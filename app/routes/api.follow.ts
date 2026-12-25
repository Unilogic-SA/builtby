import { eq } from "drizzle-orm"

import { apps, users } from "~/db/client.server"
import { setAppFollow, setUserFollow } from "~/server/follows.server"
import { answer } from "~/server/respond.server"
import { db, requireUser } from "~/server/session.server"
import { askToSignIn } from "~/server/signin.server"

import type { Route } from "./+types/api.follow"

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData()
  const id = String(form.get("id") ?? "")
  const on = form.get("on") === "1"
  const isApp = form.get("type") === "app"
  await askToSignIn(
    context,
    request,
    on ? { do: isApp ? "follow-app" : "follow-user", id } : null
  )
  const viewer = requireUser(context, request)
  const now = Date.now()

  if (isApp) {
    const [app] = await db
      .select({ id: apps.id })
      .from(apps)
      .where(eq(apps.id, id))
    if (!app)
      return answer(request, {
        ok: false,
        message: "That app doesn't exist any more.",
      })
    await setAppFollow(db, { userId: viewer.id, appId: id, on, now })
  } else {
    const [person] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, id))
    if (!person)
      return answer(request, { ok: false, message: "That person has left." })
    await setUserFollow(db, { followerId: viewer.id, followedId: id, on, now })
  }
  return answer(request, { ok: true, message: undefined })
}
