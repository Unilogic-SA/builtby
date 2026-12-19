import { desc, eq, isNull } from "drizzle-orm"

import { adminAlerts, reports, users } from "~/db/client.server"
import type { Db } from "~/db/client.server"
import { newId } from "~/lib/ids"
import { REPORT_REASONS } from "~/lib/options"
import type { ReportReason } from "~/lib/options"

import { queueEmail } from "./email/queue.server"
import { adminEmail } from "./email/templates"

export async function addReport(
  db: Db,
  input: {
    reporterId: string
    targetType: "app" | "user" | "comment" | "update" | "company"
    targetId: string
    targetPath: string
    reason: ReportReason
    details: string
    now: number
    appUrl: string
  }
) {
  const { now, appUrl, ...report } = input
  const added = await db
    .insert(reports)
    .values({ id: newId(), ...report, createdAt: now })
    .onConflictDoNothing()
    .returning({ id: reports.id })
  const [created] = added
  if (!created) return
  await queueEmail(
    db,
    {
      id: `report:${created.id}`,
      kind: "admin",
      content: adminEmail({
        title: `New report: ${REPORT_REASONS[report.reason]}`,
        detail: `Someone reported ${appUrl}${report.targetPath}. ${report.details}`,
        href: `${appUrl}/admin`,
      }),
    },
    "admins",
    now
  )
}

export async function listOpenReports(db: Db) {
  return db
    .select({ report: reports, reporter: users.handle })
    .from(reports)
    .leftJoin(users, eq(users.id, reports.reporterId))
    .where(isNull(reports.resolvedAt))
    .orderBy(desc(reports.createdAt))
    .limit(100)
}

export async function listOpenAlerts(db: Db) {
  return db
    .select()
    .from(adminAlerts)
    .where(isNull(adminAlerts.resolvedAt))
    .orderBy(desc(adminAlerts.createdAt))
    .limit(100)
}
