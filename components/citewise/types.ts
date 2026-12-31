import type { Chunk, RetrievalHit } from "@/lib/types"

export type SavedRetrieval = {
  query: string
  semantic: RetrievalHit[]
  keyword: Chunk[]
  belowThreshold: boolean
  latencyMs: number
  topK: number
  threshold: number
  embeddingModel: string
  dimensions: number
  cachedAnswer?: boolean
}

export type ActiveDocument = {
  id: string
  name: string
  sampleId?: string
  pages: number | null
  chunks: Chunk[]
  vectors: number[][]
  queryVectors?: Record<string, number[]>
  embeddingModel: string
  embeddingDimensions: number
  indexedMs: number
  cached: boolean
  hash: string
}
