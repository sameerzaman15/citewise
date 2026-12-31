import type { Metadata } from "next"
import Link from "next/link"
import { Pipeline } from "@/components/how-it-works/pipeline"
import { COMPARE_EXPLAINER, MOUSE_QUERY } from "@/lib/copy"
import { formatRate, getEvalResults } from "@/lib/eval-results"

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How Citewise chunks a document, embeds it, retrieves passages, and cites them. A concept demo by Sameer Zaman.",
}

const STACK = [
  "Next.js",
  "TypeScript",
  "Vercel AI SDK",
  "Groq or OpenAI",
  "MiniLM",
  "Transformers.js",
  "Vitest",
  "Playwright",
]

export default function HowItWorksPage() {
  const evalResults = getEvalResults()
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">Architecture</p>
      <h1 className="mt-2 font-heading text-4xl tracking-tight">How Citewise works</h1>
      <p className="mt-3 text-muted-foreground">
        A live document Q&A pipeline built so every answer can be checked against a passage, a score, and a
        page label. Sample documents are fictional. This page is part of a portfolio demo by Sameer Zaman.
      </p>

      <div className="mt-8 rounded-xl border border-border bg-card p-4">
        <Pipeline />
      </div>

      <section className="mt-10 space-y-3">
        <h2 className="font-heading text-2xl">Chunking</h2>
        <p>
          A model should not swallow a whole handbook. Citewise splits catalogs on product separators, keeps
          PDF page numbers, and treats a short heading as a section label. Wrapped PDF lines are joined back
          into paragraphs so a passage does not start mid-sentence. Long units split on word boundaries, with
          overlap only when a passage has to be cut.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="font-heading text-2xl">Embeddings and retrieval</h2>
        <p>
          Each passage becomes a MiniLM vector in the browser, or an OpenAI vector when that key is set. The
          question is embedded the same way. Citewise ranks passages by cosine similarity, keeps the top k,
          and drops anything under the score threshold. Sample documents ship with precomputed MiniLM
          vectors, so the first question does not wait on a 23 MB model download.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="font-heading text-2xl">Keyword search and semantic search</h2>
        <p>
          Try &quot;{MOUSE_QUERY}&quot; on the Voltline catalog. Keyword search requires every word to appear
          in the same passage, so it returns nothing: the wireless mice never say &quot;without&quot; or
          &quot;cable&quot;. Semantic search still ranks those mice first, because the meaning is the same.
        </p>
        <p>{COMPARE_EXPLAINER}</p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="font-heading text-2xl">Citations and refusals</h2>
        <p>
          The model is told to answer only from the numbered passages and to mark each claim with [1] or [2].
          Those numbers become chips. Click one and the source pane highlights that chunk. If no passage
          clears the threshold, Citewise does not call the model. It replies &quot;I couldn&apos;t find that
          in this document.&quot;
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="font-heading text-2xl">Measured eval</h2>
        <p>
          On the sample set, retrieval hit rate is {evalResults.retrievalHits}/{evalResults.counts.inScope} (
          {formatRate(evalResults.metrics.retrievalHitRate)}), hit at rank 1 is {evalResults.hitsAt1}/
          {evalResults.counts.inScope}, and correct refusals are {evalResults.correctRefusals}/
          {evalResults.counts.outOfScope}. The Tokyo office question still leaks above the threshold.{" "}
          <Link href="/eval" className="text-primary underline-offset-4 hover:underline">
            See every case
          </Link>
          .
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="font-heading text-2xl">What this demo does not do</h2>
        <p>
          Uploads stay in the browser session. There is one document at a time, no accounts, and no OCR for
          scanned pages. A production build would keep vectors in Postgres with pgvector, re-index when a
          file changes, search more than one document, and run this eval on every change.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="font-heading text-2xl">Stack</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {STACK.map((item) => (
            <li
              key={item}
              className="rounded-full border border-border bg-card px-3 py-1 font-mono text-xs text-foreground"
            >
              {item}
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
