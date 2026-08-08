import type { LLMProvider, LLMAdapter } from "./provider.js";
import { MockProvider } from "./mock.js";
import { OpenAICompatibleProvider } from "./openai.js";

let cached: LLMAdapter | null = null;

/** 根据环境变量选择 Provider（默认 Mock） */
export function getAdapter(): LLMAdapter {
  if (cached) return cached;

  const openai = new OpenAICompatibleProvider();
  const provider: LLMProvider = process.env.LLM_PROVIDER === "openai" && openai.isAvailable()
    ? openai
    : new MockProvider();

  cached = { provider, semanticReview: provider.semanticReview.bind(provider) };
  return cached;
}

export function resetAdapter(): void {
  cached = null;
}

export type { LLMProvider, LLMAdapter, PromptInput, SemanticReviewInput, SemanticReviewOutput } from "./provider.js";
