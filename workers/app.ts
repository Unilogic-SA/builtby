import { createRequestHandler } from "react-router"
import * as build from "virtual:react-router/server-build"

import { runScheduled } from "~/server/cron.server"

// Loaded up front rather than on the first visit. Cloudflare allows a full
// second for starting up, but only milliseconds for answering a request.
const handle = createRequestHandler(build, import.meta.env.MODE)

/**
 * Signed-out pages are the same for everyone, so they are kept in
 * Cloudflare's cache for a minute. That keeps a busy day well inside the free
 * plan's CPU and database limits.
 */
const CACHE_SECONDS = 60
const NEVER_CACHE =
  /^\/(auth|api|admin|settings|signin|welcome|unsubscribe)(\/|\.|$)/

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Content-Security-Policy":
    "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000",
}

// The browser types that React needs don't know about Cloudflare's cache.
const pageCache = () => (caches as unknown as { default: Cache }).default

/**
 * The free workers.dev address isn't the site's real home, so it stays out of
 * search engines. Otherwise it would compete with the domain later on.
 */
const isTemporaryAddress = (url: URL) => url.hostname.endsWith(".workers.dev")

/** Forms may only be posted from this site's own pages. */
function isForeignPost(request: Request, url: URL) {
  if (request.method === "GET" || request.method === "HEAD") return false
  const origin = request.headers.get("Origin")
  // No Origin header means it isn't a browser form: for example a mail
  // service's one-click unsubscribe. Those carry no cookies.
  return origin !== null && origin !== url.origin
}

/**
 * Files that are the same for everyone, signed in or not. They're answered
 * without cookies, so a page full of pictures never looks up who's asking.
 */
const SHARED = /^\/(media|badge)\/|^\/(sitemap\.xml|robots\.txt)$/

function withoutCookies(request: Request) {
  const headers = new Headers(request.headers)
  headers.delete("Cookie")
  return new Request(request, { headers })
}

/** The address to cache under, or null when the response is personal. */
function cacheKey(request: Request, url: URL): Request | null {
  if (import.meta.env.DEV || request.method !== "GET") return null
  if (NEVER_CACHE.test(url.pathname)) return null
  if (request.headers.get("Cookie")?.includes("bb_")) return null
  const clean = new URL(url)
  for (const name of [...clean.searchParams.keys()]) {
    if (/^(utm_|fbclid|gclid|ref$)/.test(name)) clean.searchParams.delete(name)
  }
  // A page asks for its own version's scripts, and a deploy removes the old
  // ones. So each version only ever sees the pages it made itself.
  clean.searchParams.set("version", build.assets.version)
  return new Request(clean, { method: "GET" })
}

export default {
  async fetch(incoming, _env, ctx) {
    const url = new URL(incoming.url)
    const request = SHARED.test(url.pathname)
      ? withoutCookies(incoming)
      : incoming
    if (url.hostname.startsWith("www.")) {
      url.hostname = url.hostname.slice(4)
      return Response.redirect(url.toString(), 301)
    }
    if (isForeignPost(request, url)) {
      return new Response("This form was sent from another site.", {
        status: 403,
      })
    }

    const key = cacheKey(request, url)
    const cached = key && (await pageCache().match(key))
    if (cached) return cached

    const rendered = await handle(request)
    const response = new Response(rendered.body, rendered)
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      if (!response.headers.has(name)) response.headers.set(name, value)
    }
    if (isTemporaryAddress(url)) {
      response.headers.set("X-Robots-Tag", "noindex")
    }
    if (response.headers.has("Cache-Control")) {
      // The route chose its own (images, badges, the sitemap).
    } else if (key && response.status === 200) {
      // Browsers always ask again, so signing in is never hidden by a stale
      // page. Only Cloudflare's copy is reused.
      response.headers.set(
        "Cache-Control",
        `public, max-age=0, s-maxage=${CACHE_SECONDS}`
      )
    } else {
      response.headers.set("Cache-Control", "private, no-store")
    }
    const storable =
      key &&
      response.status === 200 &&
      !response.headers.has("Set-Cookie") &&
      response.headers.get("Cache-Control")?.startsWith("public")
    if (storable) ctx.waitUntil(pageCache().put(key, response.clone()))
    return response
  },

  async scheduled(controller) {
    await runScheduled(controller.cron, controller.scheduledTime)
  },
} satisfies ExportedHandler<Env>
