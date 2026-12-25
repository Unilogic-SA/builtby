/**
 * LOCAL DEVELOPMENT ONLY. Sign in as anyone without Supabase. This route is
 * left out of production builds (see routes.ts), and the cookie it sets is
 * ignored there too (see session.server.ts).
 */
import { asc, notLike } from "drizzle-orm"
import { data, Form, redirect } from "react-router"

import { TextField } from "~/components/fields"
import { Page, PageHeader } from "~/components/page"
import { SubmitButton } from "~/components/submit-button"
import { Button } from "~/components/ui/button"
import { FieldGroup } from "~/components/ui/field"
import { users } from "~/db/client.server"
import { safeNext } from "~/lib/url"
import { db, devCookie } from "~/server/session.server"
import type { Claims } from "~/server/token.server"

import type { Route } from "./+types/auth.dev"

export const meta = () => [{ title: "Developer sign-in | Built By" }]

export async function loader() {
  if (!import.meta.env.DEV) throw data("Not found", { status: 404 })
  return {
    people: await db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(notLike(users.handle, "sample-voter-%"))
      .orderBy(asc(users.createdAt))
      .limit(50),
  }
}

export async function action({ request }: Route.ActionArgs) {
  if (!import.meta.env.DEV) throw data("Not found", { status: 404 })
  const form = await request.formData()
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase()
  const claims: Claims = {
    sub:
      String(form.get("id") ?? "") ||
      `dev-${email.replace(/[^a-z0-9]+/g, "-")}`,
    email,
    exp: 0,
    name: String(form.get("name") ?? ""),
    vouched: true,
  }
  const next = safeNext(new URL(request.url).searchParams.get("next"))
  return redirect(next, {
    headers: { "Set-Cookie": await devCookie.serialize(claims) },
  })
}

export default function DevSignIn({ loaderData }: Route.ComponentProps) {
  return (
    <Page narrow>
      <PageHeader title="Developer sign-in">
        Only on your own computer. Pick someone from the sample data, or start
        as a new person.
      </PageHeader>
      <ul className="flex flex-col divide-y border-y">
        {loaderData.people.map((person) => (
          <li key={person.id}>
            <Form
              method="post"
              className="flex items-center justify-between gap-4 py-3"
            >
              <input type="hidden" name="id" value={person.id} />
              <input type="hidden" name="email" value={person.email} />
              <span className="min-w-0 text-sm">
                {person.name}{" "}
                <span className="text-muted-foreground">{person.email}</span>
              </span>
              <Button type="submit" variant="outline" size="sm">
                Use
              </Button>
            </Form>
          </li>
        ))}
      </ul>
      <Form method="post">
        <FieldGroup>
          <TextField label="Name" name="name" defaultValue="Nomsa Tester" />
          <TextField
            label="Email"
            name="email"
            type="email"
            defaultValue="nomsa@example.com"
          />
          <SubmitButton>Sign in as someone new</SubmitButton>
        </FieldGroup>
      </Form>
    </Page>
  )
}
