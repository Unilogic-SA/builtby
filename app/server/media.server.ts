/** Images in R2: screenshots, logos, avatars and banners. */
import { env } from "cloudflare:workers"

import { newId } from "~/lib/ids"

import { readLimited, visit } from "./fetching.server"

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024

export type ImageKind =
  "avatar" | "banner" | "logo" | "preview" | "screenshot" | "company"

export type ImageResult =
  { ok: true; key: string } | { ok: false; message: string }

/**
 * Goes by the file's first bytes, never its name or claimed type. SVG is left
 * out on purpose because it can carry scripts.
 */
export function imageType(bytes: Uint8Array) {
  const starts = (...signature: number[]) =>
    signature.every((byte, i) => bytes[i] === byte)
  const text = (from: number, to: number) =>
    String.fromCharCode(...bytes.slice(from, to))
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { ext: "png", type: "image/png" }
  if (starts(0xff, 0xd8, 0xff)) return { ext: "jpg", type: "image/jpeg" }
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP")
    return { ext: "webp", type: "image/webp" }
  if (text(4, 12) === "ftypavif") return { ext: "avif", type: "image/avif" }
  return null
}

async function store(
  bytes: Uint8Array<ArrayBuffer>,
  kind: ImageKind
): Promise<ImageResult> {
  const image = imageType(bytes)
  if (!image)
    return { ok: false, message: "Use a PNG, JPG, WebP or AVIF image." }
  const key = `${kind}/${newId(16)}.${image.ext}`
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: image.type } })
  return { ok: true, key }
}

/** Saves an uploaded file. Returns null when the field was left empty. */
export async function saveUpload(
  value: FormDataEntryValue | null,
  kind: ImageKind
): Promise<ImageResult | null> {
  if (!(value instanceof File) || value.size === 0) return null
  if (value.size > MAX_IMAGE_BYTES) {
    return { ok: false, message: "That image is over 3 MB. Try a smaller one." }
  }
  return store(new Uint8Array(await value.arrayBuffer()), kind)
}

/** Keeps a share card. `version` says what's on it (see ~/lib/cards.ts). */
export async function saveCard(
  value: FormDataEntryValue | null,
  version: string
): Promise<string | null> {
  if (!(value instanceof File) || value.size > 600_000) return null
  const bytes = new Uint8Array(await value.arrayBuffer())
  const image = imageType(bytes)
  if (image?.ext !== "jpg") return null
  const key = `card/${version}${newId(10)}.jpg`
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: image.type } })
  return key
}

/** Copies an image from the web, so visitors never load it from elsewhere. */
export async function saveRemoteImage(
  url: string,
  kind: ImageKind
): Promise<string | null> {
  const { response, status } = await visit(url, {
    accept: "image/*",
    timeout: 6000,
  })
  if (!response || status !== 200) {
    await response?.body?.cancel()
    return null
  }
  const bytes = await readLimited(response, MAX_IMAGE_BYTES)
  if (!bytes) return null
  const result = await store(bytes, kind)
  return result.ok ? result.key : null
}

export async function deleteImages(keys: (string | null | undefined)[]) {
  const present = keys.filter((key): key is string => Boolean(key))
  if (present.length) await env.MEDIA.delete(present)
}
