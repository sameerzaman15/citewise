import type { MetadataRoute } from "next"

export default function sitemap(): MetadataRoute.Sitemap {
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  return [
    { url: site, changeFrequency: "monthly", priority: 1 },
    { url: `${site}/app`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${site}/how-it-works`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${site}/eval`, changeFrequency: "monthly", priority: 0.6 },
  ]
}
