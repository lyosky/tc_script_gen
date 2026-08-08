import { test } from "node:test";
import assert from "node:assert/strict";
import { detectScriptType, parseRequirement, buildPlan, generateCpp, generateSql, generateTests, scriptNameOf, isValidRequirement, ensureRequirement, ensurePlan, ensureTests } from "./generators.js";

test("detectScriptType: NPC + buff 需求识别为 CreatureScript", () => {
  const r = detectScriptType("创建一个 NPC，玩家达到 60 级后可以领取 Buff，每天一次");
  assert.equal(r.type, "CreatureScript");
});

test("detectScriptType: 纯法术需求识别为 SpellScript", () => {
  const r = detectScriptType("创建一个法术，施放后传送玩家");
  assert.equal(r.type, "SpellScript");
});

test("detectScriptType: 任务需求识别为 QuestScript", () => {
  const r = detectScriptType("完成任务后获得奖励");
  assert.equal(r.type, "QuestScript");
});

test("parseRequirement: 提取等级/每日/缺失信息", () => {
  const req = parseRequirement("创建一个 NPC，当玩家达到 60 级后可以领取 Buff，每天只能领取一次。", "3.3.5");
  assert.equal(req.script_type.type, "CreatureScript");
  assert.ok(req.conditions.some((c) => c.description.includes("player_level >= 60")));
  assert.ok(req.state.some((s) => s.name === "daily_usage" && s.persistence === "database"));
  assert.ok(req.missing_information.some((m) => m.field === "npc_entry" && m.severity === "blocking"));
  assert.ok(req.missing_information.some((m) => m.field === "spell_id" && m.severity === "blocking"));
  assert.ok(req.database_changes.some((d) => d.table === "creature_template" && d.operation === "UPDATE"));
});

test("parseRequirement: 提供 entry 后不再 missing", () => {
  const req = parseRequirement("创建一个 NPC entry 50001，玩家达到 60 级可以领取 Buff spell 70001", "3.3.5");
  const npc = req.entities.find((e) => e.entity_type === "npc");
  assert.equal(npc?.value, 50001);
  assert.ok(!req.missing_information.some((m) => m.field === "npc_entry"));
  const spell = req.entities.find((e) => e.entity_type === "spell");
  assert.equal(spell?.value, 70001);
});

test("scriptNameOf: 生成 slug 命名", () => {
  const req = parseRequirement("创建一个 NPC，当玩家达到 60 级后可以领取 Buff", "3.3.5");
  assert.ok(scriptNameOf(req).startsWith("npc_"));
});

test("generateCpp: 包含等级检查与每日限制与注册函数", () => {
  const req = parseRequirement("创建一个 NPC，当玩家达到 60 级后可以领取 Buff，每天只能领取一次。", "3.3.5");
  const cpp = generateCpp(req).files[0].content;
  assert.ok(cpp.includes("class npc_") && cpp.includes("public CreatureScript"));
  assert.ok(cpp.includes("GetLevel() < 60"));
  assert.ok(cpp.includes("CastSpell"));
  assert.ok(cpp.includes("void AddSC_"));
  assert.ok(cpp.includes("new npc_"));
});

test("generateSql: 生成 ScriptName 绑定 + 每日 DDL", () => {
  const req = parseRequirement("创建一个 NPC，玩家达到 60 级可以领取 Buff，每天一次。", "3.3.5");
  const sql = generateSql(req);
  assert.ok(sql.statements.some((s) => s.content.includes("UPDATE creature_template")));
  assert.ok(sql.statements.some((s) => s.content.includes("character_daily_rewards")));
  assert.ok(sql.statements.every((s) => s.requires_confirmation === true));
});

test("generateTests: 覆盖功能/边界/回归/数据库/部署", () => {
  const req = parseRequirement("创建一个 NPC，玩家达到 60 级可以领取 Buff，每天一次。", "3.3.5");
  const tests = generateTests(req);
  assert.ok(tests.functional.length > 0);
  assert.ok(tests.boundary.some((b) => b.includes("level")));
  assert.ok(tests.database.some((d) => d.includes("ScriptName")));
  assert.ok(tests.deployment.some((d) => d.includes("compile")));
});

