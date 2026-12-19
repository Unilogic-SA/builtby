/**
 * Days and weeks in South African time (SAST). South Africa is UTC+2 all year
 * with no daylight saving, so a fixed offset is exact.
 */

const HOUR = 60 * 60 * 1000
export const DAY = 24 * HOUR
const SAST_OFFSET = 2 * HOUR

/** "2026-12-19" for a moment in time. */
export function sastDay(at: number): string {
  return new Date(at + SAST_OFFSET).toISOString().slice(0, 10)
}

/** Midnight in South Africa at the start of a "YYYY-MM-DD" day. */
export function startOfSastDay(day: string): number {
  return Date.parse(`${day}T00:00:00Z`) - SAST_OFFSET
}

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY)
    .toISOString()
    .slice(0, 10)
}

/** The Monday of the week a moment falls in. */
export function weekStart(at: number): string {
  const day = sastDay(at)
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay() // 0 is Sunday
  return addDays(day, -((weekday + 6) % 7))
}

/** A Monday-to-Sunday week as [from, to), in milliseconds. */
export function weekRange(monday: string): { from: number; to: number } {
  return {
    from: startOfSastDay(monday),
    to: startOfSastDay(addDays(monday, 7)),
  }
}
