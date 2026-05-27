# rag-forge

Modular Retrieval-Augmented-Generation pipeline. Swap any layer — chunker, embedder, vector store, reranker — without touching the rest.

## Install

```bash
npm install
npm run build
```

No required runtime dependencies. Bring your own LLM SDK.

## Quick start

```ts
import {
  RagPipeline,
  OpenAIEmbeddingProvider,
  InMemoryVectorStore,
} from "@module-library/rag-forge";

const rag = new RagPipeline({
  embedding: new OpenAIEmbeddingProvider({ apiKey: process.env.OPENAI_API_KEY! }),
  store: new InMemoryVectorStore(),
  chunker: { chunkSize: 800, chunkOverlap: 100 },
});

await rag.ingest([
  { id: "doc-1", content: "Long document text...", metadata: { source: "wiki" } },
]);

const hits = await rag.query("What does the document say about X?", {
  topK: 4,
  filter: { source: "wiki" },
});

for (const { chunk, score } of hits) {
  console.log(score.toFixed(3), chunk.content.slice(0, 80));
}
```

## Architecture

```
Document  →  RecursiveChunker  →  EmbeddingProvider  →  VectorStore
                                                            │
                                          Query  →  EmbeddingProvider  →  Retriever
                                                                              │
                                                                          Reranker?
                                                                              │
                                                                          Results
```

Every arrow is an interface. Replace any node — for example, plug in a Pinecone, Qdrant, or pgvector backend by implementing `VectorStore`.

## Building blocks

### `RecursiveChunker`
Splits text on a cascade of separators (`\n\n`, `\n`, `. `, ` `, char). Merges back up to `chunkSize` with `chunkOverlap` carried across boundaries.

### `EmbeddingProvider`
- `OpenAIEmbeddingProvider` — calls `/v1/embeddings`. Configurable `model`, `baseUrl`, `dimensions`. Works with any OpenAI-compatible endpoint (LM Studio, vLLM, OpenRouter).
- `HashEmbeddingProvider` — deterministic offline embedder for tests. **Not for production**.

### `VectorStore`
- `InMemoryVectorStore` — cosine-similarity search, metadata filtering. Good up to ~50k chunks. Swap for Pinecone/Qdrant/pgvector behind the same interface for production scale.

### `Reranker` (optional)
Implement `rerank(query, results)` to plug in Cohere Rerank, a cross-encoder model, or your own scoring. When attached, the pipeline over-fetches `3 * topK` candidates and the reranker selects the final `topK`.

## Custom adapters

```ts
import type { VectorStore, EmbeddedChunk, RetrievalResult } from "@module-library/rag-forge";

class PineconeStore implements VectorStore {
  async upsert(chunks: EmbeddedChunk[]): Promise<void> { /* ... */ }
  async query(embedding: number[], k: number): Promise<RetrievalResult[]> { /* ... */ }
  async delete(ids: string[]): Promise<void> { /* ... */ }
  async count(): Promise<number> { /* ... */ }
}
```

## API

| Method | Purpose |
|---|---|
| `pipeline.ingest(docs)` | Chunk, embed, upsert. Returns chunk count. |
| `pipeline.query(text, opts)` | Embed query, retrieve top-K, optional rerank. |
| `pipeline.delete(docIds)` | Remove all chunks for a document. |

## License

MIT
