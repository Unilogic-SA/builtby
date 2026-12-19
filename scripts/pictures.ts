/**
 * Draws simple logos and previews for the sample data, so the repo doesn't
 * need to carry image files. A tiny PNG writer: one colour per pixel.
 */
import { deflateSync } from "node:zlib"

type Colour = [number, number, number]
type Shape = (x: number, y: number) => boolean

export const hex = (value: string): Colour => [
  parseInt(value.slice(1, 3), 16),
  parseInt(value.slice(3, 5), 16),
  parseInt(value.slice(5, 7), 16),
]

/** Each shape answers "is this point inside?" with x and y from 0 to 1. */
export const SHAPES: Record<string, Shape> = {
  ring: (x, y) => {
    const d = Math.hypot(x - 0.5, y - 0.5)
    return d < 0.32 && d > 0.17
  },
  bars: (x, y) =>
    (x > 0.22 && x < 0.35 && y > 0.52 && y < 0.78) ||
    (x > 0.435 && x < 0.565 && y > 0.38 && y < 0.78) ||
    (x > 0.65 && x < 0.78 && y > 0.22 && y < 0.78),
  peak: (x, y) => y < 0.75 && y > 0.25 && Math.abs(x - 0.5) < (y - 0.25) * 0.62,
  cross: (x, y) =>
    (Math.abs(x - 0.5) < 0.1 && Math.abs(y - 0.5) < 0.3) ||
    (Math.abs(y - 0.5) < 0.1 && Math.abs(x - 0.5) < 0.3),
  half: (x, y) =>
    Math.hypot(x - 0.5, y - 0.5) < 0.31 && x < 0.5 + (y - 0.5) * 0.4,
  grid: (x, y) =>
    x > 0.22 &&
    x < 0.78 &&
    y > 0.22 &&
    y < 0.78 &&
    Math.abs(x - 0.5) > 0.05 &&
    Math.abs(y - 0.5) > 0.05,
  wave: (x, y) =>
    Math.abs(y - 0.5 - Math.sin(x * 9) * 0.13) < 0.08 && x > 0.15 && x < 0.85,
  diamond: (x, y) => Math.abs(x - 0.5) + Math.abs(y - 0.5) < 0.33,
}

export function logo(shape: string, ink: string, paper: string, size = 160) {
  const inside = SHAPES[shape]!
  return png(size, size, (x, y) =>
    inside(x / size, y / size) ? hex(ink) : hex(paper)
  )
}

/** A made-up screen: a side bar, a heading, and some cards or rows. */
export function preview(
  ink: string,
  paper: string,
  dark: boolean,
  variant: number
) {
  const [width, height] = [1200, 630]
  const [page, card, line] = dark
    ? [hex("#141414"), hex("#222222"), hex("#3a3a3a")]
    : [hex("#f6f6f4"), hex("#ffffff"), hex("#dededb")]
  const box = (
    x: number,
    y: number,
    l: number,
    t: number,
    w: number,
    h: number
  ) => x >= l && x < l + w && y >= t && y < t + h
  return png(width, height, (x, y) => {
    if (x < 220) {
      if (box(x, y, 40, 40, 36, 36)) return hex(paper)
      for (let i = 0; i < 5; i++) {
        if (box(x, y, 40, 140 + i * 44, i === variant % 5 ? 140 : 100, 12))
          return hex(paper)
      }
      return hex(ink)
    }
    if (box(x, y, 270, 50, 360, 28))
      return dark ? hex("#ededed") : hex("#1c1c1c")
    if (box(x, y, 1020, 46, 130, 40)) return hex(ink)
    if (variant % 2 === 0) {
      for (let i = 0; i < 3; i++) {
        const left = 270 + i * 300
        if (box(x, y, left + 24, 160, 90, 12)) return line
        if (box(x, y, left + 24, 190, 150, 30)) return hex(ink)
        if (box(x, y, left, 130, 280, 120)) return card
      }
      for (let i = 0; i < 14; i++) {
        const tall = 60 + ((i * 47 + variant * 31) % 170)
        if (box(x, y, 300 + i * 60, 550 - tall, 34, tall))
          return i % 4 === 3 ? hex(ink) : line
      }
      if (box(x, y, 270, 280, 880, 300)) return card
      return page
    }
    for (let i = 0; i < 6; i++) {
      const top = 130 + i * 76
      if (box(x, y, 294, top + 16, 32, 32)) return i % 3 === 0 ? hex(ink) : line
      if (box(x, y, 350, top + 18, 180 + ((i * 53) % 160), 12))
        return dark ? hex("#cfcfcf") : hex("#4a4a4a")
      if (box(x, y, 350, top + 38, 320, 8)) return line
      if (box(x, y, 1040, top + 22, 80, 16)) return line
      if (box(x, y, 270, top, 880, 64)) return card
    }
    return page
  })
}

function png(
  width: number,
  height: number,
  colourAt: (x: number, y: number) => Colour
) {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  let i = 0
  for (let y = 0; y < height; y++) {
    raw[i++] = 0
    for (let x = 0; x < width; x++) {
      const [r, g, b] = colourAt(x, y)
      raw[i++] = r
      raw[i++] = g
      raw[i++] = b
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

function chunk(type: string, body: Buffer) {
  const content = Buffer.concat([Buffer.from(type, "latin1"), body])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(body.length)
  const check = Buffer.alloc(4)
  check.writeUInt32BE(crc32(content))
  return Buffer.concat([length, content, check])
}

function crc32(bytes: Buffer) {
  let crc = ~0
  for (const byte of bytes) {
    crc ^= byte
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return ~crc >>> 0
}
