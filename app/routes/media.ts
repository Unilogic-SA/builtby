import { env } from "cloudflare:workers"

import type { Route } from "./+types/media"

/** Serves images from R2. Keys are random and never reused, so cache forever. */
export async function loader({ params }: Route.LoaderArgs) {
  const key = params["*"]
  if (!/^[a-z]+\/[a-z0-9]+\.(png|jpg|webp|avif)$/.test(key)) {
    return new Response("Not found", { status: 404 })
  }
  const object = await env.MEDIA.get(key)
  if (!object) return new Response("Not found", { status: 404 })
  return new Response(object.body, {
    headers: {
      "Content-Type":
        object.httpMetadata?.contentType ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Security-Policy": "default-src 'none'",
      ETag: object.httpEtag,
    },
  })
}
