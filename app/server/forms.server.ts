/** Checks on everything people type. One schema per form. */
import { z } from "zod"

import {
  ACCENTS,
  BANNERS,
  CATEGORIES,
  keysOf,
  LAYOUTS,
  OPEN_TO,
  PRICE_PERIODS,
  PROVINCES,
  REPORT_REASONS,
  RESERVED_HANDLES,
  STAGES,
} from "~/lib/options"
import { findTool } from "~/lib/tools"

export type FieldErrors = Record<string, string>
export type Parsed<T> =
  { ok: true; value: T } | { ok: false; errors: FieldErrors }

/** Fields listed in `lists` may repeat (checkboxes); the rest are single. */
export function parseForm<S extends z.ZodType>(
  schema: S,
  form: FormData,
  lists: string[] = []
): Parsed<z.output<S>> {
  const input: Record<string, unknown> = {}
  for (const name of new Set(form.keys())) {
    const values = form.getAll(name).filter((v) => typeof v === "string")
    input[name] = lists.includes(name) ? values : values[0]
  }
  for (const name of lists) input[name] ??= []
  const result = schema.safeParse(input)
  if (result.success) return { ok: true, value: result.data }
  const errors: FieldErrors = {}
  for (const issue of result.error.issues) {
    errors[String(issue.path[0] ?? "form")] ??= issue.message
  }
  return { ok: false, errors }
}

/** Trims, and drops invisible characters that can disguise text. */
const clean = (value: string) =>
  value
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "")
    .replace(/\r\n/g, "\n")
    .trim()

const line = (max: number, label: string) =>
  z
    .string()
    .default("")
    .transform((v) => clean(v).replace(/\s+/g, " "))
    .pipe(z.string().max(max, `Keep ${label} under ${max + 1} characters.`))

const block = (max: number, label: string) =>
  z
    .string()
    .default("")
    .transform((v) => clean(v).replace(/\n{3,}/g, "\n\n"))
    .pipe(z.string().max(max, `Keep ${label} under ${max + 1} characters.`))

const required = <T extends z.ZodType<string>>(schema: T, message: string) =>
  schema.refine((v) => v.length > 0, message)

const checkbox = z.preprocess((v) => v === "on" || v === "true", z.boolean())
const blankToNull = (v: unknown) => (v === "" || v === undefined ? null : v)