test("buildPlan: 依赖与风险", () => {
  const req = parseRequirement("创建一个 NPC，玩家达到 60 级可以领取 Buff，每天一次。", "3.3.5");
  const plan = buildPlan(req);
  assert.ok(plan.dependencies.includes("ScriptMgr.h"));
  assert.ok(plan.registration!.script_name.startsWith("npc_"));
  assert.ok(plan.risks.some((r) => r.includes("Daily")));
});

test("isValidRequirement: 拒绝残缺的 LLM 输出", () => {
  assert.equal(isValidRequirement(null), false);
  assert.equal(isValidRequirement({ schema_hint: "requirement" }), false);
  assert.equal(isValidRequirement({ ...parseRequirement("x", "3.3.5"), script_type: undefined }), false);
  assert.equal(isValidRequirement(parseRequirement("x", "3.3.5")), true);
});

test("ensureRequirement: LLM 返回残缺 JSON 时自动降级为确定性解析", () => {
  // 模拟真实 LLM 返回 output contract 本身（用户遇到的场景）
  const garbage = { schema_hint: "requirement" };
  const req = ensureRequirement(garbage, "创建一个 NPC，玩家达到 60 级可以领取 Buff，每天一次。", "3.3.5");
  assert.equal(req.script_type.type, "CreatureScript");
  assert.ok(req.conditions.some((c) => c.description.includes("player_level >= 60")));
  assert.ok(req.missing_information.some((m) => m.field === "npc_entry"));
});

test("ensureRequirement: 合法输出原样保留", () => {
  const good = parseRequirement("创建一个 NPC", "3.3.5");
  const result = ensureRequirement(good, "完全不相关", "9.9.9");
  assert.equal(result, good);
  assert.equal(result.trinitycore_version, "3.3.5");
});

test("ensurePlan: LLM 返回对象数组时规范为字符串数组", () => {
  const req = parseRequirement("创建一个 NPC", "3.3.5");
  // 模拟真实 LLM 输出：files/dependencies 为 {path}/{name} 对象数组
  const llmPlan = {
    schema_hint: "plan",
    required_fields: "…",
    script_type: "CreatureAI",
    architecture: { description: "…", classes: [{ name: "X" }] },
    files: [{ path: "src/server/scripts/Custom/npc_x.cpp", purpose: "…" }],
    dependencies: [{ name: "TrinityCore master sources", description: "…" }],
    database_changes: [{ database: "world", operation: "UPDATE", table: "creature_template", description: "bind script", required: true, sql_draft: "…" }],
    registration: { script_name: "npc_dialogue_ai_query", registration_function: "AddScript<npc_x>()" },
    risks: ["risk A"],
  };
  const plan = ensurePlan(llmPlan, req);
  assert.ok(plan.files.every((f) => typeof f === "string"));
  assert.equal(plan.files[0], "src/server/scripts/Custom/npc_x.cpp");
  assert.ok(plan.dependencies.every((d) => typeof d === "string"));
  assert.equal(plan.dependencies[0], "TrinityCore master sources");
  assert.equal(plan.registration!.script_name, "npc_dialogue_ai_query");
});

test("ensureTests: 过滤多余 key 并把对象项规范为字符串", () => {
  const req = parseRequirement("创建一个 NPC", "3.3.5");
  // 模拟真实 LLM 输出：含 schema_hint/required_fields 多余 key，项是对象
  const llmTests = {
    schema_hint: "test",
    required_fields: "functional[]",
    functional: [{ id: "FUNC_001", description: "打开 gossip 菜单", steps: ["…"], expected: "…" }],
    boundary: ["空结果", { description: "长文本", expected: "截断" }],
    regression: ["已有行为不变"],
    database: [],
    deployment: [{ description: "编译通过" }],
  };
  const tests = ensureTests(llmTests, req);
  assert.deepEqual(Object.keys(tests).sort(), ["boundary", "database", "deployment", "functional", "regression"]);
  assert.equal(tests.functional[0], "打开 gossip 菜单");
  assert.equal(tests.boundary[1], "长文本");
  assert.equal(tests.deployment[0], "编译通过");
});
