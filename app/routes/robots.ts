import { env } from "cloudflare:workers"

export function loader() {
  const body = `User-agent: *
Disallow: /api/
Disallow: /auth/
Disallow: /admin$
Disallow: /settings$
Disallow: /settings/
Disallow: /dashboard$
Disallow: /report?
Disallow: /apps/*/edit
Disallow: /apps/*/manage

Sitemap: ${env.APP_URL}/sitemap.xml
`
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  })
}
