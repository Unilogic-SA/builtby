import { useEffect, useRef } from "react"
import { Form, Link, useSubmit } from "react-router"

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

const FILTERS = ["q", "province", "category", "stage"] as const

/** Choosing from a list applies it straight away. Typing waits for Enter. */
export function DirectoryFiltersForm({
  filters,
}: {
  filters: DirectoryFilters
}) {
  const form = useRef<HTMLFormElement>(null)
  const submit = useSubmit()
  // Going back, or clearing, changes the address first. The form follows.
  useEffect(() => {
    for (const name of FILTERS) {
      const field = form.current?.elements.namedItem(name)
      if (field) (field as HTMLInputElement).value = filters[name] ?? ""
    }
  }, [filters])
  return (
    <Form
      ref={form}
      action="/directory"
      preventScrollReset
      className="flex flex-col gap-6"
      onChange={(event) => {
        if (event.target instanceof HTMLSelectElement)
          void submit(event.currentTarget, { preventScrollReset: true })
      }}
    >
      <div className="flex items-end gap-3">
        <TextField
          label="Search"
          name="q"
          type="search"
          enterKeyHint="search"
          defaultValue={filters.q}
          placeholder="App, person, tag or tool"
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-x-5 gap-y-6 sm:grid-cols-3 [&>:last-child]:col-span-2 sm:[&>:last-child]:col-span-1">
        <SelectField
          label="Province"
          name="province"
          empty="Anywhere"
          options={PLACES}
          defaultValue={filters.province ?? ""}
        />
        <SelectField
          label="Stage"
          name="stage"
          empty="Any stage"
          options={STAGES}
          defaultValue={filters.stage ?? ""}
        />
        <SelectField
          label="Category"
          name="category"
          empty="Any category"
          options={CATEGORIES}
          defaultValue={filters.category ?? ""}
        />
      </div>
      {FILTERS.some((name) => filters[name]) && (
        <Link
          to="/directory"
          preventScrollReset
          className="self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Clear filters
        </Link>
      )}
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
