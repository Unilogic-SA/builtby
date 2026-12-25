import { env } from "cloudflare:workers"
import { data, Form, Link, redirect } from "react-router"

import { PasswordField, TextField } from "~/components/fields"
import { LinkButton } from "~/components/link-button"
import { Page, PageHeader } from "~/components/page"
import { GitHubMark, GoogleMark } from "~/components/sign-in-icons"
import { SubmitButton } from "~/components/submit-button"
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import { buttonVariants } from "~/components/ui/button"
import { FieldGroup, FieldSeparator } from "~/components/ui/field"
import {
  authProblemMessage,
  claimedHandle,
  cleanEmail,
  PASSWORD_MIN,
  passwordProblem,
  signInReason,
} from "~/lib/auth"
import type { AuthProblem } from "~/lib/auth"
import { pageMeta } from "~/lib/meta"
import { SITE_HOST } from "~/lib/options"
import { safeNext } from "~/lib/url"
import { cn } from "~/lib/utils"
import { maySignIn } from "~/server/limits.server"
import { getViewer, signInCookie } from "~/server/session.server"
import { finishSignIn } from "~/server/signin.server"
import {
  sendCode,
  signInMethods,
  signInWithPassword,
} from "~/server/supabase.server"
import type { CodeKind } from "~/server/supabase.server"

import type { Route } from "./+types/signin"

const PROBLEMS: Record<string, string> = {
  setup: "Sign-in isn't set up on this copy of Built By yet.",
  cancelled: "Sign-in was cancelled.",
  expired: "That sign-in link expired. Try again.",
  failed: "We couldn't sign you in. Try again.",
  elsewhere:
    "Your email address is confirmed. Sign in with your password to carry on.",
}

type Mode = "signin" | "create" | "reset"
const readMode = (value: string | null): Mode =>
  value === "create" || value === "reset" ? value : "signin"

/** Where to go afterwards. ?claim=thandi means setting up that address. */
function nextFrom(params: URLSearchParams) {
  const claim = params.get("claim")?.trim().toLowerCase()
  return claim && /^[a-z0-9-]{2,30}$/.test(claim)
    ? `/welcome?handle=${claim}`
    : safeNext(params.get("next"))
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams
  const next = nextFrom(params)
  if (getViewer(context)) throw redirect(next)
  const problem = params.get("problem") ?? ""
  return {
    next,
    mode: readMode(params.get("mode")),
    claimed: claimedHandle(next),
    problem: PROBLEMS[problem] ?? null,
    isGoodNews: problem === "elsewhere",
    methods: await signInMethods(),
    showDev: import.meta.env.DEV,
  }
}

