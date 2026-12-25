import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { apps, users } from "../app/db/client.server"
import type { Proof } from "../app/db/client.server"
import { DAY, sastDay, startOfSastDay } from "../app/lib/dates"
import { parsePublicUrl, safeNext, urlKey } from "../app/lib/url"
import {
  canAddUrl,
  changeUrl,
  createDraft,
  launchMoment,
  markVerified,
  setLaunchDay,
} from "../app/server/apps.server"
import { cleanName, decode } from "../app/server/metadata.server"
import { parseTxt } from "../app/server/ownership.server"
import { aUser, NOW, seedApp, testDb } from "./db"

const appUrl = "https://builtby.test"
let t: Awaited<ReturnType<typeof testDb>>
beforeAll(async () => void (t = await testDb()))
afterAll(() => t.close())

const read = async (id: string) =>
  (await t.db.select().from(apps).where(eq(apps.id, id)))[0]!

describe("adding an app", () => {
  it("starts as an unproven draft with a name from its page", async () => {
    const owner = aUser()
    await t.db.insert(users).values(owner)
    const { slug } = await createDraft(t.db, {
      ownerId: owner.id,
      url: new URL("https://kasiledger.example.com/"),
      name: "Kasi Ledger",
      description: "Invoices for traders. And more.",
      logoKey: null,
      previewKey: null,
      now: NOW,
    })
    expect(slug).toBe("kasi-ledger")
    const [app] = await t.db.select().from(apps).where(eq(apps.slug, slug))
    expect(app).toMatchObject({
      verifiedAt: null,
      launchAt: null,
      tagline: "Invoices for traders.",
    })
  })

  it("refuses an address someone else has proved is theirs", async () => {
    const { app } = await seedApp(t.db)
    const url = new URL(app.url)
    expect(
      await canAddUrl(t.db, { ownerId: "someone-else", url })
    ).toMatchObject({ ok: false })
    expect(await canAddUrl(t.db, { ownerId: app.ownerId, url })).toMatchObject({
      existingSlug: app.slug,
    })
  })
})

describe("proof", () => {
  const prove = async (id: string, status: number | null, now = NOW) =>
    markVerified(t.db, {
      app: await read(id),
      method: "link",
      check: { status, ms: 80 },
      now,
      appUrl,
    })

  it("is only accepted from an app that works", async () => {
    const { app } = await seedApp(t.db, { verifiedAt: null })
    expect(await prove(app.id, 500)).toMatchObject({ ok: false })
    expect(await prove(app.id, null)).toMatchObject({ ok: false })
    expect((await read(app.id)).verifiedAt).toBeNull()
    expect(await prove(app.id, 200)).toMatchObject({ ok: true })
  })

  it("goes to one owner per address", async () => {
    const { app: first } = await seedApp(t.db)
    const { app: second } = await seedApp(t.db, {
      verifiedAt: null,
      urlKey: first.urlKey,
    })
    expect(await prove(second.id, 200)).toMatchObject({ ok: false })
  })

  it("launches now if the launch day passed while waiting", async () => {
    const { app } = await seedApp(t.db, {
      verifiedAt: null,
      launchAt: NOW - 3 * DAY,
    })
    await prove(app.id, 200)
    expect((await read(app.id)).launchAt).toBe(NOW)
  })
})

