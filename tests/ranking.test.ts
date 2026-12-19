import { describe, expect, it } from "vitest"

import {
  rankByVotes,
  rankTrending,
  trendingScore,
  weeklyWinners,
} from "../app/lib/ranking"

const HOUR = 3_600_000
const now = Date.parse("2026-12-16T10:00:00Z")
const app = (id: string, votes: number, hoursAgo: number) => ({
  id,
  votes,
  launchAt: now - hoursAgo * HOUR,
})

describe("trending", () => {
  it("is votes / (hours since launch + 2) ^ 1.5", () => {
    expect(trendingScore(10, 0)).toBeCloseTo(10 / 2 ** 1.5)
    expect(trendingScore(10, 2)).toBeCloseTo(10 / 8)
    expect(trendingScore(54, 7)).toBeCloseTo(2)
    expect(trendingScore(0, 5)).toBe(0)
  })

  it("lets a fresh launch pass an older one with more votes", () => {
    const ranked = rankTrending([app("old", 60, 72), app("new", 8, 4)], now)
    expect(ranked.map((a) => a.id)).toEqual(["new", "old"])
  })

  it("breaks ties with the newer launch, then the id", () => {
    const ranked = rankTrending(
      [app("b", 0, 5), app("a", 0, 5), app("c", 0, 1)],
      now
    )
    expect(ranked.map((a) => a.id)).toEqual(["c", "a", "b"])
  })

  it("never gives a future launch a negative age", () => {
    const ranked = rankTrending([app("soon", 1, -10)], now)
    expect(ranked).toHaveLength(1)
  })

  it("does not reorder the list it was given", () => {
    const input = [app("a", 1, 50), app("b", 9, 1)]
    rankTrending(input, now)
    expect(input.map((a) => a.id)).toEqual(["a", "b"])
  })
})

describe("this week", () => {
  it("orders by votes, and the later launch wins a tie", () => {
    const ranked = rankByVotes([
      app("early", 5, 40),
      app("late", 5, 3),
      app("top", 9, 60),
    ])
    expect(ranked.map((a) => a.id)).toEqual(["top", "late", "early"])
  })
})

describe("weekly badges", () => {
  it("go to the top three", () => {
    const winners = weeklyWinners([
      app("a", 1, 1),
      app("b", 4, 1),
      app("c", 3, 1),
      app("d", 2, 1),
    ])
    expect(winners.map((w) => [w.place, w.app.id])).toEqual([
      [1, "b"],
      [2, "c"],
      [3, "d"],
    ])
  })

  it("are not given to apps without votes", () => {
    expect(weeklyWinners([app("a", 0, 1), app("b", 1, 1)])).toHaveLength(1)
    expect(weeklyWinners([])).toEqual([])
  })
})
