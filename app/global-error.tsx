"use client"

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body style={{ background: "#07090D", color: "#F3F5F8", fontFamily: "sans-serif", padding: 32 }}>
        <h1>Citewise could not load</h1>
        <p>Try again. If the problem continues, reload the page.</p>
        <button type="button" onClick={reset}>
          Try again
        </button>
      </body>
    </html>
  )
}
