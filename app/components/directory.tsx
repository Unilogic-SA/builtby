import { Form, Link } from "react-router"

import { AppList } from "~/components/app-list"
import { SelectField, TextField } from "~/components/fields"
import { LinkButton } from "~/components/link-button"
import { Button } from "~/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty"
import { CATEGORIES, PROVINCES, STAGES } from "~/lib/options"
import type { Category, Stage } from "~/lib/options"
import type { AppCard, DirectoryFilters } from "~/server/feed.server"

const PLACES = { ...PROVINCES, abroad: "Abroad" }

/** Reads filters from the address, ignoring anything we don't know. */
export function readFilters(params: URLSearchParams): DirectoryFilters {
  const known = <T extends string>(
    options: Record<T, string>,
    name: string
  ) => {
    const value = params.get(name) ?? ""
    return Object.hasOwn(options, value) ? (value as T) : undefined
  }
  return {
    province: known(PLACES, "province"),
    category: known<Category>(CATEGORIES, "category"),
    stage: known<Stage>(STAGES, "stage"),
    q: params.get("q")?.trim().slice(0, 60) || undefined,
    page: Math.min(
      Math.max(Math.trunc(Number(params.get("page"))) || 1, 1),
      500
    ),
  }
}

export function DirectoryFiltersForm({
  filters,
}: {
  filters: DirectoryFilters
}) {
  const key = JSON.stringify(filters)
  return (
    <Form key={key} action="/directory" className="flex flex-col gap-6">
      <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-4">
        <TextField
          label="Search"
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder="App, person or tag"
        />
        <SelectField
          label="Province"
          name="province"
          empty="Anywhere"
          options={PLACES}
          defaultValue={filters.province ?? ""}
        />
        <SelectField
          label="Category"
          name="category"
          empty="Any category"
          options={CATEGORIES}
          defaultValue={filters.category ?? ""}
        />
        <SelectField
          label="Stage"
          name="stage"
          empty="Any stage"
          options={STAGES}
          defaultValue={filters.stage ?? ""}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="outline">
          Show apps
        </Button>
        {(filters.q ||
          filters.province ||
          filters.category ||
          filters.stage) && (
          <LinkButton to="/directory" variant="ghost">
            Clear
          </LinkButton>
        )}
      </div>
    </Form>
  )
}

export function DirectoryResults({
  apps,
  now,
  filters,
  hasMore,
  basePath,
}: {
  apps: AppCard[]
  now: number
  filters: DirectoryFilters
  hasMore: boolean
  basePath: string
}) {
  const pageLink = (page: number) => {
    const params = new URLSearchParams()
    for (const [name, value] of Object.entries({ ...filters, page })) {
      if (value && !(name === "page" && value === 1))
        params.set(name, String(value))
    }
    if (basePath !== "/directory") params.delete("category")
    const query = params.toString()
    return query ? `${basePath}?${query}` : basePath
  }
  if (apps.length === 0) {
    return (
      <Empty className="border-y py-16">
        <EmptyHeader>
          <EmptyTitle>No apps match</EmptyTitle>
          <EmptyDescription>
            Try fewer filters, or be the first one here.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <LinkButton to="/apps/new">Add app</LinkButton>
        </EmptyContent>
      </Empty>
    )
  }
  return (
    <div className="flex flex-col gap-6">
      <AppList apps={apps} now={now} />
      {(filters.page > 1 || hasMore) && (
        <nav aria-label="Pages" className="flex justify-between text-sm">
          {filters.page > 1 ? (
            <Link
              to={pageLink(filters.page - 1)}
              className="underline underline-offset-4"
            >
              Newer
            </Link>
          ) : (
            <span />
          )}
          {hasMore && (
            <Link
              to={pageLink(filters.page + 1)}
              className="underline underline-offset-4"
            >
              Older
            </Link>
          )}
        </nav>
      )}
    </div>
  )
}
