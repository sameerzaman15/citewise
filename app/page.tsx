import Link from "next/link"
import { Pipeline } from "@/components/how-it-works/pipeline"
import { Button } from "@/components/ui/button"
import { getEvalResults } from "@/lib/eval-results"

const FEATURES = [
  {
    title: "Cited answers",
    body: "Every claim points at a numbered passage. Click a citation to open the source text, score, and page label.",
  },
  {
    title: "Inspectable retrieval",
    body: "See the passages the model read, the cosine scores, and whether anything cleared the threshold.",
  },
  {
    title: "A local document library",
    body: "Upload a file, keep it in this browser, switch between documents, or search the whole library one question at a time.",
  },
  {
    title: "Refusal when the file is silent",
    body: "If no passage clears the score threshold, Citewise does not invent an answer.",
  },
]

const USE_CASES = [
  {
    title: "Policy and handbook questions",
    body: "Ask what a handbook actually says, then check the cited paragraph before you act on it.",
  },
  {
    title: "Product and support docs",
    body: "Find the passage behind a catalog or help-center answer, including cases where keyword search misses a synonym.",
  },
  {
    title: "Reviewing an uploaded file",
    body: "Drop in a PDF, TXT, or MD file and keep it in your browser library while you work through it.",
  },
]

export default function LandingPage() {
  const travel = getEvalResults().cases.find((item) => item.id === "voltline-travel-mouse")
  return (
    <main className="flex-1">
      <section className="citewise-grid border-b border-border">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-16 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:py-24">
          <div className="max-w-2xl">
            <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">Citation-grounded document Q&A</p>
            <h1 className="mt-3 font-heading text-4xl tracking-tight sm:text-6xl">
              Ask a document. Check every citation.
            </h1>
            <p className="mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">
              Citewise retrieves the closest passages first, then answers only from those passages. You see the
              score, the page, and the source text beside the reply.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Portfolio product by Sameer Zaman. Sample documents and companies are fictional.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild className="h-10 px-4">
                <Link href="/app">Try it now</Link>
              </Button>
              <Button asChild variant="outline" className="h-10 px-4">
                <Link href="/how-it-works">How it works</Link>
              </Button>
            </div>
          </div>
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-sm">
            <p className="font-mono text-[11px] text-muted-foreground">Live example</p>
            <p className="mt-2 text-sm font-medium">Which wireless mouse is made for travel?</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              The Voltline Trek Travel Mouse is the wireless mouse made for travel. It is a compact cordless
              mouse that slips into a laptop sleeve.
            </p>
            <p className="mt-3 font-mono text-[11px] text-primary">
              Citation [1] · score {travel ? travel.topScore.toFixed(3) : "n/a"} · Trek Travel Mouse
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6">
        <h2 className="font-heading text-3xl tracking-tight">How it works</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Parse, chunk, embed, retrieve, then cite. The model is not called when nothing clears the threshold.
        </p>
        <div className="mt-6 rounded-xl border border-border bg-card p-4">
          <Pipeline />
        </div>
      </section>

      <section className="border-y border-border bg-card/40">
        <div className="mx-auto grid w-full max-w-5xl gap-4 px-4 py-14 sm:grid-cols-2 sm:px-6">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="rounded-xl border border-border bg-background p-5">
              <h3 className="font-heading text-xl">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6">
        <h2 className="font-heading text-3xl tracking-tight">Use cases</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {USE_CASES.map((item) => (
            <article key={item.title} className="rounded-xl border border-border bg-card p-5">
              <h3 className="font-heading text-lg">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </article>
          ))}
        </div>
        <div className="mt-10">
          <Button asChild className="h-10 px-4">
            <Link href="/app">Try it now</Link>
          </Button>
        </div>
      </section>
    </main>
  )
}
