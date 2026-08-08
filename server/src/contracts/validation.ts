/**
 * Validation Rule / Result Schema
 * 依据：TC ScriptGen MVP v1 的核心数据契约.md §9-§11
 */

export type RuleCategory =
  | "syntax" | "api" | "script" | "registration" | "database"
  | "semantic" | "security" | "compatibility";

export type RuleSeverity = "info" | "warning" | "error" | "critical";

export type RuleScope =
  | "cpp" | "header" | "registration" | "sql" | "requirement"
  | "output" | "cross_file" | "semantic";

export type ImplementationType =
  | "regex" | "ast" | "symbol_lookup" | "schema_lookup"
  | "sql_parser" | "llm" | "custom";

export interface RuleImplementation {
  type: ImplementationType;
  config?: Record<string, unknown>;
}

export type VersionBehavior = "allow" | "deny" | "override";

export interface VersionConstraint {
  version: string;
  behavior: VersionBehavior;
}

/** Validation Rule（contract v1.0） */
export interface ValidationRule {
  schema_version: "1.0";
  rule_id: string;
  name: string;
  category: RuleCategory;
  severity: RuleSeverity;
  scope: RuleScope;
  description: string;
  implementation: RuleImplementation;
  version_constraints: VersionConstraint[];
  enabled: boolean;
  auto_repair?: boolean;
  repair_strategy?: string | null;
}

export type ValidationStatus = "PASS" | "WARNING" | "ERROR" | "INCOMPLETE";

export interface ValidationIssue {
  rule_id: string;
  severity: "error" | "warning" | "info";
  message: string;
  file: string | null;
  line: number | null;
  column?: number | null;
  code_context?: string | null;
  suggestion?: string | null;
  auto_repairable: boolean;
}

export interface ValidationSummary {
  total: number;
  passed: number;
  warnings: number;
  errors: number;
  critical: number;
}

/** Validation Result（contract v1.0） */
export interface ValidationResult {
  validation_id: string;
  generation_id: string;
  status: ValidationStatus;
  summary: ValidationSummary;
  issues: ValidationIssue[];
}
