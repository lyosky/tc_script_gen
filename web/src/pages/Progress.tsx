import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import type { Generation, GenerationStatus, SseEvent } from "../types";

interface Props {
  generationId: string;
  onDone: (id: string) => void;
  onWaitingConfirm: (id: string) => void;
}

const STEPS: Array<{ key: string; label: string; event?: string }> = [
  { key: "ANALYZING", label: "Analyze requirement" },
  { key: "RETRIEVING", label: "Search TrinityCore knowledge" },
  { key: "PLANNING", label: "Create implementation plan" },
  { key: "GENERATING", label: "Generate C++" },
  { key: "VALIDATING", label: "Validate code" },
  { key: "TEST_GENERATING", label: "Generate tests" },
];

const STEP_ORDER: Record<string, number> = {
  ANALYZING: 0, RETRIEVING: 1, PLANNING: 2, GENERATING: 3, VALIDATING: 4, TEST_GENERATING: 5,
};

const DONE_STATUSES: GenerationStatus[] = ["COMPLETED", "WARNING", "NEEDS_REVIEW", "FAILED"];

export function Progress({ generationId, onDone, onWaitingConfirm }: Props) {
  const [gen, setGen] = useState<Generation | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [progress, setProgress] = useState(10);
  const [log, setLog] = useState<string[]>([]);
  const doneRef = useRef(false);

  const finish = (g: Generation) => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (g.status === "FAILED") setProgress(100);
    else onDone(g.id);
  };

  useEffect(() => {
    let cancelled = false;

    const load = () => api.getGeneration(generationId).then((g) => {
      if (cancelled) return;
      setGen(g);
      setProgress(g.progress);
      if (g.current_step in STEP_ORDER) setCurrentIdx(STEP_ORDER[g.current_step]);
      if (g.status === "WAITING_CONFIRMATION") onWaitingConfirm(g.id);
      else if (DONE_STATUSES.includes(g.status)) finish(g);
    }).catch(() => {});

    load();
    const timer = setInterval(load, 2500);
    const off = api.subscribeEvents(generationId, (e: SseEvent) => {
      if (cancelled) return;
      if (e.event === "requirement.confirmation_required") {
        onWaitingConfirm(generationId);
      }
      if (e.event === "generation.completed") {
        load();
      }
      setLog((prev) => [...prev.slice(-8), `${e.event}`]);
    });

    return () => {
      cancelled = true;
      clearInterval(timer);
      off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generationId]);

  return (
    <div style={{ maxWidth: 620, margin: "0 auto" }}>
      <h1 className="section-title">Generating Script</h1>
      <p className="section-desc">Creating your script — this may take ~30 sec</p>

      <div className="card card-pad">
        <ul className="stepper">
          {STEPS.map((s, i) => {
            const state = i < currentIdx ? "done" : i === currentIdx ? "active" : "todo";
            return (
              <li key={s.key} className={state}>
                <span className={`step-icon ${state}`}>
                  {state === "done" ? "✓" : state === "active" ? "●" : "○"}
                </span>
                {s.label}
              </li>
            );
          })}
        </ul>

        <div className="progress-bar">
          <div style={{ width: `${progress}%` }} />
        </div>
        <div className="space-between small muted">
          <span>{gen?.current_step ?? "…"}</span>
          <span>{Math.round(progress)}%</span>
        </div>

        {log.length > 0 && (
          <div className="mt-16 small muted mono" style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
            {log.map((l, i) => (
              <div key={i}>› {l}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
