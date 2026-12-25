/** Saving share cards, and saying when one needs drawing. */
import { eq } from "drizzle-orm"

import type { CardContent } from "~/components/share-card"
import { apps, users } from "~/db/client.server"
import type { App, Db, User } from "~/db/client.server"
import { appCardVersion, isCurrentCard, personCardVersion } from "~/lib/cards"
import { formatPlace } from "~/lib/format"

import { findApp } from "./apps.server"

/** What to draw, or null when the app's card is up to date. */
export function appCardToDraw(
  app: App,
  maker: Pick<User, "name" | "avatarKey">
): CardContent | null {
  const version = appCardVersion(app, maker)
  if (isCurrentCard(app.cardKey, version)) return null
  return {
    type: "app",
    id: app.slug,
    version,
    name: app.name,
    tagline: app.tagline,
    logoKey: app.logoKey,
    previewKey: app.previewKey,
    makerName: maker.name,
    makerAvatarKey: maker.avatarKey,
  }
}

export function personCardToDraw(person: User): CardContent | null {
  const place =
    person.based === "abroad"
      ? `South African in ${formatPlace(person)}`
      : formatPlace(person)
  const version = personCardVersion(person, place)
  if (isCurrentCard(person.cardKey, version)) return null
  return {
    type: "user",
    id: person.id,
    version,
    name: person.name,
    handle: person.handle,
    place,
    avatarKey: person.avatarKey,
  }
}

/**
 * Finds what a card sent in by `owner` belongs to. Null when it isn't theirs,
 * or when the page has changed since it was drawn.
 */
export async function cardTarget(
  db: Db,
  owner: User,
  sent: { type: string; id: string; version: string }
) {
  if (sent.type === "user") {
    if (personCardToDraw(owner)?.version !== sent.version) return null
    return {
      old: owner.cardKey,
      save: (cardKey: string) =>
        db.update(users).set({ cardKey }).where(eq(users.id, owner.id)),
    }
  }
  const found = await findApp(db, sent.id)
  if (!found || found.app.ownerId !== owner.id) return null
  if (appCardToDraw(found.app, found.maker)?.version !== sent.version)
    return null
  return {
    old: found.app.cardKey,
    save: (cardKey: string) =>
      db.update(apps).set({ cardKey }).where(eq(apps.id, found.app.id)),
  }
}
