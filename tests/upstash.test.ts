import { describe, expect, it } from "vitest"
import { diagnoseUpstash, readUpstashConfig } from "@/lib/upstash"
import { hasUpstash } from "@/lib/ai/config"

describe("Upstash diagnosis", () => {
  it("treats missing or blank values as inactive", () => {
    expect(diagnoseUpstash({})).toEqual({ ok: false, reason: "missing" })
    expect(diagnoseUpstash({ UPSTASH_REDIS_REST_URL: "  ", UPSTASH_REDIS_REST_TOKEN: "" })).toEqual({
      ok: false,
      reason: "missing",
    })
    expect(hasUpstash({ UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "token" })).toBe(false)
  })

  it("rejects a partial pair and a non-https URL", () => {
    expect(diagnoseUpstash({ UPSTASH_REDIS_REST_URL: "https://example.upstash.io" })).toEqual({
      ok: false,
      reason: "incomplete",
    })
    expect(
      diagnoseUpstash({
        UPSTASH_REDIS_REST_URL: "http://example.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "token",
      }),
    ).toEqual({ ok: false, reason: "invalid-url" })
  })

  it("accepts a trimmed https URL and token", () => {
    const config = readUpstashConfig({
      UPSTASH_REDIS_REST_URL: " https://example.upstash.io ",
      UPSTASH_REDIS_REST_TOKEN: " token ",
    })
    expect(config).toEqual({ url: "https://example.upstash.io", token: "token" })
    expect(hasUpstash({ UPSTASH_REDIS_REST_URL: "https://example.upstash.io", UPSTASH_REDIS_REST_TOKEN: "token" })).toBe(
      true,
    )
  })
})
