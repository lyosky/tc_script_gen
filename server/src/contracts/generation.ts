/**
 * Generation / Project 实体 + SSE 事件契约
 * 依据：openapi.yaml + AI Pipeline 状态机.md §17
 */

export type GenerationStatus =
  | "PENDING"
  | "ANALYZING"
  | "WAITING_CONFIRMATION"
  | "RETRIEVING"
  | "PLANNING"
  | "GENERATING"
  | "VALIDATING"
  | "REPAIRING"
  | "TEST_GENERATING"
  | "COMPLETED"
  | "WARNING"
  | "NEEDS_REVIEW"
  | "FAILED";

/** Pipeline 各阶段（用于进度条） */
export const PIPELINE_STEPS = [
  "ANALYZING",
  "RETRIEVING",
  "PLANNING",
  "GENERATING",
  "VALIDATING",
  "TEST_GENERATING",
] as const;

export const STEP_PROGRESS: Record<(typeof PIPELINE_STEPS)[number], number> = {
  ANALYZING: 15,
  RETRIEVING: 30,
  PLANNING: 45,
  GENERATING: 65,
  VALIDATING: 85,
  TEST_GENERATING: 95,
};

export interface Project {
  id: string;
  name: string;
  trinitycore_version: string;
  repository_url: string | null;
  created_at: string;
  updated_at: string;
}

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

/** SSE 事件名（状态机.md §17） */
export type GenerationEventName =
  | "generation.started"
  | "requirement.parsed"
  | "knowledge.searching"
  | "planning.completed"
  | "code.generated"
  | "validation.completed"
  | "test.generated"
  | "generation.completed"
  | "generation.failed"
  | "requirement.confirmation_required";

export interface GenerationEvent {
  event: GenerationEventName;
  data: Record<string, unknown>;
}
