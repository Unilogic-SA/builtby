import { env } from "cloudflare:workers"

import { answer } from "~/server/respond.server"
import { db, requireUser } from "~/server/session.server"
import { askToSignIn } from "~/server/signin.server"
import { setVote } from "~/server/votes.server"

import type { Route } from "./+types/api.vote"

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData()
  const up = form.get("up") === "1"
  await askToSignIn(
    context,
    request,
    up ? { do: "vote", id: String(form.get("appId") ?? "") } : null
  )
  const voter = requireUser(context, request)
  const now = Date.now()
  const result = await setVote(db, {
    appId: String(form.get("appId") ?? ""),
    voter,
    up,
    now,
    appUrl: env.APP_URL,
  })
  return answer(request, {
    message: undefined as string | undefined,
    ...result,
    ...(result.ok && result.countsFrom !== null && result.countsFrom > now
      ? {
          message:
            "Saved. Your vote starts to count once your account is three days old.",
        }
      : {}),
  })
}
