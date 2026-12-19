/** Signed unsubscribe links, so one click works without signing in. */
import { fromBase64Url, toBase64Url } from "../token.server"
import { PREFERENCE } from "./queue.server"
import type { OptionalKind } from "./queue.server"

const encoder = new TextEncoder()

const signingKey = (secret: string) =>
  crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  )

const payload = (userId: string, kind: string) =>
  encoder.encode(`unsubscribe:${userId}:${kind}`)

export async function createUnsubscribeToken(
  secret: string,
  userId: string,
  kind: OptionalKind
) {
  const signature = await crypto.subtle.sign(
    "HMAC",
    await signingKey(secret),
    payload(userId, kind)
  )
  return `${userId}.${kind}.${toBase64Url(signature)}`
}

export async function readUnsubscribeToken(
  secret: string,
  token: string
): Promise<{ userId: string; kind: OptionalKind } | null> {
  const [userId, kind, signature] = token.split(".")
  if (!userId || !kind || !signature || !(kind in PREFERENCE)) return null
  try {
    const valid = await crypto.subtle.verify(
      "HMAC",
      await signingKey(secret),
      fromBase64Url(signature),
      payload(userId, kind)
    )
    return valid ? { userId, kind: kind as OptionalKind } : null
  } catch {
    return null
  }
}
