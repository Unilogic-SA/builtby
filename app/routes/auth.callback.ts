import { redirect } from "react-router"

import { safeNext } from "~/lib/url"
import { readPendingSignIn, signInCookie } from "~/server/session.server"
import { finishSignIn } from "~/server/signin.server"
import { exchangeCode } from "~/server/supabase.server"

import type { Route } from "./+types/auth.callback"

/** Where GitHub, Google and the links in emails bring people back to. */
export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams
  const started = await readPendingSignIn(request)
  const code = params.get("code")
  if (!code || !started) {
    const cancelled =
      params.get("error") === "access_denied" && !params.has("error_code")
    // A link from an email, opened in another browser. The address is
    // confirmed by then, so signing in with the password works.
    const confirmed = Boolean(code) && !started
    const problem = confirmed
      ? "elsewhere"
      : cancelled
        ? "cancelled"
        : "expired"
    const next = encodeURIComponent(safeNext(started?.next))
    return redirect(`/signin?problem=${problem}&next=${next}`, {
      headers: {
        "Set-Cookie": await signInCookie.serialize("", { maxAge: 0 }),
      },
    })
  }
  return finishSignIn(
    request,
    await exchangeCode(code, started.verifier),
    started.next
  )
}
