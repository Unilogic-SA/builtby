import { and, desc, eq, isNull, sql } from "drizzle-orm"
import { Link } from "react-router"

import { Logo } from "~/components/face"
import { LinkButton } from "~/components/link-button"
import { Page, PageHeader } from "~/components/page"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty"
import { apps, companies, users } from "~/db/client.server"
import { plural } from "~/lib/format"
import { pageMeta } from "~/lib/meta"
import { PROVINCES } from "~/lib/options"
import { isListed } from "~/server/feed.server"
import { db } from "~/server/session.server"

import type { Route } from "./+types/companies"

export async function loader() {
  const now = Date.now()
  const appCount = sql<number>`count(${apps.id})`
  return {
    companies: await db
      .select({
        slug: companies.slug,
        name: companies.name,
        logoKey: companies.logoKey,
        province: companies.province,
        city: companies.city,
        apps: appCount,
      })
      .from(companies)
      .innerJoin(apps, eq(apps.companyId, companies.id))
      .innerJoin(users, eq(users.id, apps.ownerId))
      .where(and(isNull(companies.removedAt), isListed(now)))
      .groupBy(companies.id)
      .orderBy(desc(sql`max(${apps.launchAt})`))
      .limit(200),
  }
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Companies",
    description: "South African teams with working web apps on Built By.",
    path: "/companies",
    origin: matches[0].loaderData.origin,
  })

export default function Companies({ loaderData }: Route.ComponentProps) {
  return (
    <Page>
      <PageHeader
        title="Companies"
        actions={
          <LinkButton to="/companies/new" variant="outline" size="sm">
            Add a company
          </LinkButton>
        }
      >
        Teams with at least one app on Built By, most recent launch first.
      </PageHeader>
      {loaderData.companies.length === 0 ? (
        <Empty className="border-y py-16">
          <EmptyHeader>
            <EmptyTitle>No companies yet</EmptyTitle>
            <EmptyDescription>
              Add yours, then attach an app to it.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col divide-y border-y">
          {loaderData.companies.map((company) => (
            <li key={company.slug} className="flex items-center gap-4 py-4">
              <Logo name={company.name} imageKey={company.logoKey} />
              <div className="min-w-0">
                <p className="font-heading text-lg font-semibold">
                  <Link to={`/c/${company.slug}`} className="hover:underline">
                    {company.name}
                  </Link>
                </p>
                <p className="text-sm text-muted-foreground">
                  {[
                    company.city,
                    company.province && PROVINCES[company.province],
                    plural(company.apps, "app"),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
