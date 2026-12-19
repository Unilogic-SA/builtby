import { eq } from "drizzle-orm"

import { apps } from "~/db/client.server"
import { hasLaunched } from "~/server/apps.server"
import { db } from "~/server/session.server"

import type { Route } from "./+types/badge"

/** The badge builders put on their own site. It says "live" only when true. */
export async function loader({ params, request }: Route.LoaderArgs) {
  const slug = params.file.replace(/\.svg$/, "")
  const [app] = await db.select().from(apps).where(eq(apps.slug, slug)).limit(1)
  if (
    !app ||
    app.removedAt ||
    !app.verifiedAt ||
    !hasLaunched(app, Date.now())
  ) {
    return new Response("Not found", { status: 404 })
  }
  const dark = new URL(request.url).searchParams.get("theme") === "dark"
  return new Response(badge(app.lastOutcome !== "down", dark), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'",
      "Access-Control-Allow-Origin": "*",
    },
  })
}

function badge(live: boolean, dark: boolean) {
  const [background, text, quiet, border] = dark
    ? ["#171717", "#fafafa", "#a3a3a3", "#404040"]
    : ["#ffffff", "#171717", "#737373", "#e5e5e5"]
  const status = live ? "Live on" : "Listed on"
  const font = `font-family="Inter,system-ui,-apple-system,Segoe UI,sans-serif"`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="44" viewBox="0 0 176 44" role="img" aria-label="${status} Built By"><rect x=".5" y=".5" width="175" height="43" fill="${background}" stroke="${border}"/><rect x="15" y="15" width="14" height="14" fill="${live ? "#7ccf00" : "none"}" stroke="${live ? "none" : quiet}"/><text x="43" y="18" font-size="10" fill="${quiet}" ${font}>${status}</text><text x="43" y="33" font-size="15" font-weight="700" fill="${text}" ${font}>Built By</text></svg>`
}
