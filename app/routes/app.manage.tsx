import { eq } from "drizzle-orm"
import { env } from "cloudflare:workers"
import { data, Form, Link, redirect } from "react-router"

import { useState } from "react"

import { CopyField } from "~/components/copy-field"
import { TextareaField, TextField } from "~/components/fields"
import { LinkButton } from "~/components/link-button"
import { LiveMark } from "~/components/live-mark"
import { Page, PageHeader, Section } from "~/components/page"
import { Proof } from "~/components/proof"
import { useResultToast } from "~/components/saved-alert"
import { ShareRow } from "~/components/share"
import { ShareCardMaker } from "~/components/share-card"
import { SubmitButton } from "~/components/submit-button"
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/ui/button"
import { FieldGroup } from "~/components/ui/field"
import { apps } from "~/db/client.server"
import { addDays, sastDay } from "~/lib/dates"
import { formatDate, formatDay } from "~/lib/format"
import { pageMeta } from "~/lib/meta"
import { outcomeFor } from "~/lib/live"
import {
  appImageKeys,
  hasLaunched,
  isDescribed,
  LAUNCH_HORIZON_DAYS,
  markVerified,
  setLaunchDay,
} from "~/server/apps.server"
import { appCardToDraw } from "~/server/cards.server"
import { recordCheck } from "~/server/checks.server"
import { checkUrl } from "~/server/cron.server"
import { parseForm, updateSchema } from "~/server/forms.server"
import type { FieldErrors } from "~/server/forms.server"
import { requireOwnApp } from "~/server/guards.server"
import { mayFetch, TOO_FAST } from "~/server/limits.server"
import { deleteImages } from "~/server/media.server"
import { checkOwnership } from "~/server/ownership.server"
import { db } from "~/server/session.server"
import { listUpdates, postUpdate, removeUpdate } from "~/server/updates.server"

import type { Route } from "./+types/app.manage"

export async function loader({ context, request, params }: Route.LoaderArgs) {
  const { app, maker } = await requireOwnApp(context, request, params.slug)
  const now = Date.now()
  const today = sastDay(now)
  return {
    app,
    now,
    described: isDescribed(app),
    launched: hasLaunched(app, now),
    updates: await listUpdates(db, app.id),
    maker: { handle: maker.handle, name: maker.name },
    card: appCardToDraw(app, maker),
    today,
    launchDay: app.launchAt ? sastDay(app.launchAt) : null,
    lastDay: addDays(today, LAUNCH_HORIZON_DAYS),
    moved: new URL(request.url).searchParams.has("moved"),
    origin: env.APP_URL,
  }
}

const answer = (ok: boolean, message: string, errors: FieldErrors = {}) =>
  ok ? { ok, message, errors } : data({ ok, message, errors }, { status: 400 })

