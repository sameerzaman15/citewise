import type { Metadata } from "next"
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import "./globals.css"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
})

const space = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space",
})

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
})

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Citewise: ask any document, check every citation",
    template: "%s · Citewise",
  },
  description:
    "Ask any document a question and get a streamed answer that cites the exact passage, similarity score, and page label.",
  applicationName: "Citewise",
  openGraph: {
    title: "Citewise: ask any document, check every citation",
    description: "Ask any document a question. Check every citation against the passage, score, and page it came from.",
    type: "website",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "Citewise: ask any document, check every citation",
    description: "Ask any document a question. Check every citation against the passage, score, and page it came from.",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${space.variable} ${jetbrains.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-background text-foreground">
        <ThemeProvider>
          <TooltipProvider delayDuration={250}>
            <div className="flex min-h-dvh flex-col max-lg:[&:has([data-citewise])]:h-dvh max-lg:[&:has([data-citewise])]:max-h-dvh max-lg:[&:has([data-citewise])]:overflow-hidden">
              <SiteHeader />
              {children}
              <SiteFooter />
            </div>
            <Toaster />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
