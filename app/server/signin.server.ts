/** The last step of every way to sign in, and picking up where people were. */
import { env } from "cloudflare:workers"
import { eq } from "drizzle-orm"
import { redirect } from "react-router"

import { apps, users } from "~/db/client.server"
import type { User } from "~/db/client.server"
import { safeNext } from "~/lib/url"

import { setAppFollow, setUserFollow } from "./follows.server"
import {
  db,
  getViewer,
  pageBehind,
  sessionCookies,
  signInCookie,
  waitingCookie,
} from "./session.server"
import { checkAccessToken } from "./supabase.server"
import type { Tokens } from "./supabase.server"
import { setVote } from "./votes.server"

/** Signs someone in and sends them on: to `next`, or to set up their page. */
export async function finishSignIn(
  request: Request,
  tokens: Tokens | null,
  next: string
) {
  const headers = new Headers()
  headers.append("Set-Cookie", await signInCookie.serialize("", { maxAge: 0 }))
  const checked = tokens && (await checkAccessToken(tokens.accessToken))
  if (!tokens || !checked?.ok) {
    return redirect("/signin?problem=failed", { headers })
  }
  for (const cookie of await sessionCookies(tokens))
    headers.append("Set-Cookie", cookie)

  // Keep the email address in step with the one they sign in with.
  const { sub, email } = checked.claims
  const [known] = await db
    .update(users)
    .set({ email })
    .where(eq(users.id, sub))
    .returning()
  const to = safeNext(next)
  if (known) {
    for (const cookie of await doWhatWasWaiting(request, known))
      headers.append("Set-Cookie", cookie)
    return redirect(to, { headers })
  }
  // A new person sets up their page first. Choosing a password can't wait.
  const straightOn = /^\/(welcome|signin\/password)(\?|$)/.test(to)
  return redirect(straightOn ? to : `/welcome?next=${encodeURIComponent(to)}`, {
    headers,
  })
}

/** A vote or follow someone tapped before they had signed in. */
interface Waiting {
  do: "vote" | "follow-app" | "follow-user"
  id: string
}

/**
 * For the vote and follow buttons. A visitor goes to sign in, and what they
 * tapped is kept in a cookie. It never travels in the address, so a link
 * can't make someone vote.
 */
export async function askToSignIn(
  context: Parameters<typeof getViewer>[0],
  request: Request,
  waiting: Waiting | null
) {
  const viewer = getViewer(context)
  if (viewer?.user) return
  const next = encodeURIComponent(pageBehind(request))
  const headers = new Headers()
  if (waiting)
    headers.append("Set-Cookie", await waitingCookie.serialize(waiting))
  throw redirect(`${viewer ? "/welcome" : "/signin"}?next=${next}`, {
    headers,
  })
}

/** Does it, once. Returns the cookie that clears it. */
export async function doWhatWasWaiting(
  request: Request,
  user: User
): Promise<string[]> {
  const waiting = (await waitingCookie.parse(
    request.headers.get("Cookie")
  )) as Waiting | null
  if (!waiting) return []
  if (!user.suspendedAt) {
    await carryOut(waiting, user).catch((error) =>
      console.warn("Could not finish what was waiting", waiting.do, error)
    )
  }
  return [await waitingCookie.serialize("", { maxAge: 0 })]
}

async function carryOut(waiting: Waiting, user: User) {
  const now = Date.now()
  const id = String(waiting.id)
  if (waiting.do === "vote") {
    await setVote(db, {
      appId: id,
      voter: user,
      up: true,
      now,
      appUrl: env.APP_URL,
    })
  } else if (waiting.do === "follow-app") {
    const [app] = await db
      .select({ id: apps.id })
      .from(apps)
      .where(eq(apps.id, id))
    if (app)
      await setAppFollow(db, { userId: user.id, appId: id, on: true, now })
  } else {
    const [person] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, id))
    if (person)
      await setUserFollow(db, {
        followerId: user.id,
        followedId: id,
        on: true,
        now,
      })
  }
}
