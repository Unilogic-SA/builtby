/**
 * Verifies Supabase Auth access tokens inside the Worker.
 *
 * Supabase signs tokens with a private key and publishes the public half, so
 * the Worker can check a token itself without calling Supabase per request.
 */

export interface Claims {
  sub: string
  email: string
  exp: number
  name?: string
  avatarUrl?: string
  userName?: string
  /**
   * GitHub or Google vouched for this person. False for someone who only has
   * an email address and password.
   */
  vouched?: boolean
}

interface Jwk extends JsonWebKey {
  kid?: string
  alg?: string
}

const ALGORITHMS = {
  ES256: {
    import: { name: "ECDSA", namedCurve: "P-256" },
    verify: { name: "ECDSA", hash: "SHA-256" },
  },
  RS256: {
    import: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    verify: { name: "RSASSA-PKCS1-v1_5" },
  },
} as const

export type TokenResult =
  { ok: true; claims: Claims } | { ok: false; reason: "expired" | "invalid" }

export async function verifyAccessToken(
  token: string,
  options: {
    issuer: string
    getKeys: (refresh: boolean) => Promise<Jwk[]>
    now: number
  }
): Promise<TokenResult> {
  const invalid = { ok: false, reason: "invalid" } as const
  const parts = token.split(".")
  if (parts.length !== 3) return invalid
  const [head, body, signature] = parts as [string, string, string]

  let header: { alg?: string; kid?: string }
  let payload: Record<string, unknown>
  let signatureBytes: Uint8Array<ArrayBuffer>
  try {
    header = JSON.parse(new TextDecoder().decode(fromBase64Url(head)))
    payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body)))
    signatureBytes = fromBase64Url(signature)
  } catch {
    return invalid
  }

  // Only asymmetric algorithms. This also rules out "none" and HS256 tricks.
  if (header.alg !== "ES256" && header.alg !== "RS256") return invalid
  const algorithm = ALGORITHMS[header.alg]

  const find = (keys: Jwk[]) => keys.find((key) => key.kid === header.kid)
  // An unknown key id may mean Supabase rotated keys, so look once more.
  const jwk =
    find(await options.getKeys(false)) ?? find(await options.getKeys(true))
  if (!jwk || (jwk.alg && jwk.alg !== header.alg)) return invalid

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    algorithm.import,
    false,
    ["verify"]
  )
  const valid = await crypto.subtle.verify(
    algorithm.verify,
    key,
    signatureBytes,
    new TextEncoder().encode(`${head}.${body}`)
  )
  if (!valid) return invalid

  const { sub, email, exp, iss, aud, role, is_anonymous } = payload
  if (
    typeof sub !== "string" ||
    typeof email !== "string" ||
    !email ||
    typeof exp !== "number" ||
    iss !== options.issuer ||
    role !== "authenticated" ||
    is_anonymous === true ||
    !(Array.isArray(aud) ? aud : [aud]).includes("authenticated")
  ) {
    return invalid
  }
  // Only the ways in that Built By offers. Anonymous, phone and single sign-on
  // users can be switched on in Supabase and must not become a side door.
  const { provider, providers } = (payload.app_metadata ?? {}) as {
    provider?: unknown
    providers?: unknown
  }
  const used = Array.isArray(providers) ? providers : [provider]
  const vouched = used.some((name) => name === "github" || name === "google")
  if (!vouched && !used.includes("email")) return invalid
  if (exp * 1000 <= options.now) return { ok: false, reason: "expired" }

  const meta = (payload.user_metadata ?? {}) as Record<string, unknown>
  const text = (value: unknown) =>
    typeof value === "string" && value ? value : undefined
  return {
    ok: true,
    claims: {
      sub,
      email,
      exp,
      name: text(meta.full_name) ?? text(meta.name),
      avatarUrl: text(meta.avatar_url) ?? text(meta.picture),
      userName: text(meta.user_name) ?? text(meta.preferred_username),
      vouched,
    },
  }
}

export function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

export function toBase64Url(bytes: Uint8Array | ArrayBuffer): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  return btoa(String.fromCharCode(...view))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
}
