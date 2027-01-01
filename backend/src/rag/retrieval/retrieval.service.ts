import type { EmbeddingService } from '../embeddings/embedding.service.js';
import type { KnowledgeIndexer } from '../knowledge/knowledge.indexer.js';
import type { RetrievalOptions, VectorDocument, VectorStore } from '../types/rag.types.js';

export class RetrievalService {
  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly vectorStore: VectorStore,
    private readonly indexer: KnowledgeIndexer
  ) {}

  public async retrieve(options: RetrievalOptions): Promise<VectorDocument[]> {
    const { prompt, platform, intent, topK = 3, minScore, clarificationAnswers } = options;
    if (!Number.isInteger(topK) || topK <= 0) return [];
    const platformKey = platform.trim().toLowerCase();

    // Ensure knowledge is indexed
    await this.indexer.indexKnowledge();

    const searchQuery = [prompt, intent, ...(clarificationAnswers ?? []).map(({ answer }) => answer)]
      .filter(Boolean)
      .join('\n');
    const queryEmbedding = await this.embeddingService.embedQuery(searchQuery);
    const [platformResults, generalResults] = await Promise.all([
      platformKey === 'general'
        ? []
        : this.vectorStore.search(queryEmbedding, topK * 3, { platform: platformKey }, searchQuery),
      this.vectorStore.search(queryEmbedding, topK * 3, { platform: 'general' }, searchQuery),
    ]);

    const eligible = [...platformResults, ...generalResults]
      .filter(({ score }) => minScore === undefined || score >= minScore)
      .sort((a, b) => b.score - a.score);
    const platformMatch = eligible.find(({ document }) => document.metadata.platform === platformKey);
    const ranked = platformMatch ? [platformMatch, ...eligible] : eligible;
    const seenIds = new Set<string>();
    const sourceCounts = new Map<string, number>();
    const uniqueDocs: VectorDocument[] = [];

    for (const { document } of ranked) {
      const source = document.metadata.source ?? document.id;
      const sourceCount = sourceCounts.get(source) ?? 0;
      if (seenIds.has(document.id) || sourceCount >= 2) continue;

      seenIds.add(document.id);
      sourceCounts.set(source, sourceCount + 1);
      uniqueDocs.push(document);
      if (uniqueDocs.length >= topK) break;
    }

    console.info('[RetrievalService] Retrieved relevant documents', {
      platform,
      queryLength: searchQuery.length,
      retrievedCount: uniqueDocs.length,
      titles: uniqueDocs.map((d) => d.metadata.title),
    });

    return uniqueDocs;
  }
}
