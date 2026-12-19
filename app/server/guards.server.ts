import { data } from "react-router"

import { findApp } from "./apps.server"
import { db, getViewer, requireUser } from "./session.server"

type Context = Parameters<typeof requireUser>[0]

/** The app, if the person asking owns it (or is an admin). Otherwise a 404. */
export async function requireOwnApp(
  context: Context,
  request: Request,
  slug: string
) {
  const user = requireUser(context, request)
  const found = await findApp(db, slug)
  const isAdmin = getViewer(context)?.isAdmin ?? false
  if (!found || (found.app.ownerId !== user.id && !isAdmin)) {
    throw data("Not found", { status: 404 })
  }
  return { ...found, user }
}
