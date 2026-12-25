/**
 * Sending email sits behind this small interface, so moving to another
 * provider means writing one more class and changing `createSender`.
 *
 * Cloudflare's own email sending only reaches addresses you have verified
 * yourself on the free plan, so builders' mail goes through Resend's free
 * plan instead.
 */

export interface OutgoingEmail {
  to: string
  subject: string
  html: string
  text: string
  /** Adds the one-click unsubscribe button in Gmail and others. */
  unsubscribeUrl?: string
}

export interface EmailSender {
  /** Sends all of them or throws. `key` makes a retry safe to repeat. */
  send(emails: OutgoingEmail[], key: string): Promise<void>
}

export class ResendSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: string
  ) {}

  async send(emails: OutgoingEmail[], key: string) {
    if (emails.length === 0) return
    const response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify(
        emails.map((email) => ({
          from: this.from,
          to: [email.to],
          subject: email.subject,
          html: email.html,
          text: email.text,
          headers: email.unsubscribeUrl
            ? {
                "List-Unsubscribe": `<${email.unsubscribeUrl}>`,
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
              }
            : undefined,
        }))
      ),
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) {
      const body = (await response.text()).slice(0, 300)
      throw new Error(`Resend answered ${response.status}: ${body}`)
    }
  }
}

/** Prints instead of sending. For local development only. */
export class ConsoleSender implements EmailSender {
  async send(emails: OutgoingEmail[]) {
    for (const { to, subject, text } of emails) {
      console.log(`\n--- email to ${to} ---\n${subject}\n\n${text}\n---\n`)
    }
  }
}

/**
 * Null means email isn't set up on this site yet. Mail then waits in the
 * queue: printing it would lose it, and put people's addresses in the logs.
 */
export function createSender(
  env: { RESEND_API_KEY?: string; EMAIL_FROM: string },
  isDevelopment: boolean
): EmailSender | null {
  if (env.RESEND_API_KEY)
    return new ResendSender(env.RESEND_API_KEY, env.EMAIL_FROM)
  return isDevelopment ? new ConsoleSender() : null
}
