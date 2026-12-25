import { eq } from "drizzle-orm"
import { useState } from "react"
import { data, Form, Link, redirect } from "react-router"

import { ChoiceField } from "~/components/choice-field"
import { CheckboxField, TextareaField, TextField } from "~/components/fields"
import { HandleField } from "~/components/handle-field"
import { ImageField } from "~/components/image-field"
import { LinkButton } from "~/components/link-button"
import { Page, PageHeader, Section } from "~/components/page"
import { PlaceFields } from "~/components/place-fields"
import { useResultToast } from "~/components/saved-alert"
import { SubmitButton } from "~/components/submit-button"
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
import { Button, buttonVariants } from "~/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLegend,
  FieldSet,
} from "~/components/ui/field"
import { Input } from "~/components/ui/input"
import { users } from "~/db/client.server"
import { pageMeta } from "~/lib/meta"
import { ACCENTS, BANNERS, LAYOUTS, OPEN_TO } from "~/lib/options"
import type { Accent, Banner, Layout } from "~/lib/options"
import { withNotice } from "~/lib/url"
import { cn } from "~/lib/utils"
import { deleteAccount } from "~/server/account.server"
import {
  appearanceSchema,
  notificationsSchema,
  parseForm,
  profileSchema,
} from "~/server/forms.server"
import type { FieldErrors } from "~/server/forms.server"
import { deleteImages, saveUpload } from "~/server/media.server"
import { isHandleFree, updateUser } from "~/server/people.server"
import {
  db,
  getViewer,
  requireUser,
  sessionCookies,
} from "~/server/session.server"
import { deleteAuthUser, signInMethods } from "~/server/supabase.server"

import type { Route } from "./+types/settings"

export async function loader({ context, request }: Route.LoaderArgs) {
  const user = requireUser(context, request)
  return { user, hasPasswords: (await signInMethods()).includes("email") }
}

const refuse = (errors: FieldErrors) =>
  data(
    { ok: false, message: "Nothing was saved. Check the form.", errors },
    { status: 400 }
  )
const saved = (message: string) => ({
  ok: true,
  message,
  errors: {} as FieldErrors,
})

