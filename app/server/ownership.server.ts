/** Looks for proof that an app belongs to someone. The rules: ~/lib/proof.ts */
import type { Proof } from "~/db/client.server"
import {
  fileProves,
  isOurTxt,
  linkProves,
  linksElsewhere,
  PROOF_FILE,
  txtRecordFor,
} from "~/lib/proof"
import { urlKey } from "~/lib/url"

import { readLimited, visit } from "./fetching.server"
import { readPage } from "./metadata.server"
import type { PageInfo } from "./metadata.server"

export interface OwnershipResult {
  method: Proof | null
  page: PageInfo
  message: string
}

const siteOf = (address: string) => urlKey(new URL(address)).split("/")[0]

export async function checkOwnership(
  app: { url: string; slug: string; verifyToken: string },
  handle: string,
  origin: string,
  /** The app's page, when it has only just been read. */
  known?: PageInfo
): Promise<OwnershipResult> {
  const [page, file, txt] = await Promise.all([
    known ?? readPage(app.url),
    readProofFile(app.url),
    findTxt(new URL(app.url).hostname),
  ])
  // Only the app's own address counts. If the page redirects to a different
  // site, that site's owner is who would be proving something.
  const sameSite = siteOf(page.finalUrl) === siteOf(app.url)
  const found = (method: Proof, what: string) => ({
    method,
    page,
    message: `Found your ${what}.`,
  })
  if (txt.includes(txtRecordFor(app.verifyToken)))
    return found("dns", "DNS record")
  if (file && fileProves(file, origin, handle)) return found("file", "file")
  if (sameSite && linkProves(page.me, origin, { handle, slug: app.slug }))
    return found("link", "line")
  return {
    method: null,
    page,
    message: explain(page, { sameSite, txt, origin, handle }),
  }
}

function explain(
  page: PageInfo,
  seen: { sameSite: boolean; txt: string[]; origin: string; handle: string }
): string {
  if (linksElsewhere(page.me, seen.origin)) {
    return `Your site links to a different page on Built By. The line should end in /${seen.handle}.`
  }
  if (seen.txt.some(isOurTxt)) {
    return "We found a Built By DNS record, but with a different code. Copy the record again and replace the old one."
  }
  if (!seen.sameSite) {
    return "Your address redirects to a different site. Change the app's address to where it ends up, or use the DNS record."
  }
  if (page.status === null) {
    return "Your site didn't answer. Check that it's up."
  }
  if (page.status >= 400) {
    return `Your site answered with an error (${page.status}), so we couldn't read it. The DNS record works even if your site blocks robots.`
  }
  return "Not there yet. Check that the change is deployed."
}

/** https://yourapp.co.za/builtby.txt, or null when there isn't one. */
async function readProofFile(appUrl: string): Promise<string | null> {
  const address = new URL(`/${PROOF_FILE}`, appUrl).toString()
  const { status, finalUrl, response } = await visit(address, {
    accept: "text/plain",
    timeout: 6000,
  })
  const isText = !response?.headers.get("Content-Type")?.includes("html")
  if (!response || status !== 200 || !isText) {
    await response?.body?.cancel()
    return null
  }
  if (siteOf(finalUrl) !== siteOf(appUrl)) {
    await response.body?.cancel()
    return null
  }
  const bytes = await readLimited(response, 4096).catch(() => null)
  return bytes && new TextDecoder().decode(bytes)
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
