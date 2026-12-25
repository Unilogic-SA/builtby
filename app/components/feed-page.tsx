import { NavLink } from "react-router"

import { useViewer } from "~/components/app-list"
import { ClaimHandle } from "~/components/handle-field"
import { LinkButton } from "~/components/link-button"
import { Page, PageHeader } from "~/components/page"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty"
import { cn } from "~/lib/utils"

const TABS = [
  { to: "/", label: "Latest" },
  { to: "/week", label: "This week" },
  { to: "/trending", label: "Trending" },
]

/** The front page and its tabs. Tabs are links, so each has its own address. */
export function FeedPage({
  children,
  note,
}: {
  children: React.ReactNode
  note?: React.ReactNode
}) {
  const viewer = useViewer()
  return (
    <Page>
      <div className="flex flex-col gap-8">
        <PageHeader title="Working web apps, built by South Africans">
          Every app here is live, checked daily, and proven to belong to the
          person who made it.
        </PageHeader>
        {!viewer && <ClaimHandle />}
      </div>
      <div className="flex flex-col">
        <nav aria-label="Feeds" className="flex gap-6">
          {TABS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end
              prefetch="intent"
              preventScrollReset
              className={({ isActive }) =>
                cn(
                  "-mb-px border-b-2 border-transparent py-3 font-medium text-muted-foreground transition-colors hover:text-foreground",
                  isActive && "border-foreground text-foreground"
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        {children}
        {note && (
          <div className="pt-4 text-sm text-muted-foreground">{note}</div>
        )}
      </div>
    </Page>
  )
}

export function EmptyFeed({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <Empty className="border-y py-16">
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <LinkButton to="/apps/new">Add app</LinkButton>
      </EmptyContent>
    </Empty>
  )
}
