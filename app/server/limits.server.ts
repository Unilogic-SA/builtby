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

/** True while a sign-in attempt for this address, from here, is reasonable. */
export async function maySignIn(
  request: Request,
  email: string
): Promise<boolean> {
  const from = request.headers.get("CF-Connecting-IP") ?? "local"
  const [byEmail, byConnection] = await Promise.all([
    env.SIGNIN_LIMITER.limit({ key: email }),
    env.SIGNIN_IP_LIMITER.limit({ key: from }),
  ])
  return byEmail.success && byConnection.success
}
