/** Title, description and social tags for a page. */
export function pageMeta(page: {
  title: string
  description: string
  path: string
  origin: string
  image?: string | null
  card?: "summary" | "summary_large_image"
  noIndex?: boolean
  /** Facts for search engines, as schema.org data. */
  facts?: Record<string, unknown>
}) {
  const title =
    page.title === "Built By" ? page.title : `${page.title} | Built By`
  const url = page.origin + page.path
  return [
    { title },
    { name: "description", content: page.description },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:site_name", content: "Built By" },
    { property: "og:title", content: page.title },
    { property: "og:description", content: page.description },
    { property: "og:url", content: url },
    { property: "og:type", content: "website" },
    { property: "og:image", content: page.image ?? `${page.origin}/share.png` },
    { name: "twitter:card", content: page.card ?? "summary_large_image" },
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
