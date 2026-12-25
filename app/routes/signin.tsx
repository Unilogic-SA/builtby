import { GithubIcon, GoogleIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { redirect } from "react-router"

import { LinkButton } from "~/components/link-button"
import { Page, PageHeader } from "~/components/page"
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import { buttonVariants } from "~/components/ui/button"
import { pageMeta } from "~/lib/meta"
import { safeNext } from "~/lib/url"
import { getViewer } from "~/server/session.server"
import { enabledProviders } from "~/server/supabase.server"

import type { Route } from "./+types/signin"

const PROBLEMS: Record<string, string> = {
  setup: "Sign-in isn't set up on this copy of Built By yet.",
  cancelled: "Sign-in was cancelled.",
  expired: "That sign-in link expired. Try again.",
  failed: "We couldn't sign you in. Try again.",
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams
  const next = safeNext(params.get("next"))
  if (getViewer(context)) throw redirect(next)
  return {
    next,
    problem: PROBLEMS[params.get("problem") ?? ""] ?? null,
    providers: await enabledProviders(),
    showDev: import.meta.env.DEV,
  }
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Sign in",
    description: "Sign in to Built By with GitHub or Google.",
    path: "/signin",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function SignIn({ loaderData }: Route.ComponentProps) {
  const { next, problem, providers, showDev } = loaderData
  const start = (provider: string) =>
    `/auth/start?provider=${provider}&next=${encodeURIComponent(next)}`
  return (
    <Page narrow>
      <PageHeader title="Sign in">
        You only need an account to add an app, vote, follow or comment.
        Browsing is open to everyone.
      </PageHeader>
      {problem && (
        <Alert variant="destructive">
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-3">
        {providers.includes("github") && (
          <a href={start("github")} className={buttonVariants({ size: "lg" })}>
            <HugeiconsIcon
              icon={GithubIcon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            Continue with GitHub
          </a>
        )}
        {providers.includes("google") && (
          <a
            href={start("google")}
            className={buttonVariants({ size: "lg", variant: "outline" })}
          >
            <HugeiconsIcon
              icon={GoogleIcon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            Continue with Google
          </a>
        )}
        {providers.length === 0 && !showDev && (
          <Alert>
            <AlertTitle>Sign-in opens soon</AlertTitle>
            <AlertDescription>
              We're still setting it up. You can browse everything in the
              meantime.
            </AlertDescription>
          </Alert>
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
      <p className="text-sm text-muted-foreground">
        We get your name, email address and profile picture, and nothing else.
        Your email address is never shown.
      </p>
    </Page>
  )
}
