import { Link, redirect } from "react-router"

import { AppList, keepStillOnVote } from "~/components/app-list"
import { EmptyFeed, FeedPage } from "~/components/feed-page"
import { addDays, weekStart } from "~/lib/dates"
import { formatDay } from "~/lib/format"
import { pageMeta } from "~/lib/meta"
import { listWeek } from "~/server/feed.server"
import { db, getUser } from "~/server/session.server"

import type { Route } from "./+types/week"

export async function loader({ request, context }: Route.LoaderArgs) {
  const now = Date.now()
  const thisWeek = weekStart(now)
  const asked = new URL(request.url).searchParams.get("of")
  // Any day works in the address; it opens the week that day is in.
  const day =
    asked && /^\d{4}-\d{2}-\d{2}$/.test(asked)
      ? Date.parse(`${asked}T10:00:00Z`)
      : now
  const monday = Number.isNaN(day) ? thisWeek : weekStart(day)
  if (monday > thisWeek) throw redirect("/week")
  return {
    now,
    monday,
    isThisWeek: monday === thisWeek,
    apps: await listWeek(db, monday, {
      now,
      viewerId: getUser(context)?.id ?? null,
    }),
  }
}

export const shouldRevalidate = keepStillOnVote

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: loaderData.isThisWeek
      ? "This week"
      : `Week of ${formatDay(loaderData.monday)}`,
    description:
      "Web apps South Africans launched this week, with the most upvoted first.",
    path: loaderData.isThisWeek ? "/week" : `/week?of=${loaderData.monday}`,
    origin: matches[0].loaderData.origin,
  })

export default function Week({ loaderData }: Route.ComponentProps) {
  const { apps, monday, isThisWeek, now } = loaderData
  const quiet = "hover:text-foreground"
  return (
    <FeedPage
      note={
        <p className="flex flex-wrap justify-between gap-x-6 gap-y-1">
          <span>
            {formatDay(monday)} to {formatDay(addDays(monday, 6))}. Most votes
            first.
            {isThisWeek && " The top three get a badge on Monday."}
          </span>
          <span className="flex gap-4">
            <Link
              to={`/week?of=${addDays(monday, -7)}`}
              preventScrollReset
              className={quiet}
            >
              Week before
            </Link>
            {!isThisWeek && (
              <Link
                to={`/week?of=${addDays(monday, 7)}`}
                preventScrollReset
                className={quiet}
              >
                Week after
              </Link>
            )}
          </span>
        </p>
      }
    >
      {apps.length === 0 ? (
        <EmptyFeed
          title={
            isThisWeek ? "Nothing yet this week" : "Nothing launched that week"
          }
        >
          {isThisWeek
            ? "Launch now and you're in first place."
            : "Try another week."}
        </EmptyFeed>
      ) : (
        <AppList apps={apps} now={now} ranked />
      )}
    </FeedPage>
  )
}
