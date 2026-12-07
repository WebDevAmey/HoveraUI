"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "./agent-trace.module.css";

export type AgentStepKind = "think" | "search" | "read" | "edit" | "run" | "tool";
export type AgentStepStatus = "pending" | "running" | "done" | "error";

export type AgentStep = {
  id: string;
  kind?: AgentStepKind;
  label: ReactNode;
  /** Short figure on the right, such as "14 results" or "+48 −12". */
  meta?: ReactNode;
  /** Shown under the label once the step has started: chips, a file list, a sentence. */
  detail?: ReactNode;
  status: AgentStepStatus;
};

export type AgentTraceProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  steps: AgentStep[];
  /** Overall state. Defaults to running until every step is done. */
  status?: "running" | "done" | "error";
  /** Header while running. */
  runningLabel?: ReactNode;
  /** Elapsed time in ms. Leave it out and the trace keeps its own clock from mount. */
  elapsed?: number;
  /** Folds the steps away a moment after the run finishes, unless the reader opened them. */
  collapseOnDone?: boolean;
  defaultOpen?: boolean;
};

const kindIcon: Record<AgentStepKind, ReactNode> = {
  think: <path d="M8 2.5a4 4 0 0 0-2.3 7.3c.4.3.6.7.6 1.2v.5h3.4V11c0-.5.2-.9.6-1.2A4 4 0 0 0 8 2.5ZM6.6 13.5h2.8" />,
  search: <path d="M7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM10 10l3 3" />,
  read: <path d="M4 2.5h5l3 3v8H4zM9 2.5v3h3M6 8.5h4M6 11h3" />,
  edit: <path d="M10.5 3l2.5 2.5L6.5 12H4V9.5zM9 4.5l2.5 2.5" />,
  run: <path d="M3 4.5l3 3-3 3M7.5 11.5H13" />,
  tool: <path d="M10.6 2.6a3 3 0 0 0-3.8 3.8L3 10.2 5.8 13l3.8-3.8a3 3 0 0 0 3.8-3.8L11.6 7.2 9.6 6.4 8.8 4.4z" />,
};

function format(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
}

/**
 * The working view of an AI agent: one line that says what it is doing now, and underneath,
 * every step it has taken on a rail that fills as steps finish. Folds into a summary when done.
 */
export function AgentTrace({
  steps,
  status: statusProp,
  runningLabel = "Working",
  elapsed: elapsedProp,
  collapseOnDone = true,
  defaultOpen = true,
  className,
  ...props
}: AgentTraceProps) {
  const id = useId();
  const allDone = steps.length > 0 && steps.every((s) => s.status === "done");
  const status = statusProp ?? (steps.some((s) => s.status === "error") ? "error" : allDone ? "done" : "running");
  const running = status === "running";

  const [open, setOpen] = useState(defaultOpen);
  const touched = useRef(false);

  // Own clock, used only when no elapsed time is passed in. It starts on mount and stops when the run ends.
  const [clock, setClock] = useState({ start: 0, now: 0 });
  useEffect(() => {
    const tick = () =>
      setClock((c) => {
        const now = Date.now();
        return { start: c.start || now, now };
      });
    const first = requestAnimationFrame(tick);
    const timer = running ? setInterval(tick, 250) : undefined;
    return () => {
      cancelAnimationFrame(first);
      clearInterval(timer);
    };
  }, [running]);
  const elapsed = elapsedProp ?? (clock.start ? clock.now - clock.start : 0);

  useEffect(() => {
    if (status !== "done" || !collapseOnDone || touched.current) return;
    const timer = setTimeout(() => setOpen(false), 900);
    return () => clearTimeout(timer);
  }, [status, collapseOnDone]);

  const current = [...steps].reverse().find((s) => s.status === "running");
  const doneCount = steps.filter((s) => s.status === "done").length;

  let headline: ReactNode;
  if (running) headline = current?.label ?? runningLabel;
  else if (status === "error") headline = "Stopped with an error";
  else headline = `Worked for ${format(elapsed)}`;

  return (
    <div {...props} className={cn(styles.root, className)} data-status={status} data-open={open || undefined}>
      <button
        type="button"
        className={styles.header}
        aria-expanded={open}
        aria-controls={`${id}-steps`}
        onClick={() => {
          touched.current = true;
          setOpen((v) => !v);
        }}
      >
        <span className={styles.state} aria-hidden="true">
          {running ? (
            <span className={styles.pulse} />
          ) : status === "error" ? (
            <svg width="16" height="16" viewBox="0 0 16 16" className={styles.stateIcon}>
              <circle cx="8" cy="8" r="8" className={styles.stateBg} />
              <path d="M8 4.6v4.2M8 11.2v.1" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" className={styles.stateIcon}>
              <circle cx="8" cy="8" r="8" className={styles.stateBg} />
              <path d="M4.9 8.2l2 2 4.2-4.4" pathLength={1} className={styles.drawn} />
            </svg>
          )}
        </span>
        <span key={running ? `r${current?.id ?? ""}` : status} className={cn(styles.headline, running && styles.shimmer)}>
          {headline}
        </span>
        <span className={styles.count}>
          {running ? format(elapsed) : `${doneCount} ${doneCount === 1 ? "step" : "steps"}`}
        </span>
        <svg className={styles.chevron} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </button>

      <div className={styles.fold} id={`${id}-steps`} inert={!open}>
        <div className={styles.foldInner}>
          <ol className={styles.steps} aria-label="Steps">
            {steps.map((step, i) => {
              const last = i === steps.length - 1;
              const kind = step.kind ?? "tool";
              return (
                <li
                  key={step.id}
                  className={styles.step}
                  data-status={step.status}
                  aria-current={step.status === "running" ? "step" : undefined}
                  style={{ "--i": i } as CSSProperties}
                >
                  <span className={styles.rail} aria-hidden="true">
                    <span className={styles.node}>
                      <svg width="16" height="16" viewBox="0 0 16 16" className={styles.kind}>
                        {kindIcon[kind]}
                      </svg>
                    </span>
                    {!last && (
                      <span className={styles.line}>
                        <span className={styles.lineFill} />
                      </span>
                    )}
                  </span>
                  <div className={styles.content}>
                    <div className={styles.row}>
                      <span className={cn(styles.label, step.status === "running" && styles.shimmer)}>{step.label}</span>
                      {step.meta && step.status !== "pending" && <span className={styles.meta}>{step.meta}</span>}
                      <span className={styles.srStatus}>
                        {step.status === "running" ? "in progress" : step.status === "pending" ? "waiting" : step.status}
                      </span>
                    </div>
                    {step.detail && step.status !== "pending" && <div className={styles.detail}>{step.detail}</div>}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <span className={styles.srStatus} aria-live="polite">
        {status === "done" ? `Finished in ${format(elapsed)}` : status === "error" ? "Stopped with an error" : ""}
      </span>
    </div>
  );
}

/** Small rounded tags for a step's detail: files read, sources found, tools called. */
export function AgentChips({ items }: { items: ReactNode[] }) {
  return (
    <ul className={styles.chips}>
      {items.map((item, i) => (
        <li key={i} className={styles.chip} style={{ "--i": i } as CSSProperties}>
          {item}
        </li>
      ))}
    </ul>
  );
}
