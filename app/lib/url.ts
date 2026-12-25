/**
 * Checks on addresses people give us. The server fetches these, so anything
 * that isn't a normal public website is refused.
 */

export type UrlResult = { ok: true; url: URL } | { ok: false; message: string }

const PRIVATE_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home",
  ".test",
  ".invalid",
  ".example",
  ".onion",
]

export function parsePublicUrl(
  input: string,
  options: { allowLocal?: boolean } = {}
): UrlResult {
  const text = input.trim()
  const fail = (message: string): UrlResult => ({ ok: false, message })
  if (!text) return fail("Enter your app's web address.")
  if (text.length > 500) return fail("That address is too long.")

  let url: URL
  try {
    url = new URL(
      /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`
    )
  } catch {
    return fail("That doesn't look like a web address.")
  }
  url.hash = ""

  const host = url.hostname.toLowerCase()
  const isLocal = host === "localhost" || host === "127.0.0.1"
  if (options.allowLocal && isLocal) return { ok: true, url }

  if (url.protocol !== "https:") {
    return fail("Use an address that starts with https://.")
  }
  if (url.username || url.password) {
    return fail("Remove the username and password from the address.")
  }
  if (url.port) return fail("Use an address without a port number.")
  const isIp =
    /^[\d.]+$/.test(host) || host.includes(":") || host.startsWith("[")
  if (
    isIp ||
    isLocal ||
    !host.includes(".") ||
    PRIVATE_SUFFIXES.some((suffix) => host.endsWith(suffix))
  ) {
    return fail("Use a public web address that anyone can open.")
  }
  return { ok: true, url }
}

/** The same app typed two ways gets the same key. */
export function urlKey(url: URL): string {
  const host = url.host.toLowerCase().replace(/^www\./, "")
  return host + url.pathname.replace(/\/+$/, "").toLowerCase()
}

/** "kasiledger.co.za" for showing next to an app. */
export function displayHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "")
  } catch {
    return url
  }
}

/** Only ever send people back to a page on this site. */
export function safeNext(next: string | null | undefined, fallback = "/") {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback
  if (next.includes("\\") || /[\u0000-\u001f]/.test(next)) return fallback
  return next
}

/** Adds a short message to show once on the next page. See notices.tsx. */
export function withNotice(path: string, notice: string) {
  const url = new URL(path, "https://here")
  url.searchParams.set("notice", notice)
  return url.pathname + url.search + url.hash
}

/** Splits text around its web addresses. Full stops after one aren't part of it. */
export function splitLinks(text: string): { value: string; href?: string }[] {
  const parts: { value: string; href?: string }[] = []
  let done = 0
  for (const match of text.matchAll(/https?:\/\/[^\s<>"]+/gi)) {
    const value = match[0].replace(/[.,;:!?'")\]]+$/, "")
    if (!URL.canParse(value)) continue
    if (match.index > done) parts.push({ value: text.slice(done, match.index) })
    parts.push({ value, href: value })
    done = match.index + value.length
  }
  if (done < text.length) parts.push({ value: text.slice(done) })
  return parts
}
