/**
 * AI Pipeline 状态机引擎
 * 依据：AI Pipeline 状态机.md §1-§18 + 技术拆解 E1/E3
 * 状态流：
 *   CREATED → ANALYZING → (WAITING_CONFIRMATION ⇄) → RETRIEVING → PLANNING
 *   → GENERATING → VALIDATING ⇄ REPAIRING(≤2) → TEST_GENERATING → COMPLETED/WARNING/NEEDS_REVIEW/FAILED
 */
import type { GenerationEvent, GenerationEventName, GenerationStatus } from "../contracts/generation.js";
import type { Requirement } from "../contracts/requirement.js";
import type { ImplementationPlan, GenerationOutput, TestOutputContract, CppOutputContract, RegistrationOutputContract, SqlOutputContract } from "../contracts/output.js";
import type { ValidationResult, ValidationIssue } from "../contracts/validation.js";
import { STEP_PROGRESS } from "../contracts/generation.js";
import { store, type GenerationRecord, type StepLog } from "../storage/store.js";
import { getAdapter } from "../llm/index.js";
import { validateGeneration } from "../validation/index.js";
import { retrieveKnowledge, contextKnowledge, semanticReview, ensureRequirement, ensurePlan, ensureCpp, ensureRegistration, ensureSql, ensureTests } from "./generators.js";

export const MAX_REPAIR_ATTEMPTS = 2;

export interface CreateGenerationInput {
  requirement: string;
  trinitycore_version: string;
  script_type?: string;
  project_id?: string | null;
  options?: {
    generate_cpp?: boolean;
    generate_registration?: boolean;
    generate_sql?: boolean;
    generate_tests?: boolean;
    /** 允许使用占位符继续（跳过 WAITING_CONFIRMATION） */
    allow_placeholders?: boolean;
  };
}

export interface ConfirmInput {
  confirmed: boolean;
  overrides?: Record<string, unknown>;
  allow_placeholders?: boolean;
}

export interface RegenerateInput {
  scope: "all" | "cpp" | "registration" | "sql" | "test";
  instruction?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function nowIso(): string {
  return new Date().toISOString();
}

export class GenerationEngine {
  private subscribers = new Map<string, Set<(e: GenerationEvent) => void>>();

  /** 订阅某 generation 的实时事件；返回退订函数 */
  subscribe(id: string, cb: (e: GenerationEvent) => void): () => void {
    let set = this.subscribers.get(id);
    if (!set) {
      set = new Set();
      this.subscribers.set(id, set);
    }
    set.add(cb);
    return () => set.delete(cb);
  }

  private emit(id: string, event: GenerationEventName, data: Record<string, unknown>): void {
    const ev: GenerationEvent = { event, data };
    const set = this.subscribers.get(id);
    if (set) for (const cb of set) cb(ev);

    const record = store.getGeneration(id);
    if (record) {
      record.events.push(ev);
      // 只保留最近 500 条事件
      if (record.events.length > 500) record.events = record.events.slice(-500);
      store.saveGeneration(record);
    }
  }

  private logStep(record: GenerationRecord, step: string, latency_ms: number, status: "ok" | "error", error?: string): void {
    const log: StepLog = {
      generation_id: record.generation.id,
      step,
      model: getAdapter().provider.name,
      prompt_version: "1.0",
      latency_ms,
      status,
      error,
      created_at: nowIso(),
    };
    record.steps.push(log);
    if (record.steps.length > 200) record.steps = record.steps.slice(-200);
  }

  private update(record: GenerationRecord, patch: Partial<GenerationRecord["generation"]>): void {
    record.generation = { ...record.generation, ...patch, updated_at: nowIso() };
    store.saveGeneration(record);
  }

  // -------------------------------------------------------------------------
  // 创建
  // -------------------------------------------------------------------------

  async create(input: CreateGenerationInput): Promise<GenerationRecord> {
    const now = nowIso();
    const id = crypto.randomUUID();
    const record: GenerationRecord = {
      generation: {
        id,
        project_id: input.project_id ?? null,
        requirement: input.requirement,
        trinitycore_version: input.trinitycore_version,
        script_type: null,
        status: "PENDING",
        progress: 5,
        current_step: "CREATED",
        created_at: now,
        updated_at: now,
      },
      requirement: null,
      plan: null,
      outputs: [],
      validation: null,
      tests: null,
      risks: [],
      events: [],
      steps: [],
      repair_count: 0,
      waiting_confirmation: false,
      created_at: now,
      updated_at: now,
    };
    store.saveGeneration(record);

    // 异步执行（不阻塞 202 返回）
    void this.run(id, input);
    return record;
  }