describe("moving to another address", () => {
  const move = async (id: string, url: string) =>
    changeUrl(t.db, await read(id), new URL(url), NOW)
  const at = (path: string, method: Proof) => ({
    url: `https://sites.example.com${path}`,
    urlKey: `sites.example.com${path}`,
    verifiedBy: method,
  })

  it("needs a new proof on another domain, and never relaunches", async () => {
    const { app } = await seedApp(t.db, { verifiedBy: "dns" })
    expect(await move(app.id, "https://new.example.com/")).toEqual({
      ok: true,
      needsProof: true,
    })
    expect(await read(app.id)).toMatchObject({
      verifiedAt: null,
      launchNotifiedAt: NOW,
    })
    expect((await read(app.id)).verifyToken).not.toBe(app.verifyToken)
  })

  it("needs a new proof for the page next door when a line in the page proved it", async () => {
    const { app } = await seedApp(t.db, at("/mine", "link"))
    expect(await move(app.id, "https://sites.example.com/yours")).toEqual({
      ok: true,
      needsProof: true,
    })
  })

  it("stays proven when a file at the root covers the site", async () => {
    const { app } = await seedApp(t.db, at("/first", "file"))
    expect(
      await move(app.id, "https://sites.example.com/second")
    ).toMatchObject({ ok: true, needsProof: false })
  })

  it("stays proven when DNS covers the whole domain", async () => {
    const { app } = await seedApp(t.db, at("/one", "dns"))
    expect(await move(app.id, "https://sites.example.com/two")).toEqual({
      ok: true,
      needsProof: false,
    })
    expect((await read(app.id)).verifiedAt).not.toBeNull()
  })

  it("can't land on an address someone else has proved", async () => {
    await seedApp(t.db, at("/taken", "dns"))
    const { app } = await seedApp(t.db, at("/free", "dns"))
    expect(await move(app.id, "https://sites.example.com/taken")).toMatchObject(
      { ok: false }
    )
    expect((await read(app.id)).urlKey).toBe("sites.example.com/free")
  })
})

describe("launch day", () => {
  const today = sastDay(NOW)

  it("is today, or midnight in South Africa on a later day", () => {
    expect(launchMoment(today, NOW)).toEqual({ ok: true, at: NOW })
    expect(launchMoment("2026-12-21", NOW)).toEqual({
      ok: true,
      at: startOfSastDay("2026-12-21"),
    })
    for (const day of ["2026-12-15", "2027-12-01", "soon", ""]) {
      expect(launchMoment(day, NOW)).toMatchObject({ ok: false })
    }
  })

  it("is fixed once the app has launched", async () => {
    const { app } = await seedApp(t.db)
    expect(
      await setLaunchDay(t.db, await read(app.id), today, NOW)
    ).toMatchObject({ ok: false })
  })
})

describe("web addresses", () => {
  it("must be public and secure", () => {
    expect(parsePublicUrl("kasiledger.co.za")).toMatchObject({ ok: true })
    for (const bad of [
      "",
      "http://kasiledger.co.za",
      "https://localhost",
      "https://127.0.0.1",
      "https://2130706433",
      "https://0x7f.1",
      "https://[::1]/",
      "https://169.254.169.254/latest",
      "https://router.lan",
      "https://kasiledger.co.za:8080",
      "https://me:secret@kasiledger.co.za",
      "javascript:alert(1)",
      "file:///etc/passwd",
      "intranet",
    ]) {
      expect(parsePublicUrl(bad), bad).toMatchObject({ ok: false })
    }
  })

  it("match however they were typed", () => {
    expect(urlKey(new URL("https://www.Kasi.co.za/App/"))).toBe(
      "kasi.co.za/app"
    )
  })

  it("only send people back to this site", () => {
    expect(safeNext("/apps/x?y=1")).toBe("/apps/x?y=1")
    for (const bad of [
      "//evil.com",
      "https://evil.com",
      "/\\evil.com",
      "/\t/evil.com",
      null,
    ]) {
      expect(safeNext(bad)).toBe("/")
    }
  })
})

describe("reading other people's pages", () => {
  it("finds the name in a title", () => {
    expect(cleanName("Kasi Ledger | Invoices for traders", "")).toBe(
      "Kasi Ledger"
    )
    expect(cleanName("Home - Kasi", "Kasi Ledger")).toBe("Kasi Ledger")
    expect(decode("Tom &amp; Jerry&#39;s")).toBe("Tom & Jerry's")
  })

  it("joins DNS records that arrive in pieces", () => {
    expect(parseTxt('"builtby-" "verification=abc"')).toBe(
      "builtby-verification=abc"
    )
    expect(parseTxt("plain")).toBe("plain")
  })
})
