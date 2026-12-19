import { eq } from "drizzle-orm"
import { redirect } from "react-router"

import { users } from "~/db/client.server"
import { safeNext } from "~/lib/url"
import { db, sessionCookies, signInCookie } from "~/server/session.server"
import { checkAccessToken, exchangeCode } from "~/server/supabase.server"

import type { Route } from "./+types/auth.callback"

export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams
  const started = (await signInCookie.parse(request.headers.get("Cookie"))) as {
    verifier: string
    next: string
  } | null
  const headers = new Headers()
  headers.append("Set-Cookie", await signInCookie.serialize("", { maxAge: 0 }))

  const code = params.get("code")
  if (!code || !started) {
    const cancelled = params.get("error") === "access_denied"
    return redirect(`/signin?problem=${cancelled ? "cancelled" : "expired"}`, {
      headers,
    })
  }
  const tokens = await exchangeCode(code, started.verifier)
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
    .returning({ id: users.id })
  const next = safeNext(started.next)
  return redirect(known ? next : `/welcome?next=${encodeURIComponent(next)}`, {
    headers,
  })
}
