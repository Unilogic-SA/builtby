import { eq } from "drizzle-orm"
import { data, Form, redirect } from "react-router"

import { CompanyForm } from "~/components/company-form"
import { Page, PageHeader, Section } from "~/components/page"
import { SubmitButton } from "~/components/submit-button"
import { companies } from "~/db/client.server"
import { pageMeta } from "~/lib/meta"
import { findCompany, listMembers } from "~/server/companies.server"
import { companySchema, parseForm } from "~/server/forms.server"
import type { FieldErrors } from "~/server/forms.server"
import { deleteImages, saveUpload } from "~/server/media.server"
import { db, requireUser } from "~/server/session.server"

import type { Route } from "./+types/company.edit"

async function requireCompanyAdmin({
  context,
  request,
  params,
}: Route.LoaderArgs | Route.ActionArgs) {
  const user = requireUser(context, request)
  const company = await findCompany(db, params.slug)
  const members = company ? await listMembers(db, company.id) : []
  if (
    !company ||
    !members.some((m) => m.id === user.id && m.role === "admin")
  ) {
    throw data("Not found", { status: 404 })
  }
  return company
}

export async function loader(args: Route.LoaderArgs) {
  return { company: await requireCompanyAdmin(args) }
}

export async function action(args: Route.ActionArgs) {
  const company = await requireCompanyAdmin(args)
  const body = await args.request.formData()
  if (body.get("intent") === "delete") {
    // Apps stay with the people who own them.
    await db.delete(companies).where(eq(companies.id, company.id))
    await deleteImages([company.logoKey])
    return redirect("/companies")
  }
  const refuse = (errors: FieldErrors) => data({ errors }, { status: 400 })
  const form = parseForm(companySchema, body)
  if (!form.ok) return refuse(form.errors)
  const logo = await saveUpload(body.get("logo"), "company")
  if (logo && !logo.ok) return refuse({ logo: logo.message })
  await db
    .update(companies)
    .set({
      ...form.value,
      ...(logo ? { logoKey: logo.key } : {}),
      updatedAt: Date.now(),
    })
    .where(eq(companies.id, company.id))
  if (logo) await deleteImages([company.logoKey])
  return redirect(`/c/${company.slug}`)
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Edit company",
    description: "Edit your company's page.",
    path: "/companies",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function EditCompany({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  return (
    <Page narrow>
      <PageHeader title={`Edit ${loaderData.company.name}`} />
      <CompanyForm company={loaderData.company} errors={actionData?.errors} />
      <Section title="Remove this company">
        <p className="text-sm text-muted-foreground">
          Takes the page down straight away. Apps stay with the people who added
          them.
        </p>
        <Form
          method="post"
          onSubmit={(event) => {
            if (
              !confirm(
                `Remove ${loaderData.company.name}? This can't be undone.`
              )
            )
              event.preventDefault()
          }}
        >
          <SubmitButton intent="delete" variant="destructive">
            Remove company
          </SubmitButton>
        </Form>
      </Section>
    </Page>
  )
}
