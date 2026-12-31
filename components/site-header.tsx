import Link from "next/link"
import { ThemeToggle } from "@/components/theme-toggle"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export function SiteHeader() {
  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-background/80 px-4 py-3 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <Link href="/" className="font-heading text-xl tracking-tight text-foreground">
          Citewise
        </Link>
        <Badge variant="outline" data-testid="concept-badge" className="border-primary/40 text-primary">
          Concept demo
        </Badge>
      </div>
      <nav className="flex items-center gap-1 sm:gap-2" aria-label="Pages">
        <Link
          href="/app"
          className="rounded-md px-2 py-1 text-sm text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          App
        </Link>
        <Link
          href="/how-it-works"
          className="rounded-md px-2 py-1 text-sm text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          How it works
        </Link>
        <Link
          href="/eval"
          className="rounded-md px-2 py-1 text-sm text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Eval
        </Link>
        <a
          href="https://github.com/sameerzaman15/citewise"
          className="hidden rounded-md px-2 py-1 text-sm text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline"
        >
          Source
        </a>
        <Button asChild size="sm" className="hidden sm:inline-flex">
          <Link href="/app">Try it now</Link>
        </Button>
        <ThemeToggle />
      </nav>
    </header>
  )
}
