import { existsSync, readFileSync } from "node:fs"
import { parseEnv } from "node:util"

import { bindings, defineConfig, triggers } from "cf/config"

/**
 * Everything the Worker needs on Cloudflare, all within the free plan.
 *
 * Values marked `text` are public and can live in git. Values marked `secret`
 * are set with `cf workers secrets update` and never committed. For local
 * development both kinds are read from `.env` (copy `.env.example`).
 */
export default defineConfig(({ mode }) => {
  const local =
    mode === "development" && existsSync(".env")
      ? parseEnv(readFileSync(".env", "utf8"))
      : {}
  const setting = (name: string, production: string) =>
    bindings.text(local[name] ?? production)
  return {
    worker: {
      name: "builtby",
      entrypoint: "./workers/app.ts",
      compatibilityDate: "2026-11-23",
      observability: { enabled: true },
      env: {
        // This id is a placeholder that only works locally. Put your own
        // database's id here before you deploy (see README).
        DB: bindings.d1({
          name: "builtby",
          id: "00000000-0000-4000-8000-000000000001",
        }),
        MEDIA: bindings.r2({ name: "builtby-media" }),

        // Guards the endpoints that make outbound requests for a user
        // (URL autofill, ownership checks, "check now").
        FETCH_LIMITER: bindings.rateLimit({
          namespace: "1001",
          simple: { limit: 12, period: 60 },
        }),

        APP_URL: setting("APP_URL", "https://builtby.co.za"),
        SUPABASE_URL: setting("SUPABASE_URL", ""),
        SUPABASE_PUBLISHABLE_KEY: setting("SUPABASE_PUBLISHABLE_KEY", ""),
        EMAIL_FROM: setting("EMAIL_FROM", "Built By <hello@builtby.co.za>"),
        EMAIL_DAILY_LIMIT: setting("EMAIL_DAILY_LIMIT", "95"),

        ADMIN_EMAILS: bindings.secret(),
        APP_SECRET: bindings.secret(),
        RESEND_API_KEY: bindings.secret(),
        SUPABASE_SECRET_KEY: bindings.secret(),
      },
      // Times are UTC. South Africa is UTC+2 all year.
      triggers: [
        // Every 15 minutes, taking turns: check a batch of apps, or announce
        // launches and send email. Every app is checked once a day.
        triggers.scheduled({ schedule: "*/15 * * * *" }),
        // 00:05 on Monday in South Africa: award last week's badges.
        triggers.scheduled({ schedule: "5 22 * * SUN" }),
        // 07:00 on Monday in South Africa: queue the weekly email.
        triggers.scheduled({ schedule: "0 5 * * MON" }),
      ],
    },
  }
})
