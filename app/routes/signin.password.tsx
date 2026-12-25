import { data, Form, redirect } from "react-router"

import { PasswordField } from "~/components/fields"
import { Page, PageHeader } from "~/components/page"
import { SubmitButton } from "~/components/submit-button"
import { FieldGroup } from "~/components/ui/field"
import { authProblemMessage, PASSWORD_MIN, passwordProblem } from "~/lib/auth"
import { pageMeta } from "~/lib/meta"
import { safeNext, withNotice } from "~/lib/url"
import { maySignIn } from "~/server/limits.server"
import { getViewer } from "~/server/session.server"
import { setPassword } from "~/server/supabase.server"

import type { Route } from "./+types/signin.password"

/** Picking a new password, after a reset or from Settings. */
export function loader({ context }: Route.LoaderArgs) {
  const viewer = getViewer(context)
  if (!viewer) throw redirect("/signin?mode=reset")
  return { email: viewer.claims.email }
}

export async function action({ request, context }: Route.ActionArgs) {
  const viewer = getViewer(context)
  if (!viewer) throw redirect("/signin?mode=reset")
  const refuse = (error: string) => data({ error }, { status: 400 })
  const password = String((await request.formData()).get("password") ?? "")
  const problem = passwordProblem(password)
  if (problem) return refuse(problem)
  if (!(await maySignIn(request, viewer.claims.email)))
    return refuse(authProblemMessage["too-fast"])
  if (!viewer.accessToken) return refuse(authProblemMessage.off)
  const result = await setPassword(viewer.accessToken, password)
  if (!result.ok) return refuse(authProblemMessage[result.problem])
  const next = safeNext(new URL(request.url).searchParams.get("next"))
  return redirect(
    viewer.user
      ? withNotice(next, "password")
      : `/welcome?next=${encodeURIComponent(next)}`
  )
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Choose a new password",
    description: "Choose a new password for Built By.",
    path: "/signin",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function NewPassword({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  return (
    <Page narrow className="max-w-md">
      <PageHeader title="Choose a new password">
        For signing in with {loaderData.email}.
      </PageHeader>
      <Form method="post">
        {/* So password managers know which account this is for. */}
        <input
          type="text"
          name="username"
          autoComplete="username"
          defaultValue={loaderData.email}
          readOnly
          hidden
        />
        <FieldGroup className="gap-8 sm:gap-8">
          <PasswordField
            label="New password"
            name="password"
            autoComplete="new-password"
            hint={`At least ${PASSWORD_MIN} characters.`}
            autoFocus
            required
            error={actionData?.error}
          />
          <SubmitButton size="lg">Save password</SubmitButton>
        </FieldGroup>
      </Form>
    </Page>
  )
}
