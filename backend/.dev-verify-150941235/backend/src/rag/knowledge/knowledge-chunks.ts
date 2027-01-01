import type { VectorDocument } from '../types/rag.types.js';

export const MAX_KNOWLEDGE_CHUNK_LENGTH = 1400;

export function splitKnowledgeDocument(document: VectorDocument): VectorDocument[] {
  const chunks: VectorDocument[] = [];
  let section: string | undefined;
  let content = '';
  let inCodeFence = false;

  const addChunk = () => {
    if (!content.trim()) return;
    chunks.push({
      id: `${document.id}#${chunks.length + 1}`,
      content: content.trim(),
      metadata: { ...document.metadata, ...(section ? { section } : {}) },
    });
    content = '';
  };

  for (const line of document.content.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) inCodeFence = !inCodeFence;
    const heading = !inCodeFence && line.match(/^#{1,6}\s+(.+?)(?:\s+#+)?\s*$/)?.[1];
    if (heading) {
      addChunk();
      section = heading;
      continue;
    }

    if (content.trim() && content.length + line.length + 1 > MAX_KNOWLEDGE_CHUNK_LENGTH) {
      addChunk();
    }

    let remaining = line;
    while (remaining.length > MAX_KNOWLEDGE_CHUNK_LENGTH) {
      const space = remaining.lastIndexOf(' ', MAX_KNOWLEDGE_CHUNK_LENGTH);
      const end = space > 0 ? space : MAX_KNOWLEDGE_CHUNK_LENGTH;
      content = remaining.slice(0, end);
      addChunk();
      remaining = remaining.slice(end).trimStart();
    }

    content = content ? `${content}\n${remaining}` : remaining;
  }

  addChunk();
  return chunks;
}
