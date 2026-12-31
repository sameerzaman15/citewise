import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">404</p>
      <h1 className="mt-2 font-heading text-4xl tracking-tight">Page not found</h1>
      <p className="mt-3 text-muted-foreground">That address is not part of Citewise.</p>
      <div className="mt-6 flex gap-3">
        <Button asChild>
          <Link href="/">Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/app">Open the app</Link>
        </Button>
      </div>
    </main>
  )
}
