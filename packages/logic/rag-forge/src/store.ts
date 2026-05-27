import type { EmbeddedChunk, RetrievalResult, VectorStore } from "./types";

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) throw new Error("Vector length mismatch");
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

export class InMemoryVectorStore implements VectorStore {
  private readonly map = new Map<string, EmbeddedChunk>();

  async upsert(chunks: EmbeddedChunk[]): Promise<void> {
    for (const c of chunks) this.map.set(c.id, c);
  }

  async query(
    embedding: number[],
    k: number,
    filter?: Record<string, unknown>,
  ): Promise<RetrievalResult[]> {
    const results: RetrievalResult[] = [];
    for (const chunk of this.map.values()) {
      if (filter && !matchesFilter(chunk.metadata, filter)) continue;
      results.push({ chunk, score: cosineSimilarity(embedding, chunk.embedding) });
    }
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, k);
  }

  async delete(ids: string[]): Promise<void> {
    for (const id of ids) this.map.delete(id);
  }

  async count(): Promise<number> {
    return this.map.size;
  }
}

function matchesFilter(
  metadata: Record<string, unknown> | undefined,
  filter: Record<string, unknown>,
): boolean {
  if (!metadata) return false;
  for (const [k, v] of Object.entries(filter)) {
    if (metadata[k] !== v) return false;
  }
  return true;
}
