import { ImageResponse } from "next/og"

export const alt = "Citewise: ask any document, check every citation."
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#07090D",
          color: "#F3F5F8",
          padding: "64px",
        }}
      >
        <div style={{ display: "flex", fontSize: 22, letterSpacing: 2, color: "#38BDF8" }}>CITATION-GROUNDED Q&A</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 92 }}>Citewise</div>
          <div style={{ display: "flex", marginTop: 16, fontSize: 32, maxWidth: 860, lineHeight: 1.35 }}>
            Ask a document a question. See the passages, the scores, and the citations.
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "#9AA6B8" }}>Ask any document. Check every citation.</div>
      </div>
    ),
    { ...size },
  )
}
