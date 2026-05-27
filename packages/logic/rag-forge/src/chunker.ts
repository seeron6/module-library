import type { Chunk, ChunkerOptions, Document } from "./types";

const DEFAULT_SEPARATORS = ["\n\n", "\n", ". ", " ", ""];

export class RecursiveChunker {
  private readonly chunkSize: number;
  private readonly chunkOverlap: number;
  private readonly separators: string[];

  constructor(options: ChunkerOptions) {
    if (options.chunkOverlap >= options.chunkSize) {
      throw new Error("chunkOverlap must be smaller than chunkSize");
    }
    this.chunkSize = options.chunkSize;
    this.chunkOverlap = options.chunkOverlap;
    this.separators = options.separators ?? DEFAULT_SEPARATORS;
  }

  chunk(doc: Document): Chunk[] {
    const pieces = this.split(doc.content, this.separators);
    const merged = this.mergeWithOverlap(pieces);
    return merged.map((content, index) => ({
      id: `${doc.id}::${index}`,
      documentId: doc.id,
      content,
      index,
      metadata: doc.metadata,
    }));
  }

  private split(text: string, separators: string[]): string[] {
    if (text.length <= this.chunkSize) return [text];
    const [sep, ...rest] = separators;
    if (sep === undefined) return [text];

    const parts = sep === "" ? text.split("") : text.split(sep);
    const out: string[] = [];
    for (const part of parts) {
      if (part.length === 0) continue;
      if (part.length <= this.chunkSize) {
        out.push(part);
      } else {
        out.push(...this.split(part, rest));
      }
    }
    return out;
  }

  private mergeWithOverlap(pieces: string[]): string[] {
    const result: string[] = [];
    let buffer = "";
    for (const piece of pieces) {
      if (buffer.length + piece.length + 1 <= this.chunkSize) {
        buffer = buffer ? `${buffer} ${piece}` : piece;
      } else {
        if (buffer) result.push(buffer);
        if (this.chunkOverlap > 0 && buffer.length > 0) {
          const tail = buffer.slice(-this.chunkOverlap);
          buffer = `${tail} ${piece}`;
        } else {
          buffer = piece;
        }
      }
    }
    if (buffer) result.push(buffer);
    return result;
  }
}
