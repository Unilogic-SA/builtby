import { describe, expect, it } from "vitest"

import {
  BURST_THRESHOLD,
  isSuspiciousBurst,
  voteCountsFrom,
  whyVoteRefused,
} from "../app/lib/votes"

const HOUR = 3_600_000
const DAY = 24 * HOUR
const now = Date.parse("2026-12-16T10:00:00Z")

describe("new accounts", () => {
  it("count straight away once the account is three days old", () => {
    expect(voteCountsFrom(now, now - 3 * DAY)).toBe(now)
    expect(voteCountsFrom(now, now - 400 * DAY)).toBe(now)
  })

  it("wait until the account turns three days old", () => {
    expect(voteCountsFrom(now, now)).toBe(now + 3 * DAY)
    expect(voteCountsFrom(now, now - 2 * DAY)).toBe(now + DAY)
    expect(voteCountsFrom(now, now - 3 * DAY + 1)).toBe(now + 1)
  })
})

describe("who may vote", () => {
  const base = {
    voterId: "me",
    ownerId: "maker",
    companyMemberIds: [],
    isLaunched: true,
  }
  it("allows anyone else on a launched app", () => {
    expect(whyVoteRefused(base)).toBeNull()
  })
  it("refuses your own app", () => {
    expect(whyVoteRefused({ ...base, ownerId: "me" })).toBe("own-app")
  })
  it("refuses your company's app", () => {
    expect(whyVoteRefused({ ...base, companyMemberIds: ["x", "me"] })).toBe(
      "own-company"
    )
  })
  it("refuses an app that hasn't launched", () => {
    expect(whyVoteRefused({ ...base, isLaunched: false })).toBe("not-launched")
  })
})

describe("vote bursts", () => {
  const vote = (minutesAgo: number, accountAgeHours: number) => ({
    votedAt: now - minutesAgo * 60_000,
    accountCreatedAt: now - accountAgeHours * HOUR,
  })
  const many = (minutesAgo: number, age: number, n = BURST_THRESHOLD) =>
    Array.from({ length: n }, () => vote(minutesAgo, age))

  it("flags many new accounts within an hour", () => {
    expect(isSuspiciousBurst(many(10, 5), now)).toBe(true)
  })
  it("ignores fewer than the threshold", () => {
    expect(isSuspiciousBurst(many(10, 5, BURST_THRESHOLD - 1), now)).toBe(false)
  })
  it("ignores established accounts", () => {
    expect(isSuspiciousBurst(many(10, 24 * 30, 50), now)).toBe(false)
  })
  it("ignores votes older than an hour", () => {
    expect(isSuspiciousBurst(many(61, 5), now)).toBe(false)
  })
})
