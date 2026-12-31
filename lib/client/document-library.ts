import type { Chunk } from "@/lib/types"

export type LibraryDocument = {
  id: string
  name: string
  sampleId?: string
  kind: "sample" | "upload"
  pages: number | null
  chunks: Chunk[]
  vectors: number[][]
  queryVectors?: Record<string, number[]>
  embeddingModel: string
  embeddingDimensions: number
  charCount: number
  hash: string
  createdAt: number
}

const DB_NAME = "citewise-library"
const STORE = "documents"
const VERSION = 1

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("Could not open the document library."))
  })
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("Document library request failed."))
  })
}

export async function listLibraryDocuments(): Promise<LibraryDocument[]> {
  const db = await openDb()
  try {
    const tx = db.transaction(STORE, "readonly")
    const rows = await requestToPromise(tx.objectStore(STORE).getAll())
    return (rows as LibraryDocument[])
      .filter((row) => row && Array.isArray(row.chunks) && row.chunks.length === row.vectors.length)
      .sort((a, b) => a.createdAt - b.createdAt)
  } finally {
    db.close()
  }
}

export async function saveLibraryDocument(document: LibraryDocument): Promise<void> {
  const db = await openDb()
  try {
    const tx = db.transaction(STORE, "readwrite")
    await requestToPromise(tx.objectStore(STORE).put(document))
  } finally {
    db.close()
  }
}

export async function deleteLibraryDocument(id: string): Promise<void> {
  const db = await openDb()
  try {
    const tx = db.transaction(STORE, "readwrite")
    await requestToPromise(tx.objectStore(STORE).delete(id))
  } finally {
    db.close()
  }
}

export function libraryIdForSample(sampleId: string, model: string): string {
  return `sample:${sampleId}:${model}`
}

export function libraryIdForUpload(hash: string, model: string): string {
  return `upload:${hash}:${model}`
}
