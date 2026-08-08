import { test } from "node:test";
import assert from "node:assert/strict";
import { validateGeneration } from "./engine.js";
import type { GenerationOutput } from "../contracts/output.js";

function makeOutputs(partial: Partial<Record<GenerationOutput["output_type"], string>>): GenerationOutput[] {
  const genId = "gen-test-1";
  const outputs: GenerationOutput[] = [];
  const push = (output_type: GenerationOutput["output_type"], content: string, filePath: string, language: string) => {
    outputs.push({ id: `${output_type}-1`, generation_id: genId, output_type, file_path: filePath, language, content, version: 1 });
  };
  push("CPP", partial.CPP ?? "", "script.cpp", "cpp");
  push("REGISTRATION", partial.REGISTRATION ?? "", "script.cpp", "cpp");
  if (partial.SQL !== undefined) push("SQL", partial.SQL, "script.sql", "sql");
  return outputs;
}

const GOOD_CPP = `#include "ScriptMgr.h"
#include "Creature.h"
#include "Player.h"

class npc_buff : public CreatureScript
{
public:
    npc_buff() : CreatureScript("npc_buff") { }

    bool OnGossipHello(Player* player, Creature* creature) override
    {
        if (player->GetLevel() < 60) { creature->MonsterSay("no", LANG_UNIVERSAL, player); return true; }
        AddGossipItemFor(player, GOSSIP_ICON_CHAT, "buff", GOSSIP_SENDER_MAIN, 1);
        SendGossipMenuFor(player, 1, creature);
        return true;
    }
};`;

const GOOD_REG = `void AddSC_npc_buff()
{
    new npc_buff();
}
`;

const GOOD_SQL = `UPDATE creature_template
SET ScriptName = 'npc_buff'
WHERE entry = 50001;`;

test("PASS: 结构完整、API 已知、注册匹配、ScriptName 一致", () => {
  const result = validateGeneration({
    outputs: makeOutputs({ CPP: GOOD_CPP, REGISTRATION: GOOD_REG, SQL: GOOD_SQL }),
    trinitycore_version: "3.3.5",
  });
  assert.equal(result.status, "PASS", JSON.stringify(result.issues));
});

test("ERROR: 未注册的 Script class（TC-SCRIPT-001）", () => {
  const result = validateGeneration({
    outputs: makeOutputs({ CPP: GOOD_CPP, REGISTRATION: "void AddSC_other() { new other(); }", SQL: GOOD_SQL }),
    trinitycore_version: "3.3.5",
  });
  assert.equal(result.status, "ERROR");
  assert.ok(result.issues.some((i) => i.rule_id === "TC-SCRIPT-001"));
});

test("ERROR: 缺失 AddSC 函数（TC-SCRIPT-003）", () => {
  const result = validateGeneration({
    outputs: makeOutputs({ CPP: GOOD_CPP, REGISTRATION: "// nothing" }),
    trinitycore_version: "3.3.5",
  });
  assert.ok(result.issues.some((i) => i.rule_id === "TC-SCRIPT-003"));
});

test("ERROR: 未知 API（TC-API-001）", () => {
  const badCpp = GOOD_CPP.replace("player->GetLevel()", "player->FrobnicateLevel()");
  const result = validateGeneration({
    outputs: makeOutputs({ CPP: badCpp, REGISTRATION: GOOD_REG }),
    trinitycore_version: "3.3.5",
  });
  assert.ok(result.issues.some((i) => i.rule_id === "TC-API-001" && i.message.includes("FrobnicateLevel")));
});

test("ERROR: 括号不平衡（TC-CPP-001）", () => {
  const badCpp = GOOD_CPP.replace(/return true;\n    \}/, "return true;");
  const result = validateGeneration({
    outputs: makeOutputs({ CPP: badCpp, REGISTRATION: GOOD_REG }),
    trinitycore_version: "3.3.5",
  });
  assert.ok(result.issues.some((i) => i.rule_id === "TC-CPP-001"));
});

test("ERROR: ScriptName 不一致（TC-DB-001）", () => {
  const result = validateGeneration({
    outputs: makeOutputs({
      CPP: GOOD_CPP,
      REGISTRATION: GOOD_REG,
      SQL: GOOD_SQL.replace("npc_buff", "npc_other"),
    }),
    trinitycore_version: "3.3.5",
  });
  assert.ok(result.issues.some((i) => i.rule_id === "TC-DB-001"));
});

test("WARNING: 占位 entry（TC-DB-002）", () => {
  const result = validateGeneration({
    outputs: makeOutputs({
      CPP: GOOD_CPP,
      REGISTRATION: GOOD_REG,
      SQL: GOOD_SQL.replace("50001", "12345"),
    }),
    trinitycore_version: "3.3.5",
  });
  assert.equal(result.status, "WARNING");
  assert.ok(result.issues.some((i) => i.rule_id === "TC-DB-002"));
});

test("WARNING: 缺少 ScriptMgr.h include（TC-CPP-002，auto_repairable）", () => {
  const result = validateGeneration({
    outputs: makeOutputs({
      CPP: GOOD_CPP.replace('#include "ScriptMgr.h"\n', ""),
      REGISTRATION: GOOD_REG,
    }),
    trinitycore_version: "3.3.5",
  });
  const issue = result.issues.find((i) => i.rule_id === "TC-CPP-002");
  assert.ok(issue);
  assert.equal(issue.severity, "error");
  assert.equal(issue.auto_repairable, true);
});

test("反引号 entry（LLM 风格 SQL）不再误报 TC-DB-002", () => {
  // 真实 entry → 应无 TC-DB-002 任何警告
  const realSql = "UPDATE `creature_template` SET `ScriptName` = 'npc_ai_dialogue' WHERE `entry` = 50001;";
  const r1 = validateGeneration({
    outputs: makeOutputs({ CPP: GOOD_CPP, REGISTRATION: GOOD_REG, SQL: realSql }),
    trinitycore_version: "3.3.5",
  });
  assert.ok(!r1.issues.some((i) => i.rule_id === "TC-DB-002"), JSON.stringify(r1.issues));

  // 占位 entry → 应为 "placeholder" 警告，而非误报 "no WHERE clause"
  const placeholderSql = "UPDATE `creature_template` SET `ScriptName` = 'npc_ai_dialogue' WHERE `entry` = 12345;";
  const r2 = validateGeneration({
    outputs: makeOutputs({ CPP: GOOD_CPP, REGISTRATION: GOOD_REG, SQL: placeholderSql }),
    trinitycore_version: "3.3.5",
  });
  const issue = r2.issues.find((i) => i.rule_id === "TC-DB-002");
  assert.ok(issue, "占位 entry 应触发 TC-DB-002");
  assert.ok(issue.message.includes("placeholder"), `应为 placeholder 警告，实际: ${issue.message}`);
});
