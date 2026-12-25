import { desc, eq } from "drizzle-orm"
import { Link } from "react-router"

import { Logo } from "~/components/face"
import { LinkButton } from "~/components/link-button"
import { LiveMark } from "~/components/live-mark"
import { Page, PageHeader } from "~/components/page"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty"
import { apps } from "~/db/client.server"
import { formatDate } from "~/lib/format"
import { pageMeta } from "~/lib/meta"
import { displayHost } from "~/lib/url"
import { hasLaunched } from "~/server/apps.server"
import { db, requireUser } from "~/server/session.server"

import type { Route } from "./+types/dashboard"

export async function loader({ context, request }: Route.LoaderArgs) {
  const user = requireUser(context, request)
  const now = Date.now()
  const mine = await db
    .select()
    .from(apps)
    .where(eq(apps.ownerId, user.id))
    .orderBy(desc(apps.createdAt))
  return {
    now,
    apps: mine.map((app) => ({
      slug: app.slug,
      name: app.name,
      url: app.url,
      logoKey: app.logoKey,
      lastOutcome: app.lastOutcome,
      lastCheckedAt: app.lastCheckedAt,
      status: status(app, now),
    })),
  }
}

function status(app: typeof apps.$inferSelect, now: number) {
  if (app.removedAt) return "Taken down by an admin"
  if (app.hiddenAt) return "Hidden, down for 14 days"
  if (!app.verifiedAt) return "Needs proof that it's yours"
  if (hasLaunched(app, now) && app.launchAt)
    return `Launched ${formatDate(app.launchAt)}`
  return app.launchAt
    ? `Launches ${formatDate(app.launchAt)}`
    : "Needs a launch day"
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Your apps",
    description: "The apps you've added to Built By.",
    path: "/dashboard",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function Dashboard({ loaderData }: Route.ComponentProps) {
  return (
    <Page>
      <PageHeader
        title="Your apps"
        actions={
          <LinkButton to="/companies/new" variant="outline" size="sm">
            Add a company
          </LinkButton>
        }
      />
      {loaderData.apps.length === 0 ? (
        <Empty className="border-y py-16">
          <EmptyHeader>
            <EmptyTitle>No apps yet</EmptyTitle>
            <EmptyDescription>
              Paste an address and we'll fill in most of it.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <LinkButton to="/apps/new">Add app</LinkButton>
          </EmptyContent>
        </Empty>
      ) : (
        <ul className="flex flex-col divide-y border-y">
          {loaderData.apps.map((app) => (
            <li key={app.slug} className="flex items-center gap-4 py-4">
              <Logo name={app.name} imageKey={app.logoKey} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2.5 font-heading text-lg font-semibold">
                  <Link
                    to={`/apps/${app.slug}/manage`}
                    className="truncate hover:underline"
                  >
                    {app.name}
                  </Link>
                  {app.lastOutcome && (
                    <LiveMark app={app} now={loaderData.now} />
                  )}
                </p>
                <p className="text-sm text-pretty">{app.status}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {displayHost(app.url)}
                </p>
              </div>
              <LinkButton
                to={`/apps/${app.slug}/manage`}
                variant="outline"
                size="sm"
              >
                Manage
              </LinkButton>
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
