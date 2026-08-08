import { test } from "node:test";
import assert from "node:assert/strict";
import { searchKnowledge, KNOWLEDGE_CHUNKS } from "./index.js";

test("知识库非空且含 3.3.5 已验证 chunk", () => {
  assert.ok(KNOWLEDGE_CHUNKS.length >= 10);
  assert.ok(KNOWLEDGE_CHUNKS.every((c) => c.schema_version === "1.0" && c.chunk_id));
});

test("检索：按版本 + script type 过滤排序", () => {
  const results = searchKnowledge({
    q: "Gossip NPC buff daily",
    trinitycore_version: "3.3.5",
    script_type: "CreatureScript",
    limit: 8,
  });
  assert.ok(results.length > 0);
  assert.ok(results.length <= 8);
  // 排序：rerank_score 降序
  for (let i = 1; i < results.length; i++) {
    assert.ok(results[i - 1].rerank_score >= results[i].rerank_score);
  }
  // 首个结果应为 CreatureScript gossip 相关
  assert.ok(results[0].chunk.tags.includes("CreatureScript") || results[0].chunk.tags.includes("Gossip"));
});

test("检索：返回 reason 与 relevance 字段", () => {
  const results = searchKnowledge({ q: "CastSpell", trinitycore_version: "3.3.5" });
  const api = results.find((r) => r.chunk_id === "tc335-api-castspell-001");
  assert.ok(api);
  assert.ok(Array.isArray(api.reason) && api.reason.length > 0);
  assert.ok(["high", "medium", "low"].includes(api.relevance));
});

test("检索：SQL 绑定查询返回 creature_template chunk", () => {
  const results = searchKnowledge({ q: "ScriptName creature_template", trinitycore_version: "3.3.5" });
  assert.ok(results.some((r) => r.chunk_id === "tc335-sql-binding-001"));
});
