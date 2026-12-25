/**
 * The only file that talks to Supabase. Supabase does one job: signing people
 * in with GitHub or Google. Everything else lives on Cloudflare.
 *
 * These are plain calls to Supabase's Auth API. The official client would add
 * about 100 kB to the Worker to make the same four requests.
 */
import { env } from "cloudflare:workers"

import { toBase64Url, verifyAccessToken } from "./token.server"

export const PROVIDERS = { github: "GitHub", google: "Google" } as const
export type Provider = keyof typeof PROVIDERS

export interface Tokens {
  accessToken: string
  refreshToken: string
}

const authUrl = (path: string) => `${env.SUPABASE_URL}/auth/v1${path}`

export const isSupabaseConfigured = () =>
  Boolean(env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY)

const PROVIDERS_TTL = 60 * 1000
let cachedProviders: { at: number; enabled: Provider[] } | undefined

/**
 * The providers that are switched on in Supabase right now, so the sign-in
 * page never offers a button that can't work.
 */
export async function enabledProviders(): Promise<Provider[]> {
  if (!isSupabaseConfigured()) return []
  if (cachedProviders && Date.now() - cachedProviders.at < PROVIDERS_TTL) {
    return cachedProviders.enabled
  }
  const all = Object.keys(PROVIDERS) as Provider[]
  try {
    const response = await fetch(authUrl("/settings"), {
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(4000),
    })
    if (!response.ok) throw new Error(`Supabase answered ${response.status}`)
    const { external = {} } = await response.json<{
      external?: Record<string, boolean>
    }>()
    const enabled = all.filter((provider) => external[provider])
    cachedProviders = { at: Date.now(), enabled }
    return enabled
  } catch (error) {
    // Better to offer a button that may fail than to lock everyone out.
    console.warn("Could not read sign-in providers", error)
    return cachedProviders?.enabled ?? all
  }
}

/** Starts sign-in with PKCE, so the code in the redirect is useless alone. */
export async function startSignIn(provider: Provider, redirectTo: string) {
  const verifier = toBase64Url(crypto.getRandomValues(new Uint8Array(32)))
  const challenge = toBase64Url(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))
  )
  const url = new URL(authUrl("/authorize"))
  url.searchParams.set("provider", provider)
  url.searchParams.set("redirect_to", redirectTo)
  url.searchParams.set("code_challenge", challenge)
  url.searchParams.set("code_challenge_method", "s256")
  return { url: url.toString(), verifier }
}

export function exchangeCode(code: string, verifier: string) {
  return requestTokens("pkce", { auth_code: code, code_verifier: verifier })
}

export function refreshTokens(refreshToken: string) {
  return requestTokens("refresh_token", { refresh_token: refreshToken })
}

async function requestTokens(
  grant: string,
  body: Record<string, string>
): Promise<Tokens | null> {
  const response = await fetch(authUrl(`/token?grant_type=${grant}`), {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) {
    console.warn("Supabase token request failed", grant, response.status)
    return null
  }
  const data = await response.json<{
    access_token?: string
    refresh_token?: string
  }>()
  if (!data.access_token || !data.refresh_token) return null
  return { accessToken: data.access_token, refreshToken: data.refresh_token }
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
