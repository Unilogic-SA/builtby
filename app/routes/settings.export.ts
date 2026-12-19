import { exportAccount } from "~/server/account.server"
import { db, requireUser } from "~/server/session.server"

import type { Route } from "./+types/settings.export"

export async function loader({ context, request }: Route.LoaderArgs) {
  const user = requireUser(context, request)
  const everything = await exportAccount(db, user.id, Date.now())
  return new Response(JSON.stringify(everything, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="builtby-${user.handle}.json"`,
      "Cache-Control": "private, no-store",
    },
  })
}
