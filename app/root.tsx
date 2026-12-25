import { env } from "cloudflare:workers"
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from "react-router"

import { NavProgress } from "~/components/nav-progress"
import { Notices } from "~/components/notices"
import { LinkButton } from "~/components/link-button"
import { SiteFooter } from "~/components/site-footer"
import { SiteHeader } from "~/components/site-header"
import { themeScript } from "~/components/theme"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty"
import { Toaster } from "~/components/ui/toast"
import { SITE_HOST } from "~/lib/options"
import { getViewer, sessionMiddleware } from "~/server/session.server"

import type { Route } from "./+types/root"
import "./app.css"
import interFont from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url"
import ralewayFont from "@fontsource-variable/raleway/files/raleway-latin-wght-normal.woff2?url"

export const middleware = [sessionMiddleware]

export function loader({ context }: Route.LoaderArgs) {
  const viewer = getViewer(context)
  return {
    origin: env.APP_URL,
    viewer: viewer && {
      id: viewer.user?.id ?? null,
      handle: viewer.user?.handle ?? null,
      name: viewer.user?.name ?? viewer.claims.name ?? "You",
      avatarKey: viewer.user?.avatarKey ?? null,
      isAdmin: viewer.isAdmin,
    },
  }
}

export const links = () => [
  // Asked for early, so text doesn't change shape while the page loads.
  ...[ralewayFont, interFont].map((href) => ({
    rel: "preload",
    href,
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous" as const,
  })),
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
  { rel: "manifest", href: "/site.webmanifest" },
]

export function Layout({ children }: { children: React.ReactNode }) {
  const data = useRouteLoaderData<typeof loader>("root")
  return (
    <html lang="en-ZA" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          name="theme-color"
          content="#ffffff"
          media="(prefers-color-scheme: light)"
        />
        <meta
          name="theme-color"
          content="#0a0a0a"
          media="(prefers-color-scheme: dark)"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <Meta />
        <Links />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-background focus:p-3"
        >
          Skip to content
        </a>
        <Toaster>
          <div className="flex min-h-svh flex-col">
            <SiteHeader viewer={data?.viewer ?? null} />
            <main id="main">{children}</main>
            <SiteFooter />
          </div>
        </Toaster>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  return (
    <>
      <NavProgress />
      <Notices />
      <Outlet />
    </>
  )
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "Something went wrong"
  let detail = "That's on us, not you. Try again in a moment."
  let freeHandle: string | null = null
  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      title = "Nothing here"
      detail = "This page doesn't exist, or it has been taken down."
      freeHandle =
        (error.data as { freeHandle?: string } | null)?.freeHandle ?? null
      if (freeHandle) {
        title = `${SITE_HOST}/${freeHandle} is free`
        detail = "Nobody has claimed this address yet. It could be yours."
      }
    } else if (typeof error.data === "string" && error.data) {
      title = "That didn’t work"
      detail = error.data
    }
  } else if (import.meta.env.DEV && error instanceof Error) {
    detail = error.stack ?? error.message
  }
  return (
    <Empty className="py-24">
      <title>{`${title} | Built By`}</title>
      <EmptyHeader>
        <EmptyTitle className="font-heading text-2xl font-bold tracking-normal normal-case">
          <h1>{title}</h1>
        </EmptyTitle>
        <EmptyDescription className="text-base whitespace-pre-wrap">
          {detail}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {freeHandle && (
          <LinkButton to={`/signin?mode=create&claim=${freeHandle}`}>
            Claim it
          </LinkButton>
        )}
        <LinkButton to="/" variant="outline">
          See what's launching
        </LinkButton>
      </EmptyContent>
    </Empty>
  )
}
