/**
 * Knowledge Chunk Schema + Retrieval Result
 * 依据：TC ScriptGen MVP v1 的核心数据契约.md §4-§8
 */

export type KnowledgeType =
  | "api"
  | "script_pattern"
  | "registration"
  | "database"
  | "concept"
  | "sql";

export interface KnowledgeSource {
  repository?: string;
  commit?: string;
  branch?: string;
  path?: string;
  line_start?: number;
  line_end?: number;
}

export type VersionStatus = "verified" | "inherited" | "unknown";

export interface KnowledgeVersion {
  trinitycore_version: string;
  version_status: VersionStatus;
}

export type SymbolType =
  | "class" | "method" | "function" | "enum" | "constant"
  | "macro" | "table" | "column" | "script";

export interface KnowledgeSymbol {
  name: string;
  symbol_type: SymbolType;
  signature?: string | null;
}

export type RelationshipType =
  | "inherits" | "calls" | "registers" | "uses" | "related_to"
  | "implemented_by" | "defined_in";

export interface KnowledgeRelationship {
  type: RelationshipType;
  target: string;
}

export type VerificationStatus =
  | "source_verified" | "parser_verified" | "manually_verified" | "unverified";

export interface KnowledgeVerification {
  status: VerificationStatus;
  verified_at: string;
  verified_by?: string | null;
}

/** Knowledge Chunk（contract v1.0） */
export interface KnowledgeChunk {
  schema_version: "1.0";
  chunk_id: string;
  knowledge_type: KnowledgeType;
  title: string;
  content: string;
  source: KnowledgeSource;
  version: KnowledgeVersion;
  symbols: KnowledgeSymbol[];
  tags: string[];
  relationships: KnowledgeRelationship[];
  verification: KnowledgeVerification;
}

export type Relevance = "high" | "medium" | "low";

/** RAG 检索结果包装 */
export interface RetrievalResult {
  chunk_id: string;
  score: number;
  rerank_score: number;
  relevance: Relevance;
  reason: string[];
  chunk: KnowledgeChunk;
}

export interface KnowledgeSearchResponse {
  query: string;
  results: RetrievalResult[];
}
