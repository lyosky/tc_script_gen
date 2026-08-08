import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type { GenerationResult, ValidationIssue } from "../types";
import { CodeBlock } from "../components/CodeBlock";
import { StatusBadge } from "../components/ui";

interface Props {
  generationId: string;
  onBack: () => void;
}

type Tab = "Overview" | "C++" | "Registration" | "SQL" | "Validation" | "Test";

const TABS: Tab[] = ["Overview", "C++", "Registration", "SQL", "Validation", "Test"];

function download(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function severityIcon(sev: ValidationIssue["severity"]) {
  if (sev === "error") return <span style={{ color: "var(--error)" }}>✕</span>;
  if (sev === "warning") return <span style={{ color: "var(--warning)" }}>⚠</span>;
  return <span style={{ color: "var(--info)" }}>ℹ</span>;
}

/** 防御性文本转换：LLM 输出形状不符时（对象/数组/反引号）渲染不崩溃 */
function toText(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map(toText).join(", ");
  if (typeof v === "object") {
    const o = v as { description?: unknown; path?: unknown; name?: unknown; text?: unknown };
    return toText(o.description ?? o.path ?? o.name ?? o.text ?? JSON.stringify(v));
  }
  return String(v);
}

export function Workspace({ generationId, onBack }: Props) {
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [tab, setTab] = useState<Tab>("Overview");
  const [regenerateOpen, setRegenerateOpen] = useState(false);
  const [regenerateScope, setRegenerateScope] = useState<"all" | "cpp" | "registration" | "sql" | "test">("all");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");

  const load = () => api.getResult(generationId).then(setResult).catch((e) => setError((e as Error).message));
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [generationId]);

  const outputs = useMemo(() => result?.files ?? [], [result]);
  const cpp = outputs.find((o) => o.output_type === "CPP")?.content ?? "";
  const reg = outputs.find((o) => o.output_type === "REGISTRATION")?.content ?? "";
  const sql = outputs.filter((o) => o.output_type === "SQL").map((o) => o.content).join("\n\n");
  const validation = result?.validation;

  const scriptTitle = result?.implementation?.script_type
    ? `${result.implementation.script_type} · ${result.generation.requirement.slice(0, 40)}${result.generation.requirement.length > 40 ? "…" : ""}`
    : result?.generation.requirement.slice(0, 48) ?? "Loading…";

  const validateIssues = (): ValidationIssue[] => validation?.issues ?? [];

  const toggleCheck = (id: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyAll = async () => {
    await navigator.clipboard.writeText(`${cpp}\n\n${reg}\n\n${sql}`);
  };

  const doRegenerate = async () => {
    setRegenerateOpen(false);
    setError("");
    try {
      await api.regenerate(generationId, regenerateScope);
      // 轮询直到 regeneration 完成（终态）再刷新
      const deadline = Date.now() + 20000;
      const poll = async () => {
        const g = await api.getGeneration(generationId);
        if (["COMPLETED", "WARNING", "NEEDS_REVIEW", "FAILED"].includes(g.status) || Date.now() > deadline) {
          load();
          return;
        }
        setTimeout(poll, 1000);
      };
      setTimeout(poll, 600);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (error) {
    return <div className="card card-pad empty" style={{ color: "var(--error)" }}>{error}<div className="mt-16"><button className="btn btn-secondary" onClick={load}>Retry</button></div></div>;
  }
  if (!result) {
    return <div className="card card-pad empty">Loading generation…</div>;
  }
  if (result.generation.status === "FAILED") {
    return (
      <div className="card card-pad empty">
        <div className="big">✕</div>
        <div style={{ color: "var(--error)", fontWeight: 600 }}>Generation failed</div>
        <div className="small muted mt-8">The AI service could not complete this request. This generation cannot be regenerated — create a new one.</div>
        <div className="mt-16"><button className="btn btn-primary" onClick={onBack}>Back to Dashboard</button></div>
      </div>
    );
  }

  const testGroups: Array<{ category: string; items: Array<{ id: string; text: string }> }> = [
    { category: "Functional", items: result.tests.filter((t) => t.category === "functional").map((t) => ({ id: t.id, text: toText(t.description) })) },
    { category: "Boundary", items: result.tests.filter((t) => t.category === "boundary").map((t) => ({ id: t.id, text: toText(t.description) })) },
    { category: "Regression", items: result.tests.filter((t) => t.category === "regression").map((t) => ({ id: t.id, text: toText(t.description) })) },
    { category: "Database", items: result.tests.filter((t) => t.category === "database").map((t) => ({ id: t.id, text: toText(t.description) })) },
    { category: "Deployment", items: result.tests.filter((t) => t.category === "deployment").map((t) => ({ id: t.id, text: toText(t.description) })) },
  ].filter((g) => g.items.length > 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Header */}
      <div className="space-between mb-16">
        <div className="row">
          <button className="btn btn-ghost" onClick={onBack}>← Back</button>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{scriptTitle}</div>
            <div className="small muted mono">#{generationId.slice(0, 8).toUpperCase()} · {result.generation.trinitycore_version}</div>
          </div>
        </div>
        <div className="row">
          {result.generation.status && <StatusBadge status={result.generation.status} />}
          <button className="btn btn-secondary" onClick={() => setRegenerateOpen(true)}>Regenerate</button>
          <button className="btn btn-secondary" onClick={copyAll}>Copy All</button>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs mb-16">
        {TABS.map((t) => (
          <button key={t} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      <div className="workspace-grid" style={{ flex: 1, overflow: "hidden" }}>
        {/* Left: Context */}
        <div className="ws-panel">
          <div className="ws-panel-title">Context</div>
          <div className="ws-item"><span className="muted">Script</span><br />{result.implementation?.script_type ?? "—"}</div>
          <div className="ws-item"><span className="muted">Version</span><br />{result.generation.trinitycore_version}</div>
          <div className="ws-divider" />
          <div className="ws-panel-title">Files</div>
          {(result.implementation?.files ?? []).map((f) => (
            <div key={toText(f)} className="ws-item mono small">{toText(f)}</div>
          ))}
          {(result.implementation?.database_changes ?? []).length > 0 && (
            <>
              <div className="ws-divider" />
              <div className="ws-panel-title">Database</div>
              {result.implementation!.database_changes.map((d, i) => (
                <div key={i} className="ws-item small muted">{toText(d)}</div>
              ))}
            </>
          )}
        </div>

        {/* Middle: content */}
        <div className="ws-panel" style={{ display: "flex", flexDirection: "column", padding: 16 }}>
          {tab === "Overview" && (
            <div style={{ overflow: "auto" }}>
              <h3 className="section-title mb-16">Implementation Summary</h3>
              <div className="kv">
                <span className="k">Script Type</span>
                <span>{result.implementation?.script_type}</span>
                <span className="k">Approach</span>
                <span>
                  {result.implementation?.architecture && Object.entries(result.implementation.architecture)
                    .filter(([, v]) => v)
                    .map(([k]) => k.replace(/_/g, " "))
                    .join(" + ") || "—"}
                </span>
                <span className="k">Dependencies</span>
                <span>{(result.implementation?.dependencies ?? []).map((d, i) => <span key={i} className="badge badge-neutral" style={{ marginRight: 6 }}>{toText(d)}</span>)}</span>
              </div>
              <div className="section-title mt-24 mb-8" style={{ fontSize: 14 }}>Risks</div>
              {result.risks.map((r, i) => (
                <div key={i} className="issue-box"><span style={{ marginRight: 6 }}>⚠</span>{r}</div>
              ))}
              {result.risks.length === 0 && <div className="small muted">No risks flagged.</div>}
            </div>
          )}

          {tab === "C++" && (
            <CodeBlock title={result.files.find((o) => o.output_type === "CPP")?.file_path ?? "script.cpp"} code={cpp} editable />
          )}
          {tab === "Registration" && (
            <CodeBlock title="registration.cpp" code={reg} />
          )}
          {tab === "SQL" && (
            <>
              <div className="issue-box mb-16">
                ⚠ SQL is generated for review only. It has <strong>not</strong> been executed.
              </div>
              <CodeBlock title="script.sql" code={sql} />
              <div className="row mt-16">
                <button className="btn btn-secondary" onClick={() => navigator.clipboard.writeText(sql)}>Copy SQL</button>
                <button className="btn btn-secondary" onClick={() => download("script.sql", sql)}>Download SQL</button>
              </div>
            </>
          )}
          {tab === "Validation" && (
            <div style={{ overflow: "auto" }}>
              <div className="section-title mb-16">
                Validation {validation && <StatusBadge status={validation.status === "PASS" ? "COMPLETED" : validation.status === "WARNING" ? "WARNING" : "NEEDS_REVIEW"} />}
              </div>
              {validateIssues().length === 0 && <div className="small muted">No issues — all checks passed.</div>}
              {validateIssues().map((issue, i) => (
                <div key={i} className={`issue-box ${issue.severity === "error" ? "error" : ""}`}>
                  <div className="row">
                    <span>{severityIcon(issue.severity)}</span>
                    <span className="rule">{issue.rule_id}</span>
                    <span className="small muted">{issue.file ?? ""}{issue.line ? `:${issue.line}` : ""}</span>
                  </div>
                  <div className="mt-8">{issue.message}</div>
                  {issue.suggestion && <div className="small mt-8 muted">Suggestion: {issue.suggestion}</div>}
                </div>
              ))}
              <button className="btn btn-secondary mt-16" onClick={() => api.validate(generationId).then(load)}>Retry Validation</button>
            </div>
          )}
          {tab === "Test" && (
            <div style={{ overflow: "auto" }}>
              <div className="space-between mb-8">
                <div className="section-title" style={{ fontSize: 14 }}>Test Checklist</div>
                <div className="row">
                  <button className="btn btn-ghost" onClick={() => setChecked(new Set(result.tests.map((t) => t.id)))}>Mark all</button>
                  <button className="btn btn-ghost" onClick={() => setChecked(new Set())}>Unmark all</button>
                  <button className="btn btn-ghost" onClick={() => navigator.clipboard.writeText(result.tests.map((t) => `☐ ${toText(t.description)}`).join("\n"))}>Copy checklist</button>
                </div>
              </div>
              {testGroups.map((g) => (
                <div key={g.category}>
                  <div className="test-cat">{g.category}</div>
                  {g.items.map((item) => (
                    <div key={item.id} className="test-item">
                      <input type="checkbox" className="test-check" checked={checked.has(item.id)} onChange={() => toggleCheck(item.id)} />
                      <span style={{ textDecoration: checked.has(item.id) ? "line-through" : "none", color: checked.has(item.id) ? "var(--muted)" : "var(--text)" }}>
                        {item.text}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Validation panel */}
        <div className="ws-panel">
          <div className="ws-panel-title">Validation</div>
          {!validation ? (
            <div className="ws-item small muted">Not validated yet</div>
          ) : (
            <>
              {validation.issues.length === 0 && (
                <div className="validation-item"><span className="icon" style={{ color: "var(--success)" }}>✓</span>Structure</div>
              )}
              {validation.issues.map((issue, i) => (
                <div key={i} className="validation-item" title={issue.message}>
                  <span className="icon">{severityIcon(issue.severity)}</span>
                  <span className="rule">{issue.rule_id}</span>
                  <span className="small muted">{issue.file ?? ""}</span>
                </div>
              ))}
              <div className="ws-divider" />
              <div className="ws-item small muted">
                {validation.summary.warnings} warning{validation.summary.warnings === 1 ? "" : "s"}
                {validation.summary.errors > 0 && ` · ${validation.summary.errors} error${validation.summary.errors === 1 ? "" : "s"}`}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Regenerate modal */}
      {regenerateOpen && (
        <div className="modal-backdrop" onClick={() => setRegenerateOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">Regenerate</h3>
            <div className="field-label">What should be changed?</div>
            {(["all", "cpp", "registration", "sql", "test"] as const).map((scope) => (
              <label key={scope} className="row mb-8" style={{ cursor: "pointer" }}>
                <input type="radio" name="scope" checked={regenerateScope === scope} onChange={() => setRegenerateScope(scope)} />
                {scope === "all" ? "Entire implementation" : scope === "cpp" ? "C++ only" : scope === "registration" ? "Registration" : scope === "sql" ? "SQL" : "Test"}
              </label>
            ))}
            <div className="space-between mt-16">
              <button className="btn btn-secondary" onClick={() => setRegenerateOpen(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={doRegenerate}>Regenerate</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
