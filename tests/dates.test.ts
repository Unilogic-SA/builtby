import { describe, expect, it } from "vitest"

import {
  addDays,
  sastDay,
  startOfSastDay,
  weekRange,
  weekStart,
} from "../app/lib/dates"

const at = (iso: string) => Date.parse(iso)

describe("South African days", () => {
  it("roll over at 22:00 UTC", () => {
    expect(sastDay(at("2026-12-19T21:59:59Z"))).toBe("2026-12-19")
    expect(sastDay(at("2026-12-19T22:00:00Z"))).toBe("2026-12-20")
  })
  it("start at midnight SAST", () => {
    expect(startOfSastDay("2026-12-20")).toBe(at("2026-12-19T22:00:00Z"))
  })
  it("add across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01")
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29")
  })
})

describe("weeks", () => {
  it("run Monday to Sunday", () => {
    expect(weekStart(at("2026-12-14T10:00:00Z"))).toBe("2026-12-14") // Monday
    expect(weekStart(at("2026-12-20T10:00:00Z"))).toBe("2026-12-14") // Sunday
  })
  it("change at Monday midnight in South Africa, not in UTC", () => {
    expect(weekStart(at("2026-12-20T21:59:59Z"))).toBe("2026-12-14")
    expect(weekStart(at("2026-12-20T22:00:00Z"))).toBe("2026-12-21")
  })
  it("are exactly seven days with no gap", () => {
    const { from, to } = weekRange("2026-12-14")
    expect(to - from).toBe(7 * 86_400_000)
    expect(weekRange("2026-12-21").from).toBe(to)
  })
})
