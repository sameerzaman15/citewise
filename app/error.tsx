"use client"

import { Button } from "@/components/ui/button"

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">Error</p>
      <h1 className="mt-2 font-heading text-4xl tracking-tight">Something went wrong</h1>
      <p className="mt-3 text-muted-foreground">The page could not be loaded. Try again, or return to the app.</p>
      <div className="mt-6">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
      </div>
    </main>
  )
}
