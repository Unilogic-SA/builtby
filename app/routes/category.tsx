import { data, Link } from "react-router"

import { keepStillOnVote } from "~/components/app-list"
import { DirectoryResults, readFilters } from "~/components/directory"
import { Page, PageHeader } from "~/components/page"
import { pageMeta } from "~/lib/meta"
import { CATEGORIES } from "~/lib/options"
import type { Category } from "~/lib/options"
import { listDirectory } from "~/server/feed.server"
import { db, getUser } from "~/server/session.server"

import type { Route } from "./+types/category"

/** "Finance apps", but "Games" and not "Games apps". */
const heading = (category: Category) =>
  (
    ({
      games: "Games",
      other: "Apps that don't fit a category",
      ai: "AI apps",
      government: "Civic and legal apps",
      hiring: "Jobs and hiring apps",
    }) as Partial<Record<Category, string>>
  )[category] ??
  `${CATEGORIES[category]}${category === "developer" ? "" : " apps"}`

export async function loader({ request, params, context }: Route.LoaderArgs) {
  if (!Object.hasOwn(CATEGORIES, params.category))
    throw data("Not found", { status: 404 })
  const category = params.category as Category
  const now = Date.now()
  const { page } = readFilters(new URL(request.url).searchParams)
  const filters = { category, page }
  const found = await listDirectory(db, filters, {
    now,
    viewerId: getUser(context)?.id ?? null,
  })
  return { now, filters, category, ...found }
}

export const shouldRevalidate = keepStillOnVote

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: "Not found | Built By" }]
  const { category, apps } = loaderData
  return pageMeta({
    title: `${heading(category)} built in South Africa`,
    description: `Working ${CATEGORIES[category].toLowerCase()} apps built by South Africans, checked daily.`,
    path: `/category/${category}`,
    origin: matches[0].loaderData.origin,
    noIndex: apps.length === 0,
  })
}

export default function CategoryPage({ loaderData }: Route.ComponentProps) {
  const { category, filters, now, apps, hasMore } = loaderData
  return (
    <Page>
      <PageHeader title={heading(category)}>
        Built by South Africans, newest first.
      </PageHeader>
      <DirectoryResults
        {...{ apps, now, filters, hasMore }}
        basePath={`/category/${category}`}
      />
      <nav
        aria-label="Other categories"
        className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground"
      >
        {Object.entries(CATEGORIES).map(([key, label]) =>
          key === category ? null : (
            <Link
              key={key}
              to={`/category/${key}`}
              className="hover:text-foreground"
            >
              {label}
            </Link>
          )
        )}
      </nav>
    </Page>
  )
}
