import { RecursiveChunker } from "./chunker";
import { InMemoryVectorStore } from "./store";
import type {
  Chunk,
  ChunkerOptions,
  Document,
  EmbeddedChunk,
  EmbeddingProvider,
  Reranker,
  RetrievalResult,
  VectorStore,
} from "./types";

export interface RagPipelineOptions {
  embedding: EmbeddingProvider;
  store?: VectorStore;
  chunker?: ChunkerOptions;
  reranker?: Reranker;
  batchSize?: number;
}

export interface QueryOptions {
  topK?: number;
  filter?: Record<string, unknown>;
  rerank?: boolean;
}

export class RagPipeline {
  private readonly embedding: EmbeddingProvider;
  private readonly store: VectorStore;
  private readonly chunker: RecursiveChunker;
  private readonly reranker?: Reranker;
  private readonly batchSize: number;

  constructor(opts: RagPipelineOptions) {
    this.embedding = opts.embedding;
    this.store = opts.store ?? new InMemoryVectorStore();
    this.chunker = new RecursiveChunker(
      opts.chunker ?? { chunkSize: 800, chunkOverlap: 100 },
    );
    this.reranker = opts.reranker;
    this.batchSize = opts.batchSize ?? 64;
  }

  async ingest(documents: Document[]): Promise<number> {
    const chunks: Chunk[] = [];
    for (const doc of documents) chunks.push(...this.chunker.chunk(doc));
    const embedded = await this.embedChunks(chunks);
    await this.store.upsert(embedded);
    return embedded.length;
  }

  async query(question: string, options: QueryOptions = {}): Promise<RetrievalResult[]> {
    const [vec] = await this.embedding.embed([question]);
    const k = options.topK ?? 4;
    let results = await this.store.query(vec, k * (this.reranker ? 3 : 1), options.filter);
    if (this.reranker && options.rerank !== false) {
      results = await this.reranker.rerank(question, results);
      results = results.slice(0, k);
    }
    return results;
  }

  async delete(documentIds: string[]): Promise<void> {
    const idsToDelete: string[] = [];
    const count = await this.store.count();
    if (count === 0) return;
    for (const docId of documentIds) {
      let i = 0;
      while (true) {
        const candidate = `${docId}::${i}`;
        idsToDelete.push(candidate);
        i++;
        if (i > count) break;
      }
    }
    await this.store.delete(idsToDelete);
  }

  private async embedChunks(chunks: Chunk[]): Promise<EmbeddedChunk[]> {
    const out: EmbeddedChunk[] = [];
    for (let i = 0; i < chunks.length; i += this.batchSize) {
      const batch = chunks.slice(i, i + this.batchSize);
      const vectors = await this.embedding.embed(batch.map((c) => c.content));
      for (let j = 0; j < batch.length; j++) {
        out.push({ ...batch[j], embedding: vectors[j] });
      }
    }
    return out;
  }
}
