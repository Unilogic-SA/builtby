import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  adminAlerts,
  awards,
  companies,
  companyMembers,
  emailMessages,
  users,
  votes,
} from "../app/db/client.server"
import type { User } from "../app/db/client.server"
import { DAY } from "../app/lib/dates"
import { rankByVotes } from "../app/lib/ranking"
import { listTrending, listWeek, voteState } from "../app/server/feed.server"
import { awardWeek } from "../app/server/jobs.server"
import { setVote, voidUncountedVotes } from "../app/server/votes.server"
import { aUser, NOW, seedApp, testDb } from "./db"

const HOUR = 60 * 60 * 1000
const appUrl = "https://builtby.test"
let t: Awaited<ReturnType<typeof testDb>>
beforeAll(async () => void (t = await testDb()))
afterAll(() => t.close())

async function person(values: Partial<User> = {}) {
  const [row] = await t.db.insert(users).values(aUser(values)).returning()
  return row!
}
const vote = (appId: string, voter: User, up = true, now = NOW) =>
  setVote(t.db, { appId, voter, up, now, appUrl })
const count = async (appId: string, now = NOW) =>
  (await voteState(t.db, appId, { now, viewerId: null })).votes

describe("voting", () => {
  it("counts one vote per person, however often they press", async () => {
    const { app } = await seedApp(t.db)
    const voter = await person()
    await vote(app.id, voter)
    expect(await vote(app.id, voter)).toMatchObject({ ok: true, votes: 1 })
  })

  it("lets people take a vote back", async () => {
    const { app } = await seedApp(t.db)
    const voter = await person()
    await vote(app.id, voter)
    expect(await vote(app.id, voter, false)).toMatchObject({
      voted: false,
      votes: 0,
    })
  })

  it("refuses a maker's vote for their own app", async () => {
    const { app, owner } = await seedApp(t.db)
    const maker = { ...(await person()), id: owner.id }
    expect(await vote(app.id, maker)).toMatchObject({ ok: false })
    expect(await count(app.id)).toBe(0)
  })

  it("refuses a colleague's vote for their company's app", async () => {
    const { owner } = await seedApp(t.db)
    await t.db.insert(companies).values({
      id: "co",
      slug: "co",
      name: "Co",
      createdAt: NOW,
      updatedAt: NOW,
    })
    const colleague = await person()
    await t.db.insert(companyMembers).values([
      {
        companyId: "co",
        userId: owner.id,
        role: "admin",
        status: "active",
        createdAt: NOW,
      },
      {
        companyId: "co",
        userId: colleague.id,
        role: "member",
        status: "active",
        createdAt: NOW,
      },
    ])
    const { app } = await seedApp(t.db, { companyId: "co" })
    expect(await vote(app.id, colleague)).toMatchObject({ ok: false })
  })

  it("refuses votes before launch, while hidden, and after removal", async () => {
    const voter = await person()
    for (const state of [
      { launchAt: NOW + DAY },
      { verifiedAt: null },
      { hiddenAt: NOW },
      { removedAt: NOW },
    ]) {
      const { app } = await seedApp(t.db, state)
      expect(await vote(app.id, voter)).toMatchObject({ ok: false })
    }
  })

  it("saves a new account's vote, and counts it at three days old", async () => {
    const { app } = await seedApp(t.db)
    const voter = await person({ createdAt: NOW - DAY })
    expect(await vote(app.id, voter)).toMatchObject({ ok: true, votes: 0 })
    expect(await count(app.id, NOW + 2 * DAY - 1)).toBe(0)
    expect(await count(app.id, NOW + 2 * DAY)).toBe(1)
  })

  it("alerts admins once when many new accounts vote within an hour", async () => {
    const { app } = await seedApp(t.db)
    for (let i = 0; i < 12; i++) {
      await vote(app.id, await person({ createdAt: NOW - HOUR }), true, NOW + i)
    }
    const alerts = await t.db
      .select()
      .from(adminAlerts)
      .where(eq(adminAlerts.appId, app.id))
    expect(alerts).toHaveLength(1)
    const mail = await t.db
      .select()
      .from(emailMessages)
      .where(eq(emailMessages.id, alerts[0]!.dedupeKey))
    expect(mail).toHaveLength(1)

    await voidUncountedVotes(t.db, app.id, NOW + HOUR)
    expect(await count(app.id, NOW + 9 * DAY)).toBe(0)
  })

  it("stays quiet when established accounts vote in a rush", async () => {
    const { app } = await seedApp(t.db)
    for (let i = 0; i < 12; i++) await vote(app.id, await person())
    const alerts = await t.db
      .select()
      .from(adminAlerts)
      .where(eq(adminAlerts.appId, app.id))
    expect(alerts).toHaveLength(0)
  })
})

describe("ranking from the database", () => {
  let fresh: Awaited<ReturnType<typeof testDb>>
  beforeAll(async () => void (fresh = await testDb()))
  afterAll(() => fresh.close())

  async function appWith(votesWanted: number, launchAt: number, extra = {}) {
    const { app } = await seedApp(fresh.db, { launchAt, ...extra })
    for (let i = 0; i < votesWanted; i++) {
      const voter = aUser()
      await fresh.db.insert(users).values(voter)
      await fresh.db.insert(votes).values({
        appId: app.id,
        userId: voter.id,
        createdAt: launchAt + i,
        countsFrom: launchAt + i,
      })
    }
    return app
  }

  it("trends by votes / (hours + 2) ^ 1.5, and leaves out what isn't listed", async () => {
    const old = await appWith(6, NOW - 2 * DAY) // 6 / 50^1.5 = 0.017
    const recent = await appWith(2, NOW - 2 * HOUR) // 2 / 4^1.5 = 0.25
    await appWith(3, NOW - HOUR, { hiddenAt: NOW })
    await appWith(3, NOW + HOUR)
    const ids = (
      await listTrending(fresh.db, { now: NOW, viewerId: null })
    ).map((card) => card.id)
    expect(ids).toEqual([recent.id, old.id])
  })

  it("gives last week's top three their badges, once", async () => {
    // NOW is Wednesday 16 December 2026. Last week began on Monday the 7th.
    const lastWeek = Date.parse("2026-12-08T08:00:00Z")
    const fourth = await appWith(1, lastWeek)
    const first = await appWith(5, lastWeek + HOUR)
    const second = await appWith(3, lastWeek + 2 * HOUR)
    // Same votes as fourth in less time, so it wins the tie.
    const third = await appWith(1, lastWeek + 3 * HOUR)
    const week = rankByVotes(
      await listWeek(fresh.db, "2026-12-07", { now: NOW, viewerId: null })
    )
    expect(week.map((card) => card.id)).toEqual([
      first.id,
      second.id,
      third.id,
      fourth.id,
    ])

    await awardWeek(fresh.db, NOW, appUrl)
    await awardWeek(fresh.db, NOW, appUrl)
    const rows = await fresh.db
      .select({
        place: awards.place,
        appId: awards.appId,
        week: awards.weekStart,
      })
      .from(awards)
      .orderBy(awards.place)
    expect(rows).toEqual([
      { place: 1, appId: first.id, week: "2026-12-07" },
      { place: 2, appId: second.id, week: "2026-12-07" },
      { place: 3, appId: third.id, week: "2026-12-07" },
    ])
  })
})
