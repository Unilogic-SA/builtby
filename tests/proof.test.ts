import { describe, expect, it } from "vitest"

import {
  fileProves,
  linkProves,
  linksElsewhere,
  proofPrompt,
} from "../app/lib/proof"

const origin = "https://builtby.test"
const owner = { handle: "Lerato-Dev", slug: "spaza-book" }
const link = (address: string) => linkProves([address], origin, owner)

describe("proof on the page", () => {
  it("is a link to the owner's page or the app's page", () => {
    expect(link("https://builtby.test/lerato-dev")).toBe(true)
    expect(link("https://www.builtby.co.za/Lerato-Dev/?ref=x")).toBe(true)
    expect(link("https://builtby.test/apps/spaza-book")).toBe(true)
  })

  it("is nothing else", () => {
    for (const address of [
      "https://builtby.test/someone-else",
      "https://builtby.test/lerato-dev-2",
      "https://builtby.test/apps/other-app",
      "https://builtby.test.evil.com/lerato-dev",
      "https://evil.com/lerato-dev",
      "https://evil.com/?https://builtby.test/lerato-dev",
      "/lerato-dev",
      "javascript:alert(1)",
      "",
    ]) {
      expect(link(address), address).toBe(false)
    }
  })

  it("notices when the link names someone else", () => {
    expect(linksElsewhere(["https://builtby.test/old-me"], origin)).toBe(true)
    expect(linksElsewhere(["https://github.com/lerato"], origin)).toBe(false)
  })
})

describe("proof in a file", () => {
  const file = (text: string) => fileProves(text, origin, owner.handle)

  it("has the handle on a line of its own", () => {
    expect(file("lerato-dev\n")).toBe(true)
    expect(file("someone\r\n@Lerato-Dev\r\n")).toBe(true)
    expect(file("https://builtby.test/lerato-dev")).toBe(true)
  })

  it("isn't any page that happens to mention them", () => {
    expect(file("Thanks to lerato-dev for the help")).toBe(false)
    expect(file("lerato")).toBe(false)
    expect(file("")).toBe(false)
  })
})

it("writes instructions that would pass", () => {
  const prompt = proofPrompt({
    origin,
    handle: "lerato-dev",
    appUrl: "https://spazabook.example/shop",
  })
  const address = /href="([^"]+)"/.exec(prompt)?.[1] ?? ""
  expect(link(address)).toBe(true)
  expect(prompt).toContain("https://spazabook.example/builtby.txt")
})
