import { Link } from "react-router"

import { AppList, keepStillOnVote } from "~/components/app-list"
import { EmptyFeed, FeedPage } from "~/components/feed-page"
import { pageMeta } from "~/lib/meta"
import { listTrending } from "~/server/feed.server"
import { db, getUser } from "~/server/session.server"

import type { Route } from "./+types/trending"

export async function loader({ context }: Route.LoaderArgs) {
  const now = Date.now()
  return {
    now,
    apps: await listTrending(db, {
      now,
      viewerId: getUser(context)?.id ?? null,
    }),
  }
}

export const shouldRevalidate = keepStillOnVote

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Trending",
    description:
      "Web apps built by South Africans that people are voting for right now.",
    path: "/trending",
    origin: matches[0].loaderData.origin,
  })

export default function Trending({ loaderData }: Route.ComponentProps) {
  return (
    <FeedPage
      note={
        <p>
          Votes ÷ (hours since launch + 2)<sup>1.5</sup>. Nothing else, and
          nobody can pay to change it.{" "}
          <Link to="/about#ranking" className="underline underline-offset-4">
            How ranking works
          </Link>
        </p>
      }
    >
      {loaderData.apps.length === 0 ? (
        <EmptyFeed title="Nothing launched this month">
          Launch something and it'll show here.
        </EmptyFeed>
      ) : (
        <AppList apps={loaderData.apps} now={loaderData.now} ranked />
      )}
    </FeedPage>
  )
}
