import { data, Form, Link, redirect } from "react-router"

import { CheckboxField, TextField } from "~/components/fields"
import { Page, PageHeader } from "~/components/page"
import { PlaceFields } from "~/components/place-fields"
import { SubmitButton } from "~/components/submit-button"
import { FieldGroup } from "~/components/ui/field"
import { pageMeta } from "~/lib/meta"
import { safeNext } from "~/lib/url"
import { parseForm, welcomeSchema } from "~/server/forms.server"
import { saveRemoteImage } from "~/server/media.server"
import { createUser, isHandleFree, suggestHandle } from "~/server/people.server"
import { db, getViewer } from "~/server/session.server"

import type { Route } from "./+types/welcome"

export function loader({ request, context }: Route.LoaderArgs) {
  const viewer = getViewer(context)
  const next = safeNext(new URL(request.url).searchParams.get("next"))
  if (!viewer) throw redirect(`/signin?next=${encodeURIComponent(next)}`)
  if (viewer.user) throw redirect(next)
  return {
    name: viewer.claims.name ?? "",
    handle: suggestHandle(viewer.claims),
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const viewer = getViewer(context)
  if (!viewer) throw redirect("/signin")
  const next = safeNext(new URL(request.url).searchParams.get("next"))
  if (viewer.user) throw redirect(next)

  const form = parseForm(welcomeSchema, await request.formData())
  if (!form.ok) return data({ errors: form.errors }, { status: 400 })
  if (!(await isHandleFree(db, form.value.handle))) {
    return data(
      {
        errors: {
          handle: "Someone already has that one. Try another.",
        } as Record<string, string>,
      },
      { status: 400 }
    )
  }
  const { handle, name, based, province, city, country, notifyWeekly } =
    form.value
  const picture = viewer.claims.avatarUrl
  const avatarKey = picture ? await saveRemoteImage(picture, "avatar") : null
  await createUser(
    db,
    viewer.claims,
    { handle, name, based, province, city, country, notifyWeekly, avatarKey },
    Date.now()
  )
  return redirect(next === "/" ? `/${handle}` : next)
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Set up your page",
    description: "Pick your handle and say where you build from.",
    path: "/welcome",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function Welcome({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const errors: Record<string, string> = actionData?.errors ?? {}
  return (
    <Page narrow>
      <PageHeader title="Set up your page">
        This is your own address on Built By. You can change everything here
        later.
      </PageHeader>
      <Form method="post">
        <FieldGroup>
          <TextField
            label="Handle"
            name="handle"
            hint="Your page will be builtby.co.za/your-handle."
            defaultValue={loaderData.handle}
            autoCapitalize="none"
            autoComplete="username"
            spellCheck={false}
            maxLength={30}
            required
            error={errors.handle}
          />
          <TextField
            label="Name"
            name="name"
            defaultValue={loaderData.name}
            autoComplete="name"
            maxLength={60}
            required
            error={errors.name}
          />
          <PlaceFields errors={errors} />
          <FieldGroup>
            <CheckboxField
              name="southAfrican"
              label="I'm South African, or I build in South Africa"
              error={errors.southAfrican}
            />
            <CheckboxField
              name="terms"
              error={errors.terms}
              label={
                <span>
                  I've read the{" "}
                  <Link
                    to="/privacy"
                    target="_blank"
                    className="underline underline-offset-4"
                  >
                    privacy policy
                  </Link>
                </span>
              }
            />
            <CheckboxField
              name="notifyWeekly"
              label="Email me “Built in SA this week” on Mondays"
              hint="Optional. One click to stop."
            />
          </FieldGroup>
          <SubmitButton size="lg">Create my page</SubmitButton>
        </FieldGroup>
      </Form>
    </Page>
  )
}
