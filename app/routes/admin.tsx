import { Form, Link } from "react-router"

import { Page, PageHeader, Section } from "~/components/page"
import { SubmitButton } from "~/components/submit-button"
import { formatDate } from "~/lib/format"
import { REPORT_REASONS } from "~/lib/options"
import {
  listTakenDown,
  resolveAlert,
  resolveReports,
  setTakenDown,
} from "~/server/admin.server"
import { listOpenAlerts, listOpenReports } from "~/server/reports.server"
import { db, requireAdmin } from "~/server/session.server"
import { voidUncountedVotes } from "~/server/votes.server"

import type { Route } from "./+types/admin"

export async function loader({ context }: Route.LoaderArgs) {
  requireAdmin(context)
  const [reports, alerts, takenDown] = await Promise.all([
    listOpenReports(db),
    listOpenAlerts(db),
    listTakenDown(db),
  ])
  return { reports, alerts, takenDown }
}

export async function action({ context, request }: Route.ActionArgs) {
  requireAdmin(context)
  const body = await request.formData()
  const now = Date.now()
  const value = String(body.get("value") ?? "")
  const target = { type: String(body.get("type") ?? ""), id: value }
  switch (body.get("intent")) {
    case "take-down":
      await setTakenDown(db, target, true, now)
      await resolveReports(db, target, now)
      break
    case "put-back":
      await setTakenDown(db, target, false, now)
      break
    case "dismiss":
      await resolveReports(db, target, now)
      break
    case "void-votes":
      await voidUncountedVotes(db, String(body.get("appId") ?? ""), now)
      break
    case "resolve-alert":
      await resolveAlert(db, value, now)
      break
  }
  return null
}

export const meta = () => [
  { title: "Admin | Built By" },
  { name: "robots", content: "noindex" },
]

const nothing = <p className="text-muted-foreground">Nothing waiting.</p>
const row =
  "flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"

export default function Admin({ loaderData }: Route.ComponentProps) {
  const { reports, alerts, takenDown } = loaderData
  return (
    <Page className="gap-12">
      <PageHeader title="Admin" />
      <Section title="Reports" aside={reports.length || undefined}>
        {reports.length === 0 ? (
          nothing
        ) : (
          <ul className="flex flex-col divide-y border-y">
            {reports.map(({ report, reporter }) => (
              <li key={report.id} className={row}>
                <div className="min-w-0">
                  <p className="font-medium">{REPORT_REASONS[report.reason]}</p>
                  <p className="text-sm text-muted-foreground">
                    <Link
                      to={report.targetPath}
                      className="underline underline-offset-4"
                    >
                      {report.targetType} at {report.targetPath}
                    </Link>
                    , {formatDate(report.createdAt)}
                    {reporter && `, from ${reporter}`}
                  </p>
                  {report.details && (
                    <p className="mt-2 max-w-prose whitespace-pre-line">
                      {report.details}
                    </p>
                  )}
                </div>
                <Act type={report.targetType} value={report.targetId}>
                  <SubmitButton
                    intent="take-down"
                    value={report.targetId}
                    variant="destructive"
                    size="sm"
                  >
                    {report.targetType === "user" ? "Suspend" : "Take down"}
                  </SubmitButton>
                  <SubmitButton
                    intent="dismiss"
                    value={report.targetId}
                    variant="outline"
                    size="sm"
                  >
                    Leave up
                  </SubmitButton>
                </Act>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Voting alerts" aside={alerts.length || undefined}>
        {alerts.length === 0 ? (
          nothing
        ) : (
          <ul className="flex flex-col divide-y border-y">
            {alerts.map((alert) => (
              <li key={alert.id} className={row}>
                <div className="min-w-0">
                  <p className="max-w-prose">{alert.message}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(alert.createdAt)}
                  </p>
                </div>
                <Act value={alert.id} appId={alert.appId}>
                  {alert.appId && (
                    <SubmitButton
                      intent="void-votes"
                      value={alert.id}
                      variant="destructive"
                      size="sm"
                    >
                      Remove those votes
                    </SubmitButton>
                  )}
                  <SubmitButton
                    intent="resolve-alert"
                    value={alert.id}
                    variant="outline"
                    size="sm"
                  >
                    Looks fine
                  </SubmitButton>
                </Act>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Taken down" aside={takenDown.length || undefined}>
        {takenDown.length === 0 ? (
          <p className="text-muted-foreground">Nothing.</p>
        ) : (
          <ul className="flex flex-col divide-y border-y">
            {takenDown.map((item) => (
              <li key={item.type + item.id} className={row}>
                <p>
                  {item.name}{" "}
                  <span className="text-muted-foreground">({item.type})</span>
                </p>
                <Act type={item.type} value={item.id}>
                  <SubmitButton
                    intent="put-back"
                    value={item.id}
                    variant="outline"
                    size="sm"
                  >
                    Put back
                  </SubmitButton>
                </Act>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Page>
  )
}

function Act({
  type,
  value,
  appId,
  children,
}: {
  type?: string
  value: string
  appId?: string | null
  children: React.ReactNode
}) {
  return (
    <Form method="post" className="flex shrink-0 flex-wrap gap-2">
      {type && <input type="hidden" name="type" value={type} />}
      {appId && <input type="hidden" name="appId" value={appId} />}
      <input type="hidden" name="value" value={value} />
      {children}
    </Form>
  )
}
