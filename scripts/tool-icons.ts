/**
 * Copies the icons named in app/lib/tools.ts into public/tools. Only needed
 * after adding a tool, so the icon packages aren't among our dependencies:
 *
 *   npm install --no-save simple-icons @lobehub/icons-static-svg devicon
 *   node scripts/tool-icons.ts
 *
 * Simple Icons is CC0. Lobe Icons (AI brands) and Devicon fill its gaps, and
 * are both MIT. The logos belong to their owners.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { TOOL_ICONS } from "../app/lib/tools.ts"

const packages = process.argv[2] ?? "node_modules"
const SOURCES = [
  (icon: string) => join(packages, `simple-icons/icons/${icon}.svg`),
  (icon: string) =>
    join(packages, `@lobehub/icons-static-svg/icons/${icon}.svg`),
  (icon: string) => join(packages, `devicon/icons/${icon}/${icon}-plain.svg`),
  (icon: string) =>
    join(packages, `devicon/icons/${icon}/${icon}-original.svg`),
]
const OUT = "public/tools"
mkdirSync(OUT, { recursive: true })

const missing = TOOL_ICONS.filter((icon) => {
  const file = SOURCES.map((find) => find(icon)).find(existsSync)
  if (!file) return !existsSync(join(OUT, `${icon}.svg`))
  // Shapes only: the page colours them. Titles would only repeat the name.
  const svg = readFileSync(file, "utf8")
    .replace(/<title>.*?<\/title>/g, "")
    .replace(/ (role|class|style|width|height)="[^"]*"/g, "")
    .trim()
  writeFileSync(join(OUT, `${icon}.svg`), `${svg}\n`)
  return false
})
console.log(`${TOOL_ICONS.length - missing.length} icons in ${OUT}.`)
if (missing.length) console.log(`No icon found for: ${missing.join(", ")}`)
