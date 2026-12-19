/** First run: makes .env, creates the local database and fills it. */
import { copyFileSync, existsSync } from "node:fs"

if (!existsSync(".env")) {
  copyFileSync(".env.example", ".env")
  console.log("Made .env from .env.example.")
}
const { migrate } = await import("./local.ts")
migrate()
console.log("Local database is up to date.")
await import("./seed.ts")
console.log("\nReady. Start the site with: npm run dev")
