/**
 * JSON 文件存储 — MVP 无外部 DB 依赖（可替换为 SQLite/Postgres）
 * 数据目录：<root>/server/data
 *
 * 并发安全：进程内内存缓存 + 同步写盘。
 * Node 单线程下，同步 writeFileSync 不会被其他异步任务打断；
 * 所有读写共享同一份内存对象，避免 run/confirm/regenerate 并发时的丢失更新。
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Project, Generation } from "../contracts/generation.js";
import type { Requirement } from "../contracts/requirement.js";
import type { ImplementationPlan, GenerationOutput, TestOutputContract } from "../contracts/output.js";
import type { ValidationResult } from "../contracts/validation.js";
import type { GenerationEvent } from "../contracts/generation.js";

const DATA_DIR = process.env.TC_DATA_DIR ?? join(dirname(fileURLToPath(import.meta.url)), "../../data");
const PROJECTS_FILE = join(DATA_DIR, "projects.json");
const GENERATIONS_FILE = join(DATA_DIR, "generations.json");

export interface StepLog {
  generation_id: string;
  step: string;
  model: string;
  prompt_version: string;
  input_tokens?: number;
  output_tokens?: number;
  latency_ms: number;
  status: "ok" | "error";
  error?: string;
  created_at: string;
}

/** 存储实体（内部），API 返回 Generation 视图 */
export interface GenerationRecord {
  generation: Generation;
  requirement: Requirement | null;
  plan: ImplementationPlan | null;
  outputs: GenerationOutput[];
  validation: ValidationResult | null;
  tests: TestOutputContract | null;
  risks: string[];
  events: GenerationEvent[];
  steps: StepLog[];
  repair_count: number;
  waiting_confirmation: boolean;
  created_at: string;
  updated_at: string;
}

interface DbShape {
  projects: Project[];
  generations: GenerationRecord[];
}

function ensureDir(): void {
  mkdirSync(DATA_DIR, { recursive: true });
}

function readDb(): DbShape {
  ensureDir();
  if (!existsSync(PROJECTS_FILE)) {
    return { projects: [], generations: [] };
  }
  try {
    const raw = readFileSync(PROJECTS_FILE, "utf8");
    return JSON.parse(raw) as DbShape;
  } catch {
    return { projects: [], generations: [] };
  }
}

function writeDb(db: DbShape): void {
  ensureDir();
  writeFileSync(PROJECTS_FILE, JSON.stringify(db, null, 2), "utf8");
}

let cache: DbShape | null = null;

function db(): DbShape {
  if (!cache) cache = readDb();
  return cache;
}

function persist(): void {
  if (cache) writeDb(cache);
}

export const store = {
  // ---- Projects ----
  listProjects(): Project[] {
    return [...db().projects];
  },
  getProject(id: string): Project | null {
    return db().projects.find((p) => p.id === id) ?? null;
  },
  createProject(input: { name: string; trinitycore_version: string; repository_url?: string | null }): Project {
    const data = db();
    const now = new Date().toISOString();
    const project: Project = {
      id: crypto.randomUUID(),
      name: input.name,
      trinitycore_version: input.trinitycore_version,
      repository_url: input.repository_url ?? null,
      created_at: now,
      updated_at: now,
    };
    data.projects.unshift(project);
    persist();
    return project;
  },
  updateProject(id: string, patch: Partial<Pick<Project, "name" | "trinitycore_version" | "repository_url">>): Project | null {
    const data = db();
    const p = data.projects.find((x) => x.id === id);
    if (!p) return null;
    if (patch.name !== undefined) p.name = patch.name;
    if (patch.trinitycore_version !== undefined) p.trinitycore_version = patch.trinitycore_version;
    if (patch.repository_url !== undefined) p.repository_url = patch.repository_url;
    p.updated_at = new Date().toISOString();
    persist();
    return p;
  },

  // ---- Generations ----
  listGenerations(filter?: { project_id?: string; status?: string }): GenerationRecord[] {
    let items = db().generations;
    if (filter?.project_id) items = items.filter((g) => g.generation.project_id === filter.project_id);
    if (filter?.status) items = items.filter((g) => g.generation.status === filter.status);
    return [...items].sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  getGeneration(id: string): GenerationRecord | null {
    return db().generations.find((g) => g.generation.id === id) ?? null;
  },
  saveGeneration(record: GenerationRecord): void {
    const data = db();
    const idx = data.generations.findIndex((g) => g.generation.id === record.generation.id);
    record.updated_at = new Date().toISOString();
    if (idx >= 0) data.generations[idx] = record;
    else data.generations.unshift(record);
    persist();
  },
  deleteGeneration(id: string): boolean {
    const data = db();
    const before = data.generations.length;
    data.generations = data.generations.filter((g) => g.generation.id !== id);
    persist();
    return data.generations.length < before;
  },
};