/** "react, d1, hono" becomes a short list without repeats. */
const commaList = (max: number, label: string) =>
  z
    .string()
    .default("")
    .transform((v) => {
      const seen = new Map<string, string>()
      for (const part of v.split(",")) {
        const item = clean(part)
          .replace(/^#/, "")
          .replace(/\s+/g, " ")
          .slice(0, 24)
        if (item) seen.set(item.toLowerCase(), item)
      }
      return [...seen.values()]
    })
    .pipe(z.array(z.string()).max(max, `Add up to ${max} ${label}.`))

const webLink = z
  .string()
  .default("")
  .transform((v) => clean(v))
  .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
  .refine((v) => {
    if (!v) return true
    try {
      const url = new URL(v)
      return (
        /^https?:$/.test(url.protocol) &&
        url.hostname.includes(".") &&
        v.length <= 200
      )
    } catch {
      return false
    }
  }, "That doesn't look like a web address.")

export const handleSchema = z
  .string()
  .default("")
  .transform((v) => v.trim().toLowerCase())
  .pipe(
    z
      .string()
      .min(2, "Use at least 2 characters.")
      .max(30, "Use 30 characters or fewer.")
      .regex(
        /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/,
        "Use letters, numbers and dashes."
      )
      .refine(
        (v) => !RESERVED_HANDLES.has(v),
        "That handle is reserved. Pick another."
      )
  )

const place = {
  based: z.enum(["sa", "abroad"], "Choose where you're based."),
  province: z.preprocess(blankToNull, z.enum(keysOf(PROVINCES)).nullable()),
  city: line(60, "your city"),
  country: z.preprocess(blankToNull, line(60, "the country").nullable()),
}

const checkPlace = (
  v: {
    based: "sa" | "abroad"
    province: string | null
    country: string | null
  },
  ctx: z.RefinementCtx
) => {
  if (v.based === "sa" && !v.province)
    ctx.addIssue({
      code: "custom",
      path: ["province"],
      message: "Choose your province.",
    })
  if (v.based === "abroad" && !v.country)
    ctx.addIssue({
      code: "custom",
      path: ["country"],
      message: "Enter the country you live in.",
    })
}

const tidyPlace = <T extends z.infer<z.ZodObject<typeof place>>>(v: T) => ({
  ...v,
  province: v.based === "sa" ? v.province : null,
  country: v.based === "abroad" ? v.country : null,
})

export const welcomeSchema = z
  .object({
    handle: handleSchema,
    name: required(line(60, "your name"), "Enter your name."),
    ...place,
    southAfrican: checkbox.refine(
      Boolean,
      "Built By is for South African builders."
    ),
    terms: checkbox.refine(
      Boolean,
      "Please accept the privacy policy to continue."
    ),
    notifyWeekly: checkbox,
  })
  .superRefine(checkPlace)
  .transform(tidyPlace)

export const profileSchema = z
  .object({
    handle: handleSchema,
    name: required(line(60, "your name"), "Enter your name."),
    bio: block(400, "your bio"),
    ...place,
    nowBuilding: line(140, "this"),
    openTo: z.array(z.enum(keysOf(OPEN_TO))),
    links: z
      .array(webLink)
      .transform((all) => [...new Set(all.filter(Boolean))].slice(0, 5)),
  })
  .superRefine(checkPlace)
  .transform(tidyPlace)

export const appearanceSchema = z.object({
  accent: z.enum(keysOf(ACCENTS)),
  banner: z.enum(keysOf(BANNERS)),
  layout: z.enum(keysOf(LAYOUTS)),
  removeBanner: checkbox,
})

export const notificationsSchema = z.object({
  notifyReplies: checkbox,
  notifyLaunches: checkbox,
  notifyWeekly: checkbox,
})

export const appSchema = z
  .object({
    name: required(line(60, "the name"), "Enter your app's name."),
    tagline: line(80, "the one-liner").pipe(
      z.string().min(10, "Say what it does in at least 10 characters.")
    ),
    pitch: block(1500, "the pitch").pipe(
      z.string().min(30, "Tell people a little more, at least 30 characters.")
    ),
    category: z.enum(keysOf(CATEGORIES), "Choose a category."),
    stage: z.enum(keysOf(STAGES), "Choose a stage."),
    tags: commaList(5, "tags"),
    builtWith: commaList(10, "tools").transform((tools) => [
      // "nextjs" and "Next.js" are the same tool, so searching finds both.
      ...new Set(tools.map((tool) => findTool(tool)?.name ?? tool)),
    ]),
    price: z
      .string()
      .default("")
      .transform((v) => v.replace(/[rR\s,]/g, ""))
      .refine(
        (v) => v === "" || /^\d{1,7}(\.\d{1,2})?$/.test(v),
        "Enter a price in rands, such as 199 or 49.90."
      ),
    pricePeriod: z.enum(keysOf(PRICE_PERIODS)).default("month"),
    companyId: z.preprocess(blankToNull, z.string().nullable()),
  })
  .transform(({ price, pricePeriod, ...rest }) => {
    const cents = price ? Math.round(Number(price) * 100) : 0
    return {
      ...rest,
      priceCents: cents > 0 ? cents : null,
      pricePeriod: cents > 0 ? pricePeriod : null,
    }
  })

export const commentSchema = z.object({
  body: required(block(1500, "your comment"), "Write something first."),
  replyTo: z.preprocess(blankToNull, z.string().nullable()),
})

export const updateSchema = z.object({
  title: line(100, "the title").pipe(
    z.string().min(5, "Give it a short title.")
  ),
  body: block(2000, "the update"),
})

export const companySchema = z.object({
  name: required(line(60, "the name"), "Enter the company's name."),
  about: block(600, "the description"),
  url: webLink.transform((v) => v || null),
  province: z.preprocess(blankToNull, z.enum(keysOf(PROVINCES)).nullable()),
  city: line(60, "the city"),
})

export const reportSchema = z.object({
  targetType: z.enum(["app", "user", "comment", "update", "company"]),
  targetId: z.string().min(1).max(64),
  targetPath: z.string().startsWith("/").max(200),
  reason: z.enum(keysOf(REPORT_REASONS), "Choose a reason."),
  details: block(600, "the details"),
})