  // -------------------------------------------------------------------------
  // 主状态机
  // -------------------------------------------------------------------------

  private async run(id: string, input: CreateGenerationInput): Promise<void> {
    const record = store.getGeneration(id);
    if (!record) return;
    const adapter = getAdapter();

    try {
      this.emit(id, "generation.started", { generation_id: id });
      this.update(record, { status: "ANALYZING", current_step: "ANALYZING", progress: STEP_PROGRESS.ANALYZING });
      await sleep(180);

      // ---- ANALYZING: Requirement Parser ----
      const t0 = Date.now();
      const parsed = await adapter.provider.completeJson<unknown>(
        {
          requirement: null,
          knowledge: [],
          output_contract: {
            schema_hint: "requirement",
            // 给 LLM 明确的输出结构说明，降低返回残缺 JSON 的概率
            required_fields:
              "schema_version=\"1.0\", requirement_id(uuid), raw_requirement, trinitycore_version, " +
              "intent{summary,goal}, script_type{type(one of CreatureScript|CreatureAI|GameObjectScript|PlayerScript|SpellScript|AuraScript|QuestScript|ItemScript|WorldScript|CommandScript|AreaTriggerScript|SceneScript|TransportScript|Unknown),confidence,source}, " +
              "entities[{entity_type,name,value,value_status,description?}], triggers[{type,description}], " +
              "conditions[{description,operator,value?}], actions[{type,description,target?,parameters?}], " +
              "state[{name,description,persistence}], database_changes[{database,operation,table?,description,required?}], " +
              "constraints[{description,severity}], missing_information[{field,reason,severity}], assumptions[{description,risk}], confidence(0-1)",
          },
          validation_constraints: [],
          extra: { rawRequirement: input.requirement, version: input.trinitycore_version, scriptType: input.script_type ?? "auto" },
        },
        "requirement",
      );
      // LLM 输出结构校验，无效则降级为确定性解析，保证 pipeline 继续
      const requirement = ensureRequirement(parsed, input.requirement, input.trinitycore_version, input.script_type ?? "auto");
      this.logStep(record, "ANALYZING", Date.now() - t0, "ok");
      record.requirement = requirement;
      record.generation.script_type = requirement.script_type.type;
      this.update(record, { status: "ANALYZING" });
      this.emit(id, "requirement.parsed", {
        confidence: requirement.confidence,
        script_type: requirement.script_type.type,
        missing: requirement.missing_information.filter((m) => m.severity === "blocking").length,
      });
      await sleep(180);

      // ---- WAITING_CONFIRMATION ----
      const blockingMissing = requirement.missing_information.filter((m) => m.severity === "blocking");
      if (blockingMissing.length > 0 && !input.options?.allow_placeholders) {
        record.waiting_confirmation = true;
        this.update(record, {
          status: "WAITING_CONFIRMATION",
          current_step: "WAITING_CONFIRMATION",
          progress: 20,
        });
        this.emit(id, "requirement.confirmation_required", {
          missing_information: blockingMissing.map((m) => ({ field: m.field, reason: m.reason })),
        });
        return;
      }
      await this.continueAfterConfirm(id, record);

    } catch (err) {
      this.logStep(record, "RUN", 0, "error", String(err));
      this.update(record, { status: "FAILED", current_step: "FAILED", progress: 100 });
      this.emit(id, "generation.failed", { error: String(err) });
    }
  }

