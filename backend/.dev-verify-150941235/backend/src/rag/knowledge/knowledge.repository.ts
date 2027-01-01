import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ANALYSIS_PLATFORMS } from '../../types/analysis.types.js';
import type { VectorDocument } from '../types/rag.types.js';

export interface RawKnowledgeItem {
  id: string;
  title: string;
  platform: string;
  category: string;
  tags: string[];
  content: string;
  filePath: string;
}

export class KnowledgeRepository {
  private readonly knowledgeDir: string;

  constructor(customPath?: string) {
    this.knowledgeDir = customPath
      ? resolve(customPath)
      : fileURLToPath(new URL('../../../knowledge/', import.meta.url));
  }

  public loadAllDocuments(): VectorDocument[] {
    if (!existsSync(this.knowledgeDir)) {
      console.warn(`[KnowledgeRepository] Knowledge directory does not exist: ${this.knowledgeDir}`);
      return [];
    }

    const items = this.scanDirectory(this.knowledgeDir);
    return items.filter((item) => item.content.trim()).map((item) => ({
      id: item.id,
      content: item.content,
      metadata: {
        title: item.title,
        platform: item.platform,
        category: item.category,
        tags: item.tags,
        source: item.filePath,
      },
    }));
  }

  private scanDirectory(dirPath: string): RawKnowledgeItem[] {
    const results: RawKnowledgeItem[] = [];
    const entries = readdirSync(dirPath).sort();

    for (const entry of entries) {
      const fullPath = join(dirPath, entry);
      const stat = statSync(fullPath);

      if (stat.isDirectory()) {
        results.push(...this.scanDirectory(fullPath));
      } else if (stat.isFile() && (entry.endsWith('.md') || entry.endsWith('.json'))) {
        const item = this.parseFile(fullPath);
        if (item) {
          results.push(item);
        }
      }
    }

    return results;
  }

  private parseFile(filePath: string): RawKnowledgeItem | null {
    try {
      const text = readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
      const source = relative(this.knowledgeDir, filePath).replace(/\\/g, '/');
      const folder = source.split('/')[0]?.toLowerCase();
      const platformFromPath = ANALYSIS_PLATFORMS.find((platform) => platform === folder) ?? 'general';
      if (filePath.endsWith('.json')) {
        const json = JSON.parse(text) as Record<string, unknown>;
        return {
          id: String(json['id'] ?? source),
          title: String(json['title'] ?? 'Untitled Knowledge'),
          platform: String(json['platform'] ?? platformFromPath).trim().toLowerCase(),
          category: String(json['category'] ?? 'general'),
          tags: Array.isArray(json['tags']) ? (json['tags'] as unknown[]).map(String) : [],
          content: String(json['content'] ?? text),
          filePath: source,
        };
      }

      // Parse Markdown Frontmatter
      const { metadata, content } = this.parseMarkdownFrontmatter(text);
      return {
        id: source,
        title: String(metadata['title'] ?? 'Untitled Knowledge'),
        platform: String(metadata['platform'] ?? platformFromPath).trim().toLowerCase(),
        category: String(metadata['category'] ?? 'general'),
        tags: Array.isArray(metadata['tags']) ? (metadata['tags'] as unknown[]).map(String) : [],
        content: content.trim(),
        filePath: source,
      };
    } catch (err) {
      console.error(`[KnowledgeRepository] Error parsing knowledge file ${filePath}:`, err);
      return null;
    }
  }

  private parseMarkdownFrontmatter(rawText: string): { metadata: Record<string, unknown>; content: string } {
    const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/;
    const match = rawText.match(frontmatterRegex);

    if (!match) {
      return { metadata: {}, content: rawText };
    }

    const yamlBlock = match[1] ?? '';
    const content = match[2] ?? rawText;
    const metadata: Record<string, unknown> = {};

    for (const line of yamlBlock.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      const colonIndex = trimmed.indexOf(':');
      if (colonIndex === -1) continue;

      const key = trimmed.slice(0, colonIndex).trim();
      let value = trimmed.slice(colonIndex + 1).trim();

      // Handle arrays like [a, b, c]
      if (value.startsWith('[') && value.endsWith(']')) {
        const items = value
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
          .filter(Boolean);
        metadata[key] = items;
      } else {
        value = value.replace(/^['"]|['"]$/g, '');
        metadata[key] = value;
      }
    }

    return { metadata, content };
  }
}
