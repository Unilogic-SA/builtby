/**
 * Typed view of the database. The SQL files in /migrations are the source of
 * truth for constraints and indexes; tests/schema.test.ts fails if this file
 * and the migrated database ever disagree about tables or columns.
 */
import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core"

import type {
  Accent,
  Banner,
  Category,
  Layout,
  OpenTo,
  PricePeriod,
  Province,
  ReportReason,
  Stage,
} from "../lib/options.ts"
import type { Outcome } from "../lib/live.ts"

const json = <T>(name: string) => text(name, { mode: "json" }).$type<T>()
const flag = (name: string) => integer(name, { mode: "boolean" })

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  handle: text("handle").notNull(),
  name: text("name").notNull(),
  bio: text("bio").notNull().default(""),
  based: text("based").$type<"sa" | "abroad">().notNull(),
  province: text("province").$type<Province>(),
  city: text("city").notNull().default(""),
  country: text("country"),
  links: json<string[]>("links").notNull().default([]),
  nowBuilding: text("now_building").notNull().default(""),
  openTo: json<OpenTo[]>("open_to").notNull().default([]),
  accent: text("accent").$type<Accent>().notNull().default("lime"),
  banner: text("banner").$type<Banner>().notNull().default("grid"),
  bannerKey: text("banner_key"),
  layout: text("layout").$type<Layout>().notNull().default("list"),
  avatarKey: text("avatar_key"),
  cardKey: text("card_key"),
  notifyReplies: flag("notify_replies").notNull().default(true),
  notifyLaunches: flag("notify_launches").notNull().default(true),
  notifyWeekly: flag("notify_weekly").notNull().default(false),
  suspendedAt: integer("suspended_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
})

export const companies = sqliteTable("companies", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  about: text("about").notNull().default(""),
  url: text("url"),
  province: text("province").$type<Province>(),
  city: text("city").notNull().default(""),
  logoKey: text("logo_key"),
  removedAt: integer("removed_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
})

export const companyMembers = sqliteTable(
  "company_members",
  {
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    role: text("role").$type<"admin" | "member">().notNull().default("member"),
    status: text("status")
      .$type<"pending" | "active">()
      .notNull()
      .default("pending"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.userId] })]
)

/** How someone showed an app is theirs. See ownership.server.ts. */
export type Proof = "link" | "file" | "dns"

export const apps = sqliteTable("apps", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => users.id),
  companyId: text("company_id").references(() => companies.id),
  url: text("url").notNull(),
  urlKey: text("url_key").notNull(),
  name: text("name").notNull(),
  tagline: text("tagline").notNull().default(""),
  pitch: text("pitch").notNull().default(""),
  category: text("category").$type<Category>().notNull().default("other"),
  stage: text("stage").$type<Stage>().notNull().default("live"),
  tags: json<string[]>("tags").notNull().default([]),
  builtWith: json<string[]>("built_with").notNull().default([]),
  priceCents: integer("price_cents"),
  pricePeriod: text("price_period").$type<PricePeriod>(),
  logoKey: text("logo_key"),
  previewKey: text("preview_key"),
  cardKey: text("card_key"),
  verifyToken: text("verify_token").notNull(),
  verifiedAt: integer("verified_at"),
  /** Not used any more: see migration 0006. */
  verifyMethod: text("verify_method"),
  verifiedBy: text("verified_by").$type<Proof>(),
  launchAt: integer("launch_at"),
  launchNotifiedAt: integer("launch_notified_at"),
  lastCheckedAt: integer("last_checked_at"),
  lastCheckedOn: text("last_checked_on"),
  lastStatus: integer("last_status"),
  lastResponseMs: integer("last_response_ms"),
  lastOutcome: text("last_outcome").$type<Outcome>(),
  downSince: integer("down_since"),
  hiddenAt: integer("hidden_at"),
  removedAt: integer("removed_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
})

export const appScreenshots = sqliteTable("app_screenshots", {
  id: text("id").primaryKey(),
  appId: text("app_id")
    .notNull()
    .references(() => apps.id),
  imageKey: text("image_key").notNull(),
  position: integer("position").notNull(),
  createdAt: integer("created_at").notNull(),
})

