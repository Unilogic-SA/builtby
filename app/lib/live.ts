/**
 * THE LIVE RULES
 *
 * Every listed app is requested once a day. What comes back is one of:
 *
 *   up       a normal page (any 2xx, or a 304)
 *   guarded  the server answered but won't show the page to a robot
 *            (401, 403, 405, 429). It is alive, so it doesn't count as down,
 *            but we don't claim it is "live" either.
 *   down     an error, a missing page, or no answer at all
 *
 * After 14 days down the app leaves the feeds and its builder gets an email.
 * One good check brings it straight back.
 */

import { DAY, sastDay } from "./dates.ts"

export const DAYS_DOWN_BEFORE_HIDING = 14

export type Outcome = "up" | "guarded" | "down"

const GUARDED = new Set([401, 403, 405, 429])

export function outcomeFor(status: number | null): Outcome {
  if (status === null) return "down"
  if ((status >= 200 && status < 300) || status === 304) return "up"
  if (GUARDED.has(status)) return "guarded"
  return "down"
}

export interface LiveState {
  downSince: number | null
  hiddenAt: number | null
}

/** Works out an app's state after a check. Pure, so the rules are testable. */
export function applyCheck(
  state: LiveState,
  outcome: Outcome,
  now: number
): LiveState & { justHidden: boolean; justRestored: boolean } {
  if (outcome !== "down") {
    return {
      downSince: null,
      hiddenAt: null,
      justHidden: false,
      justRestored: state.hiddenAt !== null,
    }
  }
  const downSince = state.downSince ?? now
  const shouldHide = now - downSince >= DAYS_DOWN_BEFORE_HIDING * DAY
  return {
    downSince,
    hiddenAt: state.hiddenAt ?? (shouldHide ? now : null),
    justHidden: shouldHide && state.hiddenAt === null,
    justRestored: false,
  }
}

export type LiveTone = "live" | "unsure" | "down"

/** The words shown next to an app, such as "Live, checked today". */
export function describeLive(
  app: { lastOutcome: Outcome | null; lastCheckedAt: number | null },
  now: number
): { tone: LiveTone; label: string } {
  if (!app.lastOutcome || app.lastCheckedAt === null) {
    return { tone: "unsure", label: "Not checked yet" }
  }
  const days = Math.round(
    (Date.parse(sastDay(now)) - Date.parse(sastDay(app.lastCheckedAt))) / DAY
  )
  const when =
    days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`
  if (app.lastOutcome === "up") {
    return { tone: "live", label: `Live, checked ${when}` }
  }
  if (app.lastOutcome === "guarded") {
    return { tone: "unsure", label: `Online behind a wall, checked ${when}` }
  }
  return { tone: "down", label: `Down, checked ${when}` }
}
