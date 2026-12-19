import { toneClass } from "~/components/live-mark"
import { formatDay, plural } from "~/lib/format"
import type { Outcome } from "~/lib/live"
import { cn } from "~/lib/utils"

export interface DayCheck {
  day: string
  outcome: Outcome | null
  status: number | null
  responseMs: number | null
}

const TONE = { up: "live", guarded: "unsure", down: "down" } as const

function describe({ day, outcome, status, responseMs }: DayCheck) {
  if (!outcome) return `${formatDay(day)}: not checked`
  if (outcome === "down")
    return `${formatDay(day)}: ${status ? `error ${status}` : "no answer"}`
  return `${formatDay(day)}: answered in ${responseMs} ms`
}

/**
 * The last 30 daily checks, oldest first. Bars that answered get taller the
 * slower the app was, so a slow patch shows up as a bump.
 */
export function Heartbeat({ days }: { days: DayCheck[] }) {
  const checked = days.filter((d) => d.outcome)
  const up = checked.filter((d) => d.outcome !== "down")
  const average = up.length
    ? Math.round(
        up.reduce((sum, d) => sum + (d.responseMs ?? 0), 0) / up.length
      )
    : null
  const summary =
    checked.length === 0
      ? "No checks yet"
      : `Answered on ${up.length} of ${plural(checked.length, "day")} checked`
  return (
    <figure className="flex flex-col gap-3">
      <div
        className="flex h-10 items-end gap-[3px]"
        role="img"
        aria-label={summary}
      >
        {days.map((day) => {
          const height =
            day.outcome === null
              ? 8
              : day.outcome === "down"
                ? 100
                : Math.min(100, 30 + (day.responseMs ?? 0) / 25)
          return (
            <span
              key={day.day}
              title={describe(day)}
              style={{ height: `${height}%` }}
              className={cn(
                "min-w-0 flex-1",
                day.outcome
                  ? toneClass[TONE[day.outcome]]
                  : "bg-muted-foreground/20"
              )}
            />
          )
        })}
      </div>
      <figcaption className="flex flex-wrap justify-between gap-x-4 text-sm text-muted-foreground">
        <span>{summary}</span>
        {average !== null && <span>{average} ms on average</span>}
      </figcaption>
    </figure>
  )
}
