import { useEffect, useState } from "react";
import { api } from "../api";
import type { StructuredRequirement } from "../types";

interface Props {
  generationId: string;
  rawRequirement: string;
  onBack: () => void;
  onResume: (id: string) => void;
}

const FIELD_LABELS: Record<string, string> = {
  npc_entry: "NPC Entry",
  spell_id: "Buff Spell ID",
  quest_id: "Quest ID",
  gameobject_entry: "GameObject Entry",
  item_id: "Item ID",
  teleport_destination: "Teleport Destination",
};

export function RequirementReview({ generationId, rawRequirement, onBack, onResume }: Props) {
  const [req, setReq] = useState<StructuredRequirement | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getRequirement(generationId)
      .then(setReq)
      .catch((e) => setError((e as Error).message));
  }, [generationId]);

  const missing = req?.missing_information ?? [];

  const confirm = async (allowPlaceholders: boolean) => {
    setBusy(true);
    setError("");
    const overrides: Record<string, number> = {};
    for (const [k, v] of Object.entries(values)) {
      if (v.trim()) overrides[k] = Number(v);
    }
    try {
      await api.confirmRequirement(generationId, { confirmed: true, overrides, allow_placeholders: allowPlaceholders });
      onResume(generationId);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 820, margin: "0 auto" }}>
      <div className="row mb-16">
        <button className="btn btn-ghost" onClick={onBack}>← Back</button>
        <h1 className="section-title" style={{ margin: 0 }}>Requirement Review</h1>
      </div>

      {error && <div className="card card-pad mb-16" style={{ color: "var(--error)" }}>{error}</div>}

      {!req ? (
        <div className="card card-pad empty">Loading requirement…</div>
      ) : (
        <>
          <div className="card card-pad mb-16">
            <div className="section-title mb-8" style={{ fontSize: 14 }}>Original Requirement</div>
            <div style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, padding: "12px 16px", fontSize: 14 }}>
              {rawRequirement}
            </div>
          </div>

          <div className="card card-pad mb-16">
            <div className="section-title mb-16" style={{ fontSize: 14 }}>AI Understanding</div>
            <div className="kv">
              <span className="k">Script Type</span>
              <span><strong>{req.script_type}</strong> · confidence {Math.round(req.confidence * 100)}%</span>
              {req.conditions.map((c, i) => (
                <span key={`c${i}`} style={{ display: "contents" }}>
                  <span className="k">Condition {i + 1}</span>
                  <span>{c.description}</span>
                </span>
              ))}
              {req.actions.map((a, i) => (
                <span key={`a${i}`} style={{ display: "contents" }}>
                  <span className="k">Action {i + 1}</span>
                  <span>{a.type.replace(/_/g, " ")} — {a.description}</span>
                </span>
              ))}
              {req.constraints.map((c, i) => (
                <span key={`t${i}`} style={{ display: "contents" }}>
                  <span className="k">Constraint {i + 1}</span>
                  <span>{c.description} <span className="badge badge-neutral">{c.severity}</span></span>
                </span>
              ))}
            </div>
          </div>

          {missing.length > 0 && (
            <div className="card card-pad mb-16">
              <div className="section-title mb-8" style={{ fontSize: 14 }}>Missing Information</div>
              {missing.map((m) => (
                <div key={m.field} className="mb-8">
                  <div className="row mb-8">
                    <span className="badge badge-warning">⚠</span>
                    <span style={{ fontWeight: 600 }}>{FIELD_LABELS[m.field] ?? m.field}</span>
                    <span className="small muted">— {m.reason}</span>
                  </div>
                  <input
                    className="input"
                    style={{ maxWidth: 360 }}
                    placeholder={`Enter ${FIELD_LABELS[m.field] ?? m.field} (e.g. 12345)`}
                    value={values[m.field] ?? ""}
                    onChange={(e) => setValues({ ...values, [m.field]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          )}

          <div className="space-between">
            <button className="btn btn-secondary" onClick={onBack}>Cancel</button>
            <div className="row">
              {missing.length > 0 && (
                <button className="btn btn-ghost" disabled={busy} onClick={() => confirm(true)}>
                  Generate with placeholders
                </button>
              )}
              <button className="btn btn-primary" disabled={busy} onClick={() => confirm(false)}>
                {busy ? "Starting…" : "Confirm & Generate"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
