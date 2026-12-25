import { env } from "cloudflare:workers"
import { data, Form, redirect } from "react-router"

import { TextField } from "~/components/fields"
import { Page, PageHeader } from "~/components/page"
import { SubmitButton } from "~/components/submit-button"
import { FieldGroup } from "~/components/ui/field"
import { pageMeta } from "~/lib/meta"
import { outcomeFor } from "~/lib/live"
import { parsePublicUrl } from "~/lib/url"
import { canAddUrl, createDraft, markVerified } from "~/server/apps.server"
import { mayFetch, TOO_FAST } from "~/server/limits.server"
import { saveRemoteImage } from "~/server/media.server"
import { readPage } from "~/server/metadata.server"
import { checkOwnership } from "~/server/ownership.server"
import { db, requireUser } from "~/server/session.server"

import type { Route } from "./+types/app.new"

export function loader({ context, request }: Route.LoaderArgs) {
  requireUser(context, request)
  return null
}

export async function action({ context, request }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const address = String((await request.formData()).get("url") ?? "")
  const refuse = (error: string) => data({ error, address }, { status: 400 })

  const parsed = parsePublicUrl(address, { allowLocal: import.meta.env.DEV })
  if (!parsed.ok) return refuse(parsed.message)
  const allowed = await canAddUrl(db, { ownerId: user.id, url: parsed.url })
  if (!allowed.ok) return refuse(allowed.message)
  if (allowed.existingSlug)
    return redirect(`/apps/${allowed.existingSlug}/manage`)
  if (!(await mayFetch(user.id))) return refuse(TOO_FAST)

  const now = Date.now()
  const page = await readPage(parsed.url.toString())
  if (outcomeFor(page.status) === "down") {
    return refuse(
      page.status
        ? `That address answered with an error (${page.status}). Built By only lists apps that work, so add it once it's up.`
        : "We couldn't reach that address. Built By only lists apps that work, so check it's live and try again."
    )
  }
  const [logoKey, previewKey] = await Promise.all([
    page.icon ? saveRemoteImage(page.icon, "logo") : null,
    page.image ? saveRemoteImage(page.image, "preview") : null,
  ])
  const app = await createDraft(db, {
    ownerId: user.id,
    url: parsed.url,
    name: page.name,
    description: page.description,
    logoKey,
    previewKey,
    now,
  })
  // Their template may already have the line or the file in it.
  const proof = await checkOwnership(app, user.handle, env.APP_URL, page)
  if (proof.method) {
    const { status, ms } = page
    await markVerified(db, {
      app,
      method: proof.method,
      check: { status, ms },
      now,
      appUrl: env.APP_URL,
    })
  }
  return redirect(`/apps/${app.slug}/edit?new`)
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Add your app",
    description: "Add a working web app to Built By.",
    path: "/apps/new",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function NewApp({ actionData }: Route.ComponentProps) {
  return (
    <Page narrow>
      <PageHeader title="Add your app">
        Paste its address and we'll fetch the name, description and picture. It
        needs to be live, and something people can use today.
      </PageHeader>
      <Form method="post">
        <FieldGroup>
          <TextField
            label="Web address"
            name="url"
            inputMode="url"
            autoCapitalize="none"
            autoComplete="url"
            spellCheck={false}
            placeholder="yourapp.co.za"
            defaultValue={actionData?.address}
            autoFocus
            required
            error={actionData?.error}
          />
          <SubmitButton size="lg" busyText="Reading your site">
            Fetch details
          </SubmitButton>
        </FieldGroup>
      </Form>
      <ol className="flex flex-col gap-2 border-t pt-6 text-sm text-muted-foreground">
        <li>Next, add your pitch and pick a category.</li>
        <li>Then prove it's yours, with one line your AI tool can add.</li>
        <li>Then launch it, today or on a day you pick.</li>
      </ol>
    </Page>
  )
}
