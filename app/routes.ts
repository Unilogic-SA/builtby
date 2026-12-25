import { index, route } from "@react-router/dev/routes"
import type { RouteConfig } from "@react-router/dev/routes"

// The developer sign-in page exists while developing (and for generating
// types), and is never part of a build.
const isDev =
  process.env.NODE_ENV === "development" || process.argv.includes("typegen")

export default [
  // Feeds
  index("routes/home.tsx"),
  route("week", "routes/week.tsx"),
  route("trending", "routes/trending.tsx"),
  route("directory", "routes/directory.tsx"),
  route("category/:category", "routes/category.tsx"),

  // Apps
  route("apps/new", "routes/app.new.tsx"),
  route("apps/:slug", "routes/app.tsx"),
  route("apps/:slug/edit", "routes/app.edit.tsx"),
  route("apps/:slug/manage", "routes/app.manage.tsx"),
  route("dashboard", "routes/dashboard.tsx"),

  // Companies
  route("companies", "routes/companies.tsx"),
  route("companies/new", "routes/company.new.tsx"),
  route("c/:slug", "routes/company.tsx"),
  route("c/:slug/edit", "routes/company.edit.tsx"),

  // Accounts
  route("signin", "routes/signin.tsx"),
  route("signin/code", "routes/signin.code.tsx"),
  route("signin/password", "routes/signin.password.tsx"),
  route("auth/start", "routes/auth.start.ts"),
  route("auth/callback", "routes/auth.callback.ts"),
  route("auth/signout", "routes/auth.signout.ts"),
  ...(isDev ? [route("auth/dev", "routes/auth.dev.tsx")] : []),
  route("welcome", "routes/welcome.tsx"),
  route("settings", "routes/settings.tsx"),
  route("settings/export", "routes/settings.export.ts"),
  route("unsubscribe", "routes/unsubscribe.tsx"),

  // Small actions
  route("api/handle", "routes/api.handle.ts"),
  route("api/card", "routes/api.card.ts"),
  route("api/vote", "routes/api.vote.ts"),
  route("api/follow", "routes/api.follow.ts"),
  route("report", "routes/report.tsx"),
  route("admin", "routes/admin.tsx"),

  // About the site
  route("about", "routes/about.tsx"),
  route("privacy", "routes/privacy.tsx"),

  // Files
  route("media/*", "routes/media.ts"),
  route("badge/:file", "routes/badge.ts"),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("robots.txt", "routes/robots.ts"),

  // Keep last: everything the site itself doesn't use is a person's page.
  // New top-level paths must also go in RESERVED_HANDLES (app/lib/options.ts).
  route(":handle", "routes/person.tsx"),
] satisfies RouteConfig
