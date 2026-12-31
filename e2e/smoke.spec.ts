import { expect, test } from "@playwright/test"
import { OCR_ERROR, UNSUPPORTED_TYPE, FILE_TOO_LARGE, SHOWCASE_QUESTION } from "../lib/copy"

test("boots with a cited sample answer and keeps retrieval inspectable", async ({ page }) => {
  await page.goto("/app")
  await expect(page.getByTestId("concept-badge")).toHaveCount(0)
  await expect(page.getByText("Concept demo")).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Built by Sameer Zaman" })).toHaveAttribute(
    "href",
    "https://sameer-zaman.vercel.app",
  )
  await expect(page.getByText("Files stay in this browser library")).toBeVisible()
  await expect(page.getByTestId("embedding-model")).toHaveText("Xenova/all-MiniLM-L6-v2", { timeout: 180_000 })
  await expect(page.getByTestId("chunk-count")).not.toHaveText("0")
  await expect(page.getByText(SHOWCASE_QUESTION).first()).toBeVisible()
  await expect(page.getByTestId("semantic-top")).toContainText(/Trek|travel/i, { timeout: 180_000 })
  await expect(page.getByTestId("threshold-decision")).toContainText(/cleared/)

  const status = await page.request.get("/api/status")
  expect(status.ok()).toBeTruthy()
  const body = await status.json()
  const serialized = JSON.stringify(body)
  expect(serialized).not.toMatch(/sk-|gsk_|UPSTASH_REDIS_REST_TOKEN/)
  expect(body.embeddingProvider).toBe("browser")

  await expect(page.getByText("Site owner:")).toHaveCount(0)
  await expect(page.getByText("OPENAI_API_KEY")).toHaveCount(0)
  await expect(page.getByText("GROQ_API_KEY")).toHaveCount(0)

  if (!body.chatEnabled) {
    await expect(page.getByTestId("instant-demo-note")).toHaveCount(0)
    await expect(page.getByText("Instant demo answer")).toHaveCount(0)
    await expect(page.getByText("The Voltline Trek Travel Mouse is the wireless mouse made for travel.")).toBeVisible()
    const chat = await page.request.post("/api/chat", {
      data: {
        messages: [{ role: "user", parts: [{ type: "text", text: "Hello" }] }],
        context: [],
      },
    })
    expect(chat.status()).toBe(503)
    expect(await chat.json()).toMatchObject({ code: "NO_API_KEY" })
  }
})

test("rejects the wrong file type, an oversized file, and a text-less PDF", async ({ page }) => {
  await page.goto("/app")
  await expect(page.getByTestId("active-doc")).toBeVisible({ timeout: 180_000 })
  await page.getByRole("button", { name: "Samples", exact: true }).click()

  async function confirmSwitch() {
    const switchDoc = page.getByRole("button", { name: "Switch document" })
    const switching = await switchDoc
      .waitFor({ state: "visible", timeout: 1500 })
      .then(() => true)
      .catch(() => false)
    if (switching) await switchDoc.click()
  }

  await page.getByTestId("upload-input").setInputFiles({
    name: "notes.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from("not a real document"),
  })
  await confirmSwitch()
  await expect(page.locator("p[role=alert]")).toHaveText(UNSUPPORTED_TYPE)

  await page.getByTestId("upload-input").setInputFiles({
    name: "huge.txt",
    mimeType: "text/plain",
    buffer: Buffer.alloc(4 * 1024 * 1024 + 1, 97),
  })
  await confirmSwitch()
  await expect(page.locator("p[role=alert]")).toHaveText(FILE_TOO_LARGE)

  await page.getByTestId("upload-input").setInputFiles("tests/fixtures/blank.pdf")
  await confirmSwitch()
  await expect(page.locator("p[role=alert]")).toHaveText(OCR_ERROR, { timeout: 30_000 })
})
