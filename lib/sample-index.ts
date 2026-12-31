import { readFileSync } from "node:fs"
import path from "node:path"
import { BROWSER_EMBED_MODEL } from "@/lib/ai/config"
import { decodeVector } from "@/lib/vectors"
import type { Chunk } from "@/lib/types"

export type SampleIndexFile = {
  sampleId: string
  model: string
  dimensions: number
  threshold: number
  pages: number | null
  charCount: number
  chunks: Chunk[]
  vectors: { id: string; vector: string }[]
  queries: Record<string, string>
}

export type DecodedSampleIndex = {
  sampleId: string
  model: string
  dimensions: number
  pages: number | null
  charCount: number
  chunks: Chunk[]
  vectors: number[][]
  queryVectors: Record<string, number[]>
}

export function readSampleIndex(sampleId: string): DecodedSampleIndex | null {
  try {
    const file = path.join(process.cwd(), "data/samples/embeddings", `${sampleId}.json`)
    const parsed = JSON.parse(readFileSync(file, "utf8")) as SampleIndexFile
    if (parsed.model !== BROWSER_EMBED_MODEL) return null
    if (parsed.chunks.length !== parsed.vectors.length || parsed.chunks.length === 0) return null
    const byId = new Map(parsed.vectors.map((item) => [item.id, decodeVector(item.vector)]))
    const vectors = parsed.chunks.map((chunk) => byId.get(chunk.id) ?? [])
    if (vectors.some((vector) => vector.length !== parsed.dimensions)) return null
    const queryVectors: Record<string, number[]> = {}
    for (const [question, encoded] of Object.entries(parsed.queries)) {
      queryVectors[question] = decodeVector(encoded)
    }
    return {
      sampleId: parsed.sampleId,
      model: parsed.model,
      dimensions: parsed.dimensions,
      pages: parsed.pages,
      charCount: parsed.charCount,
      chunks: parsed.chunks,
      vectors,
      queryVectors,
    }
  } catch {
    return null
  }
}
