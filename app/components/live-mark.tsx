import { describeLive } from "~/lib/live"
import type { LiveTone, Outcome } from "~/lib/live"
import { cn } from "~/lib/utils"

export const toneClass: Record<LiveTone, string> = {
  live: "bg-live",
  unsure: "border border-muted-foreground",
  down: "bg-destructive",
}

interface Checked {
  lastOutcome: Outcome | null
  lastCheckedAt: number | null
}

/** The square that shows an app answered today. Also the site's logo. */
export function LiveMark({
  app,
  now,
  withLabel = false,
  className,
}: {
  app: Checked
  now: number
  withLabel?: boolean
  className?: string
}) {
  const { tone, label } = describeLive(app, now)
  return (
    <span
      className={cn("inline-flex items-center gap-2", className)}
      title={label}
    >
      <span
        aria-hidden="true"
        className={cn("size-2 shrink-0", toneClass[tone])}
      />
      <span className={withLabel ? undefined : "sr-only"}>{label}</span>
    </span>
  )
}
