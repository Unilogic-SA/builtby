import { data, redirect } from "react-router"

import { CompanyForm } from "~/components/company-form"
import { Page, PageHeader } from "~/components/page"
import { pageMeta } from "~/lib/meta"
import { createCompany } from "~/server/companies.server"
import { companySchema, parseForm } from "~/server/forms.server"
import type { FieldErrors } from "~/server/forms.server"
import { saveUpload } from "~/server/media.server"
import { db, requireUser } from "~/server/session.server"

import type { Route } from "./+types/company.new"

export function loader({ context, request }: Route.LoaderArgs) {
  requireUser(context, request)
  return null
}

export async function action({ context, request }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const body = await request.formData()
  const refuse = (errors: FieldErrors) => data({ errors }, { status: 400 })
  const form = parseForm(companySchema, body)
  if (!form.ok) return refuse(form.errors)
  const logo = await saveUpload(body.get("logo"), "company")
  if (logo && !logo.ok) return refuse({ logo: logo.message })
  const result = await createCompany(db, {
    userId: user.id,
    now: Date.now(),
    values: { ...form.value, logoKey: logo?.key ?? null },
  })
  return result.ok
    ? redirect(`/c/${result.slug}`)
    : refuse({ name: result.message })
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Add a company",
    description: "Make a page for your team.",
    path: "/companies/new",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function NewCompany({ actionData }: Route.ComponentProps) {
  return (
    <Page narrow>
      <PageHeader title="Add a company">
        People on your team can ask to join, and you can attach your apps to it.
      </PageHeader>
      <CompanyForm errors={actionData?.errors} />
    </Page>
  )
}
