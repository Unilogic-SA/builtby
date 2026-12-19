import { redirect } from "react-router"

import { readAccessToken, sessionCookies } from "~/server/session.server"
import { isSupabaseConfigured, revokeSession } from "~/server/supabase.server"

import type { Route } from "./+types/auth.signout"

export async function action({ request }: Route.ActionArgs) {
  const token = await readAccessToken(request)
  if (token && isSupabaseConfigured()) await revokeSession(token)
  const headers = new Headers()
  for (const cookie of await sessionCookies(null))
    headers.append("Set-Cookie", cookie)
  return redirect("/", { headers })
}

export const loader = () => redirect("/")
