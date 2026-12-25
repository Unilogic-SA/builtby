/**
 * Deletes the sign-in record of the person who calls it, and nobody else's.
 *
 * It runs on Supabase, which hands it the project's secret key, so that key
 * never has to be copied anywhere. The person is whoever Supabase Auth says
 * the access token belongs to: there is no way to name someone else.
 *
 * Deployed without the platform's own token check (verify_jwt), which only
 * understands older keys. The check below replaces it.
 */
declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Promise<Response>): void
}

const answer = (status: number, deleted: boolean) =>
  Response.json({ deleted }, { status })

function secretKey(): string {
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}")
  return keys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return answer(405, false)
  const token = /^Bearer (.+)$/.exec(
    request.headers.get("Authorization") ?? ""
  )?.[1]
  if (!token) return answer(401, false)

  const auth = `${Deno.env.get("SUPABASE_URL")}/auth/v1`
  const key = secretKey()
  const who = await fetch(`${auth}/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
  })
  if (!who.ok) return answer(401, false)
  const { id, role } = (await who.json()) as { id?: unknown; role?: unknown }
  if (typeof id !== "string" || !id || role !== "authenticated") {
    return answer(401, false)
  }

  const removed = await fetch(`${auth}/admin/users/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { apikey: key },
  })
  if (!removed.ok) console.error("Could not delete", removed.status)
  return removed.ok ? answer(200, true) : answer(502, false)
})
