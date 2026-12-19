import { getTableConfig, SQLiteTable } from "drizzle-orm/sqlite-core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import * as schema from "../app/db/schema"
import { testDb } from "./db"

let t: Awaited<ReturnType<typeof testDb>>
beforeAll(async () => {
  t = await testDb()
})
afterAll(() => t.close())

const tables = Object.values(schema).filter((v) => v instanceof SQLiteTable)

describe("typed schema matches the migrations", () => {
  it("describes every table", async () => {
    const { results } = await t.d1
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite%'"
      )
      .all<{ name: string }>()
    expect(tables.map((x) => getTableConfig(x).name).sort()).toEqual(
      results.map((r) => r.name).sort()
    )
  })

  it.each(tables.map((table) => [getTableConfig(table).name, table]))(
    "has the same columns in %s",
    async (name, table) => {
      const { results } = await t.d1
        .prepare(`SELECT name, "notnull" AS required FROM pragma_table_info(?)`)
        .bind(name)
        .all<{ name: string; required: number }>()
      const actual = Object.fromEntries(
        results.map((c) => [c.name, Boolean(c.required)])
      )
      const typed = Object.fromEntries(
        getTableConfig(table as SQLiteTable).columns.map((c) => [
          c.name,
          // SQLite reports a TEXT PRIMARY KEY as nullable; the app never is.
          c.primary ? (actual[c.name] ?? true) : c.notNull,
        ])
      )
      expect(typed).toEqual(actual)
    }
  )
})
