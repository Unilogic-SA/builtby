import { ChampionIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Link } from "react-router"

import { formatDay } from "~/lib/format"
import type { Award } from "~/server/feed.server"

const PLACE = { 1: "1st", 2: "2nd", 3: "3rd" } as const

export function AwardBadge({ award }: { award: Award }) {
  return (
    <Link
      to={`/week?of=${award.weekStart}`}
      className="inline-flex items-center gap-2 border px-3 py-1.5 text-sm hover:bg-muted"
    >
      <HugeiconsIcon icon={ChampionIcon} strokeWidth={2} className="size-4" />
      {PLACE[award.place]} in the week of {formatDay(award.weekStart)}
    </Link>
  )
}
