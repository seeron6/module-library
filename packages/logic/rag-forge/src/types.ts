export interface Document {
  id: string;
  content: string;
  metadata?: Record<string, unknown>;
}

export interface Chunk {
  id: string;
  documentId: string;
  content: string;
  index: number;
  metadata?: Record<string, unknown>;
}

export interface EmbeddedChunk extends Chunk {
  embedding: number[];
}

export interface RetrievalResult {
  chunk: EmbeddedChunk;
  score: number;
}

export interface ChunkerOptions {
  chunkSize: number;
  chunkOverlap: number;
  separators?: string[];
}

export interface EmbeddingProvider {
  readonly dimensions: number;
  embed(texts: string[]): Promise<number[][]>;
}

export interface VectorStore {
  upsert(chunks: EmbeddedChunk[]): Promise<void>;
  query(embedding: number[], k: number, filter?: Record<string, unknown>): Promise<RetrievalResult[]>;
  delete(ids: string[]): Promise<void>;
  count(): Promise<number>;
}

export interface Reranker {
  rerank(query: string, results: RetrievalResult[]): Promise<RetrievalResult[]>;
}
