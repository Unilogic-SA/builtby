import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"

import { apps, emailMessages, liveChecks } from "../app/db/client.server"
import { DAY } from "../app/lib/dates"
import { checkHistory, runLiveChecks } from "../app/server/checks.server"
import { NOW, seedApp, testDb } from "./db"

const HOUR = 60 * 60 * 1000
let t: Awaited<ReturnType<typeof testDb>>
beforeEach(async () => {
  await t?.close()
  t = await testDb()
})
afterAll(() => t.close())

const run = (now: number, status: number | null) =>
  runLiveChecks(t.db, {
    now,
    appUrl: "https://builtby.test",
    check: async () => ({ status, ms: 120 }),
  })
const read = async (id: string) =>
  (await t.db.select().from(apps).where(eq(apps.id, id)))[0]!

describe("the daily live check", () => {
  it("stores the status and response time, once a day", async () => {
    const { app } = await seedApp(t.db)
    expect(await run(NOW, 200)).toBe(1)
    expect(await run(NOW + HOUR, 200)).toBe(0)
    expect(await run(NOW + DAY, 200)).toBe(1)
    const rows = await t.db.select().from(liveChecks)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      status: 200,
      responseMs: 120,
      outcome: "up",
    })
    expect(await read(app.id)).toMatchObject({
      lastStatus: 200,
      lastOutcome: "up",
    })
  })

  it("only checks apps that have been proven", async () => {
    await seedApp(t.db, { verifiedAt: null })
    expect(await run(NOW, 200)).toBe(0)
  })

  it("looks again later in the day before believing an app is down", async () => {
    const { app } = await seedApp(t.db)
    await run(NOW, 503)
    expect(await run(NOW + HOUR, 200)).toBe(0)
    expect(await run(NOW + 4 * HOUR, 200)).toBe(1)
    expect(await read(app.id)).toMatchObject({
      downSince: null,
      lastOutcome: "up",
    })
    expect(await t.db.select().from(liveChecks)).toHaveLength(1)
  })

  it("hides an app after 14 days down, emails the builder once, and brings it back", async () => {
    const { app } = await seedApp(t.db)
    for (let day = 0; day < 14; day++) await run(NOW + day * DAY, null)
    expect((await read(app.id)).hiddenAt).toBeNull()

    for (let day = 14; day < 17; day++) await run(NOW + day * DAY, null)
    expect((await read(app.id)).hiddenAt).toBe(NOW + 14 * DAY)
    const mail = await t.db.select().from(emailMessages)
    expect(mail).toHaveLength(1)
    expect(mail[0]).toMatchObject({ kind: "account" })

    await run(NOW + 17 * DAY, 200)
    expect(await read(app.id)).toMatchObject({
      hiddenAt: null,
      downSince: null,
    })
  })

  it("shows days without a check as gaps", async () => {
    const { app } = await seedApp(t.db)
    await run(NOW, 200)
    const history = await checkHistory(t.db, app.id, NOW, 3)
    expect(history).toHaveLength(3)
    expect(history.map((day) => day.outcome)).toEqual([null, null, "up"])
  })
})
