import { env } from "cloudflare:workers"
import { redirect } from "react-router"

import { safeNext } from "~/lib/url"
import { signInCookie } from "~/server/session.server"
import {
  enabledProviders,
  PROVIDERS,
  startSignIn,
} from "~/server/supabase.server"
import type { Provider } from "~/server/supabase.server"

import type { Route } from "./+types/auth.start"

export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams
  const provider = params.get("provider") ?? ""
  if (
    !Object.hasOwn(PROVIDERS, provider) ||
    !(await enabledProviders()).includes(provider as Provider)
  ) {
    throw redirect("/signin?problem=setup")
  }
  const { url, verifier } = await startSignIn(
    provider as Provider,
    `${env.APP_URL}/auth/callback`
  )
  const next = safeNext(params.get("next"))
  return redirect(url, {
    headers: { "Set-Cookie": await signInCookie.serialize({ verifier, next }) },
  })
}
