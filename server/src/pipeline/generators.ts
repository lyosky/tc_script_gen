/**
 * 确定性生成器（Mock LLM 后端）— 依据 PRD §8-§16 与知识库
 * 无 API key 时提供完整可演示的 Pipeline 产物。
 */
import type { Requirement } from "../contracts/requirement.js";
import type { ImplementationPlan, CppOutputContract, RegistrationOutputContract, SqlOutputContract, TestOutputContract } from "../contracts/output.js";
import type { KnowledgeChunk, RetrievalResult } from "../contracts/knowledge.js";
import type { ValidationIssue } from "../contracts/validation.js";
import { searchKnowledge } from "../knowledge/index.js";

export function newId(prefix = "id"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ---------------------------------------------------------------------------
// 需求解析（E1.2 Requirement Parser，Mock 实现）
// ---------------------------------------------------------------------------

const has = (text: string, ...keys: string[]) => keys.some((k) => text.toLowerCase().includes(k));

/** 校验 LLM/解析结果是否符合 Requirement 契约（关键字段） */
export function isValidRequirement(r: unknown): r is Requirement {
  if (!r || typeof r !== "object") return false;
  const x = r as Record<string, unknown>;
  const isStr = (v: unknown) => typeof v === "string";
  const isArr = (v: unknown) => Array.isArray(v);
  const st = x.script_type as { type?: unknown } | undefined;
  const intent = x.intent as { summary?: unknown } | undefined;
  return (
    isStr(x.schema_version) &&
    isStr(x.requirement_id) &&
    isStr(x.raw_requirement) &&
    isStr(x.trinitycore_version) &&
    isStr(intent?.summary) &&
    isStr(st?.type) &&
    typeof x.confidence === "number" &&
    isArr(x.entities) && isArr(x.triggers) && isArr(x.conditions) &&
    isArr(x.actions) && isArr(x.state) && isArr(x.database_changes) &&
    isArr(x.constraints) && isArr(x.missing_information) && isArr(x.assumptions)
  );
}

/**
 * 保证 Requirement 结构合法：
 * LLM 输出无效时自动降级为确定性解析（fallback），
 * 使 pipeline 不因 LLM 返回残缺 JSON 而 FAILED。
 */
export function ensureRequirement(parsed: unknown, raw: string, version: string, hint?: string): Requirement {
  if (isValidRequirement(parsed)) return parsed;
  return parseRequirement(raw, version, hint);
}

export function detectScriptType(raw: string): { type: Requirement["script_type"]["type"]; confidence: number } {
  const t = raw.toLowerCase();
  // 主体优先：NPC/生物/对话 → CreatureScript；宝箱/机关 → GameObjectScript；命令 → CommandScript
  if (has(t, "npc", "生物", "怪", "守卫", "商人", "领主", "boss", "对话", "gossip", "交谈")) return { type: "CreatureScript", confidence: 0.92 };
  if (has(t, "宝箱", "机关", "门", "gameobject", "go ", "矿点", "传送门")) return { type: "GameObjectScript", confidence: 0.82 };
  if (has(t, "命令", "cmd", "command", "gm ")) return { type: "CommandScript", confidence: 0.82 };
  if (has(t, "任务", "quest", "奖励", "完成")) return { type: "QuestScript", confidence: 0.8 };
  if (has(t, "玩家登录", "登录", "升级", "login", "level up", "玩家上线")) return { type: "PlayerScript", confidence: 0.85 };
  if (has(t, "法术", "技能", "施放", "spell", "cast", "channel")) return { type: "SpellScript", confidence: 0.85 };
  if (has(t, "光环", "buff", "减益", "debuff", "aura", "持续伤害", "dot")) return { type: "AuraScript", confidence: 0.8 };
  return { type: "CreatureScript", confidence: 0.6 };
}

function slugFrom(raw: string, fallback: string): string {
  const m = raw.toLowerCase().match(/[a-z][a-z0-9_]{2,}/g);
  if (m && m.length > 0) return m.join("_").slice(0, 40);
  return fallback;
}

/** 从需求文本提取数字 ID（如 "entry 12345" / "Spell ID 67890"） */
function extractId(raw: string, keys: string[]): number | null {
  const re = new RegExp(`(?:${keys.join("|")})\\s*(?:id|entry|编号|为)?\\s*[:：=]?\\s*(\\d{1,9})`, "i");
  const m = re.exec(raw);
  return m ? Number(m[1]) : null;
}

export function parseRequirement(raw: string, version: string, hint?: string): Requirement {
  const t = raw.toLowerCase();
  const { type, confidence: typeConf } = hint && hint !== "auto"
    ? { type: hint as Requirement["script_type"]["type"], confidence: 1 }
    : detectScriptType(raw);

  const npcId = extractId(raw, ["npc", "生物", "entry", "creature"]);
  const spellId = extractId(raw, ["spell", "法术", "技能", "buff", "光环"]);
  const questId = extractId(raw, ["quest", "任务"]);
  const goId = extractId(raw, ["gameobject", "go", "宝箱", "机关"]);

  const entities: Requirement["entities"] = [];
  if (type === "CreatureScript") {
    entities.push({
      entity_type: "npc",
      name: "Target NPC",
      value: npcId,
      value_status: npcId ? "provided" : "missing",
    });
  }
  if (has(t, "spell", "法术", "技能", "buff", "光环", "施放", "cast")) {
    entities.push({
      entity_type: "spell",
      name: has(t, "buff", "光环", "aura") ? "Buff Spell" : "Custom Spell",
      value: spellId,
      value_status: spellId ? "provided" : "missing",
    });
  }
  if (type === "QuestScript") {
    entities.push({ entity_type: "quest", name: "Quest", value: questId, value_status: questId ? "provided" : "missing" });
  }
  if (type === "GameObjectScript") {
    entities.push({ entity_type: "gameobject", name: "GameObject", value: goId, value_status: goId ? "provided" : "missing" });
  }

  const triggers: Requirement["triggers"] = [];
  if (has(t, "对话", "gossip", "交谈")) triggers.push({ type: "gossip", description: "Player interacts via gossip menu" });
  if (has(t, "施放", "cast", "法术", "技能")) triggers.push({ type: "spell_cast", description: "Player casts the spell" });
  if (has(t, "登录", "login", "上线")) triggers.push({ type: "player_login", description: "Player logs in" });
  if (has(t, "升级", "level")) triggers.push({ type: "player_level_change", description: "Player changes level" });
  if (has(t, "任务", "quest", "接受")) triggers.push({ type: "quest_accept", description: "Player accepts quest" });
  if (triggers.length === 0) triggers.push({ type: "gossip", description: "Player interacts" });

  const conditions: Requirement["conditions"] = [];
  const lvl = extractId(raw, ["等级", "level", "达到", "级"]);
  if (lvl) {
    conditions.push({ description: `player_level >= ${lvl}`, operator: "AND", value: lvl });
  }
  if (has(t, "每天", "每日", "一天一次", "once per day", "daily", "冷却", "cooldown", "cd")) {
    conditions.push({ description: "daily_usage == false (used less than once today)", operator: "AND", value: false });
  }
  if (has(t, "已有", "已拥有", "has", "没有")) {
    conditions.push({ description: "player does not already have the buff", operator: "AND" });
  }

  const actions: Requirement["actions"] = [];
  if (has(t, "buff", "光环", "增益", "施放", "cast", "法术", "技能")) {
    actions.push({ type: "cast_spell", description: "Cast the buff/custom spell on the player", target: "player", parameters: { spell_id: spellId } });
  }
  if (has(t, "提示", "剩余", "冷却", "消息", "send", "notify")) {
    actions.push({ type: "send_message", description: "Notify the player (e.g. remaining cooldown)", target: "player" });
  }
  if (has(t, "传送", "teleport", "传送至")) {
    actions.push({ type: "teleport", description: "Teleport the player to a destination", target: "player" });
  }
  if (has(t, "给", "给予", "物品", "道具", "item", "奖励")) {
    actions.push({ type: "give_item", description: "Give an item to the player", target: "player" });
  }
  if (actions.length === 0) actions.push({ type: "custom", description: "Custom behavior described by user" });

  const state: Requirement["state"] = [];
  if (has(t, "每天", "每日", "一天一次", "once per day", "daily")) {
    state.push({ name: "daily_usage", description: "Whether the reward was claimed today", persistence: "database" });
  }
  if (has(t, "冷却", "cooldown", "cd")) {
    state.push({ name: "cooldown_remaining", description: "Remaining cooldown time", persistence: "memory" });
  }

  const database_changes: Requirement["database_changes"] = [];
  if (type === "CreatureScript") {
    database_changes.push({ database: "world", operation: "UPDATE", table: "creature_template", description: "Bind ScriptName to the NPC entry", required: true });
  } else if (type === "GameObjectScript") {
    database_changes.push({ database: "world", operation: "UPDATE", table: "gameobject_template", description: "Bind ScriptName to the GameObject entry", required: true });
  } else if (type === "QuestScript") {
    database_changes.push({ database: "world", operation: "UPDATE", table: "quest_template", description: "Bind ScriptName to the quest entry", required: true });
  }
  if (state.some((s) => s.persistence === "database")) {
    database_changes.push({
      database: "characters",
      operation: "CREATE",
      table: "character_daily_rewards",
      description: "Custom table to persist daily claim state (requires manual DDL)",
      required: true,
    });
  }

  const constraints: Requirement["constraints"] = [];
  if (conditions.length > 0) {
    constraints.push({ description: "All listed conditions must be satisfied before the action runs", severity: "hard" });
  }
  if (has(t, "每天", "每日", "daily")) {
    constraints.push({ description: "Reward can be claimed at most once per day", severity: "hard" });
  }

  const missing_information: Requirement["missing_information"] = [];
  if (type === "CreatureScript" && !npcId) {
    missing_information.push({ field: "npc_entry", reason: "The NPC entry is required to bind the script via creature_template.ScriptName.", severity: "blocking" });
  }
  if (spellId === null && actions.some((a) => a.type === "cast_spell")) {
    missing_information.push({ field: "spell_id", reason: "The spell/buff ID is required to call CastSpell.", severity: "blocking" });
  }
  if (has(t, "传送", "teleport") && !/到|to\s*\d|位置|坐标/.test(t)) {
    missing_information.push({ field: "teleport_destination", reason: "Teleport destination (map + coordinates) is missing.", severity: "blocking" });
  }

  const assumptions: Requirement["assumptions"] = [];
  if (state.some((s) => s.persistence === "database")) {
    assumptions.push({ description: "Daily state is persisted via a custom characters table (DDL needs to be reviewed).", risk: "medium" });
  }
  if (!npcId && type === "CreatureScript") {
    assumptions.push({ description: "A placeholder NPC entry (12345) is used until the user provides a real entry.", risk: "high" });
  }

  const confidence = Math.max(0.3, Math.min(0.97, typeConf - missing_information.length * 0.15));

  return {
    schema_version: "1.0",
    requirement_id: newId("req"),
    raw_requirement: raw,
    trinitycore_version: version,
    intent: {
      summary: raw.length > 80 ? `${raw.slice(0, 80)}…` : raw,
      goal: `Implement a ${type} that fulfills: ${triggers.map((x) => x.description).join("; ")}`,
    },
    script_type: { type, confidence: typeConf, source: hint && hint !== "auto" ? "user" : "inferred" },
    entities,
    triggers,
    conditions,
    actions,
    state,
    database_changes,
    constraints,
    missing_information,
    assumptions,
    confidence,
  };
}

// ---------------------------------------------------------------------------
// 实现规划（E1.4 Implementation Planner，Mock）
// ---------------------------------------------------------------------------

export function buildPlan(req: Requirement): ImplementationPlan {
  const type = req.script_type.type;
  const base = slugFrom(req.raw_requirement, type === "CreatureScript" ? "npc_custom" : `${type.replace("Script", "").toLowerCase()}_custom`);

  const registration = {
    script_name: base,
    registration_function: `AddSC_${base}`,
  };

  const files = [`${base}.cpp`];
  if (req.database_changes.some((d) => d.operation === "UPDATE")) files.push(`${base}.sql`);

  const dependencies = ["ScriptMgr.h", "Player.h"];
  if (type === "CreatureScript") dependencies.push("Creature.h");
  if (type === "GameObjectScript") dependencies.push("GameObject.h");
  if (type === "SpellScript" || type === "AuraScript") dependencies.push("SpellMgr.h");

  const risks: string[] = [];
  if (req.state.some((s) => s.persistence === "database")) {
    risks.push("Daily cooldown persistence requires project-specific confirmation (custom table DDL).");
  }
  if (req.missing_information.some((m) => m.severity === "blocking")) {
    risks.push("Blocking information is missing; placeholder IDs are used and MUST be replaced.");
  }
  if (type === "AuraScript") {
    risks.push("Aura mechanics (stacking, refresh, dispel) should be verified against the spell definition.");
  }
  if (risks.length === 0) risks.push("Standard pattern; verify against the target TrinityCore branch before compiling.");

  return {
    script_type: type,
    architecture: { gossip: req.triggers.some((t) => t.type === "gossip"), ai: type === "CreatureAI" },
    files,
    dependencies,
    database_changes: req.database_changes.map((d) => `${d.database}.${d.table ?? "?"} (${d.operation})`),
    registration,
    risks,
  };
}

// ---------------------------------------------------------------------------
// C++ 生成（E1.5，Mock）— 模板基于知识库 verified 模式
// ---------------------------------------------------------------------------

export function scriptNameOf(req: Requirement): string {
  return buildPlan(req).registration!.script_name;
}

function npcEntryOf(req: Requirement): number {
  const npc = req.entities.find((e) => e.entity_type === "npc");
  return typeof npc?.value === "number" ? npc.value : 12345;
}

function spellIdOf(req: Requirement): number {
  const spell = req.entities.find((e) => e.entity_type === "spell");
  return typeof spell?.value === "number" ? spell.value : 67890;
}

function generateCreatureScript(req: Requirement): string {
  const name = scriptNameOf(req);
  const entry = npcEntryOf(req);
  const spell = spellIdOf(req);
  const levelCond = req.conditions.find((c) => c.description.startsWith("player_level"));
  const level = levelCond && typeof levelCond.value === "number" ? levelCond.value : 0;
  const hasDaily = req.state.some((s) => s.name === "daily_usage");
  const hasCooldownMsg = req.actions.some((a) => a.type === "send_message");

  const levelBlock = level > 0
    ? `        if (player->GetLevel() < ${level})
        {
            creature->MonsterSay("You are not high enough level (${level}+).", LANG_UNIVERSAL, player);
            return true;
        }
`
    : "";

  const dailyBlock = hasDaily
    ? `        // [AI Generated] Daily limit — persistence via characters.character_daily_rewards (custom DDL, needs review)
        if (HasClaimedDaily(player, ${entry}))
        {
${hasCooldownMsg ? `            creature->MonsterSay("You have already claimed your daily buff. Come back tomorrow!", LANG_UNIVERSAL, player);\n` : ""}            return true;
        }
`
    : "";

  const actionBlock = hasDaily
    ? `        player->CastSpell(player, ${spell}, true);       // spell ${spell} — confirm spell ID
        MarkClaimedDaily(player, ${entry});                  // [TODO] implement with characters table
        CloseGossipMenuFor(player);`
    : `        player->CastSpell(player, ${spell}, true);       // spell ${spell} — confirm spell ID
        CloseGossipMenuFor(player);`;

  return `// ============================================================================
// [AI Generated] [Needs Review] — TrinityCore 3.3.5
// ${req.raw_requirement}
// ============================================================================
#include "ScriptMgr.h"
#include "Creature.h"
#include "Player.h"

class ${name} : public CreatureScript
{
public:
    ${name}() : CreatureScript("${name}") { }

    // --- daily claim helpers (custom persistence, see risk notes) ---
    static bool HasClaimedDaily(Player* /*player*/, uint32 /*entry*/)
    {
        // [TODO] query characters.character_daily_rewards
        return false;
    }

    static void MarkClaimedDaily(Player* /*player*/, uint32 /*entry*/)
    {
        // [TODO] upsert into characters.character_daily_rewards
    }

    bool OnGossipHello(Player* player, Creature* creature) override
    {
${levelBlock}${dailyBlock}        AddGossipItemFor(player, GOSSIP_ICON_CHAT, "Give me the buff", GOSSIP_SENDER_MAIN, 1);
        SendGossipMenuFor(player, 1, creature);
        return true;
    }

    bool OnGossipSelect(Player* player, Creature* creature, uint32 /*sender*/, uint32 action) override
    {
        if (action == 1)
        {
${actionBlock}
        }
        return true;
    }
};

void AddSC_${name}()
{
    new ${name}();
}
`;
}

function generateSpellScript(req: Requirement): string {
  const name = scriptNameOf(req);
  return `// ============================================================================
// [AI Generated] [Needs Review] — TrinityCore 3.3.5
// ${req.raw_requirement}
// ============================================================================
#include "ScriptMgr.h"
#include "Player.h"
#include "SpellMgr.h"

class ${name} : public SpellScript
{
    PrepareSpellScript(${name});

    void HandleAfterCast()
    {
        if (Unit* caster = GetCaster())
        {
            if (Player* player = caster->ToPlayer())
            {
                // [TODO] replace with the intended effect from the requirement
                player->TeleportTo(0, 0.0f, 0.0f, 0.0f, 0.0f);
            }
        }
    }

    void Register() override
    {
        AfterCast += SpellCastFn(${name}::HandleAfterCast);
    }
};

void AddSC_${name}()
{
    new ${name}();
}
`;
}

function generatePlayerScript(req: Requirement): string {
  const name = scriptNameOf(req);
  const onLevel = req.conditions.some((c) => c.description.startsWith("player_level"))
    ? `        player->SendNotification("Welcome back! You reached a new level.");`
    : `        player->SendNotification("Welcome back!");`;
  return `// ============================================================================
// [AI Generated] [Needs Review] — TrinityCore 3.3.5
// ${req.raw_requirement}
// ============================================================================
#include "ScriptMgr.h"
#include "Player.h"

class ${name} : public PlayerScript
{
public:
    ${name}() : PlayerScript("${name}") { }

    void OnLogin(Player* player) override
    {
${onLevel}
    }
};

void AddSC_${name}()
{
    new ${name}();
}
`;
}

function generateQuestScript(req: Requirement): string {
  const name = scriptNameOf(req);
  return `// ============================================================================
// [AI Generated] [Needs Review] — TrinityCore 3.3.5
// ${req.raw_requirement}
// ============================================================================
#include "ScriptMgr.h"
#include "Player.h"
#include "QuestDef.h"

class ${name} : public QuestScript
{
public:
    ${name}() : QuestScript("${name}") { }

    void OnQuestStatusChange(Player* player, Quest const* /*quest*/, QuestStatus /*oldStatus*/, QuestStatus newStatus) override
    {
        if (newStatus == QUEST_STATUS_COMPLETE)
        {
            // [TODO] replace with the intended reward behavior
            player->CastSpell(player, 67890, true);
        }
    }
};

void AddSC_${name}()
{
    new ${name}();
}
`;
}

function generateGameObjectScript(req: Requirement): string {
  const name = scriptNameOf(req);
  return `// ============================================================================
// [AI Generated] [Needs Review] — TrinityCore 3.3.5
// ${req.raw_requirement}
// ============================================================================
#include "ScriptMgr.h"
#include "GameObject.h"
#include "Player.h"

class ${name} : public GameObjectScript
{
public:
    ${name}() : GameObjectScript("${name}") { }

    bool OnGossipHello(Player* player, GameObject* go) override
    {
        AddGossipItemFor(player, GOSSIP_ICON_INTERACT_1, "Open", GOSSIP_SENDER_MAIN, 1);
        SendGossipMenuFor(player, 1, go);
        return true;
    }

    bool OnGossipSelect(Player* player, GameObject* go, uint32 /*sender*/, uint32 action) override
    {
        if (action == 1)
        {
            // [TODO] replace with the intended interaction effect
            player->AddItem(12345, 1);
            go->UseDoorOrButton();
            CloseGossipMenuFor(player);
        }
        return true;
    }
};

void AddSC_${name}()
{
    new ${name}();
}
`;
}

export function generateCpp(req: Requirement): CppOutputContract {
  const type = req.script_type.type;
  const content =
    type === "SpellScript" ? generateSpellScript(req)
    : type === "AuraScript" ? generateSpellScript(req)
    : type === "PlayerScript" ? generatePlayerScript(req)
    : type === "QuestScript" ? generateQuestScript(req)
    : type === "GameObjectScript" ? generateGameObjectScript(req)
    : generateCreatureScript(req);

  return {
    files: [{ path: `${scriptNameOf(req)}.cpp`, language: "cpp", content }],
  };
}

export function generateRegistration(req: Requirement): RegistrationOutputContract {
  const name = scriptNameOf(req);
  return {
    function: `AddSC_${name}`,
    content: `void AddSC_${name}()
{
    new ${name}();
}
`,
  };
}

export function generateSql(req: Requirement): SqlOutputContract {
  const name = scriptNameOf(req);
  const type = req.script_type.type;
  const statements: SqlOutputContract["statements"] = [];

  if (type === "CreatureScript") {
    statements.push({
      content: `-- [AI Generated] [Needs Review] SQL is for review only. It has NOT been executed.
UPDATE creature_template
SET ScriptName = '${name}'
WHERE entry = ${npcEntryOf(req)};   -- ⚠ confirm entry`,
      requires_confirmation: true,
    });
  } else if (type === "GameObjectScript") {
    statements.push({
      content: `-- [AI Generated] [Needs Review] SQL is for review only. It has NOT been executed.
UPDATE gameobject_template
SET ScriptName = '${name}'
WHERE entry = 22345;   -- ⚠ confirm entry`,
      requires_confirmation: true,
    });
  } else if (type === "QuestScript") {
    statements.push({
      content: `-- [AI Generated] [Needs Review] SQL is for review only. It has NOT been executed.
UPDATE quest_template
SET ScriptName = '${name}'
WHERE Id = 12345;   -- ⚠ confirm quest id`,
      requires_confirmation: true,
    });
  }

  if (req.state.some((s) => s.persistence === "database")) {
    statements.push({
      content: `-- [AI Generated] [Needs Review] Custom DDL for daily claim persistence
CREATE TABLE IF NOT EXISTS character_daily_rewards (
    guid INT UNSIGNED NOT NULL,
    spell_id INT UNSIGNED NOT NULL,
    last_date DATE NOT NULL,
    PRIMARY KEY (guid, spell_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
      requires_confirmation: true,
    });
  }

  return { database: "world", statements };
}

export function generateTests(req: Requirement): TestOutputContract {
  const type = req.script_type.type;
  const hasDaily = req.state.some((s) => s.name === "daily_usage");
  const level = req.conditions.find((c) => c.description.startsWith("player_level"));

  const functional: string[] = [];
  const boundary: string[] = [];
  const regression: string[] = [];
  const database: string[] = [];
  const deployment: string[] = [];

  if (type === "CreatureScript") {
    functional.push("NPC shows the gossip option when conditions are met");
    functional.push("Selecting the option triggers the intended action");
    functional.push("NPC remains interactable after use");
    if (level) {
      functional.push(`Player level >= ${level} can use the feature`);
    }
    if (hasDaily) {
      functional.push("First use of the day succeeds");
      functional.push("Second use of the same day is rejected");
    }
    boundary.push("Player level < required level is blocked with a message");
    boundary.push("Repeatedly clicking the gossip option does not double-apply effects");
    boundary.push("Invalid / zero NPC entry does not crash the server");
  } else if (type === "SpellScript" || type === "AuraScript") {
    functional.push("Casting the spell triggers the registered hooks");
    functional.push("Aura applies / refreshes as expected");
    boundary.push("Casting without a valid caster is handled safely");
    boundary.push("Aura expiry and stacking behave correctly");
  } else if (type === "PlayerScript") {
    functional.push("Hook fires on the expected player event");
    boundary.push("Hook does not fire on non-player units");
  } else if (type === "QuestScript") {
    functional.push("Quest status change triggers the reward");
    boundary.push("Quest abandoned / failed does not trigger the reward");
  } else if (type === "GameObjectScript") {
    functional.push("GameObject gossip opens and action works");
    boundary.push("GameObject reuse respects cooldown if any");
  }

  regression.push("Existing creature/gameobject behavior is unaffected");
  regression.push("No server errors in logs after repeated use");
  regression.push("Script loads without duplicate registration warnings");

  if (req.database_changes.length > 0) {
    database.push("SQL ScriptName matches the C++ constructor script name");
    database.push("Entry used in SQL exists in the respective template table");
    database.push("SQL is executed only after manual confirmation (never auto-run)");
  }
  if (hasDaily) {
    database.push("Daily state survives a server restart");
    database.push("Daily reset happens on server date change, not player time");
  }

  deployment.push("Server compiles with the new script (build clean)");
  deployment.push("Script is registered in the ScriptLoader / module loader");

  return { functional, boundary, regression, database, deployment };
}

// ---------------------------------------------------------------------------
// 语义审查（E3.5，Mock Reviewer）
// ---------------------------------------------------------------------------

export function semanticReview(req: Requirement, outputs: Array<{ output_type: string; content: string }>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const cpp = outputs.find((o) => o.output_type === "CPP")?.content ?? "";

  // 需求中的每日限制是否实现
  if (req.state.some((s) => s.name === "daily_usage") && !/daily|Daily|last_date|character_daily|HasClaimedDaily/i.test(cpp)) {
    issues.push({
      rule_id: "TC-SEM-001",
      severity: "error",
      message: "Daily restriction is not implemented in the generated code.",
      file: null,
      line: null,
      code_context: null,
      suggestion: "Add a daily usage check before applying the effect.",
      auto_repairable: true,
    });
  }
  // 需求中的等级条件是否实现
  if (req.conditions.some((c) => c.description.startsWith("player_level")) && !/GetLevel/.test(cpp)) {
    issues.push({
      rule_id: "TC-SEM-001",
      severity: "error",
      message: "Level condition is not implemented (expected GetLevel check).",
      file: null,
      line: null,
      code_context: null,
      suggestion: "Guard the behavior with a level check.",
      auto_repairable: true,
    });
  }
  // 需求中的施法动作是否实现
  if (req.actions.some((a) => a.type === "cast_spell") && !/CastSpell/.test(cpp)) {
    issues.push({
      rule_id: "TC-SEM-001",
      severity: "error",
      message: "Cast spell action is not implemented (expected CastSpell call).",
      file: null,
      line: null,
      code_context: null,
      suggestion: "Call player->CastSpell with the configured spell ID.",
      auto_repairable: true,
    });
  }
  return issues;
}

/** 检索知识（供 pipeline 使用并打包为 context） */
export function retrieveKnowledge(req: Requirement, limit = 8): RetrievalResult[] {
  return searchKnowledge({
    q: `${req.raw_requirement} ${req.triggers.map((t) => t.type).join(" ")}`,
    trinitycore_version: req.trinitycore_version,
    script_type: req.script_type.type,
    limit,
  });
}

export function contextKnowledge(results: RetrievalResult[]): KnowledgeChunk[] {
  return results.filter((r) => r.relevance === "high" || r.relevance === "medium").map((r) => r.chunk);
}

// ---------------------------------------------------------------------------
// LLM 输出结构兜底（ensure*）— 任意阶段 LLM 返回残缺 JSON 时降级为确定性生成
// ---------------------------------------------------------------------------

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === "object";
}

export function ensurePlan(v: unknown, req: Requirement): ImplementationPlan {
  if (isRecord(v)) {
    const reg = isRecord(v.registration);
    // files/dependencies 必须规范为字符串数组（LLM 可能返回 {path}/{name} 对象数组）
    const toStrArray = (arr: unknown, pick: (o: Record<string, unknown>) => unknown) =>
      Array.isArray(arr)
        ? arr.map((item) => (typeof item === "string" ? item : isRecord(item) ? String(pick(item) ?? "") : String(item))).filter((s) => s.length > 0)
        : [];
    const files = toStrArray(v.files, (o) => o.path);
    const dependencies = toStrArray(v.dependencies, (o) => o.name);
    const database_changes = toStrArray(v.database_changes, (o) => o.description);
    const risks = toStrArray(v.risks, (o) => o.description);

    if (files.length > 0 && reg && typeof (v.registration as Record<string, unknown>).script_name === "string") {
      return {
        script_type: typeof v.script_type === "string" ? v.script_type : req.script_type.type,
        architecture: isRecord(v.architecture)
          ? Object.fromEntries(
              Object.entries(v.architecture).filter(([, val]) => typeof val === "string" || typeof val === "boolean"),
            ) as Record<string, string | boolean>
          : {},
        files,
        dependencies,
        database_changes,
        registration: v.registration as ImplementationPlan["registration"],
        risks,
      };
    }
  }
  return buildPlan(req);
}

export function ensureCpp(v: unknown, req: Requirement): CppOutputContract {
  if (isRecord(v) && Array.isArray(v.files)) {
    const files = v.files as Array<Record<string, unknown>>;
    if (files.length > 0 && typeof files[0]?.content === "string" && typeof files[0]?.path === "string") {
      return { files: files as CppOutputContract["files"] };
    }
  }
  return generateCpp(req);
}

export function ensureRegistration(v: unknown, req: Requirement): RegistrationOutputContract {
  if (isRecord(v) && typeof v.content === "string" && typeof v.function === "string") {
    return v as unknown as RegistrationOutputContract;
  }
  return generateRegistration(req);
}

export function ensureSql(v: unknown, req: Requirement): SqlOutputContract {
  if (isRecord(v) && Array.isArray(v.statements)) {
    const statements = v.statements as Array<Record<string, unknown>>;
    if (statements.length > 0 && statements.every((s) => typeof s.content === "string")) {
      return v as unknown as SqlOutputContract;
    }
  }
  return generateSql(req);
}

export function ensureTests(v: unknown, req: Requirement): TestOutputContract {
  const CATEGORIES = ["functional", "boundary", "regression", "database", "deployment"] as const;
  const t = v as Record<string, unknown> | null;
  if (t && CATEGORIES.every((k) => Array.isArray(t[k]))) {
    const out: TestOutputContract = { functional: [], boundary: [], regression: [], database: [], deployment: [] };
    for (const k of CATEGORIES) {
      // 项规范为字符串（LLM 可能返回 {description}/{id} 对象或多余 key）
      out[k] = (t[k] as unknown[])
        .map((item) => (typeof item === "string" ? item : isRecord(item) ? String(item.description ?? item.text ?? JSON.stringify(item)) : String(item)))
        .filter((s) => s.length > 0);
    }
    return out;
  }
  return generateTests(req);
}