export async function action({ context, request }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const body = await request.formData()
  const now = Date.now()

  switch (body.get("intent")) {
    case "profile": {
      const form = parseForm(profileSchema, body, ["openTo", "links"])
      if (!form.ok) return refuse(form.errors)
      if (!(await isHandleFree(db, form.value.handle, user.id))) {
        return refuse({ handle: "Someone already has that one. Try another." })
      }
      const picture = await saveUpload(body.get("avatar"), "avatar")
      if (picture && !picture.ok) return refuse({ avatar: picture.message })
      await updateUser(
        db,
        user.id,
        { ...form.value, ...(picture ? { avatarKey: picture.key } : {}) },
        now
      )
      if (picture) await deleteImages([user.avatarKey])
      return saved("Profile saved.")
    }
    case "appearance": {
      const form = parseForm(appearanceSchema, body)
      if (!form.ok) return refuse(form.errors)
      const { removeBanner, ...choices } = form.value
      const picture = await saveUpload(body.get("bannerImage"), "banner")
      if (picture && !picture.ok)
        return refuse({ bannerImage: picture.message })
      const bannerKey = picture
        ? picture.key
        : removeBanner
          ? null
          : user.bannerKey
      await updateUser(db, user.id, { ...choices, bannerKey }, now)
      if (bannerKey !== user.bannerKey) await deleteImages([user.bannerKey])
      return saved("Page design saved.")
    }
    case "notifications": {
      const form = parseForm(notificationsSchema, body)
      if (!form.ok) return refuse(form.errors)
      await updateUser(db, user.id, form.value, now)
      return saved("Email choices saved.")
    }
    case "delete": {
      if (
        String(body.get("confirm") ?? "")
          .trim()
          .toLowerCase() !== user.handle.toLowerCase()
      ) {
        return refuse({ confirm: "Type your handle exactly to confirm." })
      }
      await deleteImages(await deleteAccount(db, user.id, now))
      const token = getViewer(context)?.accessToken
      const removed = token ? await deleteAuthUser(token) : false
      if (!removed) console.warn("Sign-in record not deleted", user.id)
      const [left] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, user.id))
      if (left) throw new Error("Account deletion did not complete")
      const headers = new Headers()
      for (const cookie of await sessionCookies(null))
        headers.append("Set-Cookie", cookie)
      return redirect(withNotice("/", "goodbye"), { headers })
    }
  }
  return refuse({})
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Settings",
    description: "Your profile, page design, email and account.",
    path: "/settings",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function Settings({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { user } = loaderData
  const errors = actionData?.errors ?? {}
  useResultToast(actionData)
  return (
    <Page narrow className="max-w-2xl gap-14">
      <PageHeader
        title="Settings"
        actions={
          <LinkButton to={`/${user.handle}`} variant="outline" size="sm">
            See your page
          </LinkButton>
        }
      />
      <Profile user={user} errors={errors} />
      <Appearance user={user} errors={errors} />
      <Notifications user={user} />
      <Account
        handle={user.handle}
        hasPasswords={loaderData.hasPasswords}
        error={errors.confirm}
      />
    </Page>
  )
}

type User = Route.ComponentProps["loaderData"]["user"]

function Profile({ user, errors }: { user: User; errors: FieldErrors }) {
  return (
    <Section title="Profile" id="profile">
      <Form method="post" encType="multipart/form-data">
        <FieldGroup>
          <ImageField
            label="Picture"
            name="avatar"
            current={user.avatarKey}
            maxSide={400}
            previewClassName="size-20 rounded-full"
            error={errors.avatar}
          />
          <TextField
            label="Name"
            name="name"
            defaultValue={user.name}
            maxLength={60}
            required
            error={errors.name}
          />
          <HandleField
            defaultValue={user.handle}
            own={user.handle}
            hint="If you change this, your old address stops working."
            error={errors.handle}
          />
          <TextareaField
            label="Bio"
            name="bio"
            defaultValue={user.bio}
            maxLength={400}
            error={errors.bio}
          />
          <TextField
            label="Now building"
            name="nowBuilding"
            defaultValue={user.nowBuilding}
            hint="One line about what you're working on this week."
            maxLength={140}
            error={errors.nowBuilding}
          />
          <PlaceFields defaults={user} errors={errors} />
          <Links saved={user.links} error={errors.links} />
          <FieldSet>
            <FieldLegend>Open to</FieldLegend>
            <div className="grid gap-4 sm:grid-cols-2">
              {Object.entries(OPEN_TO).map(([key, label]) => (
                <CheckboxField
                  key={key}
                  name="openTo"
                  value={key}
                  label={label}
                  defaultChecked={user.openTo.includes(
                    key as keyof typeof OPEN_TO
                  )}
                />
              ))}
            </div>
          </FieldSet>
          <SubmitButton intent="profile">Save profile</SubmitButton>
        </FieldGroup>
      </Form>
    </Section>
  )
}

const MAX_LINKS = 5

/** Starts with what's saved and one empty line; the rest appear on request. */
function Links({ saved, error }: { saved: string[]; error?: string }) {
  const [shown, setShown] = useState(Math.min(saved.length + 1, MAX_LINKS))
  return (
    <FieldSet>
      <FieldLegend>Links</FieldLegend>
      <Field data-invalid={error ? true : undefined}>
        {Array.from({ length: shown }, (_, i) => (
          <Input
            key={i}
            name="links"
            aria-label={`Link ${i + 1}`}
            aria-invalid={error ? true : undefined}
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={i === 0 ? "github.com/you" : "Another link"}
            defaultValue={saved[i]}
          />
        ))}
        {error && <FieldError>{error}</FieldError>}
      </Field>
      {shown < MAX_LINKS && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setShown(shown + 1)}
        >
          Add another link
        </Button>
      )}
    </FieldSet>
  )
}

