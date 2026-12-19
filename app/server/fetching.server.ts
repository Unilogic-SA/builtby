/**
 * Requests to builders' websites: for autofill, ownership proof and the daily
 * live check. All of them identify themselves, time out, and re-check every
 * redirect so a public address can't bounce the Worker somewhere private.
 */
import { parsePublicUrl } from "~/lib/url"

export const USER_AGENT = "BuiltByBot/1.0 (+https://builtby.co.za/about#bot)"

const MAX_REDIRECTS = 4
const allowLocal = import.meta.env?.DEV ?? false

export interface Visit {
  /** Null when the site didn't answer at all. */
  status: number | null
  ms: number
  finalUrl: string
  response: Response | null
}

export async function visit(
  address: string,
  options: { accept?: string; timeout?: number; fetcher?: typeof fetch } = {}
): Promise<Visit> {
  const fetcher = options.fetcher ?? fetch
  const started = Date.now()
  const signal = AbortSignal.timeout(options.timeout ?? 10_000)
  let current = address
  const failed = (): Visit => ({
    status: null,
    ms: Date.now() - started,
    finalUrl: current,
    response: null,
  })

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const checked = parsePublicUrl(current, { allowLocal })
      if (!checked.ok) return failed()
      const response = await fetcher(checked.url.toString(), {
        redirect: "manual",
        signal,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: options.accept ?? "text/html,application/xhtml+xml,*/*;q=0.8",
          "Accept-Language": "en-ZA,en;q=0.9",
        },
      })
      const location = response.headers.get("Location")
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel()
        current = new URL(location, checked.url).toString()
        continue
      }
      return {
        status: response.status,
        ms: Date.now() - started,
        finalUrl: current,
        response,
      }
    }
  } catch {
    // Timeouts, DNS failures and refused connections all mean "no answer".
  }
  return failed()
}

/** Reads at most `limit` bytes, or null if the body is larger. */
export async function readLimited(
  response: Response,
  limit: number
): Promise<Uint8Array<ArrayBuffer> | null> {
  const declared = Number(response.headers.get("Content-Length") ?? 0)
  if (!response.body) return new Uint8Array()
  if (declared > limit) {
    await response.body.cancel()
    return null
  }
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = response.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}
