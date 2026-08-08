/**
 * LLM Provider 抽象 — 支持 Mock（默认）与 OpenAI 兼容接口
 * 依据：技术拆解 E1 + 核心数据契约.md §14（AI Prompt 输入契约）
 */
import type { Requirement } from "../contracts/requirement.js";
import type { KnowledgeChunk } from "../contracts/knowledge.js";
import type {
  CppOutputContract, RegistrationOutputContract, SqlOutputContract, TestOutputContract,
} from "../contracts/output.js";
import type { ValidationIssue } from "../contracts/validation.js";

/** Prompt 输入契约（核心数据契约.md §14）
 * requirement 在解析阶段尚不存在，故可为 null。
 */
export interface PromptInput<T = unknown> {
  requirement: Requirement | null;
  knowledge: KnowledgeChunk[];
  output_contract: Record<string, unknown>;
  validation_constraints: string[];
  extra?: T;
}

export interface LLMProvider {
  readonly name: string;
  isAvailable(): boolean;
  /** 结构化 JSON 输出 */
  completeJson<T>(prompt: PromptInput, schemaHint: string): Promise<T>;
  /** 语义审查（E3.5 Semantic Validation）由第二个 LLM / Reviewer 执行 */
  semanticReview(input: SemanticReviewInput): Promise<SemanticReviewOutput>;
}

export interface SemanticReviewInput {
  requirement: Requirement;
  outputs: Array<{ output_type: string; content: string }>;
}

export interface SemanticReviewOutput {
  issues: ValidationIssue[];
}

export interface LLMAdapter {
  provider: LLMProvider;
  semanticReview(input: SemanticReviewInput): Promise<SemanticReviewOutput>;
}
