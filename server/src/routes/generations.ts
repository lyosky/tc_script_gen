import { Router, type Response, type Request, type NextFunction } from "express";
import { store, type GenerationRecord } from "../storage/store.js";
import { engine } from "../pipeline/stateMachine.js";
import type { Generation } from "../contracts/generation.js";
import type { Requirement } from "../contracts/requirement.js";
import type { ImplementationPlan } from "../contracts/output.js";
import type { ValidationResult } from "../contracts/validation.js";

export const generationsRouter = Router();

const HEARTBEAT_MS = 15_000;

function writeSse(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/** 组装 openapi 的 Generation 视图 */
function toGenerationView(r: GenerationRecord): Generation {
  return {
    ...r.generation,
    updated_at: r.updated_at,
  };
}

/** Requirement → StructuredRequirement（openapi 契约） */
function toStructuredRequirement(req: Requirement): Record<string, unknown> {
  const entities: Record<string, unknown> = {};
  for (const e of req.entities) {
    if (!entities[e.entity_type]) entities[e.entity_type] = [];
    (entities[e.entity_type] as unknown[]).push(e);
  }
  return {
    script_type: req.script_type.type,
    confidence: req.confidence,
    entities,
    conditions: req.conditions,
    actions: req.actions,
    constraints: req.constraints,
    missing_information: req.missing_information.map((m) => ({
      field: m.field,
      reason: m.reason,
      required: m.severity === "blocking",
    })),
    state: req.state,
    database_changes: req.database_changes,
    assumptions: req.assumptions,
  };
}

generationsRouter.get("/", (req, res) => {
  const projectId = req.query.project_id ? String(req.query.project_id) : undefined;
  const status = req.query.status ? String(req.query.status) : undefined;
  const page = Number(req.query.page ?? 1);
  const pageSize = Math.min(Number(req.query.page_size ?? 20), 100);

  const all = store.listGenerations({ project_id: projectId, status });
  const start = (page - 1) * pageSize;
  res.json({
    items: all.slice(start, start + pageSize).map(toGenerationView),
    page,
    page_size: pageSize,
    total: all.length,
  });
});

/** 包装 async 路由，确保 Express 4 能捕获 rejection（否则请求挂起） */
function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

generationsRouter.post("/", asyncHandler(async (req, res) => {
  const { requirement, trinitycore_version, script_type, project_id, options } = req.body ?? {};
  if (!requirement || !trinitycore_version) {
    res.status(400).json({ error: { code: "VALIDATION", message: "requirement and trinitycore_version are required" } });
    return;
  }
  const record = await engine.create({
    requirement,
    trinitycore_version,
    script_type: script_type ?? "auto",
    project_id: project_id ?? null,
    options: options ?? {},
  });
  res.status(202).json(toGenerationView(record));
}));

generationsRouter.get("/:generationId", (req, res) => {
  const record = store.getGeneration(req.params.generationId);
  if (!record) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Generation not found" } });
    return;
  }
  res.json(toGenerationView(record));
});

/** SSE 事件流：先回放历史事件，再实时订阅 */
generationsRouter.get("/:generationId/events", (req, res) => {
  const id = req.params.generationId;
  const record = store.getGeneration(id);
  if (!record) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Generation not found" } });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  // 回放历史
  for (const ev of record.events) {
    writeSse(res, ev.event, ev.data);
  }

  const unsubscribe = engine.subscribe(id, (ev) => {
    writeSse(res, ev.event, ev.data);
  });

  const heartbeat = setInterval(() => res.write(": ping\n\n"), HEARTBEAT_MS);

  req.on("close", () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});

generationsRouter.get("/:generationId/requirements", (req, res) => {
  const record = store.getGeneration(req.params.generationId);
  if (!record) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Generation not found" } });
    return;
  }
  if (!record.requirement) {
    res.status(202).json({ status: "PARSING", message: "Requirement not parsed yet" });
    return;
  }
  res.json(toStructuredRequirement(record.requirement));
});

generationsRouter.post("/:generationId/requirements/confirm", asyncHandler(async (req, res) => {
  const record = await engine.confirm(req.params.generationId, {
    confirmed: req.body?.confirmed ?? false,
    overrides: req.body?.overrides,
    allow_placeholders: req.body?.allow_placeholders ?? false,
  });
  if (!record) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Generation not found" } });
    return;
  }
  res.status(202).json(toGenerationView(record));
}));

generationsRouter.get("/:generationId/outputs", (req, res) => {
  const record = store.getGeneration(req.params.generationId);
  if (!record) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Generation not found" } });
    return;
  }
  res.json(record.outputs);
});

function toTestCaseList(tests: NonNullable<GenerationRecord["tests"]>) {
  const out: Array<{ id: string; category: string; description: string; expected_result: string }> = [];
  const categories = ["functional", "boundary", "regression", "database", "deployment"] as const;
  for (const category of categories) {
    const items = (tests as unknown as Record<string, unknown>)[category];
    if (!Array.isArray(items)) continue;
    for (const item of items) {
      const description = typeof item === "string" ? item : typeof (item as { description?: unknown })?.description === "string"
        ? (item as { description: string }).description
        : JSON.stringify(item);
      out.push({ id: `${category}-${out.length + 1}`, category, description, expected_result: "" });
    }
  }
  return out;
}

generationsRouter.get("/:generationId/result", (req, res) => {
  const record = store.getGeneration(req.params.generationId);
  if (!record) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Generation not found" } });
    return;
  }
  res.json({
    generation: toGenerationView(record),
    summary: record.requirement?.intent.summary ?? "",
    requirements: record.requirement ? toStructuredRequirement(record.requirement) : null,
    implementation: record.plan as ImplementationPlan | null,
    files: record.outputs,
    validation: record.validation as ValidationResult | null,
    tests: record.tests ? toTestCaseList(record.tests) : [],
    risks: record.risks,
  });
});

generationsRouter.post("/:generationId/regenerate", asyncHandler(async (req, res) => {
  const scope = req.body?.scope ?? "all";
  if (!["all", "cpp", "registration", "sql", "test"].includes(scope)) {
    res.status(400).json({ error: { code: "VALIDATION", message: "scope must be one of all|cpp|registration|sql|test" } });
    return;
  }
  const record = store.getGeneration(req.params.generationId);
  if (!record) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Generation not found" } });
    return;
  }
  if (record.generation.status === "FAILED") {
    res.status(409).json({ error: { code: "GENERATION_FAILED", message: "Generation failed and cannot be regenerated; create a new generation." } });
    return;
  }
  if (!record.requirement || !record.plan) {
    res.status(409).json({ error: { code: "NOT_READY", message: "Generation is not ready yet (waiting for confirmation or still running)." } });
    return;
  }
  const updated = await engine.regenerate(req.params.generationId, { scope, instruction: req.body?.instruction });
  res.status(202).json(toGenerationView(updated!));
}));

generationsRouter.post("/:generationId/validate", asyncHandler(async (req, res) => {
  const record = await engine.validateNow(req.params.generationId);
  if (!record) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Generation not found" } });
    return;
  }
  res.status(202).json(toGenerationView(record));
}));

generationsRouter.get("/:generationId/validation", (req, res) => {
  const record = store.getGeneration(req.params.generationId);
  if (!record) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Generation not found" } });
    return;
  }
  res.json(record.validation ?? { status: "INCOMPLETE", summary: { total: 0, passed: 0, warnings: 0, errors: 0, critical: 0 }, issues: [] });
});
