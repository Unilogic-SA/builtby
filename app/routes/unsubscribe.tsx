import { env } from "cloudflare:workers"
import { data, Form } from "react-router"

import { LinkButton } from "~/components/link-button"
import { Page, PageHeader } from "~/components/page"
import { SubmitButton } from "~/components/submit-button"
import { turnOff } from "~/server/email/queue.server"
import { readUnsubscribeToken } from "~/server/email/unsubscribe.server"
import { db } from "~/server/session.server"

import type { Route } from "./+types/unsubscribe"

const KIND = {
  reply: "email about comments and replies",
  launch: "email about launches and updates you follow",
  weekly: "Built in SA this week",
} as const

async function readLink(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? ""
  const link = env.APP_SECRET
    ? await readUnsubscribeToken(env.APP_SECRET, token)
    : null
  if (!link)
    throw data(
      "This unsubscribe link isn't valid. You can change email in Settings.",
      { status: 400 }
    )
  return link
}

export async function loader({ request }: Route.LoaderArgs) {
  const { kind } = await readLink(request)
  return { what: KIND[kind] }
}

/** Also called directly by mail apps for one-click unsubscribe (RFC 8058). */
export async function action({ request }: Route.ActionArgs) {
  const { userId, kind } = await readLink(request)
  await turnOff(db, userId, kind)
  return { done: true }
}

export const meta = () => [
  { title: "Unsubscribe | Built By" },
  { name: "robots", content: "noindex" },
]

export default function Unsubscribe({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  return (
    <Page narrow>
      {actionData?.done ? (
        <>
          <PageHeader title="Done">
            You won't get {loaderData.what} any more.
          </PageHeader>
          <LinkButton
            to="/settings#email"
            variant="outline"
            className="self-start"
          >
            See all email choices
          </LinkButton>
        </>
      ) : (
        <>
          <PageHeader title="Unsubscribe">
            Stop getting {loaderData.what}?
          </PageHeader>
          <Form method="post">
            <SubmitButton>Unsubscribe</SubmitButton>
          </Form>
        </>
      )}
    </Page>
  )
}
