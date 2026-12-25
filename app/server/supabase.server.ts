/**
 * The only file that talks to Supabase. Supabase does one job: signing people
 * in, with GitHub, Google, or an email address and password. Everything else
 * lives on Cloudflare.
 *
 * These are plain calls to Supabase's Auth API. The official client would add
 * about 100 kB to the Worker to make the same handful of requests.
 */
import { env } from "cloudflare:workers"

import { authProblem } from "~/lib/auth"
import type { AuthProblem } from "~/lib/auth"

import { toBase64Url, verifyAccessToken } from "./token.server"

export const PROVIDERS = { github: "GitHub", google: "Google" } as const
export type Provider = keyof typeof PROVIDERS
export type SignInMethod = Provider | "email"

export interface Tokens {
  accessToken: string
  refreshToken: string
}

const authUrl = (path: string) => `${env.SUPABASE_URL}/auth/v1${path}`

export const isSupabaseConfigured = () =>
  Boolean(env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY)

const METHODS_TTL = 60 * 1000
let cachedMethods: { at: number; enabled: SignInMethod[] } | undefined

/**
 * The ways to sign in that are switched on in Supabase right now, so the
 * sign-in page never offers one that can't work.
 */
export async function signInMethods(): Promise<SignInMethod[]> {
  if (!isSupabaseConfigured()) return []
  if (cachedMethods && Date.now() - cachedMethods.at < METHODS_TTL) {
    return cachedMethods.enabled
  }
  const providers = Object.keys(PROVIDERS) as Provider[]
  try {
    const response = await fetch(authUrl("/settings"), {
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(4000),
    })
    if (!response.ok) throw new Error(`Supabase answered ${response.status}`)
    const settings = await response.json<{
      external?: Record<string, boolean>
      mailer_autoconfirm?: boolean
    }>()
    const external = settings.external ?? {}
    const enabled: SignInMethod[] = providers.filter((name) => external[name])
    // Without "Confirm email", anyone could sign up as someone else's address.
    // So email only counts as switched on together with that setting.
    if (external.email && settings.mailer_autoconfirm === false) {
      enabled.push("email")
    }
    cachedMethods = { at: Date.now(), enabled }
    return enabled
  } catch (error) {
    // Better to offer a button that may fail than to lock everyone out.
    console.warn("Could not read sign-in methods", error)
    return cachedMethods?.enabled ?? providers
  }
}

/** PKCE: the code in a redirect or an email link is useless on its own. */
async function newChallenge() {
  const verifier = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
  const challenge = toBase64Url(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))
  )
  return {
    verifier,
    fields: { code_challenge: challenge, code_challenge_method: "s256" },
  }
}

export async function startSignIn(provider: Provider, redirectTo: string) {
  const { verifier, fields } = await newChallenge()
  const url = new URL(authUrl("/authorize"))
  url.search = new URLSearchParams({
    provider,
    redirect_to: redirectTo,
    ...fields,
  }).toString()
  return { url: url.toString(), verifier }
}

type Answer<T> =
  | ({ ok: true } & T)
  /** `status` is 0 when Supabase couldn't be reached at all. */
  | { ok: false; problem: AuthProblem; status: number }

