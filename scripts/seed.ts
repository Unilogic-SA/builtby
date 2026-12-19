/**
 * Fills the local database with made-up people and apps. Safe to run again:
 * it replaces its own rows and leaves anything you added alone.
 *
 * Every person, company and app here is invented. Addresses end in .example,
 * which never resolves, so the local live check will mark these apps as down.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  addDays,
  DAY,
  sastDay,
  startOfSastDay,
  weekStart,
} from "../app/lib/dates.ts"
import { voteCountsFrom } from "../app/lib/votes.ts"
import { BUCKET, cf, runSql } from "./local.ts"
import { logo, preview } from "./pictures.ts"
import { APPS, COMPANIES, PEOPLE } from "./sample-data.ts"

const HOUR = 60 * 60 * 1000
const now = Date.now()

type Value = string | number | boolean | null | string[]
const sql = (value: Value) => {
  if (value === null) return "NULL"
  if (typeof value === "number") return String(Math.round(value))
  if (typeof value === "boolean") return value ? "1" : "0"
  const text = Array.isArray(value) ? JSON.stringify(value) : value
  return `'${text.replaceAll("'", "''")}'`
}
const statements: string[] = []
const insert = (table: string, row: Record<string, Value>) =>
  statements.push(
    `INSERT INTO ${table} (${Object.keys(row).join(", ")}) VALUES (${Object.values(row).map(sql).join(", ")})`
  )

/** Same "random" numbers every run, so screenshots stay comparable. */
function random(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

// Children go first; deleting people and apps then clears the rest.
statements.push(
  "DELETE FROM email_messages WHERE id LIKE 'seed-%'",
  "DELETE FROM admin_alerts WHERE id LIKE 'seed-%'",
  "DELETE FROM reports WHERE id LIKE 'seed-%'",
  "DELETE FROM companies WHERE id LIKE 'seed-%'",
  "DELETE FROM users WHERE id LIKE 'seed-%'"
)

for (const [i, person] of PEOPLE.entries()) {
  const {
    key,
    joinedDaysAgo = 60 + i * 11,
    links = [],
    openTo = [],
    ...rest
  } = person
  insert("users", {
    id: `seed-${key}`,
    email: `${key}@example.com`,
    handle: key,
    name: rest.name,
    bio: rest.bio ?? "",
    based: rest.country ? "abroad" : "sa",
    province: rest.province ?? null,
    city: rest.city,
    country: rest.country ?? null,
    links,
    now_building: rest.nowBuilding ?? "",
    open_to: openTo,
    accent: rest.accent ?? "lime",
    banner: rest.banner ?? "grid",
    layout: rest.layout ?? "list",
    notify_weekly: i % 3 === 0,
    created_at: now - joinedDaysAgo * DAY,
    updated_at: now,
  })
}

// Matches ADMIN_EMAILS in .env.example, so /admin opens for this person.
insert("users", {
  id: "seed-admin",
  email: "admin@example.com",
  handle: "sample-admin",
  name: "Sample Admin",
  based: "sa",
  province: "gauteng",
  created_at: now - 200 * DAY,
  updated_at: now,
})

// People who only vote. Nobody sees their pages unless they look.
const VOTERS = 70
for (let i = 1; i <= VOTERS; i++) {
  const isNew = i > 64
  insert("users", {
    id: `seed-voter-${i}`,
    email: `voter${i}@example.com`,
    handle: `sample-voter-${i}`,
    name: `Sample Voter ${i}`,
    based: "sa",
    province: "gauteng",
    created_at: isNew ? now - DAY : now - (20 + i) * DAY,
    updated_at: now,
  })
}

for (const company of COMPANIES) {
  insert("companies", {
    id: `seed-${company.slug}`,
    slug: company.slug,
    name: company.name,
    about: company.about,
    url: company.url,
    province: company.province,
    city: company.city,
    created_at: now - 50 * DAY,
    updated_at: now,
  })
  company.members.forEach((key, i) =>
    insert("company_members", {
      company_id: `seed-${company.slug}`,
      user_id: `seed-${key}`,
      role: i === 0 ? "admin" : "member",
      status: key === company.pending ? "pending" : "active",
      created_at: now - (50 - i) * DAY,
    })
  )
}

const thisMonday = startOfSastDay(weekStart(now))
const lastMonday = startOfSastDay(addDays(weekStart(now), -7))
const launchTimes = {
  thisWeek: (hours: number) => Math.max(thisMonday, now - hours * HOUR),
  lastWeek: (hours: number) => lastMonday + hours * HOUR,
  earlier: (hours: number) => lastMonday - hours * HOUR,
  soon: (hours: number) =>
    startOfSastDay(addDays(sastDay(now), Math.ceil(hours / 24))),
}

const pictures: [key: string, bytes: Buffer][] = []
const lastWeek: { id: string; votes: number }[] = []

for (const [i, app] of APPS.entries()) {
  const id = `seed-${app.slug}`
  const [when, hours] = app.launch
  const launchAt = launchTimes[when](hours)
  const [shape, ink, paper] = app.logo
  const logoKey = `logo/seed${i}.png`
  const previewKey = app.preview === undefined ? null : `preview/seed${i}.png`
  pictures.push([logoKey, logo(shape, ink, paper)])
  if (previewKey)
    pictures.push([
      previewKey,
      preview(
        paper === "#ffffff" ? ink : paper,
        paper === "#ffffff" ? "#ffffff" : ink,
        app.preview === "dark",
        i
      ),
    ])

  const down = app.health === "down"
  const guarded = app.health === "guarded"
  const ms = 90 + Math.round(random(i + 1) * 500)
  insert("apps", {
    id,
    slug: app.slug,
    owner_id: `seed-${app.maker}`,
    company_id: app.company ? `seed-${app.company}` : null,
    url: `https://${app.slug.replaceAll("-", "")}.example/`,
    url_key: `${app.slug.replaceAll("-", "")}.example`,
    name: app.name,
    tagline: app.tagline,
    pitch: app.pitch,
    category: app.category,
    stage: app.stage,
    tags: app.tags,
    built_with: app.builtWith,
    price_cents: app.price?.[0] ?? null,
    price_period: app.price?.[1] ?? null,
    logo_key: logoKey,
    preview_key: previewKey,
    verify_token: `seed-token-${i}`,
    verified_at: Math.min(launchAt, now) - DAY,
    verify_method: i % 3 === 0 ? "dns" : "meta",
    launch_at: launchAt,
    launch_notified_at: launchAt <= now ? launchAt : null,
    last_checked_at: now - 2 * HOUR,
    last_checked_on: sastDay(now - 2 * HOUR),
    last_status: down ? 503 : guarded ? 403 : 200,
    last_response_ms: ms,
    last_outcome: down ? "down" : guarded ? "guarded" : "up",
    down_since: down ? now - 2 * DAY : null,
    created_at: launchAt - 3 * DAY,
    updated_at: now,
  })

  const age = Math.min(30, Math.floor((now - (launchAt - 2 * DAY)) / DAY) + 1)
  const checks: string[] = []
  for (let d = 0; d < age; d++) {
    const wobble = random(i * 100 + d)
    const bad = down ? d < 3 : wobble > 0.985
    const outcome = bad ? "down" : guarded ? "guarded" : "up"
    const took = Math.round(
      ms * (0.75 + wobble * 0.6) + (wobble > 0.93 ? 900 : 0)
    )
    checks.push(
      `(${[id, sastDay(now - d * DAY), now - d * DAY, outcome, bad ? 503 : guarded ? 403 : 200, took].map(sql).join(", ")})`
    )
  }
  if (checks.length > 0) {
    statements.push(
      `INSERT INTO live_checks (app_id, checked_on, checked_at, outcome, status, response_ms) VALUES ${checks.join(", ")}`
    )
  }

  if (launchAt > now) continue
  const votes: string[] = []
  for (let v = 0; v < app.votes; v++) {
    const voter = ((i * 17 + v) % VOTERS) + 1
    const span = Math.min(now - launchAt, 5 * DAY)
    const at = launchAt + random(i * 1000 + v) * span
    const joined = voter > 64 ? now - DAY : now - (20 + voter) * DAY
    votes.push(
      `(${[id, `seed-voter-${voter}`, at, voteCountsFrom(at, joined)].map(sql).join(", ")})`
    )
  }
  if (votes.length > 0) {
    statements.push(
      `INSERT INTO votes (app_id, user_id, created_at, counts_from) VALUES ${votes.join(", ")}`
    )
  }
  if (when === "lastWeek") lastWeek.push({ id, votes: app.votes })

  app.updates?.forEach(([daysAgo, title, body], n) => {
    const at = now - daysAgo * DAY - 3 * HOUR
    insert("updates", {
      id: `seed-update-${i}-${n}`,
      app_id: id,
      title,
      body,
      shipped_on: sastDay(at),
      created_at: at,
    })
  })
  app.comments?.forEach(([who, body, replies = []], n) => {
    const at = launchAt + (n + 1) * 0.12 * Math.min(now - launchAt, 2 * DAY)
    const parent = `seed-comment-${i}-${n}`
    insert("comments", {
      id: parent,
      app_id: id,
      user_id: `seed-${who}`,
      body,
      created_at: at,
    })
    replies.forEach(([replier, text], r) =>
      insert("comments", {
        id: `${parent}-${r}`,
        app_id: id,
        user_id: `seed-${replier}`,
        parent_id: parent,
        body: text,
        created_at: at + (r + 1) * 0.02 * (now - launchAt),
      })
    )
  })
}

lastWeek
  .sort((a, b) => b.votes - a.votes)
  .slice(0, 3)
  .forEach(({ id, votes }, i) =>
    insert("awards", {
      week_start: addDays(weekStart(now), -7),
      place: i + 1,
      app_id: id,
      votes,
      created_at: thisMonday + 5 * 60_000,
    })
  )

for (const [i, person] of PEOPLE.entries()) {
  for (let f = 1; f <= 2 + (i % 4); f++) {
    const other = PEOPLE[(i + f * 2) % PEOPLE.length]!
    if (other.key === person.key) continue
    statements.push(
      `INSERT OR IGNORE INTO user_follows VALUES ('seed-${person.key}', 'seed-${other.key}', ${now - f * DAY})`
    )
  }
}

insert("reports", {
  id: "seed-report",
  reporter_id: "seed-pieter",
  target_type: "app",
  target_id: "seed-loadmate",
  target_path: "/apps/loadmate",
  reason: "broken",
  details: "It's been giving me an error since Thursday.",
  created_at: now - 5 * HOUR,
})
insert("admin_alerts", {
  id: "seed-alert",
  kind: "vote-burst",
  app_id: "seed-ryd",
  message: "6 new accounts voted for Ryd within an hour.",
  dedupe_key: "seed-alert",
  created_at: now - 3 * HOUR,
})

runSql(statements)

console.log("Adding sample pictures. This takes about a minute.")
const folder = mkdtempSync(join(tmpdir(), "builtby-"))
try {
  for (const [key, bytes] of pictures) {
    const file = join(folder, "picture.png")
    writeFileSync(file, bytes)
    cf(
      "r2",
      "objects",
      "put",
      key,
      "--bucket-name",
      BUCKET,
      "--content-type",
      "image/png",
      "--file",
      file
    )
  }
} finally {
  rmSync(folder, { recursive: true, force: true })
}
console.log(
  `Added ${PEOPLE.length} builders, ${APPS.length} apps and ${COMPANIES.length} companies.`
)
