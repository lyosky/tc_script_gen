/** 前端类型 — 与后端 API 响应对齐（openapi.yaml + 核心数据契约） */

export type GenerationStatus =
  | "PENDING" | "ANALYZING" | "WAITING_CONFIRMATION" | "RETRIEVING" | "PLANNING"
  | "GENERATING" | "VALIDATING" | "REPAIRING" | "TEST_GENERATING"
  | "COMPLETED" | "WARNING" | "NEEDS_REVIEW" | "FAILED";

export interface Generation {
  id: string;
  project_id: string | null;
  requirement: string;
  trinitycore_version: string;
  script_type: string | null;
  status: GenerationStatus;
  progress: number;
  current_step: string;
  created_at: string;
  updated_at: string;
}

export interface Entity {
  entity_type: string;
  name: string;
  value: string | number | null;
  value_status: "provided" | "inferred" | "verified" | "missing";
  description?: string;
}

export interface StructuredRequirement {
  script_type: string;
  confidence: number;
  entities: Record<string, Entity[]>;
  conditions: Array<{ description: string; operator: string; value?: unknown }>;
  actions: Array<{ type: string; description: string; target?: string; parameters?: Record<string, unknown> }>;
  constraints: Array<{ description: string; severity: string }>;
  missing_information: Array<{ field: string; reason: string; required: boolean }>;
  state?: Array<{ name: string; description: string; persistence: string }>;
  database_changes?: Array<{ database: string; operation: string; table?: string; description: string }>;
}

export interface GenerationOutput {
  id: string;
  generation_id: string;
  output_type: "CPP" | "REGISTRATION" | "SQL" | "TEST" | "DOCUMENTATION";
  file_path: string | null;
  language: string | null;
  content: string;
  version: number;
}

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

export interface ValidationResult {
  validation_id: string;
  generation_id: string;
  status: "PASS" | "WARNING" | "ERROR" | "INCOMPLETE";
  summary: { total: number; passed: number; warnings: number; errors: number; critical: number };
  issues: ValidationIssue[];
}

export interface TestCase {
  id: string;
  category: string;
  description: string;
  expected_result: string;
}

export interface GenerationResult {
  generation: Generation;
  summary: string;
  requirements: StructuredRequirement | null;
  implementation: {
    script_type: string;
    architecture: Record<string, unknown>;
    files: string[];
    dependencies: string[];
    database_changes: string[];
    risks: string[];
  } | null;
  files: GenerationOutput[];
  validation: ValidationResult | null;
  tests: TestCase[];
  risks: string[];
}

export type SseEventName =
  | "generation.started" | "requirement.parsed" | "knowledge.searching"
  | "planning.completed" | "code.generated" | "validation.completed"
  | "test.generated" | "generation.completed" | "generation.failed"
  | "requirement.confirmation_required";

export interface SseEvent {
  event: SseEventName;
  data: Record<string, unknown>;
}

export interface RecentGeneration {
  id: string;
  requirement: string;
  trinitycore_version: string;
  status: GenerationStatus;
  created_at: string;
}
