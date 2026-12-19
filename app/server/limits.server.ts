import { env } from "cloudflare:workers"

/**
 * True when this person may make the server visit another website again. Keeps
 * Built By from being used to flood someone else's site.
 */
export async function mayFetch(userId: string): Promise<boolean> {
  const { success } = await env.FETCH_LIMITER.limit({ key: userId })
  return success
}

export const TOO_FAST =
  "That's a lot in one minute. Wait a moment, then try again."
