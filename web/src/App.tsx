import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { Generation, GenerationStatus } from "./types";
import { StatusBadge, timeAgo } from "./components/ui";
import { Dashboard } from "./pages/Dashboard";
import { RequirementReview } from "./pages/RequirementReview";
import { Progress } from "./pages/Progress";
import { Workspace } from "./pages/Workspace";

type View = "dashboard" | "review" | "progress" | "workspace" | "history";

const TERMINAL: GenerationStatus[] = ["COMPLETED", "WARNING", "NEEDS_REVIEW", "FAILED"];

function Sidebar({ active, onNav }: { active: View; onNav: (v: View) => void }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo"><span className="bolt">⚡</span> TC ScriptGen</div>
      <button className={`sidebar-item ${active === "dashboard" ? "active" : ""}`} onClick={() => onNav("dashboard")}>Dashboard</button>
      <button className={`sidebar-item ${active === "review" || active === "progress" || active === "workspace" ? "active" : ""}`} onClick={() => onNav("dashboard")}>+ New Generation</button>
      <div className="sidebar-section">Workspace</div>
      <button className={`sidebar-item ${active === "history" ? "active" : ""}`} onClick={() => onNav("history")}>History</button>
      <div className="sidebar-section">Project</div>
      <button className="sidebar-item" disabled style={{ opacity: 0.6 }}>My TrinityCore</button>
      <div className="sidebar-version">3.3.5 <span>▾</span></div>
      <div className="sidebar-section">Settings</div>
      <button className="sidebar-item" disabled style={{ opacity: 0.6 }}>Settings</button>
      <div className="sidebar-footer">👤 Developer</div>
    </aside>
  );
}

export function App() {
  const [view, setView] = useState<View>("dashboard");
  const [genId, setGenId] = useState<string>("");
  const [rawRequirement, setRawRequirement] = useState("");
  const [history, setHistory] = useState<Generation[]>([]);

  const refreshHistory = useCallback(() => {
    api.listGenerations().then((r) => setHistory(r.items)).catch(() => {});
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory, view]);

  /** 创建 generation 并决定进入 review 或 progress */
  const startGeneration = useCallback(async (requirement: string, version: string, scriptType: string) => {
    const gen = await api.createGeneration({ requirement, trinitycore_version: version, script_type: scriptType });
    setGenId(gen.id);
    setRawRequirement(requirement);
    setView("progress");

    // 轮询直到离开 PENDING/ANALYZING，判断是否需要确认
    const timer = setInterval(async () => {
      try {
        const g = await api.getGeneration(gen.id);
        if (g.status === "WAITING_CONFIRMATION") {
          clearInterval(timer);
          setView("review");
        } else if (TERMINAL.includes(g.status)) {
          clearInterval(timer);
          setView("workspace");
        }
      } catch {
        clearInterval(timer);
      }
    }, 1200);
    // 5 秒兜底停止轮询（后续由 Progress 页面接管）
    setTimeout(() => clearInterval(timer), 6000);
  }, []);

  const nav = (v: View) => {
    setView(v);
    if (v === "dashboard" || v === "history") refreshHistory();
  };

  return (
    <div className="app-shell">
      <Sidebar active={view} onNav={nav} />
      <div className="main">
        <header className="header">
          <div className="header-title">TC ScriptGen</div>
          <div className="header-sub">TrinityCore script draft workspace</div>
          <div className="header-right">
            {genId && view !== "dashboard" && view !== "history" && (
              <span className="mono small muted">#{genId.slice(0, 8).toUpperCase()}</span>
            )}
            <span className="badge badge-neutral">{api && "v0.1 MVP"}</span>
          </div>
        </header>
        <div className="content">
          {view === "dashboard" && (
            <Dashboard onGenerate={(r, v, s) => void startGeneration(r, v, s)} onOpenGeneration={(id) => { setGenId(id); setView("workspace"); }} />
          )}
          {view === "review" && (
            <RequirementReview
              generationId={genId}
              rawRequirement={rawRequirement}
              onBack={() => setView("dashboard")}
              onResume={(id) => { setGenId(id); setView("progress"); }}
            />
          )}
          {view === "progress" && (
            <Progress
              generationId={genId}
              onDone={(id) => { setGenId(id); setView("workspace"); refreshHistory(); }}
              onWaitingConfirm={(id) => { setGenId(id); setView("review"); }}
            />
          )}
          {view === "workspace" && (
            <Workspace generationId={genId} onBack={() => setView("dashboard")} />
          )}
          {view === "history" && (
            <div style={{ maxWidth: 860, margin: "0 auto" }}>
              <h1 className="section-title mb-16">History</h1>
              {history.length === 0 ? (
                <div className="card card-pad empty"><div className="big">🕘</div>No generations yet.</div>
              ) : (
                <div className="card">
                  {history.map((g) => (
                    <div
                      key={g.id}
                      className="space-between"
                      style={{ padding: "14px 20px", borderBottom: "1px solid var(--border)", cursor: "pointer" }}
                      onClick={() => { setGenId(g.id); setView("workspace"); }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>
                          {g.script_type ?? "…"} — {g.requirement.length > 64 ? g.requirement.slice(0, 64) + "…" : g.requirement}
                        </div>
                        <div className="small muted">{g.trinitycore_version} · {timeAgo(g.created_at)} · #{g.id.slice(0, 8).toUpperCase()}</div>
                      </div>
                      <StatusBadge status={g.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
