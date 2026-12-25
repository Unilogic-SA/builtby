import { env } from "cloudflare:workers"
import { data, Form, Link, redirect } from "react-router"

import { TextField } from "~/components/fields"
import { Page, PageHeader } from "~/components/page"
import { useResultToast } from "~/components/saved-alert"
import { SubmitButton } from "~/components/submit-button"
import { FieldGroup } from "~/components/ui/field"
import { authProblemMessage, cleanCode } from "~/lib/auth"
import { pageMeta } from "~/lib/meta"
import { maySignIn } from "~/server/limits.server"
import { readPendingSignIn, signInCookie } from "~/server/session.server"
import { finishSignIn } from "~/server/signin.server"
import { checkCode, sendCode } from "~/server/supabase.server"

import type { Route } from "./+types/signin.code"

async function waitingFor(request: Request) {
  const pending = await readPendingSignIn(request)
  if (!pending?.email || !pending.kind)
    throw redirect("/signin?problem=expired")
  return { ...pending, email: pending.email, kind: pending.kind }
}

export async function loader({ request }: Route.LoaderArgs) {
  const { email, kind } = await waitingFor(request)
  return { email, kind }
}

export async function action({ request }: Route.ActionArgs) {
  const { email, kind, next } = await waitingFor(request)
  const form = await request.formData()
  const refuse = (error: string, status = 400) =>
    data({ ok: false, error, message: undefined }, { status })
  if (!(await maySignIn(request, email)))
    return refuse(authProblemMessage["too-fast"], 429)

  if (form.get("intent") === "resend") {
    const sent = await sendCode(kind, {
      email,
      redirectTo: `${env.APP_URL}/auth/callback`,
    })
    if (!sent.ok) return refuse(authProblemMessage[sent.problem])
    return data(
      { ok: true, error: undefined, message: "We sent another code." },
      {
        headers: {
          "Set-Cookie": await signInCookie.serialize({
            verifier: sent.verifier,
            next,
            email,
            kind,
          }),
        },
      }
    )
  }

  const code = cleanCode(form.get("code"))
  if (!code) return refuse("Enter the code from the email.")
  const result = await checkCode(kind, email, code)
  if (!result.ok) return refuse(authProblemMessage[result.problem])
  return finishSignIn(request, result.tokens, next)
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Check your email",
    description: "Type the code we emailed you.",
    path: "/signin",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function SignInCode({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { email, kind } = loaderData
  useResultToast(actionData)
  return (
    <Page narrow className="max-w-md">
      <PageHeader title="Check your email">
        We sent a code to{" "}
        <span className="font-medium break-all text-foreground">{email}</span>.
        It lasts an hour.
      </PageHeader>
      <Form method="post">
        <FieldGroup className="gap-8 sm:gap-8">
          <TextField
            label="Code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            required
            className="[&_input]:h-14 [&_input]:font-mono [&_input]:text-2xl [&_input]:tracking-[0.3em] md:[&_input]:text-2xl"
            error={actionData?.error}
          />
          <SubmitButton intent="verify" size="lg">
            Continue
          </SubmitButton>
        </FieldGroup>
      </Form>
      <div className="flex flex-col gap-4 border-t pt-6 text-sm text-muted-foreground">
        <p>
          Nothing after a minute? Look in your spam folder.
          {kind === "signup"
            ? " If you already have an account with this address, there's no code: sign in instead."
            : " If there's no account with this address, no email goes out."}
        </p>
        <Form method="post" className="flex flex-wrap items-center gap-4">
          <SubmitButton intent="resend" variant="outline" size="sm">
            Send another code
          </SubmitButton>
          <Link
            to="/signin"
            className="text-foreground underline underline-offset-4"
          >
            Start again
          </Link>
        </Form>
      </div>
    </Page>
  )
}
