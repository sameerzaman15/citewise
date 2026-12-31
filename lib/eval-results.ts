import results from "@/data/eval/results.json"

export type EvalCase = {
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

export type EvalResults = {
  measuredAt: string
  model: string
  topK: number
  threshold: number
  counts: { inScope: number; outOfScope: number }
  metrics: {
    retrievalHitRate: number
    hitAt1Rate: number
    meanReciprocalRank: number
    citationSupportRate: number
    refusalAccuracy: number
    falseRefusalRate: number
  }
  retrievalHits: number
  hitsAt1: number
  citationSupport: number
  correctRefusals: number
  falseRefusals: number
  cases: EvalCase[]
}

export function getEvalResults(): EvalResults {
  return results as EvalResults
}

export function formatRate(value: number): string {
  return `${Math.round(value * 1000) / 10}%`
}