export async function action({ context, request, params }: Route.ActionArgs) {
  const { app, user, maker } = await requireOwnApp(
    context,
    request,
    params.slug
  )
  const body = await request.formData()
  const now = Date.now()
  const appUrl = env.APP_URL

  switch (body.get("intent")) {
    case "verify": {
      // The page looks by itself every few seconds, and says so quietly.
      const quiet = body.get("quiet") === "1"
      const notYet = (message: string) =>
        quiet ? { ok: false, seen: message } : answer(false, message)
      if (app.verifiedAt) return { ok: true }
      if (!(await mayFetch(user.id)))
        return quiet ? { ok: false } : answer(false, TOO_FAST)
      const proof = await checkOwnership(app, maker.handle, appUrl)
      if (!proof.method) return notYet(proof.message)
      const { status, ms } = proof.page
      const result = await markVerified(db, {
        app,
        method: proof.method,
        check: { status, ms },
        now,
        appUrl,
      })
      return result.ok
        ? answer(true, `${proof.message} ${app.name} is yours.`)
        : notYet(result.message)
    }
    case "check": {
      if (!app.verifiedAt) return answer(false, "Prove the app is yours first.")
      if (!(await mayFetch(user.id))) return answer(false, TOO_FAST)
      const result = await checkUrl(app.url)
      await recordCheck(db, app, result, now, appUrl)
      return outcomeFor(result.status) === "down"
        ? answer(
            false,
            result.status
              ? `It answered with an error (${result.status}).`
              : "It didn't answer."
          )
        : answer(true, `It answered in ${Math.round(result.ms)} ms.`)
    }
    case "launch": {
      const result = await setLaunchDay(
        db,
        app,
        String(body.get("day") ?? ""),
        now
      )
      return result.ok
        ? answer(
            true,
            result.at <= now
              ? app.verifiedAt
                ? `${app.name} is live.`
                : "It launches as soon as you've proved it's yours."
              : `Launching on ${formatDate(result.at)}.`
          )
        : answer(false, result.message, { day: result.message })
    }
    case "update": {
      const form = parseForm(updateSchema, body)
      if (!form.ok)
        return answer(false, "Nothing was posted. Check the form.", form.errors)
      const result = await postUpdate(db, { app, ...form.value, now, appUrl })
      return result.ok
        ? redirect(`/apps/${app.slug}#updates`)
        : answer(false, result.message, { title: result.message })
    }
    case "remove-update": {
      await removeUpdate(db, app.id, String(body.get("value") ?? ""))
      return answer(true, "Update removed.")
    }
    case "delete": {
      const images = await appImageKeys(db, "app", app.id)
      await db.delete(apps).where(eq(apps.id, app.id))
      await deleteImages(images)
      return redirect("/dashboard")
    }
  }
  return answer(false, "We didn't understand that. Try again.")
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: `Manage ${loaderData?.app.name ?? "app"}`,
    description: "Launch, check and update your app.",
    path: "/dashboard",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function ManageApp({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { app, described, launched, moved, launchDay, now } = loaderData
  // The proof section handles its own answers.
  const result = actionData && "errors" in actionData ? actionData : null
  const errors: FieldErrors = result?.errors ?? {}
  useResultToast(result)
  const verified = app.verifiedAt !== null
  return (
    <Page narrow className="max-w-2xl gap-12">
      <ShareCardMaker card={loaderData.card} />
      <PageHeader
        title={app.name}
        actions={
          <>
            <LinkButton
              to={`/apps/${app.slug}/edit`}
              variant="outline"
              size="sm"
            >
              Edit details
            </LinkButton>
            <LinkButton to={`/apps/${app.slug}`} variant="outline" size="sm">
              {launched && verified ? "See page" : "Preview page"}
            </LinkButton>
          </>
        }
      >
        <Status {...{ app, verified, launched, described, launchDay }} />
      </PageHeader>

      {app.removedAt && (
        <Alert variant="destructive">
          <AlertTitle>Taken down by an admin</AlertTitle>
          <AlertDescription>
            This app broke the site's rules, so nobody else can see it. Reply to
            any email from us if you think that's a mistake.
          </AlertDescription>
        </Alert>
      )}
      {app.hiddenAt && (
        <Alert variant="destructive">
          <AlertTitle>Hidden because it's been down for 14 days</AlertTitle>
          <AlertDescription>
            Get it running, then press “Check now”. It comes back as soon as it
            answers.
          </AlertDescription>
        </Alert>
      )}

      {!described && (
        <Section title="Finish the details">
          <p className="text-muted-foreground">
            Add a one-liner and a pitch before you launch.
          </p>
          <LinkButton to={`/apps/${app.slug}/edit`} className="self-start">
            Edit details
          </LinkButton>
        </Section>
      )}

      {launched && verified && (
        <Section title="Share it">
          <p className="text-muted-foreground">
            Most votes come from people who know you. Send them the link.
          </p>
          <ShareRow
            path={`/apps/${app.slug}`}
            text={`${app.name}: ${app.tagline}`}
          />
        </Section>
      )}

      {verified ? (
        <Section title="Live check" aside="Checked every day">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="flex flex-col gap-1 text-sm">
              <LiveMark app={app} now={now} withLabel />
              {app.lastResponseMs !== null && (
                <span className="text-muted-foreground">
                  {app.lastStatus
                    ? `Status ${app.lastStatus}, `
                    : "No answer, "}
                  {app.lastResponseMs} ms
                </span>
              )}
            </p>
            <Form method="post">
              <SubmitButton intent="check" variant="outline" size="sm">
                Check now
              </SubmitButton>
            </Form>
          </div>
        </Section>
      ) : (
        <Section title="Prove it's yours">
          {moved && (
            <Alert>
              <AlertDescription>
                The address changed to a different domain, so it needs a new
                proof. The app is off the feeds until then.
              </AlertDescription>
            </Alert>
          )}
          <Proof
            appUrl={app.url}
            origin={loaderData.origin}
            handle={loaderData.maker.handle}
            code={app.verifyToken}
          />
        </Section>
      )}

      {!launched && <Launch loaderData={loaderData} error={errors.day} />}
      {launched && <Updates loaderData={loaderData} errors={errors} />}
      {launched && verified && (
        <EmbedBadge
          slug={app.slug}
          name={app.name}
          origin={loaderData.origin}
        />
      )}

      <Section title="Remove this app">
        <div className="flex flex-col items-start gap-4">
          <p className="text-sm text-muted-foreground">
            Deletes the page with its votes, comments and badges. This can't be
            undone.
          </p>
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              Delete app
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this app?</AlertDialogTitle>
                <AlertDialogDescription>
                  {app.name} and everything on its page will be gone for good.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <Form method="post">
                <AlertDialogFooter>
                  <AlertDialogCancel type="button">Keep it</AlertDialogCancel>
                  <SubmitButton intent="delete" variant="destructive">
                    Delete app
                  </SubmitButton>
                </AlertDialogFooter>
              </Form>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </Section>
    </Page>
  )
}

type Data = Route.ComponentProps["loaderData"]

/** One plain sentence about where this app stands and what comes next. */
function Status({
  app,
  verified,
  launched,
  described,
  launchDay,
}: {
  app: Data["app"]
  verified: boolean
  launched: boolean
  described: boolean
  launchDay: string | null
}) {
  if (launched && verified && app.launchAt)
    return <>Launched on {formatDate(app.launchAt)}.</>
  if (launched)
    return <>Off the feeds until you prove the new address is yours.</>
  if (verified && launchDay)
    return <>All set. It launches on {formatDay(launchDay)}.</>
  if (verified) return <>It's yours. Pick a launch day to go live.</>
  if (launchDay)
    return (
      <>Launch day is {formatDay(launchDay)}. Prove it's yours before then.</>
    )
  return described ? (
    <>Two things left: prove it's yours, and pick a launch day.</>
  ) : (
    <>Not launched yet.</>
  )
}

function Launch({ loaderData, error }: { loaderData: Data; error?: string }) {
  const { app, today, lastDay, launchDay, described } = loaderData
  const verified = app.verifiedAt !== null
  // They chose today, and only the proof is still missing.
  const waiting = launchDay !== null && launchDay <= today
  const [picking, setPicking] = useState(Boolean(launchDay || error))
  return (
    <Section title="Launch">
      <p className="text-muted-foreground">
        Weeks run Monday to Sunday, and the top three get a badge. Launching
        early in the week gives people more time to vote. An app launches once.
      </p>
      {!verified && (
        <p>
          {waiting
            ? "It goes live the moment you've proved it's yours."
            : "You can choose now. It goes live once you've proved it's yours."}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {!waiting && (
          <Form method="post">
            <input type="hidden" name="day" value={today} />
            <SubmitButton intent="launch" value="today" disabled={!described}>
              Launch today
            </SubmitButton>
          </Form>
        )}
        {!picking && (
          <Button
            variant="outline"
            disabled={!described}
            onClick={() => setPicking(true)}
          >
            Pick a day
          </Button>
        )}
      </div>
      {picking && (
        <Form method="post">
          <FieldGroup>
            <TextField
              label="Launch day"
              name="day"
              type="date"
              min={today}
              max={lastDay}
              defaultValue={launchDay ?? undefined}
              hint="It launches at midnight, South African time."
              required
              error={error}
            />
            <SubmitButton
              intent="launch"
              variant="outline"
              className="self-start"
            >
              {launchDay ? "Change launch day" : "Set launch day"}
            </SubmitButton>
          </FieldGroup>
        </Form>
      )}
    </Section>
  )
}

function Updates({
  loaderData,
  errors,
}: {
  loaderData: Data
  errors: FieldErrors
}) {
  const { updates, app } = loaderData
  return (
    <Section title="Post an update">
      <p className="text-muted-foreground">
        Say what you shipped. It shows on your app's page and in Latest, and
        goes to people who follow the app. One a day.
      </p>
      <Form method="post">
        <FieldGroup>
          <TextField
            label="What's new"
            name="title"
            placeholder="Works offline now"
            maxLength={100}
            required
            error={errors.title}
          />
          <TextareaField
            label="Details"
            name="body"
            hint="Optional."
            maxLength={2000}
            error={errors.body}
          />
          <SubmitButton intent="update" className="self-start">
            Post update
          </SubmitButton>
        </FieldGroup>
      </Form>
      {updates.length > 0 && (
        <ul className="flex flex-col divide-y border-y">
          {updates.map((update) => (
            <li key={update.id}>
              <Form
                method="post"
                className="flex items-center justify-between gap-4 py-3 text-sm"
              >
                <Link
                  to={`/apps/${app.slug}#updates`}
                  className="min-w-0 hover:underline"
                >
                  {update.title}
                  <span className="block text-muted-foreground">
                    {formatDay(update.shippedOn)}
                  </span>
                </Link>
                <input type="hidden" name="value" value={update.id} />
                <SubmitButton
                  intent="remove-update"
                  value={update.id}
                  variant="ghost"
                  size="xs"
                >
                  Remove
                </SubmitButton>
              </Form>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function EmbedBadge({
  slug,
  name,
  origin,
}: {
  slug: string
  name: string
  origin: string
}) {
  const image = (theme: string) =>
    `/badge/${slug}.svg${theme === "dark" ? "?theme=dark" : ""}`
  return (
    <Section title="Badge for your site">
      <div className="flex flex-wrap gap-4">
        <img
          src={image("light")}
          alt="Live on Built By badge, light"
          width={176}
          height={44}
        />
        <img
          src={image("dark")}
          alt="Live on Built By badge, dark"
          width={176}
          height={44}
        />
      </div>
      <CopyField
        label="HTML"
        value={`<a rel="me" href="${origin}/apps/${slug}"><img src="${origin}/badge/${slug}.svg" alt="${name.replaceAll('"', "")} is live on Built By" width="176" height="44"></a>`}
        hint="Add ?theme=dark after .svg for dark pages."
      />
    </Section>
  )
}
