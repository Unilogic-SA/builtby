/** Draws a page's share card in its owner's browser. See ~/lib/cards.ts. */
import { useEffect } from "react"

import { mediaUrl } from "~/components/face"
import { initials } from "~/lib/format"
import { SITE_HOST } from "~/lib/options"

const WIDTH = 1200
const HEIGHT = 630
const EDGE = 72
const LIME = "#9ae600"
const INK = "#0a0a0a"
const GREY = "#525252"
const heading = (size: number) => `700 ${size}px "Raleway Variable"`
const body = (size: number, weight = 400) =>
  `${weight} ${size}px "Inter Variable"`

export type CardContent =
  | {
      type: "app"
      id: string
      version: string
      name: string
      tagline: string
      logoKey: string | null
      previewKey: string | null
      makerName: string
      makerAvatarKey: string | null
    }
  | {
      type: "user"
      id: string
      version: string
      name: string
      handle: string
      place: string
      avatarKey: string | null
    }

type Pen = CanvasRenderingContext2D

async function picture(key: string | null) {
  if (!key) return null
  const image = new Image()
  image.src = mediaUrl(key)
  return image.decode().then(
    () => image,
    () => null
  )
}

/** Fills the box and cuts off what doesn't fit, keeping the top in view. */
function cover(
  pen: Pen,
  image: HTMLImageElement,
  [x, y, w, h]: [number, number, number, number]
) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight)
  const width = w / scale
  const height = h / scale
  const left = (image.naturalWidth - width) / 2
  pen.drawImage(image, left, 0, width, height, x, y, w, h)
}

/** Breaks text into lines, and ends with "…" when there's too much of it. */
function wrap(pen: Pen, text: string, width: number, max: number) {
  const lines: string[] = []
  let line = ""
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word
    if (!line || pen.measureText(longer).width <= width) line = longer
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  const shown = lines.slice(0, max)
  const last = shown.length - 1
  const fits = (value: string) => pen.measureText(value).width <= width
  if (lines.length > max || !shown.every(fits)) {
    let end = shown[last] ?? ""
    while (end && !fits(`${end}…`)) end = end.slice(0, -1)
    shown[last] = `${end.trimEnd()}…`
  }
  return shown
}

/** The biggest heading that fits in `max` lines. */
function title(
  pen: Pen,
  text: string,
  at: { x: number; y: number; width: number; max: number; size: number }
) {
  let { size } = at
  let lines: string[]
  do {
    pen.font = heading(size)
    lines = wrap(pen, text, at.width, at.max)
    size -= 6
  } while (size > 48 && lines.at(-1)?.endsWith("…"))
  size += 6
  let y = at.y
  for (const line of lines) {
    y += size
    pen.fillText(line, at.x, y)
    y += size * 0.12
  }
  return y
}

function round(
  pen: Pen,
  image: HTMLImageElement | null,
  name: string,
  [x, y, size]: [number, number, number]
) {
  pen.save()
  pen.beginPath()
  pen.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
  pen.clip()
  pen.fillStyle = "#f4f4f5"
  pen.fillRect(x, y, size, size)
  if (image) cover(pen, image, [x, y, size, size])
  else {
    pen.fillStyle = INK
    pen.font = body(size * 0.38, 600)
    pen.textAlign = "center"
    pen.textBaseline = "middle"
    pen.fillText(initials(name), x + size / 2, y + size * 0.52)
  }
  pen.restore()
}

/** The lime square and the name, as in the site's header. */
function mark(pen: Pen, address: string) {
  const y = HEIGHT - EDGE
  pen.fillStyle = LIME
  pen.fillRect(EDGE, y - 25, 26, 26)
  pen.fillStyle = INK
  pen.font = heading(34)
  pen.fillText("Built By", EDGE + 42, y)
  const end = EDGE + 42 + pen.measureText("Built By").width + 22
  pen.fillStyle = GREY
  pen.font = body(26)
  pen.fillText(address, end, y)
}

async function draw(card: CardContent): Promise<Blob | null> {
  const canvas = document.createElement("canvas")
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const pen = canvas.getContext("2d")
  if (!pen) return null
  await Promise.all(
    [heading(40), body(30), body(30, 600)].map((font) =>
      document.fonts.load(font)
    )
  )
  pen.fillStyle = "#ffffff"
  pen.fillRect(0, 0, WIDTH, HEIGHT)
  pen.fillStyle = LIME
  pen.fillRect(0, 0, WIDTH, 16)
  pen.fillStyle = INK

  if (card.type === "app") {
    const [logo, preview, face] = await Promise.all([
      picture(card.logoKey),
      picture(card.previewKey),
      picture(card.makerAvatarKey),
    ])
    const width = preview ? 560 : WIDTH - EDGE * 2
    if (preview) {
      const box = [700, 96, 500, HEIGHT - 96] as const
      cover(pen, preview, [...box])
      pen.strokeStyle = "#d4d4d4"
      pen.lineWidth = 2
      pen.strokeRect(...box)
    }
    let y = 84
    if (logo) {
      pen.drawImage(logo, EDGE, y, 88, 88)
      y += 108
    }
    pen.fillStyle = INK
    y = title(pen, card.name, {
      x: EDGE,
      y,
      width,
      max: 2,
      size: preview ? 72 : 96,
    })
    pen.fillStyle = GREY
    pen.font = body(32)
    y += 14
    for (const line of wrap(pen, card.tagline, width, logo ? 2 : 3)) {
      y += 34
      pen.fillText(line, EDGE, y)
      y += 10
    }
    const by = HEIGHT - EDGE - 112
    round(pen, face, card.makerName, [EDGE, by, 56])
    pen.fillStyle = INK
    pen.font = body(28, 600)
    pen.fillText(
      wrap(pen, `Built by ${card.makerName}`, width - 76, 1)[0] ?? "",
      EDGE + 74,
      by + 38
    )
    mark(pen, SITE_HOST)
  } else {
    const face = await picture(card.avatarKey)
    round(pen, face, card.name, [WIDTH - EDGE - 300, 120, 300])
    pen.fillStyle = GREY
    pen.font = body(36)
    pen.fillText("Built by", EDGE, 160)
    pen.fillStyle = INK
    const y = title(pen, card.name, {
      x: EDGE,
      y: 176,
      width: 640,
      max: 3,
      size: 92,
    })
    pen.fillStyle = GREY
    pen.font = body(32)
    pen.fillText(wrap(pen, card.place, 640, 1)[0] ?? "", EDGE, y + 44)
    mark(pen, `${SITE_HOST}/${card.handle}`)
  }
  return new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.88))
}

/** Tried once per card and visit, so a failure can't go round in circles. */
const tried = new Set<string>()

/** Renders nothing. Draws and saves the card if there isn't a current one. */
export function ShareCardMaker({ card }: { card: CardContent | null }) {
  useEffect(() => {
    if (!card) return
    const once = `${card.id}/${card.version}`
    if (tried.has(once)) return
    tried.add(once)
    // Nobody is waiting for this, so let the page settle first.
    const timer = setTimeout(async () => {
      const image = await draw(card).catch(() => null)
      if (!image) return
      const form = new FormData()
      form.set("type", card.type)
      form.set("id", card.id)
      form.set("version", card.version)
      form.set("image", image, "card.jpg")
      await fetch("/api/card", { method: "POST", body: form }).catch(() => null)
    }, 1200)
    return () => {
      clearTimeout(timer)
      tried.delete(once)
    }
  }, [card])
  return null
}
