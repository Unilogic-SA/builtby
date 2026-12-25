import { data } from "react-router"

import { cardTarget } from "~/server/cards.server"
import { deleteImages, saveCard } from "~/server/media.server"
import { db, getUser } from "~/server/session.server"

import type { Route } from "./+types/api.card"

/** Takes a share card that its owner's browser has drawn. */
export async function action({ request, context }: Route.ActionArgs) {
  const user = getUser(context)
  if (!user) throw data("Not found", { status: 404 })
  const form = await request.formData()
  const text = (name: string) => String(form.get(name) ?? "")
  const version = text("version")
  const target = await cardTarget(db, user, {
    type: text("type"),
    id: text("id"),
    version,
  })
  if (!target) return { ok: false }
  const card = await saveCard(form.get("image"), version)
  if (!card) return { ok: false }
  await target.save(card)
  await deleteImages([target.old])
  return { ok: true }
}
