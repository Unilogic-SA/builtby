import { existsSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { findTool, suggestTools, TOOL_ICONS } from "../app/lib/tools"

const names = (typed: string, taken: string[] = []) =>
  suggestTools(typed, taken).map((tool) => tool.name)

describe("tools people build with", () => {
  it("are found by any name people use", () => {
    expect(findTool("JavaScript")).toMatchObject({ icon: "javascript" })
    expect(findTool("js")).toMatchObject({ name: "JavaScript" })
    expect(findTool(" nextjs ")).toMatchObject({ name: "Next.js" })
    expect(findTool("claude code")).toMatchObject({ name: "Claude Code" })
    expect(findTool("my own thing")).toBeFalsy()
  })

  it("are suggested while typing, without the ones already chosen", () => {
    expect(names("claude")[0]).toBe("Claude")
    expect(names("claude", ["Claude"])).not.toContain("Claude")
    expect(names("jav")).toEqual(expect.arrayContaining(["JavaScript", "Java"]))
    expect(names("")).toEqual([])
  })

  it("each have their picture, and no picture is left over", () => {
    const missing = TOOL_ICONS.filter(
      (icon) => !existsSync(`public/tools/${icon}.svg`)
    )
    expect(missing).toEqual([])
    const used = new Set(TOOL_ICONS.map((icon) => `${icon}.svg`))
    expect(readdirSync("public/tools").filter((f) => !used.has(f))).toEqual([])
  })
})
