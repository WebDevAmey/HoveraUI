"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AgentChips, AgentDiff, AgentTerminal, AgentTrace, type AgentStep } from "./agent-trace";

type Scripted = Omit<AgentStep, "status"> & { at: number; takes: number; doneLabel?: ReactNode };

/** When each step starts and how long it runs, in ms from the start. */
const script: Scripted[] = [
  {
    id: "plan",
    kind: "think",
    label: "Thinking",
    doneLabel: "Thought for 2s",
    at: 0,
    takes: 1500,
    detail: "The banner is raised in three places. Swap each for toast() and keep the retry action.",
  },
  {
    id: "search",
    kind: "search",
    label: "Searching for showBanner",
    meta: "14 results",
    at: 1500,
    takes: 1200,
    detail: <AgentChips items={["showBanner(", "useNotice", "<Banner"]} />,
  },
  {
    id: "read",
    kind: "read",
    label: "Reading 3 files",
    at: 2700,
    takes: 1100,
    detail: <AgentChips items={["layout.tsx", "billing.tsx", "notice.ts"]} />,
  },
  {
    id: "edit",
    kind: "edit",
    label: "Editing billing.tsx",
    meta: "+3 −2",
    at: 3800,
    takes: 1700,
    output: (
      <AgentDiff
        file="app/billing.tsx"
        lines={[
          " async function retry() {",
          "-  showBanner(\"Payment failed\");",
          "-  setNotice(null);",
          "+  toast.error(\"Payment failed\", {",
          "+    action: { label: \"Retry\", onClick: charge },",
          "+  });",
          " }",
        ]}
      />
    ),
  },
  {
    id: "test",
    kind: "run",
    label: "Running the tests",
    meta: "32 passed",
    at: 5500,
    takes: 1600,
    output: (
      <AgentTerminal
        command="npm test -- billing"
        lines={["✓ billing › retries a failed charge (41ms)", "✓ billing › shows one toast per failure (12ms)", "", "Tests  32 passed (32)", "Time   1.84s"]}
      />
    ),
  },
  { id: "sum", kind: "think", label: "Writing the summary", at: 7100, takes: 1100 },
];

const end = script[script.length - 1].at + script[script.length - 1].takes;

export default function Demo() {
  const [t, setT] = useState(0);
  const [run, setRun] = useState(0);
  const [stoppedAt, setStoppedAt] = useState<number | null>(null);

  useEffect(() => {
    if (stoppedAt !== null) return;
    const start = performance.now() - t;
    let frame = 0;
    const tick = () => {
      const now = performance.now() - start;
      setT(Math.min(now, end));
      if (now < end) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, stoppedAt]);

  const steps: AgentStep[] = script
    .filter((s) => t >= s.at)
    .map(({ at, takes, doneLabel, ...step }) => {
      const done = t >= at + takes;
      return {
        ...step,
        label: done && doneLabel ? doneLabel : step.label,
        status: done ? "done" : stoppedAt !== null ? "error" : "running",
      };
    });

  const finished = t >= end || stoppedAt !== null;

  return (
    <div style={{ display: "grid", justifyItems: "center", alignContent: "start", gap: 14, width: "min(100%, 460px)", minHeight: 380 }}>
      <AgentTrace
        key={run}
        steps={steps}
        status={stoppedAt !== null ? "stopped" : undefined}
        elapsed={t * 2.4}
        onStop={() => setStoppedAt(t)}
        style={{ width: "100%" }}
      />
      {finished && (
        <button
          type="button"
          onClick={() => {
            setT(0);
            setStoppedAt(null);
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
