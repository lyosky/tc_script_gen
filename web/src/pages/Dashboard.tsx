import { useEffect, useState } from "react";
import { api } from "../api";
import type { Generation } from "../types";
import { StatusBadge, timeAgo } from "../components/ui";

const SCRIPT_TYPE_OPTIONS = [
  "auto", "CreatureScript", "CreatureAI", "SpellScript", "AuraScript",
  "GameObjectScript", "QuestScript", "PlayerScript",
];

interface Props {
  onGenerate: (requirement: string, version: string, scriptType: string) => void;
  onOpenGeneration: (id: string) => void;
}

export function Dashboard({ onGenerate, onOpenGeneration }: Props) {
  const [requirement, setRequirement] = useState("");
  const [version, setVersion] = useState("3.3.5");
  const [versions, setVersions] = useState<Array<{ version: string; display_name: string }>>([]);
  const [scriptType, setScriptType] = useState("auto");
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<Generation[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.listVersions().then(setVersions).catch(() => {});
    api.listGenerations().then((r) => setRecent(r.items.slice(0, 6))).catch(() => {});
  }, []);

  const generate = async () => {
    if (!requirement.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      onGenerate(requirement.trim(), version, scriptType);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 860, margin: "0 auto" }}>
      <div className="space-between mb-16">
        <div>
          <h1 className="section-title">Build your TrinityCore script</h1>
          <p className="section-desc">
            Describe what you want to build. TC ScriptGen will generate a reviewable first draft.
          </p>
        </div>
      </div>

      <div className="card card-pad">
        <label className="field-label" htmlFor="req">Requirement</label>
        <textarea
          id="req"
          className="textarea"
          style={{ height: 180 }}
          placeholder={"Describe your TrinityCore script...\n\nExample:\n创建一个 NPC，当玩家达到 60 级后可以领取 Buff，每天只能领取一次。"}
          value={requirement}
          onChange={(e) => setRequirement(e.target.value)}
        />
        <div className="space-between mt-8">
          <span className="small muted">Markdown supported · {requirement.length} / 5000</span>
        </div>

        <div className="field-row mt-16">
          <div>
            <label className="field-label">TrinityCore Version</label>
            <select className="select" value={version} onChange={(e) => setVersion(e.target.value)}>
              {(versions.length > 0 ? versions : [{ version: "3.3.5", display_name: "Wrath of the Lich King (3.3.5a)" }]).map((v) => (
                <option key={v.version} value={v.version}>{v.display_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Script Type</label>
            <select className="select" value={scriptType} onChange={(e) => setScriptType(e.target.value)}>
              {SCRIPT_TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>{t === "auto" ? "Auto Detect" : t}</option>
              ))}
            </select>
          </div>
        </div>

        {error && <p className="small" style={{ color: "var(--error)" }}>{error}</p>}

        <div className="mt-16" style={{ textAlign: "right" }}>
          <button className="btn btn-primary btn-lg" disabled={busy || !requirement.trim()} onClick={generate}>
            {busy ? "Analyzing Requirement..." : "Generate Script"}
          </button>
        </div>
      </div>

      <h2 className="section-title mt-24 mb-16" style={{ fontSize: 15 }}>Recent Generations</h2>
      {recent.length === 0 ? (
        <div className="card card-pad empty">
          <div className="big">⚡</div>
          <div>No generations yet — describe a script above to get started.</div>
        </div>
      ) : (
        <div className="card">
          {recent.map((g) => (
            <div
              key={g.id}
              className="space-between"
              style={{ padding: "12px 20px", borderBottom: "1px solid var(--border)", cursor: "pointer" }}
              onClick={() => onOpenGeneration(g.id)}
            >
              <div>
                <div style={{ fontWeight: 600 }}>
                  {g.script_type ?? "…"} — {g.requirement.length > 60 ? g.requirement.slice(0, 60) + "…" : g.requirement}
                </div>
                <div className="small muted">{g.trinitycore_version} · {timeAgo(g.created_at)}</div>
              </div>
              <StatusBadge status={g.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
