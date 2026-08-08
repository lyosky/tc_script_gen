/**
 * 校验检查实现 — 规则执行细节（确定性校验，非 LLM）
 */
import type { ValidationIssue } from "../contracts/validation.js";
import { KNOWLEDGE_SYMBOL_INDEX } from "../knowledge/index.js";

export interface ValidationContext {
  cpp: string;
  registration: string;
  sql: string;
  trinitycore_version: string;
}

export interface LocatedIssue extends Omit<ValidationIssue, "rule_id"> {
  rule_id: string;
}

function findLine(content: string, needle: string, fromIndex = 0): number | null {
  const idx = content.indexOf(needle, fromIndex);
  if (idx < 0) return null;
  return content.slice(0, idx).split("\n").length;
}

/** 提取 `class X : public Y` 脚本类定义 */
export function extractScriptClasses(cpp: string): Array<{ name: string; base: string; line: number }> {
  const out: Array<{ name: string; base: string; line: number }> = [];
  const re = /class\s+(\w+)\s*:\s*public\s+(CreatureScript|CreatureAI|SpellScript|AuraScript|PlayerScript|QuestScript|GameObjectScript|ItemScript|WorldScript|CommandScript|AreaTriggerScript|ScriptedAI|UnitScript)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cpp)) !== null) {
    out.push({
      name: m[1],
      base: m[2],
      line: cpp.slice(0, m.index).split("\n").length,
    });
  }
  return out;
}

/** 提取构造函数中的脚本名，如 CreatureScript("npc_x") */
export function extractCtorScriptNames(cpp: string): Array<{ name: string; line: number }> {
  const out: Array<{ name: string; line: number }> = [];
  const re = /(?:CreatureScript|GameObjectScript|PlayerScript|QuestScript|ItemScript|WorldScript|CommandScript|AreaTriggerScript)\s*\(\s*"([\w-]+)"\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cpp)) !== null) {
    out.push({ name: m[1], line: cpp.slice(0, m.index).split("\n").length });
  }
  return out;
}

export function extractAddScFunctions(registration: string): string[] {
  const out: string[] = [];
  const re = /void\s+(AddSC_\w+)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(registration)) !== null) out.push(m[1]);
  return out;
}

export function extractSqlScriptNames(sql: string): Array<{ name: string; line: number }> {
  const out: Array<{ name: string; line: number }> = [];
  const re = /SET\s+ScriptName\s*=\s*'([\w-]+)'/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql)) !== null) {
    out.push({ name: m[1], line: sql.slice(0, m.index).split("\n").length });
  }
  return out;
}

const PLACEHOLDER_ENTRIES = /^(0|1|12345|TODO|PLACEHOLDER|\$\{[^}]*\}|<[^>]*>|NULL|null|''|"")\s*$/;

/** 从 SQL 提取 `WHERE entry = X`（兼容反引号包裹的列名，如 `` WHERE `entry` = 12345 ``） */
export function extractSqlEntry(sql: string): { value: string; line: number } | null {
  const re = /WHERE\s+`?[\w.]*entry[\w.]*`?\s*=\s*('[^']*'|"[^"]*"|\w+)\b/i;
  const m = re.exec(sql);
  if (!m) return null;
  return { value: m[1].replace(/^['"]|['"]$/g, ""), line: sql.slice(0, m.index).split("\n").length };
}

/** 括号平衡检查（忽略字符串与注释内的括号） */
export function braceBalanceOk(code: string): { ok: boolean; braceLine: number | null } {
  // 去掉字符串字面量与注释后统计
  const stripped = code
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/"(\\.|[^"\\])*"/g, '""')
    .replace(/'(\\.|[^'\\])*'/g, "''");
  let depth = 0;
  let braceLine: number | null = null;
  let line = 1;
  for (const ch of stripped) {
    if (ch === "\n") line += 1;
    if (ch === "{") {
      depth += 1;
      braceLine = line;
    } else if (ch === "}") {
      depth -= 1;
      if (depth < 0) return { ok: false, braceLine: line };
    }
  }
  return { ok: depth === 0, braceLine: depth !== 0 ? braceLine : null };
}

/** 已知但仅存在于其他版本的 API（版本差异示例集） */
const VERSION_SENSITIVE_APIS: Record<string, string> = {
  "JustEngagedWith": "replaced by JustEngagedWith in master; use JustEngagedWith/JustReachedHome in 3.3.5",
  "JustDied": "verify signature in 3.3.5 (JustDied(Unit* killer))",
  "OnSpellClick": "verify signature in 3.3.5",
};