function Appearance({ user, errors }: { user: User; errors: FieldErrors }) {
  const [accent, setAccent] = useState<Accent>(user.accent)
  const [banner, setBanner] = useState<Banner>(user.banner)
  const [layout, setLayout] = useState<Layout>(user.layout)
  return (
    <Section title="Page design" id="design">
      <Form method="post" encType="multipart/form-data" data-accent={accent}>
        <FieldGroup>
          <ChoiceField
            legend="Accent colour"
            name="accent"
            options={ACCENTS}
            value={accent}
            onChange={setAccent}
            sample={(key) => (
              <span data-accent={key} className="block h-8 w-full bg-brand" />
            )}
          />
          <ChoiceField
            legend="Banner"
            name="banner"
            options={BANNERS}
            value={banner}
            onChange={setBanner}
            sample={(key) => (
              <span data-banner={key} className="banner block h-14 w-full" />
            )}
          />
          <ImageField
            label="Or use your own banner"
            name="bannerImage"
            current={user.bannerKey}
            hint="Wide pictures work best, around 1600 by 400."
            previewClassName="h-20 w-80"
            error={errors.bannerImage}
          />
          {user.bannerKey && (
            <CheckboxField
              name="removeBanner"
              label="Remove my picture and use the pattern"
            />
          )}
          <ChoiceField
            legend="How your apps are shown"
            name="layout"
            options={LAYOUTS}
            value={layout}
            onChange={setLayout}
            className="grid-cols-3"
            sample={(key) => <LayoutSample layout={key} />}
          />
          <SubmitButton intent="appearance">Save design</SubmitButton>
        </FieldGroup>
      </Form>
    </Section>
  )
}

function LayoutSample({ layout }: { layout: Layout }) {
  const block = "bg-muted-foreground/25"
  if (layout === "list")
    return (
      <span
        aria-hidden="true"
        className="flex h-14 w-full flex-col justify-between"
      >
        {[0, 1, 2].map((i) => (
          <span key={i} className={`h-3 ${block}`} />
        ))}
      </span>
    )
  if (layout === "grid")
    return (
      <span aria-hidden="true" className="grid h-14 w-full grid-cols-2 gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={block} />
        ))}
      </span>
    )
  return (
    <span aria-hidden="true" className="flex h-14 w-full flex-col gap-1.5">
      <span className={`flex-1 ${block}`} />
      <span className={`h-3 ${block}`} />
    </span>
  )
}

function Notifications({ user }: { user: User }) {
  return (
    <Section title="Email" id="email">
      <Form method="post">
        <FieldGroup className="gap-6">
          <CheckboxField
            name="notifyReplies"
            label="Comments on my apps and replies to me"
            defaultChecked={user.notifyReplies}
          />
          <CheckboxField
            name="notifyLaunches"
            label="Launches and updates from people and apps I follow"
            defaultChecked={user.notifyLaunches}
          />
          <CheckboxField
            name="notifyWeekly"
            label="Built in SA this week, every Monday"
            defaultChecked={user.notifyWeekly}
          />
          <p className="text-sm text-muted-foreground">
            We always email you when one of your apps is hidden or wins a badge.
          </p>
          <SubmitButton intent="notifications" className="self-start">
            Save email choices
          </SubmitButton>
        </FieldGroup>
      </Form>
    </Section>
  )
}

function Account({
  handle,
  hasPasswords,
  error,
}: {
  handle: string
  hasPasswords: boolean
  error?: string
}) {
  return (
    <Section title="Account and data" id="account">
      <div className="flex flex-col items-start gap-4">
        {hasPasswords && (
          <Link
            to="/signin/password?next=/settings"
            className="text-sm underline underline-offset-4"
          >
            Set or change your password
          </Link>
        )}
        <p className="text-sm text-muted-foreground">
          Download everything we hold about you, or delete it. Deleting removes
          your page, apps, votes and follows straight away, and can't be undone.
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href="/settings/export"
            download
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Download my data
          </a>
          <AlertDialog defaultOpen={Boolean(error)}>
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              Delete my account
            </AlertDialogTrigger>
            <AlertDialogContent>
              <Form method="post" className="contents">
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Your page and apps go now, for good. Type {handle} to
                    confirm.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <TextField
                  label="Your handle"
                  name="confirm"
                  autoComplete="off"
                  autoCapitalize="none"
                  required
                  error={error}
                />
                <AlertDialogFooter>
                  <AlertDialogCancel type="button">
                    Keep my account
                  </AlertDialogCancel>
                  <SubmitButton intent="delete" variant="destructive">
                    Delete for good
                  </SubmitButton>
                </AlertDialogFooter>
              </Form>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </Section>
  )
}
