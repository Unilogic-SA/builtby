/** A real D1 database in memory, with every migration applied. */
import { readdirSync, readFileSync } from "node:fs"
import { Miniflare } from "miniflare"

import { createDb, users, apps } from "../app/db/client.server"
import type { App, User } from "../app/db/client.server"
import { DAY } from "../app/lib/dates"

export async function testDb() {
  const mf = new Miniflare({
    workers: [
      {
        config: {
          name: "test",
          compatibilityDate: "2026-11-23",
          env: { DB: { type: "d1", id: crypto.randomUUID() } },
          manifest: {
            mainModule: "index.mjs",
            modules: {
              "index.mjs": {
                type: "esm",
                contents: "export default { fetch: () => new Response() }",
              },
            },
          },
        },
      },
    ],
  })
  const d1 = (await mf.getD1Database("DB")) as unknown as D1Database
  for (const file of readdirSync("migrations").sort()) {
    for (const statement of splitSql(
      readFileSync(`migrations/${file}`, "utf8")
    )) {
      await d1.prepare(statement).run()
    }
  }
  return { d1, db: createDb(d1), close: () => mf.dispose() }
}

/** Splits a migration into statements, keeping trigger bodies whole. */
export function splitSql(sql: string): string[] {
  const statements: string[] = []
  let current = ""
  for (const line of sql.split("\n")) {
    const code = line.replace(/--.*$/, "")
    if (!code.trim()) continue
    current += `${code}\n`
    const inTrigger = /CREATE TRIGGER/i.test(current)
    const ends = inTrigger ? /^\s*END;\s*$/i : /;\s*$/
    if (ends.test(code)) {
      statements.push(current.trim())
      current = ""
    }
  }
  return statements
}

export const NOW = Date.parse("2026-12-16T10:00:00Z") // a Wednesday

let counter = 0

export function aUser(values: Partial<User> = {}) {
  const n = ++counter
  return {
    id: `user-${n}`,
    email: `person${n}@example.com`,
    handle: `person-${n}`,
    name: `Person ${n}`,
    based: "sa" as const,
    province: "gauteng" as const,
    createdAt: NOW - 30 * DAY,
    updatedAt: NOW,
    ...values,
  }
}

export function anApp(ownerId: string, values: Partial<App> = {}) {
  const n = ++counter
  return {
    id: `app-${n}`,
    slug: `app-${n}`,
    ownerId,
    url: `https://app${n}.example.com/`,
    urlKey: `app${n}.example.com`,
    name: `App ${n}`,
    tagline: "Does one thing well",
    verifyToken: `token-${n}`,
    verifiedAt: NOW - DAY,
    launchAt: NOW - DAY,
    createdAt: NOW - 2 * DAY,
    updatedAt: NOW,
    ...values,
  }
}

export async function seedApp(
  db: ReturnType<typeof createDb>,
  values: Partial<App> = {}
) {
  const owner = aUser()
  await db.insert(users).values(owner)
  const app = anApp(owner.id, values)
  await db.insert(apps).values(app)
  return { owner, app }
}
