/**
 * OpenAI 兼容 Provider — 通过环境变量启用（可选）：
 *   LLM_PROVIDER=openai
 *   OPENAI_API_KEY=sk-...
 *   OPENAI_BASE_URL=https://api.openai.com/v1
 *   LLM_MODEL=gpt-4o-mini
 * 未配置时回退到 MockProvider。
 */
import type { LLMProvider, PromptInput, SemanticReviewInput, SemanticReviewOutput } from "./provider.js";

interface ChatMessage {
  role: "system" | "user";
  content: string;
}

export function openAiConfig() {
  return {
    apiKey: process.env.OPENAI_API_KEY ?? "",
    baseUrl: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
    model: process.env.LLM_MODEL ?? "gpt-4o-mini",
  };
}

export class OpenAICompatibleProvider implements LLMProvider {
  readonly name = "openai";

  private config = openAiConfig();

  isAvailable(): boolean {
    return Boolean(this.config.apiKey);
  }

  private async chatJson<T>(messages: ChatMessage[]): Promise<T> {
    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify({
        model: this.config.model,
        messages,
        response_format: { type: "json_object" },
        temperature: 0.2,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`OpenAI API error ${res.status}: ${text.slice(0, 300)}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("OpenAI API returned empty content");
    return JSON.parse(content) as T;
  }

  private buildMessages(prompt: PromptInput): ChatMessage[] {
    // requirement 解析阶段 prompt.requirement 尚为 null（正是要生成的对象），
    // 版本/脚本类型从 extra 兜底获取，避免 TypeError。
    const requirement = prompt.requirement;
    const extra = prompt.extra as { version?: string; scriptType?: string; rawRequirement?: string } | undefined;
    const version = requirement?.trinitycore_version ?? extra?.version ?? "unknown";
    const scriptType = requirement?.script_type?.type ?? extra?.scriptType ?? "auto";

    const system = `You are TC ScriptGen, an expert TrinityCore C++ script generator.
Follow these rules strictly:
1. Use ONLY the TrinityCore APIs present in the provided knowledge chunks.
2. Do NOT invent API names or hooks.
3. Follow the implementation plan and output contract.
4. Mark uncertain behavior as risks.
5. Never execute SQL; SQL is a draft for review.
6. Return valid JSON matching the requested output contract exactly.

TrinityCore version: ${version}
Script type: ${scriptType}`;

    const knowledge = prompt.knowledge
      .map((k, i) => `[Knowledge ${i + 1}] ${k.title}\n${k.content}`)
      .join("\n\n");

    const requirementBlock = requirement
      ? JSON.stringify(requirement, null, 2)
      : `(parsing stage — raw requirement: ${JSON.stringify(extra?.rawRequirement ?? "")})`;

    const user = `REQUIREMENT (JSON):
${requirementBlock}

RETRIEVED KNOWLEDGE:
${knowledge || "(none — rely on general TrinityCore knowledge but flag uncertainty)"}

VALIDATION CONSTRAINTS:
${prompt.validation_constraints.join("\n") || "(none)"}

OUTPUT CONTRACT (${prompt.output_contract.schema_hint ?? "unknown"}):
${JSON.stringify(prompt.output_contract, null, 2)}

Return only the JSON object.`;

    return [
      { role: "system", content: system },
      { role: "user", content: user },
    ];
  }

  async completeJson<T>(prompt: PromptInput, schemaHint: string): Promise<T> {
    return this.chatJson<T>(this.buildMessages({ ...prompt, output_contract: { ...prompt.output_contract, schema_hint: schemaHint } }));
  }

  async semanticReview(input: SemanticReviewInput): Promise<SemanticReviewOutput> {
    const messages: ChatMessage[] = [
      {
        role: "system",
        content:
          "You are a TrinityCore code reviewer. Compare the requirement against the generated code and return {\"issues\":[{rule_id,severity,message,file,line,suggestion,auto_repairable}]}. severity ∈ error|warning|info. Only report real discrepancies.",
      },
      {
        role: "user",
        content: `REQUIREMENT:\n${JSON.stringify(input.requirement, null, 2)}\n\nGENERATED OUTPUTS:\n${input.outputs.map((o) => `--- ${o.output_type} ---\n${o.content}`).join("\n")}`,
      },
    ];
    return this.chatJson<SemanticReviewOutput>(messages);
  }
}
