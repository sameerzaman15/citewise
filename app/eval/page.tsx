import type { Metadata } from "next"
import { formatRate, getEvalResults } from "@/lib/eval-results"

export const metadata: Metadata = {
  title: "Eval",
  description:
    "Measured retrieval hit rate, citation support, and refusal accuracy for the Citewise sample documents.",
}

export default function EvalPage() {
  const evalResults = getEvalResults()
  const measured = new Date(evalResults.measuredAt).toISOString().slice(0, 10)

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
      <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">Measured eval</p>
      <h1 className="mt-2 font-heading text-4xl tracking-tight">Retrieval and refusal checks</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        These numbers come from <span className="font-mono text-foreground">pnpm eval</span> on the
        fictional sample documents, using {evalResults.model}. They are not marketing claims. Last run:{" "}
        {measured}. Sample documents are fictional.
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Metric
          label="Retrieval hit rate"
          value={`${evalResults.retrievalHits}/${evalResults.counts.inScope}`}
          detail={`${formatRate(evalResults.metrics.retrievalHitRate)} of in-scope questions keep the gold fact in the top ${evalResults.topK} passages above ${evalResults.threshold}.`}
        />
        <Metric
          label="Hit at rank 1"
          value={`${evalResults.hitsAt1}/${evalResults.counts.inScope}`}
          detail={`${formatRate(evalResults.metrics.hitAt1Rate)} put the gold passage first. Mean reciprocal rank is ${evalResults.metrics.meanReciprocalRank.toFixed(2)}.`}
        />
        <Metric
          label="Citation support"
          value={`${evalResults.citationSupport}/${evalResults.counts.inScope}`}
          detail={`${formatRate(evalResults.metrics.citationSupportRate)} send a passage that actually contains the gold fact to the answer step.`}
        />
        <Metric
          label="Correct refusals"
          value={`${evalResults.correctRefusals}/${evalResults.counts.outOfScope}`}
          detail={`${formatRate(evalResults.metrics.refusalAccuracy)} of out-of-scope questions stay below the score threshold, so the model is not called.`}
        />
        <Metric
          label="False refusals"
          value={`${evalResults.falseRefusals}/${evalResults.counts.inScope}`}
          detail={`${formatRate(evalResults.metrics.falseRefusalRate)} of in-scope questions were refused.`}
        />
        <Metric
          label="Settings"
          value={`k=${evalResults.topK}`}
          detail={`Threshold ${evalResults.threshold.toFixed(2)} for MiniLM. Scores are cosine similarity, not a fixed demo number.`}
        />
      </div>

      <section className="mt-10">
        <h2 className="font-heading text-2xl">Cases</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60 font-mono text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Result</th>
                <th className="px-3 py-2">Question</th>
                <th className="px-3 py-2">Top score</th>
                <th className="px-3 py-2">Top passage</th>
              </tr>
            </thead>
            <tbody>
              {evalResults.cases.map((item) => {
                const ok = item.kind === "in-scope" ? item.hit : item.refused
                const label =
                  item.kind === "in-scope" ? (item.hit ? "Hit" : "Miss") : item.refused ? "Refused" : "Leaked"
                return (
                  <tr key={item.id} className="border-t border-border">
                    <td className={`px-3 py-2 font-mono text-xs ${ok ? "text-cited" : "text-destructive"}`}>
                      {label}
                    </td>
                    <td className="px-3 py-2">{item.question}</td>
                    <td className="px-3 py-2 font-mono tabular-nums">{item.topScore.toFixed(3)}</td>
                    <td className="px-3 py-2 text-muted-foreground">{item.topHeading}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          The Tokyo office question is the known leak: MiniLM still scores a handbook passage above the
          threshold even though the document never gives an address. That is why a production system
          adds a second check after retrieval.
        </p>
      </section>
    </main>
  )
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="font-mono text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-2 font-heading text-3xl tabular-nums text-primary">{value}</p>
      <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
    </div>
  )
}
