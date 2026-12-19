/** Title, description and social tags for a page. */
export function pageMeta(page: {
  title: string
  description: string
  path: string
  origin: string
  image?: string | null
  noIndex?: boolean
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
    ...(page.image ? [{ property: "og:image", content: page.image }] : []),
    {
      name: "twitter:card",
      content: page.image ? "summary_large_image" : "summary",
    },
    ...(page.noIndex ? [{ name: "robots", content: "noindex" }] : []),
  ]
}
