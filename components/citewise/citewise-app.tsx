"use client"

import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport, type UIMessage } from "ai"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { ChatPane } from "@/components/citewise/chat-pane"
import { clientUploadError, DocumentPane, type IndexProgress } from "@/components/citewise/document-pane"
import { RetrievalPanel, type PanelMode, type PanelState } from "@/components/citewise/retrieval-panel"
import type { ActiveDocument, SavedRetrieval } from "@/components/citewise/types"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { defaultThreshold, type PublicStatus } from "@/lib/ai/config"
import { textFromUnknownMessage } from "@/lib/ai/messages"
import { messageFromChatResponse, presentChatError } from "@/lib/ai/model-error"
import { parseCitationNumbers } from "@/lib/citations"
import { embedWithBrowser, ensureBrowserModel, onEmbedEvent } from "@/lib/client/browser-embed"
import {
  deleteLibraryDocument,
  libraryIdForSample,
  libraryIdForUpload,
  listLibraryDocuments,
  saveLibraryDocument,
  type LibraryDocument,
} from "@/lib/client/document-library"
import { readSampleSession, writeSessionIndex } from "@/lib/client/session-index"
import { exportChatMarkdown } from "@/lib/export-chat"
import { mergeDocuments } from "@/lib/library-search"
import { findDemoAnswer } from "@/lib/demo-answers"
import {
  MOUSE_QUERY,
  NO_LIVE_ANSWER,
  NOT_FOUND_ANSWER,
  PORTFOLIO_LINE,
  SHOWCASE_QUESTION,
  SHOWCASE_SAMPLE_ID,
  VALUE_PROP,
} from "@/lib/copy"
import { keywordSearch } from "@/lib/keyword-search"
import { SAMPLES } from "@/lib/samples"
import type { ContextPassage, IngestPayload } from "@/lib/types"
import { VectorStore } from "@/lib/vector-store"

type MobileTab = "chat" | "sources" | "document"

