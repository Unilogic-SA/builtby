import { env } from "cloudflare:workers"
import { eq, max } from "drizzle-orm"

import { apps, companies, users } from "~/db/client.server"
import { isListed } from "~/server/feed.server"
import { db } from "~/server/session.server"

/** Pages worth finding: feeds, apps, and people, companies and categories with apps. */
export async function loader() {
  const listed = await db
    .select({
      slug: apps.slug,
      updatedAt: apps.updatedAt,
      category: apps.category,
      handle: users.handle,
    })
    .from(apps)
    .innerJoin(users, eq(users.id, apps.ownerId))
    .where(isListed(Date.now()))
    .limit(15_000)
  const teams = await db
    .select({ slug: companies.slug, updatedAt: max(apps.updatedAt) })
    .from(apps)
    .innerJoin(users, eq(users.id, apps.ownerId))
    .innerJoin(companies, eq(companies.id, apps.companyId))
    .where(isListed(Date.now()))
    .groupBy(companies.slug)
    .limit(5_000)

  const entry = (path: string, at?: number | null) =>
    `<url><loc>${env.APP_URL}${path}</loc>${at ? `<lastmod>${new Date(at).toISOString().slice(0, 10)}</lastmod>` : ""}</url>`
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...[
      "/",
      "/week",
      "/trending",
      "/directory",
      "/companies",
      "/about",
      "/privacy",
    ].map((path) => entry(path)),
    ...[...new Set(listed.map((app) => app.category))].map((c) =>
      entry(`/category/${c}`)
    ),
    ...listed.map((app) => entry(`/apps/${app.slug}`, app.updatedAt)),
    ...[...new Set(listed.map((app) => app.handle))].map((handle) =>
      entry(`/${handle}`)
    ),
    ...teams.map((team) => entry(`/c/${team.slug}`, team.updatedAt)),
    "</urlset>",
  ].join("\n")
  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  })
}
