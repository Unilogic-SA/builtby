import { handleState } from "~/server/people.server"
import { db, getViewer } from "~/server/session.server"

import type { Route } from "./+types/api.handle"

/** Is this address free? Asked while someone types one. */
export async function loader({ request, context }: Route.LoaderArgs) {
  const typed = new URL(request.url).searchParams.get("handle") ?? ""
  return handleState(db, typed.slice(0, 60), getViewer(context)?.user?.id)
}
