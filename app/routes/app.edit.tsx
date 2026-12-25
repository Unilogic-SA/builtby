import { data, Form, Link, redirect } from "react-router"

import { SelectField, TextareaField, TextField } from "~/components/fields"
import { mediaUrl } from "~/components/face"
import { ImageField } from "~/components/image-field"
import { Page, PageHeader } from "~/components/page"
import { useResultToast } from "~/components/saved-alert"
import { SubmitButton } from "~/components/submit-button"
import { ToolsField } from "~/components/tools-field"
import { Button } from "~/components/ui/button"
import { FieldGroup, FieldLegend, FieldSet } from "~/components/ui/field"
import { pageMeta } from "~/lib/meta"
import {
  CATEGORIES,
  MAX_SCREENSHOTS,
  PRICE_PERIODS,
  STAGES,
} from "~/lib/options"
import { parsePublicUrl } from "~/lib/url"
import {
  addScreenshots,
  changeUrl,
  listScreenshots,
  removeScreenshot,
  saveApp,
} from "~/server/apps.server"
import { listMemberships } from "~/server/companies.server"
import { appSchema, parseForm } from "~/server/forms.server"
import type { FieldErrors } from "~/server/forms.server"
import { requireOwnApp } from "~/server/guards.server"
import { deleteImages, saveUpload } from "~/server/media.server"
import { db } from "~/server/session.server"

import type { Route } from "./+types/app.edit"

export async function loader({ context, request, params }: Route.LoaderArgs) {
  const { app } = await requireOwnApp(context, request, params.slug)
  const [screenshots, memberships] = await Promise.all([
    listScreenshots(db, app.id),
    listMemberships(db, app.ownerId),
  ])
  return {
    app,
    screenshots,
    memberships,
    isNew: new URL(request.url).searchParams.has("new"),
  }
}

const refuse = (
  errors: FieldErrors,
  message = "Nothing was saved. Check the form."
) => data({ ok: false, message, errors }, { status: 400 })

export async function action({ context, request, params }: Route.ActionArgs) {
  const { app } = await requireOwnApp(context, request, params.slug)
  const body = await request.formData()
  const now = Date.now()

  const shotToRemove = body.get("removeShot")
  if (shotToRemove) {
    await deleteImages([
      await removeScreenshot(db, app.id, String(shotToRemove)),
    ])
    return {
      ok: true,
      message: "Screenshot removed.",
      errors: {} as FieldErrors,
    }
  }

  const form = parseForm(appSchema, body)
  if (!form.ok) return refuse(form.errors)
  const address = parsePublicUrl(String(body.get("url") ?? ""), {
    allowLocal: import.meta.env.DEV,
  })
  if (!address.ok) return refuse({ url: address.message })

  const saved = await saveApp(db, app, form.value, now)
  if (!saved.ok) return refuse({ companyId: saved.message })

  // Images go one by one, so a bad file is reported next to its own field.
  const replaced: (string | null)[] = []
  const images: { logoKey?: string; previewKey?: string } = {}
  for (const [field, kind, old] of [
    ["logoKey", "logo", app.logoKey],
    ["previewKey", "preview", app.previewKey],
  ] as const) {
    const picture = await saveUpload(body.get(kind), kind)
    if (!picture) continue
    if (!picture.ok) return refuse({ [kind]: picture.message })
    images[field] = picture.key
    replaced.push(old)
  }
  if (Object.keys(images).length > 0) {
    await saveApp(db, app, { ...images, companyId: form.value.companyId }, now)
    await deleteImages(replaced)
  }

  const shots: string[] = []
  for (const file of body.getAll("screenshots")) {
    const picture = await saveUpload(file, "screenshot")
    if (picture && !picture.ok) {
      await deleteImages(shots)
      return refuse({ screenshots: picture.message })
    }
    if (picture) shots.push(picture.key)
  }
  if (shots.length > 0) {
    const { rejected } = await addScreenshots(db, app.id, shots, now)
    await deleteImages(rejected)
    if (rejected.length > 0) {
      return refuse(
        {
          screenshots: `You can show up to ${MAX_SCREENSHOTS}. Remove one to add another.`,
        },
        "Saved, but not every screenshot fitted."
      )
    }
  }

  if (address.url.toString() !== app.url) {
    const moved = await changeUrl(db, app, address.url, now)
    if (!moved.ok) {
      return refuse(
        { url: moved.message },
        "Saved, but the address stayed the same."
      )
    }
    if (moved.needsProof) return redirect(`/apps/${app.slug}/manage?moved`)
  }
  return redirect(`/apps/${app.slug}/manage`)
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: `Edit ${loaderData?.app.name ?? "app"}`,
    description: "Edit your app's details.",
    path: "/dashboard",
    origin: matches[0].loaderData.origin,
    noIndex: true,
  })

