/**
 * MockProvider — 确定性生成，无外部依赖即可跑通完整 Pipeline。
 * 依据：MVP 最小闭环（技术拆解 §八）。
 */
import type { LLMProvider, PromptInput, SemanticReviewInput, SemanticReviewOutput } from "./provider.js";
import {
  parseRequirement, buildPlan, generateCpp, generateRegistration,
  generateSql, generateTests, semanticReview,
} from "../pipeline/generators.js";

export class MockProvider implements LLMProvider {
  readonly name = "mock";

  isAvailable(): boolean {
    return true;
  }

  async completeJson<T>(prompt: PromptInput, schemaHint: string): Promise<T> {
    // 除 requirement 解析阶段外，其余阶段 pipeline 总传入已解析的 Requirement
    const req = prompt.requirement!;
    const extra = prompt.extra as { rawRequirement: string; version: string; scriptType?: string } | undefined;
    switch (schemaHint) {
      case "requirement":
        return parseRequirement(
          extra?.rawRequirement ?? "",
          extra?.version ?? "",
          extra?.scriptType,
        ) as unknown as T;
      case "plan":
        return buildPlan(req) as unknown as T;
      case "cpp":
        return generateCpp(req) as unknown as T;
      case "registration":
        return generateRegistration(req) as unknown as T;
      case "sql":
        return generateSql(req) as unknown as T;
      case "test":
        return generateTests(req) as unknown as T;
      default:
        throw new Error(`MockProvider: unknown schema hint "${schemaHint}"`);
    }
  }

  async semanticReview(input: SemanticReviewInput): Promise<SemanticReviewOutput> {
    return { issues: semanticReview(input.requirement, input.outputs) };
  }
}
