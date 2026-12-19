const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz" // no i, l, o, u

/** A short, URL-safe random id. 12 characters is 60 bits of randomness. */
export function newId(length = 12): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes, (byte) => ALPHABET[byte & 31]).join("")
}

/** "Kasi Ledger!" becomes "kasi-ledger". */
export function slugify(value: string, max = 40): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "")
}
