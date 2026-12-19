/**
 * HOW BUILT BY RANKS APPS
 *
 * This file is the whole ranking system. Nothing else in the codebase decides
 * the order of a feed, and nothing here can see who paid for anything, because
 * nobody can: there is no paid placement on Built By.
 *
 *   Latest     newest first
 *   This week  most votes first, for apps launched Monday to Sunday
 *   Trending   votes / (hours since launch + 2) ^ 1.5
 *
 * "Votes" always means votes that count. See votes.ts for those rules.
 */

const HOUR = 60 * 60 * 1000

/** Softens the first two hours so one early vote can't win outright. */
export const AGE_OFFSET_HOURS = 2

/** How quickly older launches sink. Higher sinks faster. */
export const GRAVITY = 1.5

/** Launches older than this have scores too close to zero to matter. */
export const TRENDING_WINDOW_DAYS = 30

export interface Rankable {
  id: string
  votes: number
  launchAt: number
}

export function hoursSince(then: number, now: number): number {
  return Math.max(0, (now - then) / HOUR)
}

export function trendingScore(votes: number, hoursSinceLaunch: number): number {
  return votes / (hoursSinceLaunch + AGE_OFFSET_HOURS) ** GRAVITY
}

/** Highest score first. Equal scores: the newer launch goes first. */
export function rankTrending<T extends Rankable>(
  apps: readonly T[],
  now: number
): T[] {
  const score = (app: T) =>
    trendingScore(app.votes, hoursSince(app.launchAt, now))
  return [...apps].sort(
    (a, b) =>
      score(b) - score(a) || b.launchAt - a.launchAt || a.id.localeCompare(b.id)
  )
}

/**
 * Most votes first. Equal votes: the later launch goes first, because it
 * earned the same votes in less time.
 */
export function rankByVotes<T extends Rankable>(apps: readonly T[]): T[] {
  return [...apps].sort(
    (a, b) =>
      b.votes - a.votes || b.launchAt - a.launchAt || a.id.localeCompare(b.id)
  )
}

/** The top three of a week. An app with no votes never wins a badge. */
export function weeklyWinners<T extends Rankable>(
  apps: readonly T[]
): { place: 1 | 2 | 3; app: T }[] {
  return rankByVotes(apps.filter((app) => app.votes > 0))
    .slice(0, 3)
    .map((app, index) => ({ place: (index + 1) as 1 | 2 | 3, app }))
}
