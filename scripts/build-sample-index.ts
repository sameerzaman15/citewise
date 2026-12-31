import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers"
import { chunkDocument } from "../lib/chunk"
import { BROWSER_EMBED_MODEL, defaultThreshold } from "../lib/ai/config"
import { parseDocument } from "../lib/parse-document"
import { SAMPLES } from "../lib/samples"
import { MOUSE_QUERY } from "../lib/copy"
import type { Chunk } from "../lib/types"

type EvalFile = {
  inScope: { sampleId: string; question: string }[]
  outOfScope: { sampleId: string; question: string }[]
}

function toBase64(values: number[]): string {
  const floats = Float32Array.from(values)
  return Buffer.from(floats.buffer, floats.byteOffset, floats.byteLength).toString("base64")
}

async function embed(extractor: FeatureExtractionPipeline, value: string): Promise<number[]> {
  const output = await extractor(value, { pooling: "mean", normalize: true })
  return Array.from(output.data as ArrayLike<number>)
}

async function loadSample(sampleId: string, fileName: string): Promise<{ chunks: Chunk[]; pages: number | null; charCount: number }> {
  const data = readFileSync(path.join(process.cwd(), "data/samples", fileName))
  const parsed = await parseDocument(new Uint8Array(data), fileName)
  const chunks = chunkDocument(parsed.pageCount ? parsed.pages : parsed.pages.map((page) => page.text).join("\n\n"))
  return { chunks, pages: parsed.pageCount, charCount: parsed.charCount }
}

async function main() {
  const evalFile = JSON.parse(readFileSync(path.join(process.cwd(), "data/eval/questions.json"), "utf8")) as EvalFile
  const extractor = await pipeline("feature-extraction", BROWSER_EMBED_MODEL, { dtype: "q8" })
  const outDir = path.join(process.cwd(), "data/samples/embeddings")
  mkdirSync(outDir, { recursive: true })

  const questionsBySample = new Map<string, Set<string>>()
  for (const item of [...evalFile.inScope, ...evalFile.outOfScope]) {
    const set = questionsBySample.get(item.sampleId) ?? new Set<string>()
    set.add(item.question)
    questionsBySample.set(item.sampleId, set)
  }
  for (const sample of SAMPLES) {
    const set = questionsBySample.get(sample.id) ?? new Set<string>()
    for (const question of sample.questions) set.add(question)
    if (sample.id === "voltline-catalog") set.add(MOUSE_QUERY)
    questionsBySample.set(sample.id, set)
  }

  for (const sample of SAMPLES) {
    const loaded = await loadSample(sample.id, sample.fileName)
    const encodedChunks: { id: string; vector: string }[] = []
    for (const chunk of loaded.chunks) {
      encodedChunks.push({ id: chunk.id, vector: toBase64(await embed(extractor, chunk.text)) })
      process.stdout.write(".")
    }
    const queries: Record<string, string> = {}
    for (const question of questionsBySample.get(sample.id) ?? []) {
      queries[question] = toBase64(await embed(extractor, question))
    }
    const payload = {
      sampleId: sample.id,
      model: BROWSER_EMBED_MODEL,
      dimensions: 384,
      threshold: defaultThreshold(BROWSER_EMBED_MODEL),
      pages: loaded.pages,
      charCount: loaded.charCount,
      chunks: loaded.chunks,
      vectors: encodedChunks,
      queries,
    }
    const target = path.join(outDir, `${sample.id}.json`)
    writeFileSync(target, JSON.stringify(payload))
    process.stdout.write(`\n${sample.id}: ${loaded.chunks.length} chunks, ${Object.keys(queries).length} queries\n`)
  }
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
