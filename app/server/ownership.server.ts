/**
 * Proving an app is yours. Either works:
 *
 *   a meta tag on the app's page
 *     <meta name="builtby-verification" content="TOKEN">
 *   a DNS TXT record on the app's domain, or on _builtby.<domain>
 *     builtby-verification=TOKEN
 */
import { urlKey } from "~/lib/url"

import { readPage, VERIFY_META } from "./metadata.server"
import type { PageInfo } from "./metadata.server"

export const metaTagFor = (token: string) =>
  `<meta name="${VERIFY_META}" content="${token}">`
export const txtRecordFor = (token: string) => `${VERIFY_META}=${token}`

export interface OwnershipResult {
  method: "meta" | "dns" | null
  page: PageInfo
  message: string
}

export async function checkOwnership(app: {
  url: string
  verifyToken: string
}): Promise<OwnershipResult> {
  const [page, txt] = await Promise.all([
    readPage(app.url),
    findTxt(new URL(app.url).hostname),
  ])
  if (txt.includes(txtRecordFor(app.verifyToken))) {
    return { method: "dns", page, message: "Found your DNS record." }
  }

  // A tag only counts on the app's own address. If the page redirects to a
  // different site, that site's owner is who would be proving something.
  const sameSite =
    urlKey(new URL(page.finalUrl)).split("/")[0] ===
    urlKey(new URL(app.url)).split("/")[0]
  if (sameSite && page.verification.includes(app.verifyToken)) {
    return { method: "meta", page, message: "Found your meta tag." }
  }

  return { method: null, page, message: explain(page, sameSite, txt) }
}

function explain(page: PageInfo, sameSite: boolean, txt: string[]): string {
  if (page.verification.length > 0) {
    return "We found a Built By tag, but with a different code. Copy the tag again and replace the old one."
  }
  if (txt.some((record) => record.startsWith(`${VERIFY_META}=`))) {
    return "We found a Built By DNS record, but with a different code. Copy the record again and replace the old one."
  }
  if (!sameSite) {
    return "Your address redirects to a different site. Change the app's address to where it ends up, or use the DNS record."
  }
  if (page.status === null) {
    return "Your site didn't answer. Check that it's up, then try again."
  }
  if (page.status >= 400) {
    return `Your site answered with an error (${page.status}), so we couldn't read the tag. The DNS record works even if your site blocks robots.`
  }
  return "We couldn't find the tag or the DNS record yet. Make sure the tag is in the page's HTML and deployed. DNS changes can take up to an hour."
}

/** TXT records through Cloudflare's DNS-over-HTTPS resolver. */
async function findTxt(hostname: string): Promise<string[]> {
  const bare = hostname.replace(/^www\./, "")
  const names = [...new Set([hostname, bare, `_builtby.${bare}`])]
  const answers = await Promise.all(
    names.map(async (name) => {
      try {
        const response = await fetch(
          `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=TXT`,
          {
            headers: { Accept: "application/dns-json" },
            signal: AbortSignal.timeout(5000),
          }
        )
        if (!response.ok) return []
        const { Answer = [] } = await response.json<{
          Answer?: { type: number; data: string }[]
        }>()
        return Answer.filter((a) => a.type === 16).map((a) => parseTxt(a.data))
      } catch {
        return []
      }
    })
  )
  return answers.flat()
}

/** Long TXT values arrive as several quoted pieces: "abc" "def". */
export function parseTxt(value: string): string {
  const pieces = value.match(/"((?:[^"\\]|\\.)*)"/g)
  return pieces
    ? pieces.map((p) => p.slice(1, -1).replace(/\\(.)/g, "$1")).join("")
    : value
}
