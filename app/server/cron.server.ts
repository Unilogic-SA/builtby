/** Connects the cron triggers in cloudflare.config.ts to the jobs. */
import { env } from "cloudflare:workers"

import { sastDay, startOfSastDay } from "~/lib/dates"

import { purgeOldChecks, runLiveChecks } from "./checks.server"
import { purgeOldEmail, sendQueuedEmail } from "./email/queue.server"
import { createSender } from "./email/sender.server"
import { createUnsubscribeToken } from "./email/unsubscribe.server"
import { visit } from "./fetching.server"
import {
  announceLaunches,
  awardWeek,
  purgeAbandonedDrafts,
  queueWeeklyEmail,
} from "./jobs.server"
import { deleteImages } from "./media.server"
import { adminEmails, db } from "./session.server"

const AWARDS = "5 22 * * SUN"
const WEEKLY_EMAIL = "0 5 * * MON"
const HALF_HOUR = 30 * 60 * 1000

export async function checkUrl(url: string) {
  const { status, ms, response } = await visit(url)
  await response?.body?.cancel()
  return { status, ms }
}

export async function runScheduled(cron: string, now: number) {
  if (cron === AWARDS) {
    const winners = await awardWeek(db, now, env.APP_URL)
    console.log({ job: "awards", winners })
    return
  }
  if (cron === WEEKLY_EMAIL) {
    console.log({
      job: "weekly-email",
      queued: await queueWeeklyEmail(db, now, env.APP_URL),
    })
    return
  }

  // The free plan gives each run 10 ms of CPU, so the quarter-hourly runs take
  // turns: live checks on the half hour, launches and email in between.
  if (Math.floor(now / 60_000) % 30 < 15) {
    const checked = await runLiveChecks(db, {
      now,
      appUrl: env.APP_URL,
      check: checkUrl,
    })
    console.log({ job: "live-checks", checked })
    return
  }
  const announced = await announceLaunches(db, now, env.APP_URL)
  const sender = createSender(env, import.meta.env.DEV)
  const email = sender
    ? await sendQueuedEmail(db, {
        sender,
        dailyLimit: Number(env.EMAIL_DAILY_LIMIT) || 0,
        adminEmails: adminEmails(),
        unsubscribeUrl: async (userId, kind) =>
          `${env.APP_URL}/unsubscribe?token=${await createUnsubscribeToken(env.APP_SECRET, userId, kind)}`,
        now,
      })
    : { waiting: "email is not set up" }
  console.log({ job: "launches-and-email", announced, ...email })

  const sinceMidnight = now - startOfSastDay(sastDay(now))
  if (sinceMidnight < HALF_HOUR) {
    await purgeOldChecks(db, now)
    await purgeOldEmail(db, now)
    await deleteImages(await purgeAbandonedDrafts(db, now))
  }
}
