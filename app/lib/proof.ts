/**
 * Proving an app is yours. Any one of these works:
 *
 *   a line in the page's HTML that points at your page here
 *     <link rel="me" href="https://builtby.co.za/lerato-dev">
 *   a file at the root of the site, builtby.txt, with your handle in it
 *     lerato-dev
 *   a DNS TXT record on the domain, or on _builtby.<domain>
 *     builtby-verification=CODE
 *
 * The first two are the same for everything you build, so they can go in a
 * template once. Only someone who can change the site can add any of them:
 * sites strip rel="me" from what visitors type in comments and the like.
 */
import { SITE_HOST } from "./options"

export const PROOF_FILE = "builtby.txt"
const TXT_NAME = "builtby-verification"

/** Always the real domain, so a line in someone's template lasts for good. */
export const proofLine = (handle: string) =>
  `<link rel="me" href="https://${SITE_HOST}/${handle}">`
export const txtRecordFor = (code: string) => `${TXT_NAME}=${code}`
export const isOurTxt = (record: string) => record.startsWith(`${TXT_NAME}=`)

const bareHost = (host: string) => host.toLowerCase().replace(/^www\./, "")

/** Reads "https://builtby.co.za/Lerato-Dev?x" as "lerato-dev". */
function pointsAt(link: string, origin: string): string | null {
  let url: URL
  try {
    url = new URL(link.trim())
  } catch {
    return null
  }
  const ours = [SITE_HOST, bareHost(new URL(origin).host)]
  if (!/^https?:$/.test(url.protocol) || !ours.includes(bareHost(url.host)))
    return null
  return url.pathname.replace(/^\/+|\/+$/g, "").toLowerCase()
}

export interface Owner {
  handle: string
  slug: string
}

/** Whether a rel="me" link names this person, or this app's page. */
export function linkProves(
  links: string[],
  origin: string,
  { handle, slug }: Owner
): boolean {
  const right = [handle.toLowerCase(), `apps/${slug.toLowerCase()}`]
  return links.some((link) => right.includes(pointsAt(link, origin) ?? ""))
}

/** A link to someone else's page here, which usually means an old handle. */
export const linksElsewhere = (links: string[], origin: string) =>
  links.some((link) => pointsAt(link, origin))

/** Whether the file has this person's handle, or their address, on a line. */
export function fileProves(
  text: string,
  origin: string,
  handle: string
): boolean {
  const wanted = handle.toLowerCase()
  return text
    .slice(0, 2000)
    .split(/[\r\n,]+/)
    .map((line) => line.trim().replace(/^@/, "").toLowerCase())
    .some((line) => line === wanted || pointsAt(line, origin) === wanted)
}

/** Everything an AI coding tool needs to do it, in one message. */
export function proofPrompt(input: { handle: string; appUrl: string }) {
  const { handle, appUrl } = input
  const file = new URL(`/${PROOF_FILE}`, appUrl).toString()
  return `I'm listing this site on Built By, which needs to see that it's mine.

Add this line inside the <head> of the HTML that the server sends for ${appUrl} (usually index.html, or the root layout). It must be in the HTML itself, not added later by JavaScript:

${proofLine(handle)}

If that isn't possible here, add a file called ${PROOF_FILE} to the folder of public files instead, so that ${file} shows only this:

${handle}

Change nothing else. Then deploy the site, or tell me how to.`
}
