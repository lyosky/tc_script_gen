/**
 * Requirement Schema — 用户需求 → 结构化意图
 * 依据：TC ScriptGen MVP v1 的核心数据契约.md §2
 */

export const SCHEMA_VERSION = "1.0";

export type EntityType =
  | "npc" | "player" | "spell" | "item" | "quest" | "gameobject"
  | "area" | "map" | "faction" | "aura" | "unknown";

export type ValueStatus = "provided" | "inferred" | "verified" | "missing";

export interface Entity {
  entity_type: EntityType;
  name: string;
  value: string | number | null;
  value_status: ValueStatus;
  description?: string;
}

export type TriggerType =
  | "gossip" | "spell_cast" | "aura_apply" | "quest_accept" | "quest_complete"
  | "item_use" | "gameobject_use" | "player_login" | "player_level_change"
  | "combat" | "death" | "timer" | "command" | "unknown";

export interface Trigger {
  type: TriggerType;
  description: string;
}

export type ConditionOperator = "AND" | "OR" | "NOT" | "UNKNOWN";

export interface Condition {
  description: string;
  operator: ConditionOperator;
  value?: string | number | boolean | null;
}

export type ActionType =
  | "cast_spell" | "give_item" | "remove_item" | "give_quest" | "complete_quest"
  | "teleport" | "modify_money" | "modify_reputation" | "send_message"
  | "open_gossip" | "close_gossip" | "modify_aura" | "save_state"
  | "load_state" | "custom" | "unknown";

export interface Action {
  type: ActionType;
  description: string;
  target?: string;
  parameters?: Record<string, unknown>;
}

export type Persistence = "none" | "memory" | "session" | "player" | "database" | "unknown";

export interface State {
  name: string;
  description: string;
  persistence: Persistence;
}

export type DatabaseKind = "world" | "characters" | "auth" | "hotfix" | "unknown";
export type DbOperation = "INSERT" | "UPDATE" | "DELETE" | "SELECT" | "CREATE" | "NONE" | "UNKNOWN";

export interface DatabaseChange {
  database: DatabaseKind;
  operation: DbOperation;
  table?: string;
  description: string;
  required?: boolean;
}

export type ConstraintSeverity = "hard" | "soft";

export interface Constraint {
  description: string;
  severity: ConstraintSeverity;
}

export type MissingSeverity = "blocking" | "warning";

export interface MissingInformation {
  field: string;
  reason: string;
  severity: MissingSeverity;
}

export type AssumptionRisk = "low" | "medium" | "high";

export interface Assumption {
  description: string;
  risk: AssumptionRisk;
}

export const SCRIPT_TYPES = [
  "CreatureScript", "CreatureAI", "GameObjectScript", "PlayerScript",
  "SpellScript", "AuraScript", "QuestScript", "ItemScript", "WorldScript",
  "CommandScript", "AreaTriggerScript", "SceneScript", "TransportScript",
  "Unknown"
] as const;

export type ScriptTypeName = (typeof SCRIPT_TYPES)[number];
export type ScriptTypeSource = "user" | "inferred" | "verified";

export interface ScriptType {
  type: ScriptTypeName;
  confidence: number;
  source: ScriptTypeSource;
}

export interface Intent {
  summary: string;
  goal: string;
}

/** 与 JSON Schema 完全对齐的 Requirement（contract v1.0） */
export interface Requirement {
  schema_version: "1.0";
  requirement_id: string;
  raw_requirement: string;
  trinitycore_version: string;
  intent: Intent;
  script_type: ScriptType;
  entities: Entity[];
  triggers: Trigger[];
  conditions: Condition[];
  actions: Action[];
  state: State[];
  database_changes: DatabaseChange[];
  constraints: Constraint[];
  missing_information: MissingInformation[];
  assumptions: Assumption[];
  confidence: number;
}
