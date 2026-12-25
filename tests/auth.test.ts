import { describe, expect, it } from "vitest"

import {
  authProblem,
  claimedHandle,
  cleanCode,
  cleanEmail,
  passwordProblem,
} from "../app/lib/auth"
import { splitLinks } from "../app/lib/url"
import { appCardVersion, isCurrentCard } from "../app/lib/cards"

describe("signing in with email", () => {
  it("tidies what people type", () => {
    expect(cleanEmail("  Lerato@Example.com ")).toBe("lerato@example.com")
    expect(cleanEmail("lerato@example")).toBeNull()
    expect(cleanEmail("two words@example.com")).toBeNull()
    expect(cleanCode(" 123 456 ")).toBe("123456")
    expect(cleanCode("12345")).toBeNull()
  })

  it("asks for a password Supabase will take", () => {
    expect(passwordProblem("short")).toMatch("8")
    expect(passwordProblem("long enough")).toBeNull()
    expect(passwordProblem("é".repeat(37))).toMatch("too long")
  })

  it("explains what went wrong, and never guesses", () => {
    expect(authProblem(400, "invalid_credentials")).toBe("wrong")
    expect(authProblem(429, undefined)).toBe("too-fast")
    expect(authProblem(400, "toString")).toBe("unknown")
    expect(authProblem(500, "new_thing")).toBe("unknown")
  })

  it("remembers the address someone came to claim", () => {
    expect(claimedHandle("/welcome?handle=lerato-dev")).toBe("lerato-dev")
    expect(claimedHandle("/apps/new")).toBeNull()
    expect(claimedHandle("https://evil.com/welcome?handle=x1")).toBeNull()
  })
})

describe("links in comments", () => {
  it("are found, without the full stop after them", () => {
    expect(splitLinks("See https://a.co.za/x. Nice!")).toEqual([
      { value: "See " },
      { value: "https://a.co.za/x", href: "https://a.co.za/x" },
      { value: ". Nice!" },
    ])
  })

  it("are only ever web addresses", () => {
    expect(splitLinks("javascript:alert(1)")).toEqual([
      { value: "javascript:alert(1)" },
    ])
  })
})

describe("share cards", () => {
  const app = {
    name: "Ryd",
    tagline: "Queues",
    logoKey: null,
    previewKey: null,
  }
  const maker = { name: "Craig", avatarKey: null }

  it("go out of date when something on them changes", () => {
    const version = appCardVersion(app, maker)
    const key = `card/${version}abc123.jpg`
    expect(isCurrentCard(key, version)).toBe(true)
    expect(
      isCurrentCard(key, appCardVersion({ ...app, name: "Ryde" }, maker))
    ).toBe(false)
    expect(isCurrentCard(null, version)).toBe(false)
  })

  it("have names that the image route accepts", () => {
    expect(appCardVersion(app, maker)).toMatch(/^[a-z0-9]+$/)
  })
})
