"use client"

import { cn } from "@/lib/utils"
import type { Chunk } from "@/lib/types"

export function SourcePane({
  chunks,
  citedIds,
  highlightedId,
  onSelect,
}: {
  chunks: Chunk[]
  citedIds: Set<string>
  highlightedId: string | null
  onSelect: (chunkId: string) => void
}) {
  if (chunks.length === 0) {
    return (
      <p className="px-1 py-4 text-sm text-muted-foreground">
        Load a sample or upload a file to read the passages Citewise indexed.
      </p>
    )
  }

  return (
    <ol className="grid gap-2" data-testid="source-pane">
      {chunks.map((chunk) => {
        const cited = citedIds.has(chunk.id)
        const highlighted = highlightedId === chunk.id
        return (
          <li key={chunk.id}>
            <button
              type="button"
              id={`source-${chunk.id}`}
              onClick={() => onSelect(chunk.id)}
              className={cn(
                "w-full rounded-lg border border-border bg-card px-3 py-2 text-left transition-colors hover:border-primary/40",
                cited && "border-cited/50 bg-cited/10",
                highlighted && "ring-2 ring-primary",
              )}
            >
              <p className="font-mono text-[11px] text-muted-foreground">
                Chunk {chunk.index + 1}
                {chunk.page ? ` · p. ${chunk.page}` : ""}
                {chunk.heading ? ` · ${chunk.heading}` : ""}
                {cited ? " · cited" : ""}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{chunk.text}</p>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
