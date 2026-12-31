import type { Chunk } from "@/lib/types"

export type SearchableDocument = {
  id: string
  name: string
  chunks: Chunk[]
  vectors: number[][]
}

export type MergedIndex = {
  chunks: Chunk[]
  vectors: number[][]
  names: Record<string, string>
}

export function scopedChunkId(documentId: string, chunkId: string): string {
  return `${documentId}:${chunkId}`
}

export function mergeDocuments(documents: SearchableDocument[]): MergedIndex {
  const chunks: Chunk[] = []
  const vectors: number[][] = []
  const names: Record<string, string> = {}
  for (const document of documents) {
    document.chunks.forEach((chunk, index) => {
      const id = scopedChunkId(document.id, chunk.id)
      chunks.push({ ...chunk, id })
      vectors.push(document.vectors[index] ?? [])
      names[id] = document.name
    })
  }
  return { chunks, vectors, names }
}
