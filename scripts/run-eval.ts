import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { defaultThreshold } from "../lib/ai/config"
import { keywordSearch } from "../lib/keyword-search"
import { decodeVector } from "../lib/vectors"
import { VectorStore } from "../lib/vector-store"
import type { Chunk } from "../lib/types"

type EvalFile = {
  model: string
  topK: number
  threshold: number
  inScope: {
    id: string
    sampleId: string
    question: string
    gold: string
    keywordMustMiss?: boolean
  }[]
  outOfScope: { id: string; sampleId: string; question: string }[]
}

type SampleIndex = {
  sampleId: string
  model: string
  chunks: Chunk[]
  vectors: { id: string; vector: string }[]
  queries: Record<string, string>
}

type CaseResult = {
  id: string
  sampleId: string
  question: string
  kind: "in-scope" | "out-of-scope"
  hit: boolean
  hitAt1: boolean
  goldRank: number | null
  refused: boolean
  topScore: number
  keywordHits: number
  gold?: string
  topHeading: string
}

function loadIndex(sampleId: string): SampleIndex {
  return JSON.parse(
    readFileSync(path.join(process.cwd(), "data/samples/embeddings", `${sampleId}.json`), "utf8"),
  ) as SampleIndex
}

function storeFor(index: SampleIndex): VectorStore {
  const byId = new Map(index.vectors.map((item) => [item.id, decodeVector(item.vector)]))
  const store = new VectorStore()
  store.add(
    index.chunks.map((chunk) => ({
      chunk,
      vector: byId.get(chunk.id) ?? [],
    })),
  )
  return store
}

function headingOf(chunk: Chunk): string {
  return chunk.heading ?? chunk.text.split("\n")[0] ?? chunk.id
}

function main() {
  const spec = JSON.parse(readFileSync(path.join(process.cwd(), "data/eval/questions.json"), "utf8")) as EvalFile
  const threshold = spec.threshold || defaultThreshold(spec.model)
  const topK = spec.topK
  const indexes = new Map<string, SampleIndex>()
  const cases: CaseResult[] = []

  for (const item of spec.inScope) {
    const index = indexes.get(item.sampleId) ?? loadIndex(item.sampleId)
    indexes.set(item.sampleId, index)
    const query = index.queries[item.question]
    if (!query) throw new Error(`Missing query vector for ${item.id}`)
    const hits = storeFor(index).search(decodeVector(query), Math.max(topK, 8))
    const top = hits.slice(0, topK)
    const passing = top.filter((hit) => hit.score >= threshold)
    const goldNeedle = item.gold.toLowerCase()
    const goldRank = hits.findIndex((hit) => hit.chunk.text.toLowerCase().includes(goldNeedle))
    const goldHit = passing.some((hit) => hit.chunk.text.toLowerCase().includes(goldNeedle))
    const keywordHits = keywordSearch(index.chunks, item.question).length
    if (item.keywordMustMiss && keywordHits !== 0) {
      throw new Error(`${item.id} expected keyword search to miss`)
    }
    cases.push({
      id: item.id,
      sampleId: item.sampleId,
      question: item.question,
      kind: "in-scope",
      hit: goldHit,
      hitAt1: goldRank === 0,
      goldRank: goldRank === -1 ? null : goldRank + 1,
      refused: passing.length === 0,
      topScore: hits[0]?.score ?? 0,
      keywordHits,
      gold: item.gold,
      topHeading: hits[0] ? headingOf(hits[0].chunk) : "",
    })
  }

  for (const item of spec.outOfScope) {
    const index = indexes.get(item.sampleId) ?? loadIndex(item.sampleId)
    indexes.set(item.sampleId, index)
    const query = index.queries[item.question]
    if (!query) throw new Error(`Missing query vector for ${item.id}`)
    const hits = storeFor(index).search(decodeVector(query), topK)
    const passing = hits.filter((hit) => hit.score >= threshold)
    cases.push({
      id: item.id,
      sampleId: item.sampleId,
      question: item.question,
      kind: "out-of-scope",
      hit: false,
      hitAt1: false,
      goldRank: null,
      refused: passing.length === 0,
      topScore: hits[0]?.score ?? 0,
      keywordHits: keywordSearch(index.chunks, item.question).length,
      topHeading: hits[0] ? headingOf(hits[0].chunk) : "",
    })
  }

  const inScope = cases.filter((item) => item.kind === "in-scope")
  const outOfScope = cases.filter((item) => item.kind === "out-of-scope")
  const retrievalHits = inScope.filter((item) => item.hit).length
  const hitsAt1 = inScope.filter((item) => item.hitAt1).length
  const citationSupport = inScope.filter((item) => item.hit && !item.refused).length
  const correctRefusals = outOfScope.filter((item) => item.refused).length
  const falseRefusals = inScope.filter((item) => item.refused).length
  const reciprocal = inScope.map((item) => (item.goldRank ? 1 / item.goldRank : 0))
  const mrr = reciprocal.reduce((sum, value) => sum + value, 0) / inScope.length

  const results = {
    measuredAt: new Date().toISOString(),
    model: spec.model,
    topK,
    threshold,
    counts: {
      inScope: inScope.length,
      outOfScope: outOfScope.length,
    },
    metrics: {
      retrievalHitRate: retrievalHits / inScope.length,
      hitAt1Rate: hitsAt1 / inScope.length,
      meanReciprocalRank: mrr,
      citationSupportRate: citationSupport / inScope.length,
      refusalAccuracy: correctRefusals / outOfScope.length,
      falseRefusalRate: falseRefusals / inScope.length,
    },
    retrievalHits,
    hitsAt1,
    citationSupport,
    correctRefusals,
    falseRefusals,
    cases,
  }

  mkdirSync(path.join(process.cwd(), "data/eval"), { recursive: true })
  const target = path.join(process.cwd(), "data/eval/results.json")
  writeFileSync(target, `${JSON.stringify(results, null, 2)}\n`)
  console.log(JSON.stringify(results.metrics, null, 2))
  console.log(`wrote ${target}`)
  for (const item of cases) {
    const mark = item.kind === "in-scope" ? (item.hit ? "HIT" : "MISS") : item.refused ? "REFUSE" : "LEAK"
    console.log(`${mark} ${item.topScore.toFixed(3)} ${item.id} :: ${item.topHeading}`)
  }
}

main()
