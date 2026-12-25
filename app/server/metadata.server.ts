/**
 * Reads a page's title, description, preview image and "this is me" links.
 * Uses the Workers runtime's streaming HTML parser, which does the work
 * outside JavaScript and so barely touches the CPU limit.
 */
import { visit } from "./fetching.server"

export interface PageInfo {
  status: number | null
  ms: number
  finalUrl: string
  name: string
  description: string
  image: string | null
  icon: string | null
  /**
   * Where the page's rel="me" links go. That's the web's usual way of saying
   * "this site and that profile are the same person".
   */
  me: string[]
}

export async function readPage(address: string): Promise<PageInfo> {
  const { status, ms, finalUrl, response } = await visit(address)
  const meta = new Map<string, string>()
  const me: string[] = []
  let title = ""
  let inTitle = true
  let icon: string | null = null
  let iconRank = 0

  const isHtml = response?.headers.get("Content-Type")?.includes("html")
  if (response && isHtml) {
    const parsed = new HTMLRewriter()
      .on("title", {
        text(chunk) {
          // Only the first <title>: SVGs can contain more of them.
          if (inTitle) title += chunk.text
          if (chunk.lastInTextNode && title.trim()) inTitle = false
        },
      })
      .on("meta", {
        element(el) {
          const name = (
            el.getAttribute("property") ??
            el.getAttribute("name") ??
            ""
          ).toLowerCase()
          const content = el.getAttribute("content")?.trim()
          if (!name || !content) return
          if (!meta.has(name)) meta.set(name, content)
        },
      })
      .on('a[rel~="me" i][href]', {
        element: (el) => void me.push(el.getAttribute("href") ?? ""),
      })
      .on("link[rel][href]", {
        element(el) {
          const rel = el.getAttribute("rel")?.toLowerCase() ?? ""
          if (rel.split(/\s+/).includes("me")) {
            me.push(el.getAttribute("href") ?? "")
            return
          }
          const rank = rel.includes("apple-touch-icon")
            ? 2
            : rel.split(" ").includes("icon")
              ? 1
              : 0
          if (rank > iconRank) {
            iconRank = rank
            icon = el.getAttribute("href")
          }
        },
      })
      .transform(response)
    await drain(parsed, 1024 * 1024)
  } else {
    await response?.body?.cancel()
  }

  const absolute = (value: string | null | undefined) => {
    if (!value) return null
    try {
      return new URL(decode(value), finalUrl).toString()
    } catch {
      return null
    }
  }

  return {
    status,
    ms,
    finalUrl,
    name: cleanName(decode(title), decode(meta.get("og:site_name") ?? "")),
    description: decode(
      meta.get("og:description") ?? meta.get("description") ?? ""
    ).slice(0, 600),
    image: absolute(meta.get("og:image") ?? meta.get("twitter:image")),
    icon: absolute(icon),
    me,
  }
}

async function drain(response: Response, limit: number) {
  const reader = response.body?.getReader()
  if (!reader) return
  let size = 0
  for (;;) {
    const { done, value } = await reader.read().catch(() => ({
      done: true as const,
      value: undefined,
    }))
    if (done) return
    size += value.byteLength
    if (size > limit) return reader.cancel()
  }
}

/** "Kasi Ledger | Invoices for traders" becomes "Kasi Ledger". */
export function cleanName(title: string, siteName: string): string {
  const name =
    siteName.trim() || (title.trim().split(/\s+[|\-–—:·•]\s+|:\s+/)[0] ?? "")
  return name.replace(/\s+/g, " ").trim().slice(0, 60)
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  rsquo: "’",
  lsquo: "‘",
  hellip: "…",
}

/** The streaming parser hands back raw text, so entities are decoded here. */
export function decode(value: string): string {
  return value
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code: string) => {
      if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole
      const point =
        code[1]?.toLowerCase() === "x"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10)
      return point > 0 && point <= 0x10ffff
        ? String.fromCodePoint(point)
        : whole
    })
    .replace(/\s+/g, " ")
    .trim()
}
