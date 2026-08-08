/** REST + SSE client */
import type { Generation, GenerationResult, GenerationStatus, SseEvent, StructuredRequirement } from "./types";

const BASE = "/api/v1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error((body as { error?: { message?: string } })?.error?.message ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  createGeneration(input: {
    requirement: string;
    trinitycore_version: string;
    script_type?: string;
    options?: Record<string, boolean>;
  }): Promise<Generation> {
    return request("/generations", { method: "POST", body: JSON.stringify(input) });
  },

  getGeneration(id: string): Promise<Generation> {
    return request(`/generations/${id}`);
  },

  getRequirement(id: string): Promise<StructuredRequirement> {
    return request(`/generations/${id}/requirements`);
  },

  confirmRequirement(id: string, body: { confirmed: boolean; overrides?: Record<string, unknown>; allow_placeholders?: boolean }): Promise<Generation> {
    return request(`/generations/${id}/requirements/confirm`, { method: "POST", body: JSON.stringify(body) });
  },

  getResult(id: string): Promise<GenerationResult> {
    return request(`/generations/${id}/result`);
  },

  regenerate(id: string, scope: "all" | "cpp" | "registration" | "sql" | "test"): Promise<Generation> {
    return request(`/generations/${id}/regenerate`, { method: "POST", body: JSON.stringify({ scope }) });
  },

  validate(id: string): Promise<Generation> {
    return request(`/generations/${id}/validate`, { method: "POST" });
  },

  listGenerations(status?: GenerationStatus): Promise<{ items: Generation[] }> {
    const qs = status ? `?status=${status}` : "";
    return request(`/generations${qs}`);
  },

  listVersions(): Promise<Array<{ version: string; display_name: string; status: string }>> {
    return request("/system/versions");
  },

  /** 订阅 SSE 事件流，返回关闭函数 */
  subscribeEvents(id: string, onEvent: (e: SseEvent) => void): () => void {
    const es = new EventSource(`${BASE}/generations/${id}/events`);
    const handlers: Record<string, (data: string) => void> = {};
    const eventNames: SseEvent["event"][] = [
      "generation.started", "requirement.parsed", "knowledge.searching",
      "planning.completed", "code.generated", "validation.completed",
      "test.generated", "generation.completed", "generation.failed",
      "requirement.confirmation_required",
    ];
    for (const name of eventNames) {
      handlers[name] = (raw) => {
        try {
          onEvent({ event: name, data: JSON.parse(raw) as Record<string, unknown> });
        } catch {
          /* 忽略解析失败 */
        }
      };
      es.addEventListener(name, (msg) => handlers[name]((msg as MessageEvent).data));
    }
    return () => es.close();
  },
};
