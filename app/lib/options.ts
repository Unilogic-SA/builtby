/** Fixed lists used by forms, filters and validation. */

/** The site's own address, as people read it. */
export const SITE_HOST = "builtby.co.za"

export const PROVINCES = {
  "eastern-cape": "Eastern Cape",
  "free-state": "Free State",
  gauteng: "Gauteng",
  "kwazulu-natal": "KwaZulu-Natal",
  limpopo: "Limpopo",
  mpumalanga: "Mpumalanga",
  "north-west": "North West",
  "northern-cape": "Northern Cape",
  "western-cape": "Western Cape",
} as const

export const CATEGORIES = {
  ai: "AI",
  agriculture: "Agriculture",
  business: "Business and invoicing",
  community: "Community",
  developer: "Developer tools",
  ecommerce: "E-commerce",
  education: "Education",
  events: "Events and tickets",
  finance: "Finance",
  games: "Games",
  government: "Civic and legal",
  health: "Health",
  hiring: "Jobs and hiring",
  logistics: "Transport and logistics",
  marketing: "Marketing",
  media: "Media and content",
  productivity: "Productivity",
  property: "Property",
  travel: "Travel and food",
  other: "Everything else",
} as const

export const STAGES = {
  beta: "Public beta",
  live: "Live",
  paying: "Has paying customers",
  scaling: "Scaling",
} as const

export const OPEN_TO = {
  work: "Full-time work",
  freelance: "Freelance work",
  cofounder: "A co-founder",
  collaborate: "Collaborating",
  feedback: "Feedback",
  mentoring: "Mentoring others",
  investment: "Investment",
  speaking: "Speaking",
} as const

export const PRICE_PERIODS = {
  once: "once-off",
  month: "per month",
  year: "per year",
} as const

export const ACCENTS = {
  lime: "Lime",
  green: "Green",
  teal: "Teal",
  sky: "Sky",
  indigo: "Indigo",
  violet: "Violet",
  pink: "Pink",
  red: "Red",
  amber: "Amber",
  ink: "Ink",
} as const

export const BANNERS = {
  plain: "Plain",
  grid: "Grid",
  steps: "Steps",
  dots: "Dots",
  bars: "Bars",
} as const

export const LAYOUTS = {
  list: "List",
  grid: "Grid",
  spotlight: "Spotlight",
} as const

export const REPORT_REASONS = {
  broken: "It isn't a live, working app",
  "not-sa": "It isn't built by a South African",
  votes: "Votes look fake",
  spam: "Spam or misleading",
  abuse: "Abusive or unsafe",
  rights: "It uses my work or personal information",
  other: "Something else",
} as const

export const MAX_SCREENSHOTS = 5

export type Province = keyof typeof PROVINCES
export type Category = keyof typeof CATEGORIES
export type Stage = keyof typeof STAGES
export type OpenTo = keyof typeof OPEN_TO
export type PricePeriod = keyof typeof PRICE_PERIODS
export type Accent = keyof typeof ACCENTS
export type Banner = keyof typeof BANNERS
export type Layout = keyof typeof LAYOUTS
export type ReportReason = keyof typeof REPORT_REASONS

export function keysOf<T extends object>(options: T) {
  return Object.keys(options) as [keyof T & string, ...(keyof T & string)[]]
}

/**
 * Personal pages live at builtby.co.za/<handle>, so a handle can't be anything
 * the site uses, or might use later.
 */
export const RESERVED_HANDLES = new Set(
  `about account admin administrator alerts api app apps assets auth awards
  badge badges billing blog builders builtby c careers categories category
  changelog collections comments companies company contact cookies dashboard
  directory docs download embed events explore faq favicon feed feeds follow
  guidelines help home hello invite jobs latest launch launches legal login
  logout mail manage me media month new news newsletter notifications null
  og people policy posts press pricing privacy profile projects report reports
  robots root rss rules search security settings sign-in sign-out signin
  signout signup sitemap staff static status submit support system tag tags
  team terms today tools trending undefined unsubscribe update updates user users
  verify week weekly welcome well-known winners www year`
    .split(/\s+/)
    .filter(Boolean)
)
