import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { chunkDocument } from "@/lib/chunk"
import { parseDocument } from "@/lib/parse-document"
import { readSampleIndex } from "@/lib/sample-index"
import { SAMPLES } from "@/lib/samples"
import { DEMO_ANSWERS } from "@/lib/demo-answers"
import { getEvalResults } from "@/lib/eval-results"

describe("shipped sample indexes", () => {
  it("matches live chunking and includes query vectors for sample questions", async () => {
    for (const sample of SAMPLES) {
      const index = readSampleIndex(sample.id)
      expect(index, sample.id).toBeTruthy()
      const data = readFileSync(path.join(process.cwd(), "data/samples", sample.fileName))
      const parsed = await parseDocument(new Uint8Array(data), sample.fileName)
      const chunks = chunkDocument(parsed.pageCount ? parsed.pages : parsed.pages.map((page) => page.text).join("\n\n"))
      expect(index?.chunks.map((chunk) => chunk.text)).toEqual(chunks.map((chunk) => chunk.text))
      expect(index?.vectors).toHaveLength(chunks.length)
      expect(index?.vectors[0]).toHaveLength(384)
      for (const question of sample.questions) {
        expect(index?.queryVectors[question], question).toHaveLength(384)
      }
    }
  })

  it("keeps demo answers aligned with known sample questions", () => {
    for (const answer of DEMO_ANSWERS) {
      expect(answer.answer).toMatch(/\[\d+\]/)
      expect(answer.answer.includes("\u2014")).toBe(false)
    }
  })

  it("loads measured eval results from the last pnpm eval run", () => {
    const results = getEvalResults()
    expect(results.counts.inScope).toBeGreaterThan(0)
    expect(results.metrics.retrievalHitRate).toBeGreaterThan(0)
    expect(results.cases.length).toBe(results.counts.inScope + results.counts.outOfScope)
    expect(results.model).toBe("Xenova/all-MiniLM-L6-v2")
  })
})