  /** 确认后从 RETRIEVING 继续 */
  private async continueAfterConfirm(id: string, record: GenerationRecord): Promise<void> {
    const adapter = getAdapter();
    const requirement = record.requirement!;
    record.waiting_confirmation = false;

    // ---- RETRIEVING: Knowledge RAG ----
    this.update(record, { status: "RETRIEVING", current_step: "RETRIEVING", progress: STEP_PROGRESS.RETRIEVING });
    const t1 = Date.now();
    const queryText = `${requirement.raw_requirement} ${requirement.triggers.map((t) => t.type).join(" ")}`;
    this.emit(id, "knowledge.searching", { query: queryText });
    const results = retrieveKnowledge(requirement, 8);
    const knowledge = contextKnowledge(results);
    this.logStep(record, "RETRIEVING", Date.now() - t1, "ok");
    await sleep(180);

    // ---- PLANNING ----
    this.update(record, { status: "PLANNING", current_step: "PLANNING", progress: STEP_PROGRESS.PLANNING });
    const t2 = Date.now();
    const planRaw = await adapter.provider.completeJson<unknown>(
      {
        requirement,
        knowledge,
        output_contract: {
          schema_hint: "plan",
          required_fields: "script_type, architecture{}, files[], dependencies[], database_changes[], registration{script_name,registration_function}, risks[]",
        },
        validation_constraints: [],
      },
      "plan",
    );
    const plan = ensurePlan(planRaw, requirement);
    record.plan = plan;
    this.logStep(record, "PLANNING", Date.now() - t2, "ok");
    this.emit(id, "planning.completed", { files: plan.files });
    await sleep(180);

    // ---- GENERATING ----
    this.update(record, { status: "GENERATING", current_step: "GENERATING", progress: STEP_PROGRESS.GENERATING });
    {
      const t3 = Date.now();
      const cppRaw = await adapter.provider.completeJson<unknown>(
        { requirement, knowledge, output_contract: { schema_hint: "cpp", required_fields: "files[{path,language,content}]" }, validation_constraints: [] },
        "cpp",
      );
      const regRaw = await adapter.provider.completeJson<unknown>(
        { requirement, knowledge, output_contract: { schema_hint: "registration", required_fields: "function, content" }, validation_constraints: [] },
        "registration",
      );
      const sqlRaw = await adapter.provider.completeJson<unknown>(
        { requirement, knowledge, output_contract: { schema_hint: "sql", required_fields: "database, statements[{content,requires_confirmation}]" }, validation_constraints: [] },
        "sql",
      );
      this.logStep(record, "GENERATING", Date.now() - t3, "ok");

      const cpp = ensureCpp(cppRaw, requirement);
      const reg = ensureRegistration(regRaw, requirement);
      const sql = ensureSql(sqlRaw, requirement);

      record.outputs = [
        ...cpp.files.map((f) => ({
          id: crypto.randomUUID(),
          generation_id: id,
          output_type: "CPP" as const,
          file_path: f.path,
          language: f.language,
          content: f.content,
          version: 1,
        })),
        {
          id: crypto.randomUUID(),
          generation_id: id,
          output_type: "REGISTRATION" as const,
          file_path: `${plan.registration!.script_name}.cpp`,
          language: "cpp",
          content: reg.content,
          version: 1,
        },
        ...sql.statements.map((s) => ({
          id: crypto.randomUUID(),
          generation_id: id,
          output_type: "SQL" as const,
          file_path: `${plan.registration!.script_name}.sql`,
          language: "sql",
          content: s.content,
          version: 1,
        })),
      ];
      record.risks = [...plan.risks];
      this.emit(id, "code.generated", { files: record.outputs.length });
      await sleep(180);
    }

    // ---- VALIDATING（含 Repair Loop）----
    await this.runValidationLoop(id, record, adapter.provider.name);
    if (record.generation.status === "NEEDS_REVIEW" || record.generation.status === "FAILED") {
      this.emit(id, "generation.completed", { status: record.generation.status });
      return;
    }

    // ---- TEST_GENERATING ----
    this.update(record, { status: "TEST_GENERATING", current_step: "TEST_GENERATING", progress: STEP_PROGRESS.TEST_GENERATING });
    const t4 = Date.now();
    const testsRaw = await adapter.provider.completeJson<unknown>(
      {
        requirement,
        knowledge,
        output_contract: {
          schema_hint: "test",
          required_fields: "functional[], boundary[], regression[], database[], deployment[]",
        },
        validation_constraints: [],
      },
      "test",
    );
    const tests = ensureTests(testsRaw, requirement);
    record.tests = tests;
    this.logStep(record, "TEST_GENERATING", Date.now() - t4, "ok");
    this.emit(id, "test.generated", {
      count: tests.functional.length + tests.boundary.length + tests.regression.length + tests.database.length + tests.deployment.length,
    });
    await sleep(180);

    // ---- 终态 ----
    const finalStatus = this.resolveFinalStatus(record);
    this.update(record, { status: finalStatus, current_step: "DONE", progress: 100 });
    this.emit(id, "generation.completed", { status: finalStatus });
  }

  // -------------------------------------------------------------------------
  // 校验 + 修复循环（E3.6 Repair Loop）
  // -------------------------------------------------------------------------

