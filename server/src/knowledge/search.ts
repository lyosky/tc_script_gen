/**
 * Knowledge Retrieval — 依据 AI Pipeline 状态机.md §6
 * Query → Metadata Filter → Keyword Search → Reranking → Dedup → Top K
 */
import type { KnowledgeChunk, RetrievalResult, Relevance } from "../contracts/knowledge.js";
import { KNOWLEDGE_CHUNKS } from "./chunks.js";

export interface KnowledgeQuery {
  /** 原始查询文本 */
  q: string;
  trinitycore_version?: string;
  script_type?: string;
  limit?: number;
}

const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 20;

/** 从查询文本提取关键词（中文按整段切分，英文按单词） */
function tokenize(text: string): string[] {
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0 && t.length <= 64);
  return tokens;
}

function tagScore(chunk: KnowledgeChunk, tokens: string[]): number {
  let score = 0;
  const tagLower = chunk.tags.map((t) => t.toLowerCase());
  for (const tok of tokens) {
    for (const tag of tagLower) {
      if (tag === tok) score += 2;
      else if (tag.includes(tok) || tok.includes(tag)) score += 1;
    }
  }
  return score;
}

function textScore(chunk: KnowledgeChunk, tokens: string[]): number {
  const haystack = `${chunk.title} ${chunk.content} ${chunk.chunk_id}`.toLowerCase();
  let hits = 0;
  for (const tok of tokens) {
    if (haystack.includes(tok)) hits += 1;
  }
  return tokens.length > 0 ? hits / tokens.length : 0;
}

function metadataScore(chunk: KnowledgeChunk, q: KnowledgeQuery): number {
  let score = 0;
  if (q.trinitycore_version && chunk.version.trinitycore_version === q.trinitycore_version) {
    score += 1.5;
  }
  if (q.script_type) {
    const st = q.script_type.toLowerCase();
    if (chunk.tags.some((t) => t.toLowerCase() === st)) score += 1.0;
  }
  return score;
}

function toRelevance(score: number): Relevance {
  if (score >= 0.5) return "high";
  if (score >= 0.25) return "medium";
  return "low";
}

export function searchKnowledge(q: KnowledgeQuery): RetrievalResult[] {
  const tokens = tokenize(q.q);
  const limit = Math.min(q.limit ?? DEFAULT_LIMIT, MAX_LIMIT);

  const scored = KNOWLEDGE_CHUNKS.map((chunk) => {
    const tag = tagScore(chunk, tokens);
    const text = textScore(chunk, tokens);
    const meta = metadataScore(chunk, q);

    // 归一化：tag 命中上限 4，text 上限 1，meta 上限 2.5
    const raw = Math.min(tag, 4) + text + meta;
    const maxPossible = 4 + 1 + 2.5;
    const score = raw / maxPossible;

    const rerank_score = Math.max(0, Math.min(1, score + text * 0.1));

    const reason: string[] = [];
    if (q.trinitycore_version && chunk.version.trinitycore_version === q.trinitycore_version) {
      reason.push(`same TrinityCore version (${chunk.version.trinitycore_version})`);
    }
    if (q.script_type && chunk.tags.some((t) => t.toLowerCase() === q.script_type!.toLowerCase())) {
      reason.push(`same script type (${q.script_type})`);
    }
    if (tag > 0) reason.push("contains matching tags");
    if (text >= 0.5) reason.push("contains query keywords");

    return {
      chunk_id: chunk.chunk_id,
      score,
      rerank_score,
      relevance: toRelevance(rerank_score),
      reason,
      chunk,
    };
  });

  return scored
    .sort((a, b) => b.rerank_score - a.rerank_score)
    .slice(0, limit);
}

/** 只保留高相关结果（供 AI Context Builder 使用，状态机.md §6） */
export function searchHighRelevance(q: KnowledgeQuery): RetrievalResult[] {
  return searchKnowledge(q).filter((r) => r.relevance === "high");
}

export { KNOWLEDGE_CHUNKS };
