export type ExportMessage = {
  role: "user" | "assistant"
  text: string
}

export function exportChatMarkdown(input: {
  title: string
  documentLabel: string
  messages: ExportMessage[]
}): string {
  const lines = [
    `# ${input.title}`,
    "",
    `Document: ${input.documentLabel}`,
    "",
    "Sample documents in this product are fictional.",
    "",
  ]
  for (const message of input.messages) {
    lines.push(message.role === "user" ? "## Question" : "## Answer")
    lines.push("")
    lines.push(message.text.trim())
    lines.push("")
  }
  return lines.join("\n").trimEnd() + "\n"
}
