import type { EnvLike } from "@/lib/ai/config"

export type UpstashConfig = {
  url: string
  token: string
}

export type UpstashDiagnosis =
  | { ok: true; config: UpstashConfig }
  | { ok: false; reason: "missing" | "incomplete" | "invalid-url" }

export function diagnoseUpstash(env: EnvLike): UpstashDiagnosis {
  const url = env.UPSTASH_REDIS_REST_URL?.trim() ?? ""
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? ""
  if (!url && !token) return { ok: false, reason: "missing" }
  if (!url || !token) return { ok: false, reason: "incomplete" }
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== "https:") return { ok: false, reason: "invalid-url" }
  } catch {
    return { ok: false, reason: "invalid-url" }
  }
  return { ok: true, config: { url, token } }
}

export function readUpstashConfig(env: EnvLike): UpstashConfig | null {
  const diagnosis = diagnoseUpstash(env)
  return diagnosis.ok ? diagnosis.config : null
}

let loggedReason: string | null = null

export function logUpstashFallback(reason: string): void {
  if (loggedReason === reason) return
  loggedReason = reason
  console.error(`Citewise rate limit fallback: ${reason}`)
}

export function resetUpstashLogForTests(): void {
  loggedReason = null
}
