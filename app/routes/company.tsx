import { data, Form, Link } from "react-router"

import { AppList, keepStillOnVote } from "~/components/app-list"
import { Face, Logo } from "~/components/face"
import { LinkButton } from "~/components/link-button"
import { Page, Prose, Section } from "~/components/page"
import { useResultToast } from "~/components/saved-alert"
import { SubmitButton } from "~/components/submit-button"
import { pageMeta } from "~/lib/meta"
import { PROVINCES } from "~/lib/options"
import { displayHost } from "~/lib/url"
import {
  approveMember,
  askToJoin,
  findCompany,
  listMembers,
  makeAdmin,
  removeMember,
} from "~/server/companies.server"
import { listByCompany } from "~/server/feed.server"
import { db, getUser, requireUser } from "~/server/session.server"

import type { Route } from "./+types/company"

export async function loader({ params, context }: Route.LoaderArgs) {
  const company = await findCompany(db, params.slug)
  if (!company || company.removedAt) throw data("Not found", { status: 404 })
  const viewer = getUser(context)
  const now = Date.now()
  const [members, apps] = await Promise.all([
    listMembers(db, company.id),
    listByCompany(db, company.id, { now, viewerId: viewer?.id ?? null }),
  ])
  const me = members.find((member) => member.id === viewer?.id)
  return {
    now,
    company,
    apps,
    members: members.filter((member) => member.status === "active"),
    // Only admins see who is waiting.
    waiting:
      me?.role === "admin" ? members.filter((m) => m.status === "pending") : [],
    me: me ? { id: me.id, role: me.role, status: me.status } : null,
  }
}

export async function action({ params, request, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const company = await findCompany(db, params.slug)
  if (!company || company.removedAt) throw data("Not found", { status: 404 })
  const body = await request.formData()
  const target = String(body.get("value") ?? "")
  const isAdmin = (await listMembers(db, company.id)).some(
    (member) => member.id === user.id && member.role === "admin"
  )
  switch (body.get("intent")) {
    case "join":
      await askToJoin(db, company.id, user.id, Date.now())
      return { ok: true, message: "Asked to join. An admin will let you in." }
    case "leave":
      return await removeMember(db, company.id, user.id)
    case "approve":
      if (isAdmin) await approveMember(db, company.id, target)
      return { ok: isAdmin }
    case "make-admin":
      if (isAdmin) await makeAdmin(db, company.id, target)
      return { ok: isAdmin }
    case "remove":
      return isAdmin
        ? await removeMember(db, company.id, target)
        : { ok: false }
  }
  return { ok: false }
}

export const shouldRevalidate = keepStillOnVote

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: "Not found | Built By" }]
  const { company, apps } = loaderData
  return pageMeta({
    title: company.name,
    description:
      company.about.slice(0, 200) || `Web apps built by ${company.name}.`,
    path: `/c/${company.slug}`,
    origin: matches[0].loaderData.origin,
    noIndex: apps.length === 0,
  })
}

export default function CompanyPage({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { company, members, waiting, apps, me, now } = loaderData
  useResultToast(actionData)
  const isAdmin = me?.role === "admin"
  return (
    <Page className="gap-12">
      <header className="flex flex-col gap-5">
        <div className="flex items-center gap-5">
          <Logo
            name={company.name}
            imageKey={company.logoKey}
            className="size-16 sm:size-20"
          />
          <div className="min-w-0">
            <h1 className="font-heading text-3xl font-bold text-balance sm:text-4xl">
              {company.name}
            </h1>
            <p className="text-muted-foreground">
              {[company.city, company.province && PROVINCES[company.province]]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
        </div>
        {company.about && <Prose>{company.about}</Prose>}
        <div className="flex flex-wrap items-center gap-3">
          {company.url && (
            <a
              href={company.url}
              rel="ugc nofollow noopener"
              className="text-sm underline underline-offset-4"
            >
              {displayHost(company.url)}
            </a>
          )}
          {isAdmin ? (
            <LinkButton
              to={`/c/${company.slug}/edit`}
              variant="outline"
              size="sm"
            >
              Edit
            </LinkButton>
          ) : (
            <Form method="post">
              <SubmitButton
                intent={me ? "leave" : "join"}
                variant="outline"
                size="sm"
              >
                {me
                  ? me.status === "pending"
                    ? "Cancel request"
                    : "Leave"
                  : "Ask to join"}
              </SubmitButton>
            </Form>
          )}
        </div>
      </header>

      {waiting.length > 0 && (
        <Section title="Asking to join">
          <ul className="flex flex-col divide-y border-y">
            {waiting.map((person) => (
              <li key={person.id} className="flex items-center gap-3 py-3">
                <Face
                  name={person.name}
                  imageKey={person.avatarKey}
                  className="size-8 text-xs"
                />
                <Link
                  to={`/${person.handle}`}
                  className="min-w-0 flex-1 truncate font-medium hover:underline"
                >
                  {person.name}
                </Link>
                <MemberAction intent="approve" id={person.id}>
                  Let in
                </MemberAction>
                <MemberAction intent="remove" id={person.id}>
                  Decline
                </MemberAction>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="People">
        <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {members.map((person) => (
            <li key={person.id} className="flex items-center gap-3">
              <Face
                name={person.name}
                imageKey={person.avatarKey}
                className="size-10 text-sm"
              />
              <div className="min-w-0 flex-1">
                <Link
                  to={`/${person.handle}`}
                  className="block truncate font-medium hover:underline"
                >
                  {person.name}
                </Link>
                {person.role === "admin" && (
                  <span className="text-sm text-muted-foreground">Admin</span>
                )}
              </div>
              {isAdmin && person.id !== me?.id && (
                <div className="flex gap-1">
                  {person.role !== "admin" && (
                    <MemberAction intent="make-admin" id={person.id}>
                      Make admin
                    </MemberAction>
                  )}
                  <MemberAction intent="remove" id={person.id}>
                    Remove
                  </MemberAction>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Apps">
        {apps.length > 0 ? (
          <AppList apps={apps} now={now} />
        ) : (
          <p className="text-muted-foreground">
            No apps yet. Members can attach one from its details page.
          </p>
        )}
      </Section>
      {!isAdmin && (
        <Link
          to={`/report?type=company&id=${company.id}&path=/c/${company.slug}`}
          rel="nofollow"
          className="self-start text-sm text-muted-foreground hover:text-foreground"
        >
          Report this page
        </Link>
      )}
    </Page>
  )
}

function MemberAction({
  intent,
  id,
  children,
}: {
  intent: string
  id: string
  children: React.ReactNode
}) {
  return (
    <Form method="post">
      <input type="hidden" name="value" value={id} />
      <SubmitButton intent={intent} value={id} variant="ghost" size="xs">
        {children}
      </SubmitButton>
    </Form>
  )
}
