import { describe, expect, it } from "vitest"
import { mergeDocuments, scopedChunkId } from "@/lib/library-search"
import { exportChatMarkdown } from "@/lib/export-chat"

describe("library search", () => {
  it("keeps chunk ids unique across documents", () => {
    const merged = mergeDocuments([
      {
        id: "a",
        name: "Catalog",
        chunks: [{ id: "c1", index: 0, text: "Trek", charStart: 0, charEnd: 4 }],
        vectors: [[1, 0]],
      },
      {
        id: "b",
        name: "Handbook",
        chunks: [{ id: "c1", index: 0, text: "Leave", charStart: 0, charEnd: 5 }],
        vectors: [[0, 1]],
      },
    ])
    expect(merged.chunks.map((chunk) => chunk.id)).toEqual(["a:c1", "b:c1"])
    expect(merged.names[scopedChunkId("b", "c1")]).toBe("Handbook")
    expect(merged.vectors).toHaveLength(2)
  })
})

describe("chat export", () => {
  it("writes questions and answers as Markdown", () => {
    const markdown = exportChatMarkdown({
      title: "Citewise chat",
      documentLabel: "Voltline catalog",
      messages: [
        { role: "user", text: "Which mouse is made for travel?" },
        { role: "assistant", text: "The Trek Travel Mouse. [1]" },
      ],
    })
    expect(markdown).toContain("# Citewise chat")
    expect(markdown).toContain("## Question")
    expect(markdown).toContain("The Trek Travel Mouse. [1]")
    expect(markdown.includes("\u2014")).toBe(false)
  })
})