export default function EditApp({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { app, screenshots, memberships, isNew } = loaderData
  const errors = actionData?.errors ?? {}
  useResultToast(actionData)
  return (
    <Page narrow className="max-w-2xl">
      <PageHeader title={isNew ? "Check the details" : `Edit ${app.name}`}>
        {isNew
          ? "This is what we found. Fix anything that's off, and say why people should try it."
          : undefined}
      </PageHeader>
      <Form method="post" encType="multipart/form-data">
        <FieldGroup>
          <TextField
            label="Name"
            name="name"
            defaultValue={app.name}
            maxLength={60}
            required
            error={errors.name}
          />
          <TextField
            label="One-liner"
            name="tagline"
            defaultValue={app.tagline}
            hint="What it does, in 80 characters or fewer."
            maxLength={80}
            required
            error={errors.tagline}
          />
          <TextareaField
            label="Pitch"
            name="pitch"
            defaultValue={app.pitch}
            hint="Who it's for, what it fixes, and why you built it."
            className="min-h-32"
            maxLength={1500}
            required
            error={errors.pitch}
          />
          <div className="grid gap-8 sm:grid-cols-2 sm:gap-6">
            <SelectField
              label="Category"
              name="category"
              options={CATEGORIES}
              defaultValue={app.category}
              error={errors.category}
            />
            <SelectField
              label="Stage"
              name="stage"
              options={STAGES}
              defaultValue={app.stage}
              error={errors.stage}
            />
          </div>
          <div className="grid gap-8 sm:grid-cols-2 sm:gap-6">
            <TextField
              label="Price in rands"
              name="price"
              inputMode="decimal"
              placeholder="199"
              hint="Leave empty if it's free."
              defaultValue={app.priceCents ? String(app.priceCents / 100) : ""}
              error={errors.price}
            />
            <SelectField
              label="Charged"
              name="pricePeriod"
              options={PRICE_PERIODS}
              defaultValue={app.pricePeriod ?? "month"}
              error={errors.pricePeriod}
            />
          </div>
          <TextField
            label="Tags"
            name="tags"
            hint="Up to 5, with commas between them."
            placeholder="invoicing, spaza, offline"
            defaultValue={app.tags.join(", ")}
            error={errors.tags}
          />
          <ToolsField
            label="Built with"
            name="builtWith"
            hint="Languages, frameworks, AI tools. Whatever you used."
            defaultValue={app.builtWith}
            error={errors.builtWith}
          />
          {memberships.length > 0 ? (
            <SelectField
              label="Company"
              name="companyId"
              empty="Just me"
              options={Object.fromEntries(
                memberships.map((c) => [c.id, c.name])
              )}
              defaultValue={app.companyId ?? ""}
              error={errors.companyId}
            />
          ) : null}
          <ImageField
            label="Logo"
            name="logo"
            current={app.logoKey}
            maxSide={256}
            error={errors.logo}
          />
          <ImageField
            label="Preview picture"
            name="preview"
            current={app.previewKey}
            hint="Shown when your app is shared. 1200 by 630 works best."
            maxSide={1200}
            previewClassName="h-32 w-60"
            error={errors.preview}
          />
          <FieldSet>
            <FieldLegend>Screenshots</FieldLegend>
            {screenshots.length > 0 && (
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {screenshots.map((shot) => (
                  <li key={shot.id} className="flex flex-col gap-2">
                    <img
                      src={mediaUrl(shot.key)}
                      alt=""
                      className="aspect-video w-full border object-cover object-top"
                    />
                    <Button
                      type="submit"
                      name="removeShot"
                      value={shot.id}
                      formNoValidate
                      variant="ghost"
                      size="xs"
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {screenshots.length < MAX_SCREENSHOTS && (
              <ImageField
                label={`Add up to ${MAX_SCREENSHOTS - screenshots.length}`}
                name="screenshots"
                multiple
                previewClassName="h-24 w-40"
                error={errors.screenshots}
              />
            )}
          </FieldSet>
          <TextField
            label="Web address"
            name="url"
            inputMode="url"
            autoCapitalize="none"
            defaultValue={app.url}
            hint={
              app.verifiedAt
                ? "Moving to a different domain means proving it's yours again."
                : undefined
            }
            required
            error={errors.url}
          />
          <div className="flex flex-wrap gap-3">
            <SubmitButton size="lg">
              {isNew ? "Save and continue" : "Save changes"}
            </SubmitButton>
          </div>
          <p className="text-sm text-muted-foreground">
            <Link
              to={`/apps/${app.slug}/manage`}
              className="underline underline-offset-4"
            >
              Back to managing {app.name}
            </Link>
          </p>
        </FieldGroup>
      </Form>
    </Page>
  )
}
