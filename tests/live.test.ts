import { describe, expect, it } from "vitest"

import { applyCheck, describeLive, outcomeFor } from "../app/lib/live"

const DAY = 86_400_000
const now = Date.parse("2026-12-16T10:00:00Z")

describe("what a response means", () => {
  it.each([
    [200, "up"],
    [204, "up"],
    [304, "up"],
    [401, "guarded"],
    [403, "guarded"],
    [429, "guarded"],
    [404, "down"],
    [410, "down"],
    [500, "down"],
    [530, "down"],
    [null, "down"],
  ] as const)("%s is %s", (status, outcome) => {
    expect(outcomeFor(status)).toBe(outcome)
  })
})

describe("14 days down", () => {
  const healthy = { downSince: null, hiddenAt: null }

  it("starts the clock on the first failure", () => {
    expect(applyCheck(healthy, "down", now)).toMatchObject({
      downSince: now,
      hiddenAt: null,
      justHidden: false,
    })
  })
  it("doesn't hide at 13 days", () => {
    const state = { downSince: now - 13 * DAY, hiddenAt: null }
    expect(applyCheck(state, "down", now).hiddenAt).toBeNull()
  })
  it("hides at 14 days and says so once", () => {
    const state = { downSince: now - 14 * DAY, hiddenAt: null }
    const first = applyCheck(state, "down", now)
    expect(first).toMatchObject({ hiddenAt: now, justHidden: true })
    const second = applyCheck(first, "down", now + DAY)
    expect(second).toMatchObject({ hiddenAt: now, justHidden: false })
  })
  it("resets and restores on one good check", () => {
    const state = { downSince: now - 20 * DAY, hiddenAt: now - 6 * DAY }
    expect(applyCheck(state, "up", now)).toEqual({
      downSince: null,
      hiddenAt: null,
      justHidden: false,
      justRestored: true,
    })
  })
  it("treats a guarded page as alive", () => {
    const state = { downSince: now - 13 * DAY, hiddenAt: null }
    expect(applyCheck(state, "guarded", now).downSince).toBeNull()
  })
})

describe("labels", () => {
  it("says Live, checked today", () => {
    expect(
      describeLive({ lastOutcome: "up", lastCheckedAt: now - 1000 }, now)
    ).toEqual({ tone: "live", label: "Live, checked today" })
  })
  it("uses South African days for yesterday", () => {
    const justBeforeMidnight = Date.parse("2026-12-15T21:59:00Z")
    const justAfter = Date.parse("2026-12-15T22:01:00Z")
    expect(
      describeLive(
        { lastOutcome: "up", lastCheckedAt: justBeforeMidnight },
        justAfter
      ).label
    ).toBe("Live, checked yesterday")
  })
  it("never calls a down or unchecked app live", () => {
    expect(
      describeLive({ lastOutcome: "down", lastCheckedAt: now }, now).tone
    ).toBe("down")
    expect(
      describeLive({ lastOutcome: null, lastCheckedAt: null }, now).tone
    ).toBe("unsure")
  })
})
