/** Deletes the local database and images, then starts again. Stop `npm run dev` first. */
import { rmSync } from "node:fs"
import { join } from "node:path"

import { migrate, STATE_DIR } from "./local.ts"

for (const part of ["d1", "r2"]) {
  rmSync(join(STATE_DIR, "v3", part), { recursive: true, force: true })
}
migrate()
await import("./seed.ts")