async function call(
  path: string,
  body: Record<string, unknown>,
  options: { method?: string; accessToken?: string } = {}
): Promise<Answer<{ data: Record<string, unknown> }>> {
  try {
    const response = await fetch(authUrl(path), {
      method: options.method ?? "POST",
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
        "X-Supabase-Api-Version": "2024-01-01",
        ...(options.accessToken
          ? { Authorization: `Bearer ${options.accessToken}` }
          : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    })
    const data = await response
      .json<Record<string, unknown>>()
      .catch(() => ({}) as Record<string, unknown>)
    if (response.ok) return { ok: true, data }
    const code = data.code ?? data.error_code
    // The code only. Never the message or body, which can quote an address.
    console.warn("Supabase said no", path.split("?")[0], response.status, code)
    return {
      ok: false,
      problem: authProblem(response.status, code),
      status: response.status,
    }
  } catch {
    return { ok: false, problem: "unknown", status: 0 }
  }
}

function tokensIn(data: Record<string, unknown>): Tokens | null {
  const { access_token: accessToken, refresh_token: refreshToken } = data
  return typeof accessToken === "string" && typeof refreshToken === "string"
    ? { accessToken, refreshToken }
    : null
}

async function requestTokens(
  path: string,
  body: Record<string, unknown>
): Promise<Answer<{ tokens: Tokens }>> {
  const result = await call(path, body)
  if (!result.ok) return result
  const tokens = tokensIn(result.data)
  return tokens
    ? { ok: true, tokens }
    : { ok: false, problem: "unknown", status: 200 }
}

export async function exchangeCode(code: string, verifier: string) {
  const result = await requestTokens("/token?grant_type=pkce", {
    auth_code: code,
    code_verifier: verifier,
  })
  return result.ok ? result.tokens : null
}

export const refreshTokens = (refreshToken: string) =>
  requestTokens("/token?grant_type=refresh_token", {
    refresh_token: refreshToken,
  })

export const signInWithPassword = (email: string, password: string) =>
  requestTokens("/token?grant_type=password", { email, password })

/** What an emailed code is for: a new account, or a forgotten password. */
export type CodeKind = "signup" | "recovery"

/**
 * Sends an email with a code to type in. Its link also works, in the browser
 * that asked for it, which is what the verifier is for. Supabase gives the
 * same answer whether or not the address has an account, and so do we.
 */
export async function sendCode(
  kind: CodeKind,
  input: {
    email: string
    redirectTo: string
    /** For a new account. Without one, the last email is sent again. */
    password?: string
  }
): Promise<Answer<{ verifier: string }>> {
  const { email, password } = input
  const { verifier, fields } = await newChallenge()
  const to = `?redirect_to=${encodeURIComponent(input.redirectTo)}`
  const result =
    kind === "recovery"
      ? await call(`/recover${to}`, { email, ...fields })
      : password !== undefined
        ? await call(`/signup${to}`, { email, password, ...fields })
        : await call(`/resend${to}`, { type: "signup", email, ...fields })
  return result.ok ? { ok: true, verifier } : result
}

export const checkCode = (kind: CodeKind, email: string, token: string) =>
  requestTokens("/verify", { type: kind, email, token })

export function setPassword(accessToken: string, password: string) {
  return call("/user", { password }, { method: "PUT", accessToken })
}

/** Ends the session on Supabase's side too. Failing here is harmless. */
export async function revokeSession(accessToken: string) {
  await fetch(authUrl("/logout?scope=local"), {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(4000),
  }).catch(() => undefined)
}

/**
 * Removes the sign-in record when someone deletes their account. A small
 * function on Supabase does it (supabase/functions/delete-account), so this
 * Worker never holds a key that could delete anyone else.
 */
export async function deleteAuthUser(accessToken: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false
  const response = await fetch(
    `${env.SUPABASE_URL}/functions/v1/delete-account`,
    {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(10_000),
    }
  ).catch(() => null)
  return response?.ok ?? false
}

const KEYS_TTL = 10 * 60 * 1000
const KEYS_MIN_REFRESH = 60 * 1000
let cachedKeys: { at: number; keys: JsonWebKey[] } | undefined

async function getKeys(refresh: boolean): Promise<JsonWebKey[]> {
  const age = cachedKeys ? Date.now() - cachedKeys.at : Infinity
  // A made-up key id must not let anyone make us refetch on every request.
  if (cachedKeys && age < (refresh ? KEYS_MIN_REFRESH : KEYS_TTL)) {
    return cachedKeys.keys
  }
  const response = await fetch(authUrl("/.well-known/jwks.json"), {
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) return cachedKeys?.keys ?? []
  const { keys } = await response.json<{ keys: JsonWebKey[] }>()
  cachedKeys = { at: Date.now(), keys }
  return keys
}

export function checkAccessToken(token: string) {
  return verifyAccessToken(token, {
    issuer: authUrl(""),
    getKeys,
    now: Date.now(),
  })
}
