import { env } from "cloudflare:workers"
import { data, Form } from "react-router"

import { SelectField, TextareaField } from "~/components/fields"
import { LinkButton } from "~/components/link-button"
import { Page, PageHeader } from "~/components/page"
import { SubmitButton } from "~/components/submit-button"
import { FieldGroup } from "~/components/ui/field"
import { REPORT_REASONS } from "~/lib/options"
import { safeNext } from "~/lib/url"
import { parseForm, reportSchema } from "~/server/forms.server"
import { addReport } from "~/server/reports.server"
import { db, requireUser } from "~/server/session.server"

import type { Route } from "./+types/report"

const WHAT: Record<string, string> = {
  app: "this app",
  user: "this page",
  comment: "this comment",
  update: "this update",
  company: "this company",
}

export function loader({ request, context }: Route.LoaderArgs) {
  requireUser(context, request)
  const params = new URL(request.url).searchParams
  const type = params.get("type") ?? ""
  const id = params.get("id") ?? ""
  if (!Object.hasOwn(WHAT, type) || !id)
    throw data("Not found", { status: 404 })
  return { type, id, what: WHAT[type]!, path: safeNext(params.get("path")) }
}

export async function action({ request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const form = parseForm(reportSchema, await request.formData())
  if (!form.ok)
    return data({ done: false, errors: form.errors }, { status: 400 })
  await addReport(db, {
    ...form.value,
    targetPath: safeNext(form.value.targetPath),
    reporterId: user.id,
    now: Date.now(),
    appUrl: env.APP_URL,
  })
  return { done: true, errors: {} as Record<string, string> }
}

export const meta = () => [
  { title: "Report | Built By" },
  { name: "robots", content: "noindex" },
]

export default function Report({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { type, id, what, path } = loaderData
  if (actionData?.done) {
    return (
      <Page narrow>
        <PageHeader title="Thanks">
          A person will look at it. We don't tell them who reported it.
        </PageHeader>
        <LinkButton to={path} variant="outline" className="self-start">
          Go back
        </LinkButton>
      </Page>
    )
  }
  return (
    <Page narrow>
      <PageHeader title={`Report ${what}`}>
        Tell us what's wrong. Only the admins see this.
      </PageHeader>
      <Form method="post">
        <input type="hidden" name="targetType" value={type} />
        <input type="hidden" name="targetId" value={id} />
        <input type="hidden" name="targetPath" value={path} />
        <FieldGroup>
          <SelectField
            label="Reason"
            name="reason"
            empty="Choose one"
            options={REPORT_REASONS}
            required
            error={actionData?.errors.reason}
          />
          <TextareaField
            label="Details"
            name="details"
            hint="Optional, but it helps."
            maxLength={600}
            error={actionData?.errors.details}
          />
          <SubmitButton>Send report</SubmitButton>
        </FieldGroup>
      </Form>
    </Page>
  )
}
