/**
 * 校验引擎 — 执行规则并组装 ValidationResult
 * 依据：核心数据契约.md §11 + 状态机.md §10
 */
import type { GenerationOutput } from "../contracts/output.js";
import type { ValidationIssue, ValidationResult, ValidationStatus } from "../contracts/validation.js";
import { VALIDATION_RULES } from "./rules.js";
import {
  checkApi001, checkApi002, checkCpp001, checkCpp002,
  checkDb001, checkDb002, checkDb003, checkScript001, checkScript003,
  type ValidationContext,
} from "./checks.js";

export interface ValidateInput {
  outputs: GenerationOutput[];
  trinitycore_version: string;
}

function getOutput(outputs: GenerationOutput[], type: GenerationOutput["output_type"]): string {
  const o = outputs.find((x) => x.output_type === type);
  return o?.content ?? "";
}

const CHECKERS: Record<string, (ctx: ValidationContext) => ValidationIssue[]> = {
  "TC-CPP-001": checkCpp001,
  "TC-CPP-002": checkCpp002,
  "TC-SCRIPT-001": checkScript001,
  "TC-SCRIPT-003": checkScript003,
  "TC-API-001": checkApi001,
  "TC-API-002": checkApi002,
  "TC-DB-001": checkDb001,
  "TC-DB-002": checkDb002,
  "TC-DB-003": checkDb003,
};

export function validateGeneration(input: ValidateInput): ValidationResult {
  const ctx: ValidationContext = {
    cpp: getOutput(input.outputs, "CPP"),
    registration: getOutput(input.outputs, "REGISTRATION"),
    sql: getOutput(input.outputs, "SQL"),
    trinitycore_version: input.trinitycore_version,
  };

  const issues: ValidationIssue[] = [];
  for (const rule of VALIDATION_RULES) {
    if (!rule.enabled) continue;
    const checker = CHECKERS[rule.rule_id];
    if (!checker) continue;
    try {
      const found = checker(ctx);
      for (const f of found) {
        issues.push({
          ...f,
          rule_id: rule.rule_id,
          severity: f.severity,
        });
      }
    } catch {
      // 单条规则失败不应中断整体校验
      issues.push({
        rule_id: rule.rule_id,
        severity: "warning",
        message: `Rule ${rule.rule_id} could not be executed.`,
        file: null,
        line: null,
        auto_repairable: false,
      });
    }
  }

  const summary = {
    total: issues.length,
    passed: issues.filter((i) => i.severity === "info").length,
    warnings: issues.filter((i) => i.severity === "warning").length,
    errors: issues.filter((i) => i.severity === "error").length,
    critical: 0,
  };

  let status: ValidationStatus;
  if (summary.errors > 0) status = "ERROR";
  else if (summary.warnings > 0) status = "WARNING";
  else status = "PASS";

  return {
    validation_id: `val-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    generation_id: input.outputs[0]?.generation_id ?? "unknown",
    status,
    summary,
    issues,
  };
}

export { VALIDATION_RULES };
