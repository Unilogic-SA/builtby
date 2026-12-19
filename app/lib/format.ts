import { PRICE_PERIODS, PROVINCES } from "./options.ts"
import type { PricePeriod, Province } from "./options.ts"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const TZ = "Africa/Johannesburg"

/** 19900 becomes "R199". Written by hand so server and browser always agree. */
export function formatRands(cents: number): string {
  const rands = Math.floor(cents / 100)
  const rest = cents % 100
  const grouped = String(rands).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0")
  return `R${grouped}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`
}

export function formatPrice(
  cents: number | null,
  period: PricePeriod | null
): string {
  if (cents === null || period === null) return "Free"
  return `${formatRands(cents)} ${PRICE_PERIODS[period]}`
}

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TZ,
})

export function formatDate(at: number): string {
  return dayFormat.format(at)
}

/** For "YYYY-MM-DD" strings. */
export function formatDay(day: string): string {
  return dayFormat.format(Date.parse(`${day}T10:00:00Z`))
}

export function timeAgo(then: number, now: number): string {
  const gone = now - then
  if (gone < MINUTE) return "just now"
  if (gone < HOUR) return `${Math.floor(gone / MINUTE)}m ago`
  if (gone < DAY) return `${Math.floor(gone / HOUR)}h ago`
  if (gone < 7 * DAY) return `${Math.floor(gone / DAY)}d ago`
  return formatDate(then)
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
}

export function formatPlace(person: {
  based: "sa" | "abroad"
  city: string
  province: Province | null
  country: string | null
}): string {
  const region =
    person.based === "abroad"
      ? person.country
      : person.province && PROVINCES[person.province]
  return [person.city, region].filter(Boolean).join(", ")
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/)
  return (
    (words[0]?.[0] ?? "") + (words.length > 1 ? (words.at(-1)?.[0] ?? "") : "")
  ).toUpperCase()
}
