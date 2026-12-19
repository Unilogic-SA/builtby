import { Link } from "react-router"

import { keepStillOnVote } from "~/components/app-list"
import {
  DirectoryFiltersForm,
  DirectoryResults,
  readFilters,
} from "~/components/directory"
import { Page, PageHeader } from "~/components/page"
import { pageMeta } from "~/lib/meta"
import { listDirectory } from "~/server/feed.server"
import { db, getUser } from "~/server/session.server"

import type { Route } from "./+types/directory"

export async function loader({ request, context }: Route.LoaderArgs) {
  const now = Date.now()
  const filters = readFilters(new URL(request.url).searchParams)
  const found = await listDirectory(db, filters, {
    now,
    viewerId: getUser(context)?.id ?? null,
  })
  return { now, filters, ...found }
}

export const shouldRevalidate = keepStillOnVote

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  const { q, province, stage } = loaderData.filters
  return pageMeta({
    title: "Directory",
    description:
      "Find working web apps built by South Africans, by province, category and stage.",
    path: "/directory",
    origin: matches[0].loaderData.origin,
    noIndex: Boolean(q || province || stage),
  })
}

export default function Directory({ loaderData }: Route.ComponentProps) {
  const { filters, now, apps, hasMore } = loaderData
  return (
    <Page>
      <PageHeader title="Directory">
        Every app on Built By, newest first. Looking for a team instead? See{" "}
        <Link to="/companies" className="underline underline-offset-4">
          companies
        </Link>
        .
      </PageHeader>
      <DirectoryFiltersForm filters={filters} />
      <DirectoryResults
        {...{ apps, now, filters, hasMore }}
        basePath="/directory"
      />
    </Page>
  )
}
