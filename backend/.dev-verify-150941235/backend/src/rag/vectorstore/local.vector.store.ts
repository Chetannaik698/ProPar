import type { VectorDocument, VectorSearchResult, VectorStore } from '../types/rag.types.js';

export class LocalVectorStore implements VectorStore {
  public readonly name = 'LocalVectorStore';
  private documents: VectorDocument[] = [];

  public async addDocuments(docs: VectorDocument[]): Promise<void> {
    for (const doc of docs) {
      const existingIndex = this.documents.findIndex((d) => d.id === doc.id);
      if (existingIndex >= 0) {
        this.documents[existingIndex] = doc;
      } else {
        this.documents.push(doc);
      }
    }
  }

  public async search(
    queryEmbedding: number[],
    topK: number,
    filter?: Record<string, unknown>,
    queryText?: string
  ): Promise<VectorSearchResult[]> {
    const matches: VectorSearchResult[] = [];
    const corpus = queryText?.trim() ? this.buildLexicalCorpus() : undefined;

    for (const doc of this.documents) {
      if (!doc.embedding) continue;

      if (filter && !this.matchesFilter(doc.metadata, filter)) {
        continue;
      }

      const cosine = this.cosineSimilarity(queryEmbedding, doc.embedding);
      const lexical = corpus ? this.bm25Score(queryText!, doc, corpus) : undefined;
      if (lexical === 0) continue;
      const score = lexical === undefined
        ? cosine
        : 0.85 * (1 - Math.exp(-lexical / 5)) + 0.15 * Math.max(0, cosine);
      matches.push({ document: doc, score });
    }

    matches.sort((a, b) => b.score - a.score);
    return matches.slice(0, topK);
  }

  public async clear(): Promise<void> {
    this.documents = [];
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (vecA.length !== vecB.length || vecA.length === 0) return 0;

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i += 1) {
      const a = vecA[i] ?? 0;
      const b = vecB[i] ?? 0;
      dot += a * b;
      normA += a * a;
      normB += b * b;
    }

    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  private matchesFilter(metadata: Record<string, unknown>, filter: Record<string, unknown>): boolean {
    for (const [key, value] of Object.entries(filter)) {
      if (value === undefined || value === null) continue;

      const metaValue = metadata[key];
      if (Array.isArray(value)) {
        if (!value.includes(metaValue)) return false;
      } else if (metaValue !== value) {
        return false;
      }
    }
    return true;
  }

  private tokenize(text: string): string[] {
    return text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').split(/\s+/).filter((term) => term.length > 1);
  }

  private documentText(document: VectorDocument): string {
    const { title, section, category, tags } = document.metadata;
    return [title, section, category, ...(tags ?? []), document.content].filter(Boolean).join(' ');
  }

  private buildLexicalCorpus(): { termsById: Map<string, string[]>; documentFrequency: Map<string, number>; averageLength: number } {
    const termsById = new Map<string, string[]>();
    const documentFrequency = new Map<string, number>();
    let totalLength = 0;

    for (const document of this.documents) {
      const terms = this.tokenize(this.documentText(document));
      termsById.set(document.id, terms);
      totalLength += terms.length;
      for (const term of new Set(terms)) {
        documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
      }
    }

    return {
      termsById,
      documentFrequency,
      averageLength: this.documents.length ? totalLength / this.documents.length : 0,
    };
  }

  private bm25Score(
    queryText: string,
    document: VectorDocument,
    corpus: { termsById: Map<string, string[]>; documentFrequency: Map<string, number>; averageLength: number }
  ): number {
    const queryTerms = new Set(this.tokenize(queryText));
    const terms = corpus.termsById.get(document.id) ?? [];
    if (!terms.length || !corpus.averageLength || !this.documents.length) return 0;

    const termFrequency = new Map<string, number>();
    for (const term of terms) termFrequency.set(term, (termFrequency.get(term) ?? 0) + 1);

    const k1 = 1.2;
    const b = 0.75;
    let score = 0;
    for (const term of queryTerms) {
      const frequency = termFrequency.get(term) ?? 0;
      if (!frequency) continue;
      const documentFrequency = corpus.documentFrequency.get(term) ?? 0;
      const inverseFrequency = Math.log(1 + (this.documents.length - documentFrequency + 0.5) / (documentFrequency + 0.5));
      const lengthNormalization = k1 * (1 - b + b * terms.length / corpus.averageLength);
      score += inverseFrequency * (frequency * (k1 + 1)) / (frequency + lengthNormalization);
    }
    return score;
  }
}
