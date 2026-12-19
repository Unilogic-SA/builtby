/** What our emails say. Plain layout, works in every client, text included. */

export interface EmailContent {
  subject: string
  html: string
  text: string
}

/** Swapped for each person's own link at send time. */
export const UNSUBSCRIBE = "{{unsubscribe}}"

type Block =
  | { p: string }
  | { quote: string }
  | { button: string; href: string }
  | { heading: string }
  | { list: { title: string; detail: string; href: string }[] }

export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!
  )
}

function compose(
  subject: string,
  blocks: Block[],
  options: { why: string; unsubscribe: boolean }
): EmailContent {
  const html = blocks.map((block) => {
    if ("p" in block)
      return `<p style="margin:0 0 16px">${escapeHtml(block.p)}</p>`
    if ("heading" in block)
      return `<h2 style="margin:28px 0 12px;font-size:16px">${escapeHtml(block.heading)}</h2>`
    if ("quote" in block)
      return `<blockquote style="margin:0 0 16px;padding:4px 0 4px 16px;border-left:3px solid #84cc16;white-space:pre-wrap">${escapeHtml(block.quote)}</blockquote>`
    if ("button" in block)
      return `<p style="margin:24px 0"><a href="${escapeHtml(block.href)}" style="background:#18181b;color:#ffffff;padding:12px 20px;text-decoration:none;font-weight:600;display:inline-block">${escapeHtml(block.button)}</a></p>`
    return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%">${block.list
      .map(
        (item) =>
          `<tr><td style="padding:10px 0;border-top:1px solid #e4e4e7"><a href="${escapeHtml(item.href)}" style="color:#18181b;font-weight:600">${escapeHtml(item.title)}</a><br><span style="color:#52525b">${escapeHtml(item.detail)}</span></td></tr>`
      )
      .join("")}</table>`
  })
  const text = blocks.map((block) => {
    if ("p" in block) return block.p
    if ("heading" in block) return block.heading.toUpperCase()
    if ("quote" in block) return `> ${block.quote.replace(/\n/g, "\n> ")}`
    if ("button" in block) return `${block.button}: ${block.href}`
    return block.list
      .map((i) => `${i.title}\n${i.detail}\n${i.href}`)
      .join("\n\n")
  })
  const footerHtml = options.unsubscribe
    ? `${escapeHtml(options.why)} <a href="${UNSUBSCRIBE}" style="color:#52525b">Unsubscribe</a>`
    : escapeHtml(options.why)
  return {
    subject,
    html: `<!doctype html><html lang="en"><body style="margin:0;background:#ffffff"><div style="max-width:560px;margin:0 auto;padding:32px 20px;font:15px/1.6 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#18181b"><p style="margin:0 0 28px;font-weight:700"><span style="display:inline-block;width:10px;height:10px;background:#84cc16;margin-right:8px"></span>Built By</p>${html.join("")}<p style="margin:36px 0 0;padding-top:16px;border-top:1px solid #e4e4e7;font-size:13px;color:#52525b">${footerHtml}</p></div></body></html>`,
    text: `${text.join("\n\n")}\n\n--\n${options.why}${options.unsubscribe ? `\nUnsubscribe: ${UNSUBSCRIBE}` : ""}`,
  }
}

const clip = (value: string, max = 500) =>
  value.length > max ? `${value.slice(0, max - 1)}…` : value

export function replyEmail(input: {
  author: string
  appName: string
  body: string
  href: string
  isReply: boolean
}) {
  const action = input.isReply
    ? `replied to your comment on ${input.appName}`
    : `commented on ${input.appName}`
  return compose(
    `${input.author} ${action}`,
    [
      { p: `${input.author} ${action}:` },
      { quote: clip(input.body) },
      { button: "Read and reply", href: input.href },
    ],
    {
      why: "You get these for comments on your apps and replies to you.",
      unsubscribe: true,
    }
  )
}

export function launchEmail(input: {
  maker: string
  appName: string
  tagline: string
  href: string
}) {
  return compose(
    `${input.maker} launched ${input.appName}`,
    [
      { p: `${input.maker} just launched ${input.appName} on Built By.` },
      { quote: input.tagline },
      { button: `See ${input.appName}`, href: input.href },
    ],
    {
      why: `You get these because you follow ${input.maker}.`,
      unsubscribe: true,
    }
  )
}

export function shippedEmail(input: {
  appName: string
  title: string
  body: string
  href: string
}) {
  return compose(
    `${input.appName} shipped: ${input.title}`,
    [
      { p: `${input.appName} posted an update.` },
      { heading: input.title },
      ...(input.body ? [{ quote: clip(input.body, 800) }] : []),
      { button: "See the update", href: input.href },
    ],
    {
      why: `You get these because you follow ${input.appName}.`,
      unsubscribe: true,
    }
  )
}

export function hiddenEmail(input: {
  appName: string
  url: string
  status: number | null
  href: string
}) {
  const problem = input.status
    ? `the last answer was an error ${input.status}`
    : "it didn't answer at all"
  return compose(
    `${input.appName} has been down for 14 days`,
    [
      {
        p: `We check every app on Built By once a day. ${input.appName} (${input.url}) has been down for 14 days in a row, and ${problem}.`,
      },
      {
        p: "We've taken it out of the feeds for now. Your votes, comments and badges are safe. Once the app is back up, press Check now on its manage page, or wait for the next daily check, and it goes straight back.",
      },
      { button: "Open the manage page", href: input.href },
    ],
    { why: "This is a service message about your app.", unsubscribe: false }
  )
}

export function awardEmail(input: {
  appName: string
  place: number
  votes: number
  week: string
  href: string
}) {
  const place = ["first", "second", "third"][input.place - 1]
  return compose(
    `${input.appName} came ${place} this week`,
    [
      {
        p: `${input.appName} finished ${place} on Built By for the week of ${input.week}, with ${input.votes} ${input.votes === 1 ? "vote" : "votes"}. The badge is on its page now.`,
      },
      { button: "See the badge", href: input.href },
    ],
    { why: "This is a service message about your app.", unsubscribe: false }
  )
}

export function adminEmail(input: {
  title: string
  detail: string
  href: string
}) {
  return compose(
    `[Built By] ${input.title}`,
    [{ p: input.detail }, { button: "Open admin", href: input.href }],
    { why: "Sent to the addresses in ADMIN_EMAILS.", unsubscribe: false }
  )
}

export function weeklyEmail(input: {
  week: string
  winners: { title: string; detail: string; href: string }[]
  launches: { title: string; detail: string; href: string }[]
  updates: { title: string; detail: string; href: string }[]
  href: string
}) {
  const lead = input.winners[0] ?? input.launches[0]
  return compose(
    `Built in SA this week${lead ? `: ${lead.title}` : ""}`,
    [
      { p: `What South Africans launched in the week of ${input.week}.` },
      ...(input.winners.length
        ? [{ heading: "Top of the week" }, { list: input.winners }]
        : []),
      ...(input.launches.length
        ? [{ heading: "Also launched" }, { list: input.launches }]
        : []),
      ...(input.updates.length
        ? [{ heading: "Shipped updates" }, { list: input.updates }]
        : []),
      { button: "See this week's launches", href: input.href },
    ],
    { why: "You asked for the weekly email.", unsubscribe: true }
  )
}
