/**
 * THE VOTE RULES
 *
 * - Upvotes only, one per person per app (the database enforces this too).
 * - You can't vote for your own app, or an app from a company you belong to.
 * - Votes from accounts under three days old are saved but only start to count
 *   once the account is three days old.
 * - Many new accounts voting for one app within an hour alerts the admins.
 */

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

export const MIN_ACCOUNT_AGE = 3 * DAY

export const BURST_WINDOW = HOUR
export const BURST_THRESHOLD = 5

/** The moment a vote starts to count. */
export function voteCountsFrom(votedAt: number, accountCreatedAt: number) {
  return Math.max(votedAt, accountCreatedAt + MIN_ACCOUNT_AGE)
}

export function isNewAccount(accountCreatedAt: number, now: number) {
  return now < accountCreatedAt + MIN_ACCOUNT_AGE
}

export type VoteRefusal = "own-app" | "own-company" | "not-launched"

export function whyVoteRefused(input: {
  voterId: string
  ownerId: string
  /** Active members of the company the app belongs to, if any. */
  companyMemberIds: readonly string[]
  isLaunched: boolean
}): VoteRefusal | null {
  if (input.voterId === input.ownerId) return "own-app"
  if (input.companyMemberIds.includes(input.voterId)) return "own-company"
  if (!input.isLaunched) return "not-launched"
  return null
}

export const voteRefusalMessage: Record<VoteRefusal, string> = {
  "own-app": "You can't vote for your own app.",
  "own-company": "You can't vote for an app from your own company.",
  "not-launched": "This app hasn't launched yet.",
}

/** Should the admins look at this app's last hour of votes? */
export function isSuspiciousBurst(
  votes: readonly { votedAt: number; accountCreatedAt: number }[],
  now: number
): boolean {
  const fromNewAccounts = votes.filter(
    (vote) =>
      vote.votedAt > now - BURST_WINDOW &&
      vote.votedAt <= now &&
      isNewAccount(vote.accountCreatedAt, vote.votedAt)
  )
  return fromNewAccounts.length >= BURST_THRESHOLD
}