export async function action({ request }: Route.ActionArgs) {
  const params = new URL(request.url).searchParams
  const next = nextFrom(params)
  const mode = readMode(params.get("mode"))
  const form = await request.formData()
  const typed = String(form.get("email") ?? "").slice(0, 254)
  const refuse = (
    errors: { email?: string; password?: string; form?: string },
    status = 400
  ) => data({ errors, email: typed }, { status })
  const explain = (problem: AuthProblem) => {
    const message = authProblemMessage[problem]
    if (problem === "weak") return refuse({ password: message })
    if (problem === "email") return refuse({ email: message })
    return refuse({ form: message }, problem === "too-fast" ? 429 : 400)
  }

  const email = cleanEmail(typed)
  const password = String(form.get("password") ?? "")
  if (!email) return refuse({ email: "Enter your email address." })
  if (mode === "signin" && !password)
    return refuse({ password: "Enter your password." })
  if (mode === "create") {
    const problem = passwordProblem(password)
    if (problem) return refuse({ password: problem })
  }
  if (!(await signInMethods()).includes("email")) return explain("off")
  if (!(await maySignIn(request, email))) return explain("too-fast")

  const waitForCode = async (kind: CodeKind, newPassword?: string) => {
    const sent = await sendCode(kind, {
      email,
      password: newPassword,
      redirectTo: `${env.APP_URL}/auth/callback`,
    })
    if (!sent.ok) return explain(sent.problem)
    const after =
      kind === "recovery"
        ? `/signin/password?next=${encodeURIComponent(next)}`
        : next
    return redirect("/signin/code", {
      headers: {
        "Set-Cookie": await signInCookie.serialize({
          verifier: sent.verifier,
          next: after,
          email,
          kind,
        }),
      },
    })
  }

  if (mode === "create") return waitForCode("signup", password)
  if (mode === "reset") return waitForCode("recovery")

  const result = await signInWithPassword(email, password)
  if (result.ok) return finishSignIn(request, result.tokens, next)
  // They signed up but never typed the code, so send another.
  if (result.problem === "unconfirmed") return waitForCode("signup")
  return explain(result.problem)
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Sign in",
    description:
      "Sign in to Built By with GitHub, Google or your email address.",
    path: "/signin",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function SignIn({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { next, mode, claimed, problem, isGoodNews, methods, showDev } =
    loaderData
  const errors = actionData?.errors ?? {}
  const hasEmail = methods.includes("email")
  const hasOthers = methods.includes("github") || methods.includes("google")
  const start = (provider: string) =>
    `/auth/start?provider=${provider}&next=${encodeURIComponent(next)}`
  const to = (other: Mode) => {
    const params = new URLSearchParams()
    if (other !== "signin") params.set("mode", other)
    if (next !== "/") params.set("next", next)
    return { search: params.toString() }
  }
  const quietLink = "text-foreground underline underline-offset-4"
  return (
    <Page narrow className="max-w-md">
      <Heading mode={mode} claimed={claimed} next={next} />
      {problem && !actionData && (
        <Alert variant={isGoodNews ? "default" : "destructive"}>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-8">
        {mode !== "reset" && (hasOthers || showDev) && (
          <div className="flex flex-col gap-3">
            {methods.includes("github") && (
              <a
                href={start("github")}
                className={cn(
                  buttonVariants({ size: "lg", variant: "outline" })
                )}
              >
                <GitHubMark data-icon="inline-start" className="size-4" />
                Continue with GitHub
              </a>
            )}
            {methods.includes("google") && (
              <a
                href={start("google")}
                className={cn(
                  buttonVariants({ size: "lg", variant: "outline" })
                )}
              >
                <GoogleMark data-icon="inline-start" className="size-4" />
                Continue with Google
              </a>
            )}
            {showDev && (
              <LinkButton
                to={`/auth/dev?next=${encodeURIComponent(next)}`}
                variant="outline"
                size="lg"
              >
                Developer sign-in
              </LinkButton>
            )}
          </div>
        )}
        {mode !== "reset" && hasOthers && hasEmail && (
          <FieldSeparator>or</FieldSeparator>
        )}
        {hasEmail && (
          <Form method="post" key={mode} noValidate>
            <FieldGroup className="gap-8 sm:gap-8">
              {errors.form && (
                <Alert variant="destructive">
                  <AlertDescription>{errors.form}</AlertDescription>
                </Alert>
              )}
              <TextField
                label="Email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete={mode === "create" ? "email" : "username"}
                autoCapitalize="none"
                spellCheck={false}
                defaultValue={actionData?.email}
                required
                error={errors.email}
              />
              {mode !== "reset" && (
                <PasswordField
                  label="Password"
                  name="password"
                  autoComplete={
                    mode === "create" ? "new-password" : "current-password"
                  }
                  hint={
                    mode === "create"
                      ? `At least ${PASSWORD_MIN} characters.`
                      : undefined
                  }
                  aside={
                    mode === "signin" && (
                      <Link
                        to={to("reset")}
                        className="text-sm text-muted-foreground hover:text-foreground"
                      >
                        Forgot it?
                      </Link>
                    )
                  }
                  required
                  error={errors.password}
                />
              )}
              <SubmitButton size="lg">
                {mode === "create"
                  ? "Create account"
                  : mode === "reset"
                    ? "Send me a code"
                    : "Sign in"}
              </SubmitButton>
            </FieldGroup>
          </Form>
        )}
        {methods.length === 0 && !showDev && (
          <Alert>
            <AlertTitle>Sign-in opens soon</AlertTitle>
            <AlertDescription>
              We're still setting it up. You can browse everything in the
              meantime.
            </AlertDescription>
          </Alert>
        )}
        {hasEmail && (
          <p className="text-sm text-muted-foreground">
            {mode === "signin" ? (
              <>
                New here?{" "}
                <Link to={to("create")} className={quietLink}>
                  Create an account
                </Link>
              </>
            ) : (
              <>
                {mode === "create" ? "Already have an account? " : ""}
                <Link to={to("signin")} className={quietLink}>
                  {mode === "create" ? "Sign in" : "Back to sign in"}
                </Link>
              </>
            )}
          </p>
        )}
      </div>

      <p className="border-t pt-6 text-sm text-muted-foreground">
        Your email address is never shown. We don't get access to your code or
        anything else in your accounts.
      </p>
    </Page>
  )
}

function Heading({
  mode,
  claimed,
  next,
}: {
  mode: Mode
  claimed: string | null
  next: string
}) {
  if (mode === "reset") {
    return (
      <PageHeader title="Reset your password">
        We'll email you a code, then you can pick a new one.
      </PageHeader>
    )
  }
  if (claimed) {
    return (
      <PageHeader
        title={
          <>
            Secure{" "}
            <span className="inline-block">
              {SITE_HOST}/<wbr />
              <mark className="bg-primary px-1 break-all text-primary-foreground">
                {claimed}
              </mark>
            </span>
          </>
        }
      >
        It's free right now. Create your account and it's yours.
      </PageHeader>
    )
  }
  const reason = signInReason(next)
  if (reason) {
    return (
      <PageHeader
        title={`${mode === "create" ? "Create an account" : "Sign in"} ${reason}`}
      />
    )
  }
  return (
    <PageHeader title={mode === "create" ? "Create your account" : "Sign in"}>
      You only need an account to add an app, vote, follow or comment. Browsing
      is open to everyone.
    </PageHeader>
  )
}
