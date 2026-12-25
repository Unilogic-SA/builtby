/** Title, description and social tags for a page. */
export function pageMeta(page: {
  title: string
  description: string
  path: string
  origin: string
  image?: string | null
  /** Whether the image is one of our own 1200 × 630 share cards. */
  sized?: boolean
  card?: "summary" | "summary_large_image"
  noIndex?: boolean
  /** Facts for search engines, as schema.org data. */
  facts?: Record<string, unknown>
}) {
  const title =
    page.title === "Built By" ? page.title : `${page.title} | Built By`
  const url = page.origin + page.path
  const image = page.image ?? `${page.origin}/share.png`
  return [
    { title },
    { name: "description", content: page.description },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:site_name", content: "Built By" },
    { property: "og:title", content: page.title },
    { property: "og:description", content: page.description },
    { property: "og:url", content: url },
    { property: "og:type", content: "website" },
    { property: "og:locale", content: "en_ZA" },
    { property: "og:image", content: image },
    { property: "og:image:alt", content: page.title },
    // Knowing the size up front lets apps show the big picture on the first
    // share, before they have downloaded it.
    ...(page.sized || !page.image
      ? [
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
        ]
      : []),
    { name: "twitter:card", content: page.card ?? "summary_large_image" },
    { name: "twitter:image", content: image },
    ...(page.facts
      ? [
          {
            "script:ld+json": {
              "@context": "https://schema.org",
              url,
              ...page.facts,
            },
          },
        ]
      : []),
    ...(page.noIndex ? [{ name: "robots", content: "noindex" }] : []),
  ]
}
