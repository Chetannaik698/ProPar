import type { EmbeddingService } from '../embeddings/embedding.service.js';
import type { KnowledgeRepository } from './knowledge.repository.js';
import { splitKnowledgeDocument } from './knowledge-chunks.js';
import type { VectorStore } from '../types/rag.types.js';

export class KnowledgeIndexer {
  private isIndexed = false;
  private indexing?: Promise<number>;

  constructor(
    private readonly repository: KnowledgeRepository,
    private readonly embeddingService: EmbeddingService,
    private readonly vectorStore: VectorStore
  ) {}

  public async indexKnowledge(force = false): Promise<number> {
    if (this.indexing) return this.indexing;
    if (this.isIndexed && !force) {
      return 0;
    }

    const indexing = this.buildIndex(force);
    this.indexing = indexing;
    try {
      return await indexing;
    } finally {
      delete this.indexing;
    }
  }

  private async buildIndex(force: boolean): Promise<number> {
    console.info('[KnowledgeIndexer] Indexing knowledge repository documents...');
    const documents = this.repository.loadAllDocuments().flatMap(splitKnowledgeDocument);
    const embeddedDocs = await Promise.all(documents.map(async (doc) => ({
      ...doc,
      embedding: await this.embeddingService.embedText([
        doc.metadata.title,
        doc.metadata.section,
        doc.metadata.category,
        doc.content,
      ].join('\n')),
    })));

    if (force) {
      this.isIndexed = false;
      await this.vectorStore.clear();
    }
    if (embeddedDocs.length > 0) await this.vectorStore.addDocuments(embeddedDocs);
    this.isIndexed = true;

    console.info(`[KnowledgeIndexer] Successfully indexed ${embeddedDocs.length} knowledge documents into ${this.vectorStore.name}.`);
    return embeddedDocs.length;
  }
}
