import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"

import {
  apps,
  comments,
  companies,
  companyMembers,
  emailDeliveries,
  emailMessages,
  updates,
  users,
  votes,
} from "../app/db/client.server"
import type { User } from "../app/db/client.server"
import { DAY } from "../app/lib/dates"
import { deleteAccount, exportAccount } from "../app/server/account.server"
import {
  addComment,
  listComments,
  removeComment,
} from "../app/server/comments.server"
import { sendQueuedEmail, turnOff } from "../app/server/email/queue.server"
import { createSender } from "../app/server/email/sender.server"
import type { OutgoingEmail } from "../app/server/email/sender.server"
import {
  createUnsubscribeToken,
  readUnsubscribeToken,
} from "../app/server/email/unsubscribe.server"
import { setAppFollow, setUserFollow } from "../app/server/follows.server"
import { announceLaunches } from "../app/server/jobs.server"
import { handleState } from "../app/server/people.server"
import { postUpdate } from "../app/server/updates.server"
import { aUser, NOW, seedApp, testDb } from "./db"

const appUrl = "https://builtby.test"
let t: Awaited<ReturnType<typeof testDb>>
beforeEach(async () => {
  await t?.close()
  t = await testDb()
})
afterAll(() => t.close())

async function person(values: Partial<User> = {}) {
  const [row] = await t.db.insert(users).values(aUser(values)).returning()
  return row!
}
async function launched() {
  const { app, owner } = await seedApp(t.db)
  const [appRow] = await t.db.select().from(apps).where(eq(apps.id, app.id))
  const [maker] = await t.db.select().from(users).where(eq(users.id, owner.id))
  return { app: appRow!, maker: maker! }
}
async function sendAll(dailyLimit = 95, now = NOW) {
  const outbox: OutgoingEmail[] = []
  const result = await sendQueuedEmail(t.db, {
    sender: { send: async (emails) => void outbox.push(...emails) },
    dailyLimit,
    adminEmails: ["admin@example.com"],
    unsubscribeUrl: async (id, kind) => `${appUrl}/unsubscribe?${id}.${kind}`,
    now,
  })
  return { ...result, outbox }
}

describe("claiming a handle", () => {
  it("says whether it's free, and offers one that is", async () => {
    const taken = { ...aUser(), handle: "thabo" }
    await t.db.insert(users).values(taken)
    expect(await handleState(t.db, "thabo-codes")).toMatchObject({ free: true })
    expect(await handleState(t.db, "Thabo")).toMatchObject({
      free: false,
      suggestion: "thabo-dev",
    })
    expect(await handleState(t.db, "thabo", taken.id)).toMatchObject({
      free: true,
    })
    expect(await handleState(t.db, "admin")).toMatchObject({ free: false })
  })
})

describe("comments", () => {
  it("keep replies one level deep and label the maker", async () => {
    const { app, maker } = await launched()
    const reader = await person()
    const say = (author: User, replyTo: string | null, now: number) =>
      addComment(t.db, { app, author, body: "Hello", replyTo, now, appUrl })

    const first = await say(reader, null, NOW)
    if (!first.ok) throw new Error(first.message)
    const reply = await say(maker, first.id, NOW + 1)
    if (!reply.ok) throw new Error(reply.message)
    await say(reader, reply.id, NOW + 2)

    const [thread, ...rest] = await listComments(t.db, app)
    expect(rest).toHaveLength(0)
    expect(thread!.isMaker).toBe(false)
    expect(thread!.replies.map((r) => r.isMaker)).toEqual([true, false])
    expect(thread!.replies.every((r) => r.replies.length === 0)).toBe(true)
  })

  it("can only be removed by their author or an admin", async () => {
    const { app } = await launched()
    const [author, other] = [await person(), await person()]
    const added = await addComment(t.db, {
      app,
      author,
      body: "Hi",
      replyTo: null,
      now: NOW,
      appUrl,
    })
    if (!added.ok) throw new Error(added.message)
    const remove = (userId: string, isAdmin = false) =>
      removeComment(t.db, { id: added.id, userId, isAdmin, now: NOW })
    expect(await remove(other.id)).toBe(false)
    expect(await remove(other.id, true)).toBe(true)
  })

  it("email the maker, but not about their own comments", async () => {
    const { app, maker } = await launched()
    const reader = await person()
    await addComment(t.db, {
      app,
      author: maker,
      body: "Ask me anything",
      replyTo: null,
      now: NOW,
      appUrl,
    })
    await addComment(t.db, {
      app,
      author: reader,
      body: "<b>Nice</b>",
      replyTo: null,
      now: NOW,
      appUrl,
    })
    const { outbox } = await sendAll()
    expect(outbox.map((mail) => mail.to)).toEqual([maker.email])
    expect(outbox[0]!.html).not.toContain("<b>Nice</b>")
    expect(outbox[0]!.unsubscribeUrl).toContain(`${maker.id}.reply`)
  })
})

