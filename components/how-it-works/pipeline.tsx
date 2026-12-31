export function Pipeline() {
  const steps = [
    { name: "Parse", detail: "PDF, TXT, MD" },
    { name: "Chunk", detail: "Passages + pages" },
    { name: "Embed", detail: "MiniLM vectors" },
    { name: "Retrieve", detail: "Cosine + threshold" },
    { name: "Cite", detail: "Stream [1] [2]" },
  ]

  return (
    <div className="overflow-x-auto" aria-label="Indexing pipeline">
      <ol className="flex min-w-[640px] items-stretch gap-2">
        {steps.map((step, index) => (
          <li key={step.name} className="flex min-w-0 flex-1 items-center gap-2">
            <div className="flex min-h-20 flex-1 flex-col justify-center rounded-xl border border-primary/50 bg-background px-3 py-3">
              <p className="font-heading text-sm text-foreground">{step.name}</p>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">{step.detail}</p>
            </div>
            {index < steps.length - 1 ? (
              <span className="font-mono text-primary" aria-hidden>
                →
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  )
}
