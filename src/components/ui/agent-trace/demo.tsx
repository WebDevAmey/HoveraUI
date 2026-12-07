"use client";

import { useEffect, useState } from "react";
import { AgentChips, AgentTrace, type AgentStep } from "./agent-trace";

type Scripted = Omit<AgentStep, "status"> & { at: number; takes: number };

/** When each step starts and how long it runs, in ms from the start. */
const script: Scripted[] = [
  { id: "plan", kind: "think", label: "Planning the change", at: 0, takes: 1400, detail: "Map where toasts are raised, then swap the old banner for the stack." },
  {
    id: "search",
    kind: "search",
    label: "Searching the codebase",
    meta: "14 results",
    at: 1400,
    takes: 1300,
    detail: <AgentChips items={["showBanner(", "useNotice", "<Banner"]} />,
  },
  {
    id: "read",
    kind: "read",
    label: "Reading 3 files",
    at: 2700,
    takes: 1200,
    detail: <AgentChips items={["layout.tsx", "billing.tsx", "notice.ts"]} />,
  },
  { id: "edit", kind: "edit", label: "Editing billing.tsx", meta: "+48 −12", at: 3900, takes: 1600 },
  { id: "test", kind: "run", label: "Running the tests", meta: "32 passed", at: 5500, takes: 1500 },
  { id: "sum", kind: "think", label: "Writing the summary", at: 7000, takes: 1100 },
];

export default function Demo() {
  const [t, setT] = useState(0);
  const [run, setRun] = useState(0);
  const end = script[script.length - 1].at + script[script.length - 1].takes;

  useEffect(() => {
    const start = performance.now();
    let frame = 0;
    const tick = () => {
      const now = performance.now() - start;
      setT(Math.min(now, end));
      if (now < end) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run, end]);

  const steps: AgentStep[] = script
    .filter((s) => t >= s.at)
    .map(({ at, takes, ...step }) => ({ ...step, status: t >= at + takes ? "done" : "running" }));

  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 14, width: "min(100%, 440px)", minHeight: 330 }}>
      <AgentTrace key={run} steps={steps} elapsed={t * 2.4} style={{ width: "100%" }} />
      {t >= end && (
        <button
          type="button"
          onClick={() => {
            setT(0);
            setRun((n) => n + 1);
          }}
          style={{
            border: 0,
            background: "none",
            padding: "4px 8px",
            font: "500 12.5px/1 var(--hv-font-sans)",
            color: "var(--hv-ink-3)",
            cursor: "pointer",
          }}
        >
          Run again
        </button>
      )}
    </div>
  );
}
