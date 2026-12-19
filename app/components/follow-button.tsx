import { useFetcher } from "react-router"

import { useResultToast } from "~/components/saved-alert"
import { Button } from "~/components/ui/button"
import type { action } from "~/routes/api.follow"

export function FollowButton({
  type,
  id,
  name,
  following,
  size,
}: {
  type: "user" | "app"
  id: string
  name: string
  following: boolean
  size?: "sm" | "default"
}) {
  const fetcher = useFetcher<typeof action>()
  useResultToast(fetcher.data)
  const sending = fetcher.formData?.get("on")
  const on = sending ? sending === "1" : following
  return (
    <fetcher.Form method="post" action="/api/follow">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        name="on"
        value={on ? "0" : "1"}
        variant="outline"
        size={size}
        aria-pressed={on}
        aria-label={`Follow ${name}`}
      >
        {on ? "Following" : "Follow"}
      </Button>
    </fetcher.Form>
  )
}