describe("follows and email", () => {
  it("tell followers about a launch once", async () => {
    const { app, maker } = await launched()
    const [fan, quiet] = [
      await person(),
      await person({ notifyLaunches: false }),
    ]
    for (const { id } of [fan, quiet]) {
      await setUserFollow(t.db, {
        followerId: id,
        followedId: maker.id,
        on: true,
        now: NOW,
      })
    }
    await announceLaunches(t.db, NOW, appUrl)
    await announceLaunches(t.db, NOW, appUrl)
    const { outbox } = await sendAll()
    expect(outbox.map((mail) => mail.to)).toEqual([fan.email])
    expect(outbox[0]!.text).toContain(app.name)
  })

  it("allow one update a day, and tell the app's followers", async () => {
    const { app } = await launched()
    const fan = await person()
    await setAppFollow(t.db, {
      userId: fan.id,
      appId: app.id,
      on: true,
      now: NOW,
    })
    const post = (now: number) =>
      postUpdate(t.db, { app, title: "Works offline", body: "", now, appUrl })
    expect(await post(NOW)).toMatchObject({ ok: true })
    expect(await post(NOW + 1000)).toMatchObject({ ok: false })
    expect(await post(NOW + DAY)).toMatchObject({ ok: true })
    expect((await sendAll()).outbox).toHaveLength(2)
  })

  it("stay within the daily limit and carry on tomorrow", async () => {
    const { maker } = await launched()
    for (let i = 0; i < 3; i++) {
      const fan = await person()
      await setUserFollow(t.db, {
        followerId: fan.id,
        followedId: maker.id,
        on: true,
        now: NOW,
      })
    }
    await announceLaunches(t.db, NOW, appUrl)
    expect((await sendAll(2)).sent).toBe(2)
    expect((await sendAll(2)).sent).toBe(0)
    expect((await sendAll(2, NOW + DAY)).sent).toBe(1)
  })

  it("keep a failed email for another try", async () => {
    const { app } = await launched()
    const author = await person()
    await addComment(t.db, {
      app,
      author,
      body: "Hi",
      replyTo: null,
      now: NOW,
      appUrl,
    })
    const result = await sendQueuedEmail(t.db, {
      sender: {
        send: async () => {
          throw new Error("provider is down")
        },
      },
      dailyLimit: 95,
      adminEmails: [],
      unsubscribeUrl: async () => "",
      now: NOW,
    })
    expect(result).toEqual({ sent: 0, failed: 1 })
    expect((await sendAll()).sent).toBe(1)
  })

  it("stop at once when someone unsubscribes", async () => {
    const { app, maker } = await launched()
    const author = await person()
    await addComment(t.db, {
      app,
      author,
      body: "Hi",
      replyTo: null,
      now: NOW,
      appUrl,
    })
    await turnOff(t.db, maker.id, "reply")
    expect((await sendAll()).sent).toBe(0)
  })

  it("wait in the queue when a live site has no email provider yet", () => {
    const env = { EMAIL_FROM: "Built By <hello@example.com>" }
    expect(createSender(env, false)).toBeNull()
    expect(createSender(env, true)).not.toBeNull()
    expect(
      createSender({ ...env, RESEND_API_KEY: "re_1" }, false)
    ).not.toBeNull()
  })

  it("send a full batch and mark every one", async () => {
    const { app, maker } = await launched()
    for (let i = 0; i < 60; i++) {
      const fan = await person()
      await setUserFollow(t.db, {
        followerId: fan.id,
        followedId: maker.id,
        on: true,
        now: NOW,
      })
    }
    await announceLaunches(t.db, NOW, appUrl)
    expect(app.launchNotifiedAt).toBeNull()
    expect((await sendAll()).sent).toBe(50)
    expect((await sendAll()).sent).toBe(10)
    expect((await sendAll()).sent).toBe(0)
  })

  it("only accept unsubscribe links we signed", async () => {
    const token = await createUnsubscribeToken("secret", "user-1", "weekly")
    expect(await readUnsubscribeToken("secret", token)).toEqual({
      userId: "user-1",
      kind: "weekly",
    })
    expect(await readUnsubscribeToken("other", token)).toBeNull()
    expect(
      await readUnsubscribeToken("secret", token.replace("user-1", "user-2"))
    ).toBeNull()
    expect(
      await readUnsubscribeToken("secret", token.replace("weekly", "reply"))
    ).toBeNull()
    expect(await readUnsubscribeToken("secret", "nonsense")).toBeNull()
  })
})

