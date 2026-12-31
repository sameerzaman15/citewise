# Citewise: citation-grounded document Q&A

Ask a PDF or text file a question and get an answer that cites the exact passage, similarity score, and page label. If nothing clears the score threshold, the model is not called.

**Portfolio concept project by Sameer Zaman. Sample documents and companies are fictional.**

**Live demo:** [citewise-demo.vercel.app](https://citewise-demo.vercel.app)

![Cited answer with retrieval scores](docs/screenshot-chat.png)
![Keyword vs semantic: mouse without cable](docs/screenshot-compare.png)
![Mobile](docs/screenshot-mobile.png)

Screenshots are produced by `pnpm screenshots`.

## Why this exists

Thin document-chat demos dump raw text into a prompt. When a question falls outside the file, the model still answers. Citewise retrieves first, shows the scores, cites the passages, and refuses when the document is silent.

The first screen loads a fictional catalog, retrieves the travel-mouse passage, and shows a cited answer with no setup.

## How it works

```mermaid
flowchart LR
  Upload[Upload or sample] --> Parse[Parse]
  Parse --> Chunk[Chunk]
  Chunk --> Embed[Embed]
  Embed --> Retrieve[Retrieve and gate]
  Retrieve --> Answer[Answer with citations]
```

1. Parse PDF, TXT, or MD in memory.
2. Chunk into passages. Catalogs split on product separators. PDFs keep page numbers. Short headings stay attached to their section, and wrapped PDF lines are joined back into paragraphs.
3. Embed with MiniLM in the browser, or OpenAI when that key is set. The three samples ship with precomputed MiniLM vectors so the first question does not wait on the 23 MB model.
4. Rank by cosine similarity, keep top k, and drop anything under the threshold.
5. If a passage clears the threshold, stream an answer that must cite [1] or [2]. Click a citation to highlight the source chunk.
6. If nothing clears the threshold, reply `I couldn't find that in this document.`

Keyword search on "mouse without cable" needs every word in one passage, so the Voltline catalog returns 0 hits. Semantic search matches meaning, so the wireless mice rank first. The score you see is cosine similarity from the configured model, not a fixed demo number.

## Measured eval

`pnpm eval` runs a fixed question set against the shipped MiniLM indexes. Numbers below are from that script, not estimates.

| Check | Result |
|---|---|
| Retrieval hit rate (gold fact in top 4 above threshold) | 10/10 |
| Hit at rank 1 | 8/10 |
| Mean reciprocal rank | 0.90 |
| Citation support (gold fact in a passage sent onward) | 10/10 |
| Correct refusals on out-of-scope questions | 4/5 |
| False refusals | 0/10 |

The Tokyo office question is the known leak: MiniLM still scores a handbook passage at 0.390 even though the document never gives an address. The [/eval](https://citewise-demo.vercel.app/eval) page lists every case.

This eval measures retrieval and the refusal gate. It does not score live LLM wording.

## Features

- Product landing page, then the app at `/app` with an instant cited answer
- Browser document library: upload, switch, delete, and search one document or all of them
- Instant sample indexes, one-click example questions, and a cited answer on first load
- Keyboard shortcuts, copy answer, and Markdown export
- Upload PDF, TXT, and MD (4 MB, 50 pages, 200,000 characters)
- Retrieval panel with real scores, threshold decision, cited badges, and a top-k slider
- Source pane with highlighted passages that each citation opens
- Keyword, semantic, and compare views, including the mouse example
- Streamed answers when a chat key is set
- Cached cited answers for sample questions when no chat key is set, so the demo does not go blank
- Dark default theme matched to a technical portfolio, plus a light theme
- Per-IP rate limits on chat, uploads, and embeddings, with Upstash when it is configured. Sample loads stay available so a refresh does not lock the demo.

## Tech stack

Next.js App Router, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Vercel AI SDK, Groq or OpenAI for chat, MiniLM via Transformers.js, unpdf, Vitest, and Playwright.

## Provider setup

OpenAI only: set `OPENAI_API_KEY`. Chat uses `gpt-5-mini` unless `LLM_MODEL` is set, and embeddings use `text-embedding-3-small`.

Groq for chat, browser for embeddings: set `GROQ_API_KEY`. Chat defaults to `openai/gpt-oss-20b`. Embeddings stay in the browser because Groq is not used for vectors here.

No keys at all: the app still builds and deploys. Sample documents load from the shipped index, retrieval works, and sample questions return a cached cited answer labeled Instant demo answer. The public UI never asks visitors to add an API key. Setup stays in this README.

## Environment variables

| Name | Required | Example | Notes |
|---|---|---|---|
| `LLM_PROVIDER` | No | `openai` or `groq` | Auto-detected from keys if unset |
| `OPENAI_API_KEY` | One of the two keys for live chat | `sk-...` | Also enables server embeddings |
| `GROQ_API_KEY` | One of the two keys for live chat | `gsk_...` | Chat only |
| `LLM_MODEL` | No | `gpt-5-mini` | Defaults per provider |
| `EMBEDDING_PROVIDER` | No | `openai` or `browser` | OpenAI when that key exists, otherwise browser |
| `EMBEDDING_MODEL` | No | `text-embedding-3-small` | OpenAI embeddings only |
| `UPSTASH_REDIS_REST_URL` | No | `https://xxx.upstash.io` | Shared rate limits and the daily cap |
| `UPSTASH_REDIS_REST_TOKEN` | No | | Pair with the URL |
| `RATE_LIMIT_CHAT_PER_10MIN` | No | `20` | |
| `RATE_LIMIT_INGEST_PER_10MIN` | No | `6` | |
| `RATE_LIMIT_EMBED_PER_10MIN` | No | `60` | |
| `DAILY_REQUEST_CAP` | No | `500` | Needs Upstash. Counts chat requests per day |
| `NEXT_PUBLIC_SITE_URL` | Yes in production | `https://citewise-demo.vercel.app` | Metadata and the sitemap |

Keep these names as they are. The public demo already uses them.

With no Upstash credentials, limits use an in-memory map on each server instance. That is best effort: a second instance has its own window. Upstash shares the window and turns on the daily cap.

## Getting started

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000 for the product page, then Try it now. The app at `/app` loads the Voltline catalog and the travel-mouse question on its own. Uploaded files stay in the browser library.

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm eval
pnpm build
```

`pnpm test:e2e` and `pnpm screenshots` need a production build first (`pnpm build`) and Chromium (`pnpm exec playwright install chromium`). If you change chunking, rebuild the sample indexes with `pnpm index:samples` and rerun `pnpm eval`.

## Deploy on Vercel

1. Import the repo. The framework is Next.js. Install command is `pnpm install`. Node 24 is set in `engines`.
2. Leave the keys empty for a retrieval demo with cached sample answers, or add `OPENAI_API_KEY` or `GROQ_API_KEY` for live chat. After changing keys, redeploy. Visitors never see those setup steps.
3. Set `NEXT_PUBLIC_SITE_URL` to the deployment URL.
4. Optional: add Upstash Redis from the Vercel Marketplace and copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` into the project env.
5. Deploy. Do not rename the env vars.

## Limitations

Uploads live in the browser session and are not stored. There is one document at a time, no accounts, and no OCR for scanned pages. MiniLM can still score a loosely related passage above the threshold, which the eval leak records. A production version keeps vectors in Postgres with pgvector, signs people in, re-indexes when a file changes, searches more than one document, and reruns this eval on every change.

## Credit

Built by [Sameer Zaman](https://sameer-zaman.vercel.app). Source: [github.com/sameerzaman15/citewise](https://github.com/sameerzaman15/citewise).