  private async runValidationLoop(id: string, record: GenerationRecord, model: string): Promise<void> {
    this.update(record, { status: "VALIDATING", current_step: "VALIDATING", progress: STEP_PROGRESS.VALIDATING });
    await sleep(180);

    let result = this.runValidation(record);

    while (result.status === "ERROR" && record.repair_count < MAX_REPAIR_ATTEMPTS) {
      record.repair_count += 1;
      this.update(record, { status: "REPAIRING", current_step: "REPAIRING", progress: 88 });
      this.emit(id, "validation.completed", { status: "ERROR", repair: `attempt ${record.repair_count}/${MAX_REPAIR_ATTEMPTS}` });
      await sleep(220);

      this.applyAutoRepairs(record, result);
      this.update(record, { status: "VALIDATING", current_step: "VALIDATING", progress: STEP_PROGRESS.VALIDATING });
      result = this.runValidation(record);
    }

    record.validation = result;
    this.update(record, { status: "VALIDATING" });
    this.emit(id, "validation.completed", { status: result.status, errors: result.summary.errors, warnings: result.summary.warnings });
  }

  private runValidation(record: GenerationRecord): ValidationResult {
    const result = validateGeneration({
      outputs: record.outputs,
      trinitycore_version: record.generation.trinitycore_version,
    });

    // E3.5 Semantic Validation（Requirement vs Implementation）
    if (record.requirement) {
      const semantic = syncSemanticReview(record);
      for (const issue of semantic) {
        if (!result.issues.some((i) => i.rule_id === issue.rule_id && i.message === issue.message)) {
          result.issues.push(issue);
          if (issue.severity === "error") result.summary.errors += 1;
          else if (issue.severity === "warning") result.summary.warnings += 1;
          else result.summary.passed += 1;
        }
      }
      result.summary.total = result.issues.length;
      result.status = result.summary.errors > 0 ? "ERROR" : result.summary.warnings > 0 ? "WARNING" : "PASS";
    }
    return result;
  }

  /** 自动修复（仅 auto_repairable 的规则，最大限度减小改动） */
  private applyAutoRepairs(record: GenerationRecord, result: ValidationResult): void {
    for (const issue of result.issues) {
      if (!issue.auto_repairable) continue;

      if (issue.rule_id === "TC-CPP-002") {
        // 补 #include "ScriptMgr.h"
        const cpp = record.outputs.find((o) => o.output_type === "CPP");
        if (cpp && !/ScriptMgr\.h/.test(cpp.content)) {
          cpp.content = `#include "ScriptMgr.h"\n` + cpp.content;
          cpp.version += 1;
        }
      }
      if (issue.rule_id === "TC-DB-001") {
        // 统一 ScriptName：以 C++ 构造函数名为准
        const ctor = /(?:CreatureScript|GameObjectScript|QuestScript|PlayerScript|ItemScript|WorldScript|CommandScript)\s*\(\s*"([\w-]+)"\s*\)/.exec(cppContent(record));
        const sql = record.outputs.find((o) => o.output_type === "SQL");
        if (ctor && sql) {
          sql.content = sql.content.replace(/SET\s+ScriptName\s*=\s*'[\w-]+'/gi, `SET ScriptName = '${ctor[1]}'`);
          sql.version += 1;
        }
      }
    }
  }

  private resolveFinalStatus(record: GenerationRecord): GenerationStatus {
    const v = record.validation;
    if (!v) return "WARNING";
    if (v.status === "ERROR") return "NEEDS_REVIEW";
    if (record.generation.status === "NEEDS_REVIEW") return "NEEDS_REVIEW";
    const hasWarnings = v.status === "WARNING";
    const hasRisks = record.risks.length > 0;
    const hasSql = record.outputs.some((o) => o.output_type === "SQL");
    if (hasWarnings || hasRisks || hasSql) return "WARNING";
    return "COMPLETED";
  }

  // -------------------------------------------------------------------------
  // 确认 / 重新生成 / 重新校验
  // -------------------------------------------------------------------------

  async confirm(id: string, input: ConfirmInput): Promise<GenerationRecord | null> {
    const record = store.getGeneration(id);
    if (!record) return null;
    if (record.generation.status !== "WAITING_CONFIRMATION") return record;
    if (!input.confirmed) return record;

    // 应用 overrides 到 requirement.entities
    if (record.requirement && input.overrides) {
      const req = record.requirement;
      const fieldToEntity: Record<string, string> = {
        npc_entry: "npc",
        spell_id: "spell",
        quest_id: "quest",
        gameobject_entry: "gameobject",
        item_id: "item",
      };
      for (const [field, value] of Object.entries(input.overrides)) {
        const entityType = fieldToEntity[field];
        const entity = req.entities.find((e) => e.entity_type === entityType);
        if (entity && typeof value === "number") {
          entity.value = value;
          entity.value_status = "provided";
        }
        req.missing_information = req.missing_information.filter((m) => m.field !== field);
      }
      record.requirement = req;
    }

    // allow_placeholders 或 blocking 已清零 → 继续
    const blocking = record.requirement?.missing_information.filter((m) => m.severity === "blocking") ?? [];
    if (blocking.length > 0 && !input.allow_placeholders) return record;

    void this.continueAfterConfirm(id, record);
    return store.getGeneration(id);
  }