export function checkCpp001(ctx: ValidationContext): LocatedIssue[] {
  const issues: LocatedIssue[] = [];
  if (!ctx.cpp.trim()) {
    issues.push({
      rule_id: "TC-CPP-001",
      severity: "error",
      message: "C++ output is empty.",
      file: "cpp",
      line: null,
      auto_repairable: false,
    });
    return issues;
  }
  const { ok, braceLine } = braceBalanceOk(ctx.cpp);
  if (!ok) {
    issues.push({
      rule_id: "TC-CPP-001",
      severity: "error",
      message: "Unbalanced braces `{`/`}` in C++ code.",
      file: null,
      line: braceLine,
      suggestion: "Check that every opened brace is closed.",
      auto_repairable: false,
    });
  }
  if (!/class\s+\w+\s*:\s*public\s+\w+Script\b/.test(ctx.cpp) && !/class\s+\w+\s*:\s*public\s+ScriptedAI\b/.test(ctx.cpp)) {
    issues.push({
      rule_id: "TC-CPP-001",
      severity: "error",
      message: "No script class definition found (expected `class X : public <ScriptType>`).",
      file: null,
      line: null,
      auto_repairable: false,
    });
  }
  return issues;
}

export function checkCpp002(ctx: ValidationContext): LocatedIssue[] {
  if (!/#include\s*[<"]ScriptMgr\.h[>"]/.test(ctx.cpp)) {
    return [
      {
        rule_id: "TC-CPP-002",
        severity: "error",
        message: "Missing required include: ScriptMgr.h.",
        file: null,
        line: 1,
        suggestion: '#include "ScriptMgr.h"',
        auto_repairable: true,
      },
    ];
  }
  return [];
}

/** 提取代码中出现的 `->Method(` / `X::Method` 调用 */
export function extractApiCalls(cpp: string): Array<{ name: string; line: number; kind: "method" | "qualified" }> {
  const out: Array<{ name: string; line: number; kind: "method" | "qualified" }> = [];
  const stripped = cpp.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");

  // 限定名调用：TC 命名空间类（Creature/Player/Unit/GameObject/Quest 等）下的未知成员 → 严格检查
  const qualifiedRe = /\b((?:Creature|Player|Unit|GameObject|Quest|Item|World|SpellInfo|Aura|Object)::\s*\w+)\s*\(/g;
  let qm: RegExpExecArray | null;
  while ((qm = qualifiedRe.exec(stripped)) !== null) {
    out.push({ name: qm[1].replace(/\s/g, ""), line: stripped.slice(0, qm.index).split("\n").length, kind: "qualified" });
  }

  // 方法调用：`->Foo(`（排除语言关键字）
  const re = /->\s*(\w+)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(stripped)) !== null) {
    const name = m[1];
    if (!/^(if|else|for|while|return|new|delete|switch|case|sizeof|const_cast|static_cast|dynamic_cast|reinterpret_cast)$/.test(name)) {
      out.push({ name, line: stripped.slice(0, m.index).split("\n").length, kind: "method" });
    }
  }
  return out;
}

export function checkApi001(ctx: ValidationContext): LocatedIssue[] {
  const issues: LocatedIssue[] = [];
  const calls = extractApiCalls(ctx.cpp);
  for (const call of calls) {
    if (KNOWLEDGE_SYMBOL_INDEX.has(call.name)) continue;
    if (call.kind === "qualified") {
      // 限定名未知 → error（明确引用了一个不在已验证索引中的 API）
      issues.push({
        rule_id: "TC-API-001",
        severity: "error",
        message: `Unknown TrinityCore API: ${call.name}`,
        file: null,
        line: call.line,
        code_context: call.name,
        suggestion: `Verify API availability for TrinityCore ${ctx.trinitycore_version}.`,
        auto_repairable: false,
      });
    } else {
      // 方法调用未知 → warning（知识库为种子数据，覆盖不全，需人工确认而非阻断）
      issues.push({
        rule_id: "TC-API-001",
        severity: "warning",
        message: `API not found in verified knowledge index: ${call.name} — confirm it exists in TrinityCore ${ctx.trinitycore_version}.`,
        file: null,
        line: call.line,
        code_context: `->${call.name}(`,
        suggestion: `Check the ${call.name} signature for TrinityCore ${ctx.trinitycore_version}.`,
        auto_repairable: false,
      });
    }
  }
  return issues;
}

export function checkApi002(ctx: ValidationContext): LocatedIssue[] {
  const issues: LocatedIssue[] = [];
  for (const [name, note] of Object.entries(VERSION_SENSITIVE_APIS)) {
    const idx = ctx.cpp.indexOf(`->${name}(`);
    if (idx >= 0) {
      issues.push({
        rule_id: "TC-API-002",
        severity: "warning",
        message: `Potential version mismatch for ${name}: ${note}`,
        file: null,
        line: ctx.cpp.slice(0, idx).split("\n").length,
        suggestion: `Confirm the ${name} signature for TrinityCore ${ctx.trinitycore_version}.`,
        auto_repairable: false,
      });
    }
  }
  return issues;
}

