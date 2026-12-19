import { Link } from "react-router"

import { keepStillOnVote, LatestList } from "~/components/app-list"
import { Logo } from "~/components/face"
import { EmptyFeed, FeedPage } from "~/components/feed-page"
import { LinkButton } from "~/components/link-button"
import { Section } from "~/components/page"
import { formatDay, plural } from "~/lib/format"
import { pageMeta } from "~/lib/meta"
import { lastWinners, listLatest } from "~/server/feed.server"
import { db, getUser } from "~/server/session.server"

import type { Route } from "./+types/home"

export async function loader({ request, context }: Route.LoaderArgs) {
  const now = Date.now()
  const before =
    Number(new URL(request.url).searchParams.get("before")) || undefined
  const viewerId = getUser(context)?.id ?? null
  const [latest, winners] = await Promise.all([
    listLatest(db, { now, viewerId, before }),
    before ? [] : lastWinners(db, now),
  ])
  return { now, ...latest, winners, isFirstPage: !before }
}

export const shouldRevalidate = keepStillOnVote

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Built By",
    description:
      "The launch board for working web apps and SaaS built by South Africans. Every app is live, checked daily and verified.",
    path: "/",
    origin: matches[0].loaderData.origin,
  })

export default function Home({ loaderData }: Route.ComponentProps) {
  const { entries, nextBefore, winners, now, isFirstPage } = loaderData
  return (
    <FeedPage>
      {entries.length === 0 ? (
        <EmptyFeed
          title={isFirstPage ? "The board is open" : "That's everything"}
        >
          {isFirstPage
            ? "Be the first to launch something."
            : "You've reached the first launch."}
        </EmptyFeed>
      ) : (
        <LatestList entries={entries} now={now} />
      )}
      {nextBefore && (
        <LinkButton
          to={`/?before=${nextBefore}`}
          variant="outline"
          className="mt-8 self-center"
        >
          Show older
        </LinkButton>
      )}
      {winners.length > 0 && (
        <Section
          title="Last week's winners"
          aside={
            <Link
              to={`/week?of=${winners[0]!.weekStart}`}
              className="hover:text-foreground"
            >
              Week of {formatDay(winners[0]!.weekStart)}
            </Link>
          }
          className="mt-16"
        >
          <ol className="grid gap-6 sm:grid-cols-3">
            {winners.map((app) => (
              <li key={app.slug} className="flex items-center gap-3">
                <Logo name={app.name} imageKey={app.logoKey} />
                <div className="min-w-0 text-sm">
                  <p className="font-heading text-base font-semibold">
                    <span className="text-muted-foreground">{app.place}</span>{" "}
                    <Link to={`/apps/${app.slug}`} className="hover:underline">
                      {app.name}
                    </Link>
                  </p>
                  <p className="text-muted-foreground">
                    <Link
                      to={`/${app.makerHandle}`}
                      className="hover:text-foreground"
                    >
                      {app.makerName}
                    </Link>
                    , {plural(app.votes, "vote")}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Section>
      )}
    </FeedPage>
  )
}