  async regenerate(id: string, input: RegenerateInput): Promise<GenerationRecord | null> {
    const record = store.getGeneration(id);
    if (!record) return null;
    if (!record.requirement || !record.plan) {
      // 需求尚未解析完成，无法重新生成
      return null;
    }
    const adapter = getAdapter();
    const requirement = record.requirement;
    const knowledge = contextKnowledge(retrieveKnowledge(requirement, 8));

    const bump = (type: GenerationOutput["output_type"], content: string, filePath: string | null, language: string | null) => {
      const existing = record.outputs.find((o) => o.output_type === type);
      if (existing) {
        existing.content = content;
        existing.version += 1;
        if (filePath) existing.file_path = filePath;
        if (language) existing.language = language;
      } else {
        record.outputs.push({
          id: crypto.randomUUID(),
          generation_id: id,
          output_type: type,
          file_path: filePath,
          language,
          content,
          version: 1,
        });
      }
    };

    const want = (scope: RegenerateInput["scope"], type: GenerationOutput["output_type"]) =>
      scope === "all" || scope === type.toLowerCase() as never;

    this.emit(id, "generation.started", { generation_id: id, regenerate: input.scope });
    this.update(record, { status: "GENERATING", current_step: "REGENERATING", progress: 60 });

    if (want(input.scope, "CPP")) {
      const cppRaw = await adapter.provider.completeJson<unknown>(
        { requirement, knowledge, output_contract: { schema_hint: "cpp" }, validation_constraints: [] },
        "cpp",
      );
      const cpp = ensureCpp(cppRaw, requirement);
      bump("CPP", cpp.files[0].content, cpp.files[0].path, cpp.files[0].language);
    }
    if (want(input.scope, "REGISTRATION")) {
      const regRaw = await adapter.provider.completeJson<unknown>(
        { requirement, knowledge, output_contract: { schema_hint: "registration" }, validation_constraints: [] },
        "registration",
      );
      const reg = ensureRegistration(regRaw, requirement);
      bump("REGISTRATION", reg.content, `${record.plan?.registration?.script_name ?? "script"}.cpp`, "cpp");
    }
    if (want(input.scope, "SQL")) {
      const sqlRaw = await adapter.provider.completeJson<unknown>(
        { requirement, knowledge, output_contract: { schema_hint: "sql" }, validation_constraints: [] },
        "sql",
      );
      const sql = ensureSql(sqlRaw, requirement);
      bump("SQL", sql.statements.map((s) => s.content).join("\n"), `${record.plan?.registration?.script_name ?? "script"}.sql`, "sql");
    }
    if (want(input.scope, "TEST")) {
      const testsRaw = await adapter.provider.completeJson<unknown>(
        { requirement, knowledge, output_contract: { schema_hint: "test" }, validation_constraints: [] },
        "test",
      );
      record.tests = ensureTests(testsRaw, requirement);
    }

    await this.runValidationLoop(id, record, adapter.provider.name);
    const finalStatus = this.resolveFinalStatus(record);
    this.update(record, { status: finalStatus, current_step: "DONE", progress: 100 });
    this.emit(id, "generation.completed", { status: finalStatus });
    return store.getGeneration(id);
  }

  async validateNow(id: string): Promise<GenerationRecord | null> {
    const record = store.getGeneration(id);
    if (!record) return null;
    this.update(record, { status: "VALIDATING", current_step: "VALIDATING", progress: 90 });
    const result = this.runValidation(record);
    record.validation = result;
    const finalStatus = this.resolveFinalStatus(record);
    this.update(record, { status: finalStatus, current_step: "DONE", progress: 100 });
    this.emit(id, "validation.completed", { status: result.status });
    this.emit(id, "generation.completed", { status: finalStatus });
    return store.getGeneration(id);
  }
}

function cppContent(record: GenerationRecord): string {
  return record.outputs.find((o) => o.output_type === "CPP")?.content ?? "";
}

export function syncSemanticReview(record: GenerationRecord): ValidationIssue[] {
  if (!record.requirement) return [];
  return semanticReview(record.requirement, record.outputs.map((o) => ({ output_type: o.output_type, content: o.content })));
}

export const engine = new GenerationEngine();
