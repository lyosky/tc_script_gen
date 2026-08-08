import { test } from "node:test";
import assert from "node:assert/strict";
import { OpenAICompatibleProvider } from "./openai.js";

type BuildMessagesFn = (prompt: unknown) => unknown[];

function buildMessages(p: OpenAICompatibleProvider, prompt: unknown): unknown[] {
  return (p as unknown as { buildMessages: BuildMessagesFn }).buildMessages(prompt);
}

test("buildMessages: requirement 为 null（需求解析阶段）不抛 TypeError", () => {
  const p = new OpenAICompatibleProvider();
  const messages = buildMessages(p, {
    requirement: null,
    knowledge: [],
    output_contract: { schema_hint: "requirement" },
    validation_constraints: [],
    extra: { rawRequirement: "创建一个 NPC", version: "3.3.5", scriptType: "auto" },
  });
  assert.ok(Array.isArray(messages));
  const joined = JSON.stringify(messages);
  assert.ok(joined.includes("3.3.5"), "system prompt 应包含版本（来自 extra 兜底）");
  assert.ok(joined.includes("parsing stage"), "user prompt 应标记为解析阶段");
});

test("buildMessages: requirement 已就绪时正常渲染版本与脚本类型", () => {
  const p = new OpenAICompatibleProvider();
  const messages = buildMessages(p, {
    requirement: { trinitycore_version: "3.3.5", script_type: { type: "CreatureScript" } },
    knowledge: [],
    output_contract: {},
    validation_constraints: [],
  });
  const joined = JSON.stringify(messages);
  assert.ok(joined.includes("3.3.5"));
  assert.ok(joined.includes("CreatureScript"));
});
