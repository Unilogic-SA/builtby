import { existsSync, readFileSync } from "node:fs"
import { parseEnv } from "node:util"

import { bindings, defineConfig, triggers } from "cf/config"

/** Must match DATABASE_ID in scripts/local.ts. */
const LOCAL_DATABASE_ID = "00000000-0000-4000-8000-000000000001"

/**
 * Everything the Worker needs on Cloudflare, all within the free plan.
 *
 * Values marked `text` are public and can live in git. Values marked `secret`
 * are set with `cf workers secrets update` and never committed. For local
 * development both kinds are read from `.env` (copy `.env.example`).
 */
export default defineConfig(({ mode }) => {
  const local = mode === "development"
  const localSettings =
    local && existsSync(".env") ? parseEnv(readFileSync(".env", "utf8")) : {}
  const setting = (name: string, production: string) =>
    bindings.text(localSettings[name] ?? production)
  return {
    worker: {
      name: "builtby",
      entrypoint: "./workers/app.ts",
      compatibilityDate: "2026-11-23",
      observability: { enabled: true },
      // Run next to the database, in Amsterdam. A page asks it several
      // things in a row, and each trip from South Africa takes about 0.2 s.
      placement: { region: "azure:westeurope" },
      // Keep the free workers.dev address, even once there's a real domain.
      workersDev: true,
      // Previews would share the real database.
      previewUrls: false,
      env: {
        // Not a secret: it only works together with this Cloudflare account.
        // Running your own copy? Put your database's id here (see README).
        DB: bindings.d1({
          name: "builtby",
          id: local
            ? LOCAL_DATABASE_ID
            : "0b11fef6-d345-4343-b5a2-dc4500568fdf",
        }),
        MEDIA: bindings.r2({ name: "builtby-media" }),

        // Guards the endpoints that make outbound requests for a user
        // (URL autofill, ownership checks, "check now").
        FETCH_LIMITER: bindings.rateLimit({
          namespace: "1001",
          simple: { limit: 12, period: 60 },
        }),

        // Slow down password guessing: per email address, and per connection.
        // The second is roomier, because phones on one network can share one.
        SIGNIN_LIMITER: bindings.rateLimit({
          namespace: "1002",
          simple: { limit: 12, period: 60 },
        }),
        SIGNIN_IP_LIMITER: bindings.rateLimit({
          namespace: "1003",
          simple: { limit: 60, period: 60 },
        }),

        // Where people reach the site. Until this is a real domain, search
        // engines are told to stay away (see workers/app.ts).
        APP_URL: setting("APP_URL", "https://builtby.unilogic.workers.dev"),
        SUPABASE_URL: setting(
          "SUPABASE_URL",
          "https://foovogpwhryqucxapkpw.supabase.co"
        ),
        SUPABASE_PUBLISHABLE_KEY: setting(
          "SUPABASE_PUBLISHABLE_KEY",
          "sb_publishable_P3vbQZiuu5TrFs7Y813qOQ_M9BbNjna"
        ),
        EMAIL_FROM: setting("EMAIL_FROM", "Built By <hello@builtby.co.za>"),
        EMAIL_DAILY_LIMIT: setting("EMAIL_DAILY_LIMIT", "95"),

        ADMIN_EMAILS: bindings.secret(),
        APP_SECRET: bindings.secret(),
        RESEND_API_KEY: bindings.secret(),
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
