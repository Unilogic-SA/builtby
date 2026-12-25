import { beforeAll, describe, expect, it } from "vitest"

import { toBase64Url, verifyAccessToken } from "../app/server/token.server"

const issuer = "https://project.supabase.co/auth/v1"
const NOW = Date.parse("2026-12-16T10:00:00Z")
const ecdsa = { name: "ECDSA", namedCurve: "P-256" }
let keys: CryptoKeyPair
let jwk: JsonWebKey & { kid: string }

beforeAll(async () => {
  keys = (await crypto.subtle.generateKey(ecdsa, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair
  jwk = {
    ...((await crypto.subtle.exportKey("jwk", keys.publicKey)) as JsonWebKey),
    kid: "k1",
  }
})

const encode = (value: object) =>
  toBase64Url(new TextEncoder().encode(JSON.stringify(value)))
const good = {
  sub: "user-1",
  email: "lerato@example.com",
  iss: issuer,
  aud: "authenticated",
  role: "authenticated",
  exp: NOW / 1000 + 600,
  app_metadata: { provider: "github", providers: ["github"] },
  user_metadata: { full_name: "Lerato" },
}

async function token(
  payload: object = {},
  header: object = {},
  key = keys.privateKey
) {
  const signed = `${encode({ alg: "ES256", kid: "k1", ...header })}.${encode({ ...good, ...payload })}`
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(signed)
  )
  return `${signed}.${toBase64Url(signature)}`
}
const check = (value: string, getKeys = async () => [jwk]) =>
  verifyAccessToken(value, { issuer, now: NOW, getKeys })

describe("Supabase access tokens", () => {
  it("are accepted when signed, current and ours", async () => {
    expect(await check(await token())).toMatchObject({
      ok: true,
      claims: { sub: "user-1", name: "Lerato" },
    })
  })

  it("say whether GitHub or Google vouched for the address", async () => {
    const via = async (...providers: string[]) =>
      check(
        await token({ app_metadata: { provider: providers[0], providers } })
      )
    expect(await via("email")).toMatchObject({ claims: { vouched: false } })
    expect(await via("google")).toMatchObject({ claims: { vouched: true } })
  })

  it("are refused when expired", async () => {
    expect(await check(await token({ exp: NOW / 1000 - 1 }))).toEqual({
      ok: false,
      reason: "expired",
    })
  })

  it("are refused when anything about them is off", async () => {
    const stranger = (await crypto.subtle.generateKey(ecdsa, true, [
      "sign",
      "verify",
    ])) as CryptoKeyPair
    const real = await token()
    const [head, , signature] = real.split(".")
    const bad = [
      await token({}, {}, stranger.privateKey),
      `${head}.${encode({ ...good, sub: "someone-else" })}.${signature}`,
      `${encode({ alg: "none" })}.${encode(good)}.`,
      await token({}, { alg: "HS256" }),
      await token({ iss: "https://other.supabase.co/auth/v1" }),
      await token({ aud: "anon" }),
      await token({ role: "anon" }),
      await token({ role: "service_role" }),
      await token({ is_anonymous: true }),
      await token({ email: "" }),
      await token({ app_metadata: undefined }),
      await token({
        app_metadata: { provider: "phone", providers: ["phone"] },
      }),
      "not.a.token",
      "",
    ]
    for (const value of bad) {
      expect(await check(value)).toEqual({ ok: false, reason: "invalid" })
    }
  })

  it("look for new keys once when Supabase has rotated them", async () => {
    const asked: boolean[] = []
    const result = await verifyAccessToken(await token(), {
      issuer,
      now: NOW,
      getKeys: async (refresh) => {
        asked.push(refresh)
        return refresh ? [jwk] : []
      },
    })
    expect(result.ok).toBe(true)
    expect(asked).toEqual([false, true])
  })
})
