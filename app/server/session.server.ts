/**
 * Who is making this request?
 *
 * The session is two HttpOnly cookies: Supabase's access token (checked here
 * on every request) and its refresh token. No session table, and nothing a
 * script on the page could read.
 */
import { env } from "cloudflare:workers"
import { eq } from "drizzle-orm"
import { createContext, createCookie, data, redirect } from "react-router"
import type { MiddlewareFunction, RouterContextProvider } from "react-router"

import { createDb, users } from "~/db/client.server"
import type { User } from "~/db/client.server"

import {
  checkAccessToken,
  isSupabaseConfigured,
  refreshTokens,
} from "./supabase.server"
import type { Tokens } from "./supabase.server"
import type { Claims } from "./token.server"

export interface Viewer {
  /** The signed-in identity. Exists before the person has a profile. */
  claims: Claims
  /** Their Built By account, once they've finished signing up. */
  user: User | null
  isAdmin: boolean
  /** Null only with the developer sign-in. Never send this to the page. */
  accessToken: string | null
}

export const db = createDb(env.DB)

const viewerContext = createContext<Viewer | null>(null)

type Context = Readonly<RouterContextProvider>

const cookieOptions = {
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: !import.meta.env.DEV,
}
const MONTH = 60 * 60 * 24 * 30
const accessCookie = createCookie("bb_access", {
  ...cookieOptions,
  maxAge: MONTH,
})
const refreshCookie = createCookie("bb_refresh", {
  ...cookieOptions,
  maxAge: MONTH,
})
export const signInCookie = createCookie("bb_signin", {
  ...cookieOptions,
  // As long as the code in the email lasts.
  maxAge: 3600,
})

/** What's remembered between starting to sign in and finishing. */
export interface PendingSignIn {
  verifier: string
  next: string
  /** Set while we wait for a code from an email. */
  email?: string
  kind?: "signup" | "recovery"
}
export async function readPendingSignIn(request: Request) {
  return (await signInCookie.parse(
    request.headers.get("Cookie")
  )) as PendingSignIn | null
}

/** What someone tapped before signing in. See signin.server.ts. */
export const waitingCookie = createCookie("bb_waiting", {
  ...cookieOptions,
  maxAge: 3600,
})

/** Local development only. See routes/auth.dev.tsx. */
export const devCookie = createCookie("bb_dev", {
  ...cookieOptions,
  maxAge: MONTH,
})

export async function sessionCookies(tokens: Tokens | null) {
  return tokens
    ? [
        await accessCookie.serialize(tokens.accessToken),
        await refreshCookie.serialize(tokens.refreshToken),
      ]
    : [
        await accessCookie.serialize("", { maxAge: 0 }),
        await refreshCookie.serialize("", { maxAge: 0 }),
        ...(import.meta.env.DEV
          ? [await devCookie.serialize("", { maxAge: 0 })]
          : []),
      ]
}

export async function readAccessToken(request: Request) {
  return (await accessCookie.parse(request.headers.get("Cookie"))) as
    string | null
}

async function readClaims(request: Request): Promise<{
  claims: Claims | null
  accessToken: string | null
  setCookies: string[]
}> {
  const nobody = (setCookies: string[] = []) => ({
    claims: null,
    accessToken: null,
    setCookies,
  })
  const cookies = request.headers.get("Cookie")
  if (!cookies) return nobody()

  if (import.meta.env.DEV) {
    const dev = (await devCookie.parse(cookies)) as Claims | null
    if (dev) return { claims: dev, accessToken: null, setCookies: [] }
  }
  if (!isSupabaseConfigured()) return nobody()

  const access = (await accessCookie.parse(cookies)) as string | null
  if (access) {
    const result = await checkAccessToken(access)
    if (result.ok)
      return { claims: result.claims, accessToken: access, setCookies: [] }
  }
  const refresh = (await refreshCookie.parse(cookies)) as string | null
  if (!refresh) {
    return nobody(access ? await sessionCookies(null) : [])
  }
  const refreshed = await refreshTokens(refresh)
  if (!refreshed.ok) {
    // Only a clear "no" ends the session. If Supabase is slow or down, they
    // browse as a visitor for now and are still signed in afterwards.
    const refused = refreshed.status >= 400 && refreshed.status < 429
    return nobody(refused ? await sessionCookies(null) : [])
  }
  const { tokens } = refreshed
  const result = await checkAccessToken(tokens.accessToken)
  return result.ok
    ? {
        claims: result.claims,
        accessToken: tokens.accessToken,
        setCookies: await sessionCookies(tokens),
      }
    : nobody(await sessionCookies(null))
}

/**
 * Admins sign in with GitHub or Google. A password alone isn't enough for the
 * account that can take other people's work down.
 */
const isAdmin = (claims: Claims) =>
  claims.vouched === true && adminEmails().includes(claims.email.toLowerCase())

export function adminEmails(): string[] {
  return (env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

/** Runs before every route. */
export const sessionMiddleware: MiddlewareFunction<Response> = async (
  { request, context },
  next
) => {
  const { claims, accessToken, setCookies } = await readClaims(request)
  if (claims) {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, claims.sub))
      .limit(1)
    context.set(viewerContext, {
      claims,
      user: user ?? null,
      isAdmin: isAdmin(claims),
      accessToken,
    })
  }
  const response = await next()
  for (const cookie of setCookies) response.headers.append("Set-Cookie", cookie)
  return response
}

export function getViewer(context: Context): Viewer | null {
  return context.get(viewerContext)
}

/** The signed-in builder, or null. Suspended accounts browse as visitors. */
export function getUser(context: Context): User | null {
  const user = getViewer(context)?.user ?? null
  return user?.suspendedAt ? null : user
}

/** The page a form was sent from. */
export function pageBehind(request: Request): string {
  const from = new URL(request.headers.get("Referer") ?? "/", request.url)
  return from.pathname + from.search
}

/**
 * For pages and actions that need an account. Sends people to sign in, or to
 * finish signing up, and brings them back afterwards.
 */
export function requireUser(context: Context, request: Request): User {
  const viewer = getViewer(context)
  const url = new URL(request.url)
  const from =
    request.method === "GET" ? url.pathname + url.search : pageBehind(request)
  const next = encodeURIComponent(from.replace(/\.data(?=$|\?)/, ""))
  if (!viewer) throw redirect(`/signin?next=${next}`)
  if (!viewer.user) throw redirect(`/welcome?next=${next}`)
  if (viewer.user.suspendedAt) {
    throw data("This account is suspended.", { status: 403 })
  }
  return viewer.user
}

export function requireAdmin(context: Context): Viewer {
  const viewer = getViewer(context)
  // A 404 rather than a 403: no need to advertise the page.
  if (!viewer?.isAdmin) throw data("Not found", { status: 404 })
  return viewer
}
