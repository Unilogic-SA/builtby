/** Rules and wording for signing in with an email address and password. */

export const PASSWORD_MIN = 8
/** Supabase hashes at most 72 bytes and refuses anything longer. */
const PASSWORD_MAX_BYTES = 72

export type AuthProblem =
  | "wrong"
  | "unconfirmed"
  | "weak"
  | "same-password"
  | "code"
  | "too-fast"
  | "reauth"
  | "email"
  | "off"
  | "unknown"

export const authProblemMessage: Record<AuthProblem, string> = {
  wrong: "That email address and password don't match.",
  unconfirmed: "Confirm your email address first.",
  weak: "That password is too easy to guess. Try a longer one.",
  "same-password": "That's already your password. Pick a new one.",
  code: "That code is wrong or has expired. Check it, or ask for a new one.",
  "too-fast": "That's a few too many tries. Wait a minute, then try again.",
  reauth: "To be safe, sign out and in again before you change your password.",
  email: "We can't send email to that address. Check it for typos.",
  off: "Email sign-in isn't available right now. Use another way to sign in.",
  unknown: "We couldn't reach the sign-in service. Try again in a moment.",
}

const CODES: Record<string, AuthProblem> = {
  invalid_credentials: "wrong",
  email_not_confirmed: "unconfirmed",
  weak_password: "weak",
  same_password: "same-password",
  otp_expired: "code",
  otp_disabled: "off",
  over_email_send_rate_limit: "too-fast",
  over_request_rate_limit: "too-fast",
  reauthentication_needed: "reauth",
  reauthentication_not_valid: "reauth",
  session_expired: "reauth",
  session_not_found: "reauth",
  email_address_invalid: "email",
  email_address_not_authorized: "email",
  email_provider_disabled: "off",
  signup_disabled: "off",
}

/** Turns an answer from Supabase into one of the problems we can explain. */
export function authProblem(status: number, code: unknown): AuthProblem {
  if (typeof code === "string" && Object.hasOwn(CODES, code))
    return CODES[code]!
  return status === 429 ? "too-fast" : "unknown"
}

export function cleanEmail(value: unknown): string | null {
  const email = String(value ?? "")
    .trim()
    .toLowerCase()
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(email)
    ? email
    : null
}

/** Why a new password won't do, or null when it's fine. */
export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN)
    return `Use at least ${PASSWORD_MIN} characters.`
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES)
    return "That's too long. Use 72 characters or fewer."
  return null
}

/** People paste codes with spaces in them. Supabase sends 6 to 10 digits. */
export function cleanCode(value: unknown): string | null {
  const code = String(value ?? "").replace(/\D/g, "")
  return code.length >= 6 && code.length <= 10 ? code : null
}

const CLAIM = /^\/welcome\?(?:.*&)?handle=([a-z0-9-]{2,30})(?:&|$)/

/** The handle someone is claiming, when that's why they're signing in. */
export const claimedHandle = (next: string) => CLAIM.exec(next)?.[1] ?? null

/** Says why someone is being asked to sign in, going by where they're headed. */
export function signInReason(next: string): string | null {
  if (next.startsWith("/apps/new")) return "to add your app"
  if (next.includes("#comments")) return "to join the conversation"
  return null
}
