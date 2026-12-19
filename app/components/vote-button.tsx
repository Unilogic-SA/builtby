import { ArrowUp01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useFetcher } from "react-router"

import { useResultToast } from "~/components/saved-alert"
import { Button } from "~/components/ui/button"
import { plural } from "~/lib/format"
import { cn } from "~/lib/utils"
import type { action } from "~/routes/api.vote"

const shape = "h-14 w-12 flex-col gap-0.5 px-0 text-sm tracking-normal"

export function VoteButton({
  app,
  isOwn,
  wide = false,
}: {
  app: { id: string; name: string; votes: number; voted: boolean }
  isOwn: boolean
  /** A normal button with a label, for the app's own page. */
  wide?: boolean
}) {
  const fetcher = useFetcher<typeof action>()
  useResultToast(fetcher.data)

  const known = fetcher.data?.ok ? fetcher.data : app
  const sending = fetcher.formData?.get("up")
  const voted = sending ? sending === "1" : known.voted
  const votes = known.votes + (voted === known.voted ? 0 : voted ? 1 : -1)

  if (isOwn) {
    return (
      <span
        title="You can't vote for your own app"
        className={cn(
          "inline-flex shrink-0 items-center justify-center border font-semibold text-muted-foreground",
          wide ? "h-10 px-6 text-sm" : shape
        )}
      >
        {wide ? plural(votes, "vote") : votes}
        {!wide && <span className="sr-only"> votes</span>}
      </span>
    )
  }
  return (
    <fetcher.Form method="post" action="/api/vote" className="shrink-0">
      <input type="hidden" name="appId" value={app.id} />
      <Button
        type="submit"
        name="up"
        value={voted ? "0" : "1"}
        variant={voted ? "default" : "outline"}
        aria-pressed={voted}
        aria-label={`Upvote ${app.name}. ${plural(votes, "vote")}`}
        className={wide ? undefined : shape}
      >
        <HugeiconsIcon
          icon={ArrowUp01Icon}
          strokeWidth={2}
          data-icon={wide ? "inline-start" : undefined}
        />
        {wide ? `${voted ? "Upvoted" : "Upvote"} ${votes}` : votes}
      </Button>
    </fetcher.Form>
  )
}
