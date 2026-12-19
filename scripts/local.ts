/** Runs Cloudflare's CLI against the local database and image store. */
import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import { resolve } from "node:path"

if (existsSync(".env")) process.loadEnvFile(".env")

/** Must match `persistState` in vite.config.ts. */
export const STATE_DIR = resolve(
  process.env.LOCAL_STATE_DIR || ".cloudflare/state"
)
export const DATABASE_ID = "00000000-0000-4000-8000-000000000001"
export const BUCKET = "builtby-media"

/** Calls cf directly, so long SQL doesn't hit the shell's length limit. */
export function cf(...args: string[]) {
  const result = spawnSync(
    process.execPath,
    ["node_modules/cf/bin/cf", ...args, "--local", "--persist-to", STATE_DIR],
    { encoding: "utf8", env: { ...process.env, CF_SEND_TELEMETRY: "false" } }
  )
  if (result.status !== 0) {
    console.error(result.stdout, result.stderr)
    throw new Error(`cf ${args.slice(0, 3).join(" ")} failed`)
  }
  return result.stdout
}

export const migrate = () => cf("d1", "migrations", "apply", DATABASE_ID)

/** Windows allows about 32,000 characters in one command. */
export function runSql(statements: string[]) {
  let chunk = ""
  const flush = () => {
    if (chunk) cf("d1", "raw", DATABASE_ID, "--sql", chunk)
    chunk = ""
  }
  for (const statement of statements) {
    if (chunk.length + statement.length > 24_000) flush()
    chunk += `${statement};\n`
  }
  flush()
}