describe("leaving", () => {
  it("removes everything about a person and keeps other people's words", async () => {
    const { app, maker } = await launched()
    const { app: otherApp } = await launched()
    const friend = await person()
    const asked = await addComment(t.db, {
      app: otherApp,
      author: maker,
      body: "My private thought",
      replyTo: null,
      now: NOW,
      appUrl,
    })
    if (!asked.ok) throw new Error(asked.message)
    await addComment(t.db, {
      app: otherApp,
      author: friend,
      body: "Good point",
      replyTo: asked.id,
      now: NOW,
      appUrl,
    })
    await t.db.insert(votes).values({
      appId: otherApp.id,
      userId: maker.id,
      createdAt: NOW,
      countsFrom: NOW,
    })
    await setAppFollow(t.db, {
      userId: friend.id,
      appId: app.id,
      on: true,
      now: NOW,
    })
    await postUpdate(t.db, {
      app,
      title: "Something new",
      body: "",
      now: NOW,
      appUrl,
    })

    const before = await exportAccount(t.db, maker.id, NOW)
    expect(JSON.stringify(before)).toContain("My private thought")
    expect(JSON.stringify(before)).not.toContain(friend.email)

    await deleteAccount(t.db, maker.id, NOW)

    expect(await t.db.select().from(apps)).toHaveLength(1)
    expect(await t.db.select().from(votes)).toHaveLength(0)
    expect(await t.db.select().from(updates)).toHaveLength(0)
    const left = await t.db.select().from(comments).orderBy(comments.parentId)
    expect(left.map((c) => [c.body, c.userId])).toEqual([
      ["", null],
      ["Good point", friend.id],
    ])
    for (const table of [users, comments, emailMessages, emailDeliveries]) {
      const rows = JSON.stringify(await t.db.select().from(table))
      expect(rows).not.toContain("My private thought")
      expect(rows).not.toContain(maker.email)
      expect(rows).not.toContain("Something new")
    }
  })

  it("hands a company to the next member, or removes an empty one", async () => {
    const [boss, second] = [await person(), await person()]
    for (const id of ["shared", "solo"]) {
      await t.db
        .insert(companies)
        .values({ id, slug: id, name: id, createdAt: NOW, updatedAt: NOW })
      await t.db.insert(companyMembers).values({
        companyId: id,
        userId: boss.id,
        role: "admin",
        status: "active",
        createdAt: NOW,
      })
    }
    await t.db.insert(companyMembers).values({
      companyId: "shared",
      userId: second.id,
      role: "member",
      status: "active",
      createdAt: NOW,
    })
    await deleteAccount(t.db, boss.id, NOW)
    expect(await t.db.select({ id: companies.id }).from(companies)).toEqual([
      { id: "shared" },
    ])
    const members = await t.db.select().from(companyMembers)
    expect(members).toMatchObject([{ userId: second.id, role: "admin" }])
  })
})