export function checkScript001(ctx: ValidationContext): LocatedIssue[] {
  const issues: LocatedIssue[] = [];
  const classes = extractScriptClasses(ctx.cpp);
  for (const cls of classes) {
    const re = new RegExp(`new\\s+${cls.name}\\s*\\(\\)\\s*;`);
    if (!re.test(ctx.registration)) {
      issues.push({
        rule_id: "TC-SCRIPT-001",
        severity: "error",
        message: `Script class ${cls.name} is not registered (missing \`new ${cls.name}();\`).`,
        file: null,
        line: cls.line,
        suggestion: `Add new ${cls.name}(); inside the AddSC_<name>() function.`,
        auto_repairable: true,
      });
    }
  }
  return issues;
}

export function checkScript003(ctx: ValidationContext): LocatedIssue[] {
  if (extractAddScFunctions(ctx.registration).length === 0) {
    return [
      {
        rule_id: "TC-SCRIPT-003",
        severity: "error",
        message: "No AddSC_<name>() registration function found.",
        file: null,
        line: null,
        suggestion: "Generate `void AddSC_<name>() { new <ClassName>(); }`.",
        auto_repairable: true,
      },
    ];
  }
  return [];
}

export function checkDb001(ctx: ValidationContext): LocatedIssue[] {
  const issues: LocatedIssue[] = [];
  const ctorNames = extractCtorScriptNames(ctx.cpp);
  const sqlNames = extractSqlScriptNames(ctx.sql);
  if (sqlNames.length === 0) return issues; // 无 SQL 不检查

  if (ctorNames.length === 0) {
    issues.push({
      rule_id: "TC-DB-001",
      severity: "warning",
      message: "SQL ScriptName binding exists but no script name found in C++ constructor.",
      file: "sql",
      line: sqlNames[0].line,
      suggestion: "Ensure the C++ script constructor name matches the SQL ScriptName.",
      auto_repairable: false,
    });
    return issues;
  }
  for (const sql of sqlNames) {
    if (!ctorNames.some((c) => c.name === sql.name)) {
      issues.push({
        rule_id: "TC-DB-001",
        severity: "error",
        message: `ScriptName mismatch: SQL uses '${sql.name}' but C++ constructor uses '${ctorNames.map((c) => c.name).join(", ")}'.`,
        file: "sql",
        line: sql.line,
        suggestion: `Unify ScriptName to '${ctorNames[0].name}'.`,
        auto_repairable: true,
      });
    }
  }
  return issues;
}

export function checkDb002(ctx: ValidationContext): LocatedIssue[] {
  if (!ctx.sql.trim()) return [];
  const entry = extractSqlEntry(ctx.sql);
  if (!entry) {
    return [
      {
        rule_id: "TC-DB-002",
        severity: "warning",
        message: "SQL statement has no `WHERE <...>entry = <value>` clause; the target entry cannot be confirmed.",
        file: "sql",
        line: 1,
        suggestion: "Add a WHERE entry clause with the concrete NPC/GO entry.",
        auto_repairable: false,
      },
    ];
  }
  if (PLACEHOLDER_ENTRIES.test(entry.value)) {
    return [
      {
        rule_id: "TC-DB-002",
        severity: "warning",
        message: `SQL uses placeholder entry '${entry.value}'.`,
        file: "sql",
        line: entry.line,
        suggestion: "Replace with the concrete creature_template/gameobject_template entry.",
        auto_repairable: false,
      },
    ];
  }
  return [];
}

const SUPPORTED_TABLES = new Set([
  "creature_template", "gameobject_template", "creature", "gameobject",
  "spell", "quest_template", "creature_template_addon", "gameobject_template_addon",
  "item_template", "character_daily_rewards",
]);

export function checkDb003(ctx: ValidationContext): LocatedIssue[] {
  if (!ctx.sql.trim()) return [];
  const issues: LocatedIssue[] = [];
  const stmtRe = /^\s*(UPDATE|INSERT\s+INTO|DELETE\s+FROM|CREATE\s+TABLE|SELECT)/im;
  if (!stmtRe.test(ctx.sql)) {
    issues.push({
      rule_id: "TC-DB-003",
      severity: "warning",
      message: "SQL does not start with a supported statement (UPDATE / INSERT / DELETE / CREATE / SELECT).",
      file: "sql",
      line: 1,
      auto_repairable: false,
    });
  }
  const tableRe = /\b(?:UPDATE|INTO|FROM|TABLE)\s+([a-z_]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = tableRe.exec(ctx.sql)) !== null) {
    if (!SUPPORTED_TABLES.has(m[1].toLowerCase())) {
      issues.push({
        rule_id: "TC-DB-003",
        severity: "warning",
        message: `Unsupported or unrecognized table '${m[1]}'.`,
        file: "sql",
        line: ctx.sql.slice(0, m.index).split("\n").length,
        auto_repairable: false,
      });
    }
  }
  return issues;
}