export function CitewiseApp({ initialStatus }: { initialStatus: PublicStatus }) {
  const status = initialStatus
  const [doc, setDoc] = useState<ActiveDocument | null>(null)
  const [library, setLibrary] = useState<LibraryDocument[]>([])
  const [scope, setScope] = useState<"one" | "all">("one")
  const [progress, setProgress] = useState<IndexProgress>({
    phase: "idle",
    modelPercent: null,
    embedDone: 0,
    embedTotal: 0,
  })
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<PanelMode>("semantic")
  const [topK, setTopK] = useState(4)
  const [threshold, setThreshold] = useState(defaultThreshold(status.embeddingModel))
  const [panel, setPanel] = useState<PanelState | null>(null)
  const [retrievals, setRetrievals] = useState<Record<string, SavedRetrieval>>({})
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat")
  const [confirmOpen, setConfirmOpen] = useState(false)
  const pendingAction = useRef<(() => void) | null>(null)
  const queryVectorRef = useRef<number[] | null>(null)
  const chatFailedRef = useRef(false)
  const bootedRef = useRef(false)
  const latestRef = useRef({
    context: [] as ContextPassage[],
    doc: null as ActiveDocument | null,
    library: [] as LibraryDocument[],
    scope: "one" as "one" | "all",
    topK: 4,
    threshold: defaultThreshold(status.embeddingModel),
    pending: null as SavedRetrieval | null,
  })

  const [transport] = useState(
    // The ref is read when a question is sent, after render.
    // eslint-disable-next-line react-hooks/refs
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ messages }) => ({
          body: { messages, context: latestRef.current.context },
        }),
        fetch: async (input, init) => {
          const response = await globalThis.fetch(input, init)
          if (!response.ok) {
            let payload: unknown = null
            try {
              payload = await response.json()
            } catch {
              // The status line is enough.
            }
            throw new Error(messageFromChatResponse(response.status, payload))
          }
          return response
        },
      }),
  )

  const chat = useChat({
    transport,
    onError: (error) => {
      chatFailedRef.current = true
      toast.error(presentChatError(error.message) ?? error.message)
    },
    onFinish: ({ message, isError, isAbort }) => {
      const saved = latestRef.current.pending
      if (!saved || isError || isAbort) return
      setRetrievals((current) => (current[message.id] ? current : { ...current, [message.id]: saved }))
    },
  })
  const busy = chat.status === "submitted" || chat.status === "streaming"

  useEffect(() => {
    return onEmbedEvent((event) => {
      if (event.type === "progress" && event.total > 0) {
        setProgress((current) => ({
          ...current,
          modelPercent: Math.round((event.loaded / event.total) * 100),
        }))
      }
      if (event.type === "embed-progress") {
        setProgress((current) => ({
          ...current,
          phase: "embedding",
          embedDone: event.done,
          embedTotal: event.total,
        }))
      }
      if (event.type === "ready" || event.type === "vectors") {
        setProgress((current) => ({ ...current, modelPercent: null }))
      }
    })
  }, [])

  const citedIds = useMemo(() => {
    const last = [...chat.messages].reverse().find((message) => message.role === "assistant")
    const saved = last ? retrievals[last.id] : undefined
    const source = saved?.semantic ?? panel?.semantic ?? []
    const text = last ? (textFromUnknownMessage(last)?.text ?? "") : ""
    const ids = parseCitationNumbers(text)
      .map((n) => source[n - 1]?.chunk.id)
      .filter((id): id is string => Boolean(id))
    return new Set(ids)
  }, [chat.messages, retrievals, panel])

  function guardSwitch(action: () => void) {
    if (chat.messages.length > 0) {
      pendingAction.current = action
      setConfirmOpen(true)
      return
    }
    action()
  }

  async function indexFromPayload(payload: IngestPayload, started: number, sampleId?: string) {
    let vectors = payload.vectors
    let model = payload.embeddingModel
    let dimensions = payload.embeddingDimensions
    if (!vectors) {
      setProgress((current) => ({
        ...current,
        phase: "embedding",
        embedDone: 0,
        embedTotal: payload.chunks.length,
      }))
      if (payload.embeddingProvider === "browser") {
        await ensureBrowserModel()
      }
      const embedded = await embedWithBrowser(payload.chunks.map((chunk) => chunk.text))
      vectors = embedded.vectors
      model = embedded.model
      dimensions = embedded.dimensions
    }
    const active: ActiveDocument = {
      id: sampleId ? libraryIdForSample(sampleId, model) : libraryIdForUpload(payload.hash, model),
      name: payload.name,
      sampleId,
      pages: payload.pages,
      chunks: payload.chunks,
      vectors,
      queryVectors: payload.queryVectors,
      embeddingModel: model,
      embeddingDimensions: dimensions,
      indexedMs: performance.now() - started,
      cached: payload.cached,
      hash: payload.hash,
    }
    const stored: LibraryDocument = {
      id: active.id,
      name: active.name,
      sampleId,
      kind: sampleId ? "sample" : "upload",
      pages: active.pages,
      chunks: active.chunks,
      vectors: active.vectors,
      queryVectors: active.queryVectors,
      embeddingModel: active.embeddingModel,
      embeddingDimensions: active.embeddingDimensions,
      charCount: payload.charCount,
      hash: active.hash,
      createdAt: Date.now(),
    }
    try {
      await saveLibraryDocument(stored)
      const nextLibrary = await listLibraryDocuments()
      latestRef.current.library = nextLibrary
      setLibrary(nextLibrary)
    } catch {
      // The in-memory document still works if IndexedDB is unavailable.
    }
    writeSessionIndex(
      {
        chunks: active.chunks,
        vectors: active.vectors,
        queryVectors: active.queryVectors,
        model: active.embeddingModel,
        dimensions: active.embeddingDimensions,
        pages: active.pages,
        charCount: payload.charCount,
        name: active.name,
        hash: active.hash,
      },
      sampleId,
    )
    latestRef.current.doc = active
    latestRef.current.threshold = defaultThreshold(model)
    setDoc(active)
    setThreshold(latestRef.current.threshold)
    setPanel(null)
    queryVectorRef.current = null
    setProgress({ phase: "ready", modelPercent: null, embedDone: 0, embedTotal: 0 })
  }

  function adoptSession(sampleId: string, model: string): boolean {
    const cached = readSampleSession(sampleId, model)
    if (!cached) return false
    const started = performance.now()
    const active: ActiveDocument = {
      id: libraryIdForSample(sampleId, model),
      name: cached.name,
      sampleId,
      pages: cached.pages,
      chunks: cached.chunks,
      vectors: cached.vectors,
      queryVectors: cached.queryVectors,
      embeddingModel: cached.model,
      embeddingDimensions: cached.dimensions,
      indexedMs: performance.now() - started,
      cached: true,
      hash: cached.hash,
    }
    latestRef.current.doc = active
    latestRef.current.threshold = defaultThreshold(cached.model)
    setDoc(active)
    setThreshold(latestRef.current.threshold)
    setPanel(null)
    queryVectorRef.current = null
    setProgress({ phase: "ready", modelPercent: null, embedDone: 0, embedTotal: 0 })
    return true
  }

  async function loadSample(sampleId: string) {
    if (latestRef.current.doc?.sampleId === sampleId && latestRef.current.doc.chunks.length > 0) return
    setError(null)
    chat.setMessages([])
    setRetrievals({})
    if (adoptSession(sampleId, status.embeddingModel)) return
    setProgress({ phase: "reading", modelPercent: null, embedDone: 0, embedTotal: 0 })
    const started = performance.now()
    const response = await fetch("/api/ingest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sampleId }),
    })
    const payload = (await response.json()) as IngestPayload & { message?: string }
    if (!response.ok) {
      setProgress({ phase: "idle", modelPercent: null, embedDone: 0, embedTotal: 0 })
      throw new Error(payload.message || "The sample could not be indexed.")
    }
    await indexFromPayload(payload, started, sampleId)
  }

  async function uploadFile(file: File) {
    const localError = clientUploadError(file)
    if (localError) {
      setError(localError)
      return
    }
    setError(null)
    chat.setMessages([])
    setRetrievals({})
    setProgress({ phase: "reading", modelPercent: null, embedDone: 0, embedTotal: 0 })
    const started = performance.now()
    const form = new FormData()
    form.set("file", file)
    const response = await fetch("/api/ingest", { method: "POST", body: form })
    const payload = (await response.json()) as IngestPayload & { message?: string }
    if (!response.ok) {
      setProgress({ phase: "idle", modelPercent: null, embedDone: 0, embedTotal: 0 })
      setError(payload.message || "The file could not be indexed.")
      return
    }
    try {
      await indexFromPayload(payload, started)
    } catch (caught) {
      setProgress({ phase: "idle", modelPercent: null, embedDone: 0, embedTotal: 0 })
      setError(caught instanceof Error ? caught.message : "Embedding failed.")
    }
  }

  function searchCurrent(query: string, vector: number[], k: number, minScore: number): SavedRetrieval {
    const active = latestRef.current.doc
    if (!active) {
      return {
        query,
        semantic: [],
        keyword: [],
        belowThreshold: true,
        latencyMs: 0,
        topK: k,
        threshold: minScore,
        embeddingModel: status.embeddingModel,
        dimensions: status.embeddingDimensions,
      }
    }
    const started = performance.now()
    const searchable =
      latestRef.current.scope === "all" && latestRef.current.library.length > 0
        ? mergeDocuments(latestRef.current.library)
        : { chunks: active.chunks, vectors: active.vectors }
    const store = new VectorStore()
    store.add(searchable.chunks.map((chunk, index) => ({ chunk, vector: searchable.vectors[index] ?? [] })))
    const ranked = store.search(vector, Math.max(k, 2))
    const keyword = keywordSearch(searchable.chunks, query)
    const top = ranked.slice(0, k)
    const passing = top.filter((hit) => hit.score >= minScore)
    const semantic = passing.length > 0 ? top : ranked.slice(0, 2)
    return {
      query,
      semantic,
      keyword,
      belowThreshold: passing.length === 0,
      latencyMs: performance.now() - started,
      topK: k,
      threshold: minScore,
      embeddingModel: active.embeddingModel,
      dimensions: active.embeddingDimensions,
    }
  }

  function publish(saved: SavedRetrieval, nextMode?: PanelMode) {
    if (nextMode) setMode(nextMode)
    setPanel(savedToPanel(saved))
    return saved
  }

  async function retrieve(query: string, nextMode?: PanelMode): Promise<SavedRetrieval> {
    const active = latestRef.current.doc
    if (!active) throw new Error("Choose a document first.")
    const started = performance.now()
    let vector = queryVectorRef.current
    const sameQuestion = panel?.query === query && vector
    const shipped = active.queryVectors?.[query]
    if (shipped) {
      vector = shipped
      queryVectorRef.current = vector
    } else if (!sameQuestion || !vector) {
      if (status.embeddingProvider === "openai") {
        const response = await fetch("/api/embed", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: query }),
        })
        const payload = (await response.json()) as { vector?: number[]; message?: string }
        if (!response.ok || !payload.vector) {
          throw new Error(payload.message || "Could not embed the question.")
        }
        vector = payload.vector
      } else {
        setProgress((current) => ({ ...current, phase: "embedding", modelPercent: current.modelPercent }))
        await ensureBrowserModel()
        const embedded = await embedWithBrowser([query])
        vector = embedded.vectors[0]
        setProgress({ phase: "ready", modelPercent: null, embedDone: 0, embedTotal: 0 })
      }
      if (!vector) throw new Error("Could not embed the question.")
      queryVectorRef.current = vector
    }
    if (!vector) throw new Error("Could not embed the question.")
    const saved = searchCurrent(query, vector, latestRef.current.topK, latestRef.current.threshold)
    saved.latencyMs += performance.now() - started
    publish(saved, nextMode)
    return saved
  }

  function applyLocalAnswer(question: string, answer: string, saved: SavedRetrieval) {
    const user = localMessage("user", question)
    const assistant = localMessage("assistant", answer)
    chat.setMessages((current) => [...current, user, assistant])
    setRetrievals((current) => ({ ...current, [assistant.id]: saved }))
  }

  function answerFromCache(question: string, saved: SavedRetrieval, cachedAnswer: boolean) {
    const demo = findDemoAnswer(latestRef.current.doc?.sampleId, question)
    if (!demo) return false
    applyLocalAnswer(question, demo.answer, { ...saved, cachedAnswer })
    setMobileTab("chat")
    return true
  }

  async function ask(question: string, options?: { compare?: boolean }): Promise<boolean> {
    if (!latestRef.current.doc) {
      setError("Choose a document first.")
      setMobileTab("document")
      return false
    }
    setError(null)
    try {
      const saved = await retrieve(question, options?.compare ? "compare" : "semantic")
      if (options?.compare) setMobileTab("sources")
      const passages = saved.belowThreshold
        ? []
        : saved.semantic.filter((hit) => hit.score >= saved.threshold)
      if (passages.length === 0) {
        applyLocalAnswer(question, NOT_FOUND_ANSWER, { ...saved, semantic: saved.semantic })
        return true
      }
      if (!status.chatEnabled) {
        if (latestRef.current.scope === "one" && answerFromCache(question, saved, true)) return true
        if (!options?.compare) setMobileTab("sources")
        setError(NO_LIVE_ANSWER)
        return true
      }
      latestRef.current.context = passages.map((hit, index) => ({
        n: index + 1,
        chunkId: hit.chunk.id,
        text: hit.chunk.text,
        page: hit.chunk.page ?? null,
        docName:
          latestRef.current.scope === "all"
            ? (mergeDocuments(latestRef.current.library).names[hit.chunk.id] ?? latestRef.current.doc?.name ?? "Document")
            : (latestRef.current.doc?.name ?? "Document"),
      }))
      latestRef.current.pending = saved
      chatFailedRef.current = false
      await chat.sendMessage({ text: question })
      if (chatFailedRef.current) {
        chat.setMessages((current) => {
          const next = [...current]
          if (next.at(-1)?.role === "user") next.pop()
          return next
        })
        if (answerFromCache(question, saved, true)) return true
      }
      setMobileTab("chat")
      return !chatFailedRef.current
    } catch (caught) {
      setProgress({ phase: "idle", modelPercent: null, embedDone: 0, embedTotal: 0 })
      const message =
        presentChatError(caught instanceof Error ? caught.message : "Something went wrong.") ?? "Something went wrong."
      setError(message)
      toast.error(message)
      return false
    }
  }

  function rerunFromSlider(nextK: number, nextThreshold: number) {
    const vector = queryVectorRef.current
    const query = panel?.query
    if (!vector || !query) return
    const saved = searchCurrent(query, vector, nextK, nextThreshold)
    setPanel(savedToPanel(saved))
  }

  async function openSample(sampleId: string, after?: () => void) {
    try {
      await loadSample(sampleId)
      after?.()
    } catch (caught) {
      setProgress({ phase: "idle", modelPercent: null, embedDone: 0, embedTotal: 0 })
      setError(caught instanceof Error ? caught.message : "The sample could not be indexed.")
    }
  }

  useEffect(() => {
    if (bootedRef.current) return
    bootedRef.current = true
    void (async () => {
      try {
        const stored = await listLibraryDocuments()
        latestRef.current.library = stored
        setLibrary(stored)
      } catch {
        // Start with an empty library if IndexedDB is unavailable.
      }
      await openSample(SHOWCASE_SAMPLE_ID, () => {
        void ask(SHOWCASE_QUESTION)
      })
      if (status.embeddingProvider === "browser") {
        void ensureBrowserModel().catch(() => {
          // Custom questions still show a clear error if the model cannot load.
        })
      }
    })()
    // Boot once on first mount. ask and openSample close over current state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      const typing = target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")
      if (event.key === "/" && !typing) {
        event.preventDefault()
        document.getElementById("question")?.focus()
      }
      if (event.key === "Escape") chat.stop()
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "e") {
        event.preventDefault()
        document.querySelector<HTMLButtonElement>("[data-export-chat]")?.click()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [chat])

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="citewise-grid flex shrink-0 flex-col gap-2 border-b border-border px-4 py-2 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:px-6 sm:py-3 max-lg:max-h-[28dvh] max-lg:overflow-y-auto">
        <div className="min-w-0">
          <p className="font-mono text-[11px] tracking-[0.18em] text-primary uppercase">Citation-grounded RAG</p>
          <h1 className="mt-1 font-heading text-2xl tracking-tight sm:text-4xl">Citewise</h1>
          <p className="mt-1 hidden max-w-xl text-sm text-muted-foreground sm:block sm:text-base">{VALUE_PROP}</p>
          <p className="mt-1 text-sm text-muted-foreground">{PORTFOLIO_LINE}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            data-testid="showcase-question"
            className="h-auto whitespace-normal py-2"
            onClick={() => {
              const run = () => {
                void openSample(SHOWCASE_SAMPLE_ID, () => {
                  void ask(SHOWCASE_QUESTION)
                })
              }
              if (latestRef.current.doc && latestRef.current.doc.sampleId !== SHOWCASE_SAMPLE_ID) guardSwitch(run)
              else run()
            }}
          >
            {SHOWCASE_QUESTION}
          </Button>
          <Button
            type="button"
            variant="outline"
            data-testid="mouse-example"
            className="h-auto whitespace-normal py-2"
            onClick={() => {
              const run = () => {
                void openSample("voltline-catalog", () => {
                  void ask(MOUSE_QUERY, { compare: true })
                })
              }
              if (latestRef.current.doc && latestRef.current.doc.sampleId !== "voltline-catalog") guardSwitch(run)
              else run()
            }}
          >
            Compare: {MOUSE_QUERY}
          </Button>
        </div>
      </div>

      <Tabs
        value={mobileTab}
        onValueChange={(value) => {
          if (value === "chat" || value === "sources" || value === "document") setMobileTab(value)
        }}
        className="shrink-0 px-3 pt-3 lg:hidden"
      >
        <TabsList data-testid="mobile-tabs" className="grid w-full grid-cols-3">
          <TabsTrigger value="chat">Chat</TabsTrigger>
          <TabsTrigger value="sources">Sources</TabsTrigger>
          <TabsTrigger value="document">Document</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-cols-[minmax(0,1fr)] max-lg:grid-rows-[minmax(0,1fr)] max-lg:overflow-hidden lg:grid-cols-[280px_minmax(0,1fr)_360px]">
        <div className={mobileTab === "document" ? "min-h-0 min-w-0 max-lg:h-full max-lg:overflow-hidden lg:block" : "hidden min-h-0 min-w-0 max-lg:h-full max-lg:overflow-hidden lg:block"}>
          <DocumentPane
            active={
              doc
                ? {
                    name: doc.name,
                    pages: doc.pages,
                    chunkCount: doc.chunks.length,
                    embeddingModel: doc.embeddingModel,
                    indexedMs: doc.indexedMs,
                    cached: doc.cached,
                    chunks:
                      scope === "all" && library.length > 0
                        ? mergeDocuments(library).chunks
                        : doc.chunks,
                  }
                : null
            }
            activeSampleId={doc?.sampleId}
            progress={progress}
            error={error}
            citedIds={citedIds}
            highlightedId={highlightedId}
            onSelectChunk={(chunkId) => {
              setHighlightedId(chunkId)
              setMobileTab("sources")
            }}
            onSample={(sample) => {
              const run = () => {
                void openSample(sample.id)
              }
              if (doc && doc.sampleId !== sample.id) guardSwitch(run)
              else run()
            }}
            onUpload={(file) => {
              const run = () => {
                void uploadFile(file)
              }
              if (doc) guardSwitch(run)
              else run()
            }}
            onQuestion={(question) => {
              const sample = SAMPLES.find((item) => item.questions.includes(question))
              const run = () => {
                void openSample(sample?.id ?? latestRef.current.doc?.sampleId ?? "", () => {
                  void ask(question)
                })
              }
              if (!sample || latestRef.current.doc?.sampleId === sample.id) {
                void ask(question)
                return
              }
              if (doc) guardSwitch(run)
              else run()
            }}
            onMouseExample={() => {
              const run = () => {
                void openSample("voltline-catalog", () => {
                  void ask(MOUSE_QUERY, { compare: true })
                })
              }
              if (latestRef.current.doc && latestRef.current.doc.sampleId !== "voltline-catalog") guardSwitch(run)
              else run()
            }}
            library={library.map((item) => ({ id: item.id, name: item.name, kind: item.kind }))}
            scope={scope}
            onScope={(next) => {
              latestRef.current.scope = next
              setScope(next)
            }}
            onSelectLibrary={(id) => {
              const item = latestRef.current.library.find((entry) => entry.id === id)
              if (!item) return
              const active: ActiveDocument = {
                id: item.id,
                name: item.name,
                sampleId: item.sampleId,
                pages: item.pages,
                chunks: item.chunks,
                vectors: item.vectors,
                queryVectors: item.queryVectors,
                embeddingModel: item.embeddingModel,
                embeddingDimensions: item.embeddingDimensions,
                indexedMs: 0,
                cached: true,
                hash: item.hash,
              }
              latestRef.current.doc = active
              setDoc(active)
              chat.setMessages([])
              setRetrievals({})
              setPanel(null)
            }}
            onDeleteLibrary={(id) => {
              void deleteLibraryDocument(id).then(async () => {
                const next = await listLibraryDocuments()
                latestRef.current.library = next
                setLibrary(next)
                if (latestRef.current.doc?.id === id) {
                  latestRef.current.doc = null
                  setDoc(null)
                  chat.setMessages([])
                  setRetrievals({})
                  setPanel(null)
                }
              })
            }}
          />
        </div>
        <div className={mobileTab === "chat" ? "min-h-0 min-w-0 max-lg:h-full max-lg:overflow-hidden border-border lg:block lg:border-x" : "hidden min-h-0 min-w-0 max-lg:h-full max-lg:overflow-hidden lg:block lg:border-x"}>
          <ChatPane
            messages={chat.messages}
            status={chat.status}
            error={presentChatError(chat.error?.message)}
            retrievals={retrievals}
            onSubmit={(question) => ask(question)}
            onRetry={
              chat.messages.some((message) => message.role === "user")
                ? () => {
                    void chat.regenerate()
                  }
                : undefined
            }
            onStop={() => chat.stop()}
            onNew={() => {
              chat.stop()
              chat.setMessages([])
              setRetrievals({})
              setPanel(null)
              queryVectorRef.current = null
            }}
            onCite={(messageId, n) => {
              const saved = retrievals[messageId]
              if (saved) setPanel(savedToPanel(saved))
              const chunkId = saved?.semantic[n - 1]?.chunk.id
              if (chunkId) {
                setHighlightedId(chunkId)
                setMobileTab("document")
                requestAnimationFrame(() => {
                  for (const id of [`source-${chunkId}`, `chunk-${chunkId}`]) {
                    const node = document.getElementById(id)
                    const pane = node?.closest(".overflow-y-auto")
                    if (!(node instanceof HTMLElement) || !(pane instanceof HTMLElement)) continue
                    pane.scrollTop += node.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12
                  }
                })
              }
            }}
            onOpenSources={(messageId) => {
              const saved = retrievals[messageId]
              if (saved) setPanel(savedToPanel(saved))
              setMobileTab("sources")
            }}
            onExport={() => {
              const markdown = exportChatMarkdown({
                title: "Citewise chat",
                documentLabel:
                  latestRef.current.scope === "all"
                    ? "All documents in this browser library"
                    : (latestRef.current.doc?.name ?? "Document"),
                messages: chat.messages
                  .map((message) => {
                    const text = textFromUnknownMessage(message)?.text
                    if (!text || (message.role !== "user" && message.role !== "assistant")) return null
                    return { role: message.role, text }
                  })
                  .filter((message): message is { role: "user" | "assistant"; text: string } => message !== null),
              })
              const blob = new Blob([markdown], { type: "text/markdown" })
              const url = URL.createObjectURL(blob)
              const link = document.createElement("a")
              link.href = url
              link.download = "citewise-chat.md"
              link.click()
              URL.revokeObjectURL(url)
            }}
          />
        </div>
        <div className={mobileTab === "sources" ? "min-h-0 min-w-0 max-lg:h-full max-lg:overflow-hidden lg:block" : "hidden min-h-0 min-w-0 max-lg:h-full max-lg:overflow-hidden lg:block"}>
          <RetrievalPanel
            panel={panel}
            mode={mode}
            onMode={setMode}
            topK={topK}
            threshold={threshold}
            onTopK={(value) => {
              latestRef.current.topK = value
              setTopK(value)
              rerunFromSlider(value, latestRef.current.threshold)
            }}
            onThreshold={(value) => {
              latestRef.current.threshold = value
              setThreshold(value)
              rerunFromSlider(latestRef.current.topK, value)
            }}
            highlightedId={highlightedId}
            citedIds={citedIds}
          />
        </div>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Switch document?</DialogTitle>
            <DialogDescription>Switching documents clears this chat.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                chat.stop()
                chat.setMessages([])
                setRetrievals({})
                setConfirmOpen(false)
                const action = pendingAction.current
                pendingAction.current = null
                action?.()
              }}
            >
              Switch document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {busy ? <span className="sr-only">Answer is streaming</span> : null}
    </div>
  )
}

function localMessage(role: "user" | "assistant", text: string): UIMessage {
  return { id: crypto.randomUUID(), role, parts: [{ type: "text", text }] }
}

function savedToPanel(saved: SavedRetrieval): PanelState {
  return saved
}
