/**
 * Share cards: the picture people see when a page is posted on WhatsApp, X or
 * LinkedIn. Drawing one takes more time than a free Worker gets, so the
 * owner's browser draws it (share-card.tsx) and sends it in.
 */

/** Raise this after changing the design, and every card is drawn again. */
const DESIGN = "a"

/**
 * A short code for what's on a card. It's part of the file's name, so a card
 * whose code no longer matches the page is out of date.
 */
export function cardVersion(facts: (string | null)[]): string {
  let hash = 5381
  for (const char of facts.map((fact) => fact ?? "").join("\u0000"))
    hash = (Math.imul(hash, 33) ^ char.codePointAt(0)!) >>> 0
  return DESIGN + hash.toString(36).padStart(7, "0")
}

export const isCurrentCard = (key: string | null, version: string) =>
  key?.startsWith(`card/${version}`) ?? false

export const appCardVersion = (
  app: {
    name: string
    tagline: string
    logoKey: string | null
    previewKey: string | null
  },
  maker: { name: string; avatarKey: string | null }
) =>
  cardVersion([
    app.name,
    app.tagline,
    app.logoKey,
    app.previewKey,
    maker.name,
    maker.avatarKey,
  ])

export const personCardVersion = (
  person: {
    name: string
    handle: string
    avatarKey: string | null
    accent: string
  },
  place: string
) =>
  cardVersion([
    person.name,
    person.handle,
    person.avatarKey,
    person.accent,
    place,
  ])