export const liveChecks = sqliteTable(
  "live_checks",
  {
    appId: text("app_id")
      .notNull()
      .references(() => apps.id),
    checkedOn: text("checked_on").notNull(),
    checkedAt: integer("checked_at").notNull(),
    outcome: text("outcome").$type<Outcome>().notNull(),
    status: integer("status"),
    responseMs: integer("response_ms").notNull(),
  },
  (t) => [primaryKey({ columns: [t.appId, t.checkedOn] })]
)

export type EmailKind = "account" | "reply" | "launch" | "weekly" | "admin"

export const emailMessages = sqliteTable("email_messages", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<EmailKind>().notNull(),
  priority: integer("priority").notNull(),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  text: text("text").notNull(),
  createdAt: integer("created_at").notNull(),
})

export const emailDeliveries = sqliteTable(
  "email_deliveries",
  {
    messageId: text("message_id")
      .notNull()
      .references(() => emailMessages.id),
    recipient: text("recipient").notNull(),
    userId: text("user_id").references(() => users.id),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    createdAt: integer("created_at").notNull(),
    sentAt: integer("sent_at"),
  },
  (t) => [primaryKey({ columns: [t.messageId, t.recipient] })]
)

export const votes = sqliteTable(
  "votes",
  {
    appId: text("app_id")
      .notNull()
      .references(() => apps.id),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: integer("created_at").notNull(),
    countsFrom: integer("counts_from").notNull(),
  },
  (t) => [primaryKey({ columns: [t.appId, t.userId] })]
)

export const awards = sqliteTable(
  "awards",
  {
    weekStart: text("week_start").notNull(),
    place: integer("place").$type<1 | 2 | 3>().notNull(),
    appId: text("app_id")
      .notNull()
      .references(() => apps.id),
    votes: integer("votes").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.weekStart, t.place] })]
)

export const reports = sqliteTable("reports", {
  id: text("id").primaryKey(),
  reporterId: text("reporter_id").references(() => users.id),
  targetType: text("target_type")
    .$type<"app" | "user" | "comment" | "update" | "company">()
    .notNull(),
  targetId: text("target_id").notNull(),
  targetPath: text("target_path").notNull(),
  reason: text("reason").$type<ReportReason>().notNull(),
  details: text("details").notNull().default(""),
  createdAt: integer("created_at").notNull(),
  resolvedAt: integer("resolved_at"),
})

export const adminAlerts = sqliteTable("admin_alerts", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(),
  appId: text("app_id").references(() => apps.id),
  message: text("message").notNull(),
  dedupeKey: text("dedupe_key").notNull(),
  createdAt: integer("created_at").notNull(),
  resolvedAt: integer("resolved_at"),
})

export const comments = sqliteTable("comments", {
  id: text("id").primaryKey(),
  appId: text("app_id")
    .notNull()
    .references(() => apps.id),
  userId: text("user_id").references(() => users.id),
  parentId: text("parent_id"),
  body: text("body").notNull(),
  createdAt: integer("created_at").notNull(),
  deletedAt: integer("deleted_at"),
})

export const userFollows = sqliteTable(
  "user_follows",
  {
    followerId: text("follower_id")
      .notNull()
      .references(() => users.id),
    followedId: text("followed_id")
      .notNull()
      .references(() => users.id),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.followerId, t.followedId] })]
)

export const appFollows = sqliteTable(
  "app_follows",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    appId: text("app_id")
      .notNull()
      .references(() => apps.id),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.appId] })]
)

export const updates = sqliteTable("updates", {
  id: text("id").primaryKey(),
  appId: text("app_id")
    .notNull()
    .references(() => apps.id),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  shippedOn: text("shipped_on").notNull(),
  createdAt: integer("created_at").notNull(),
})

export type User = typeof users.$inferSelect
export type App = typeof apps.$inferSelect
export type Company = typeof companies.$inferSelect
export type Comment = typeof comments.$inferSelect
export type Update = typeof updates.$inferSelect
