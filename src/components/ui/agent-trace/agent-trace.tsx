"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { AnimatePresence, MotionConfig, motion, type Transition } from "motion/react";
import { cn } from "@/lib/cn";
import { ThinkingOrb, type ThinkingOrbVariant } from "@/components/ui/thinking-orb/thinking-orb";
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
  /** Tool output the reader can open: an AgentDiff, an AgentTerminal or anything else. */
  output?: ReactNode;
  status: AgentStepStatus;
};

export type AgentTraceProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  steps: AgentStep[];
  /** Overall state. Worked out from the steps when left out. */
  status?: "running" | "done" | "error" | "stopped";
  /** Header while running and no step is live. */
  runningLabel?: ReactNode;
  /** Elapsed time in ms. Leave it out and the trace keeps its own clock from mount. */
  elapsed?: number;
  /** Folds the steps away a moment after the run finishes, unless the reader opened them. */
  collapseOnDone?: boolean;
  defaultOpen?: boolean;
  /** Shows a Stop button while running. */
  onStop?: () => void;
};

const kindIcon: Record<AgentStepKind, ReactNode> = {
  think: <path d="M8 2.5a4 4 0 0 0-2.3 7.3c.4.3.6.7.6 1.2v.5h3.4V11c0-.5.2-.9.6-1.2A4 4 0 0 0 8 2.5ZM6.6 13.5h2.8" />,
  search: <path d="M7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM10 10l3 3" />,
  read: <path d="M4 2.5h5l3 3v8H4zM9 2.5v3h3M6 8.5h4M6 11h3" />,
  edit: <path d="M10.5 3l2.5 2.5L6.5 12H4V9.5zM9 4.5l2.5 2.5" />,
  run: <path d="M3 4.5l3 3-3 3M7.5 11.5H13" />,
  tool: <path d="M10.6 2.6a3 3 0 0 0-3.8 3.8L3 10.2 5.8 13l3.8-3.8a3 3 0 0 0 3.8-3.8L11.6 7.2 9.6 6.4 8.8 4.4z" />,
};

/**
 * The header always shows the matrix orb, so the run reads as one steady process. Each step shows
 * an orb for its own kind of work, so the live step says what it is doing at a glance.
 */
const kindOrb: Record<AgentStepKind, ThinkingOrbVariant> = {
  think: "sparkle",
  search: "radar",
  read: "glance",
  edit: "scribe",
  run: "signal",
  tool: "atom",
};

/** Size changes: soft, no overshoot. */
const grow: Transition = { type: "spring", stiffness: 260, damping: 34, mass: 0.9 };
/** Small things settling into place. */
const settle: Transition = { type: "spring", stiffness: 420, damping: 32, mass: 0.7 };
const fade: Transition = { duration: 0.22, ease: [0.16, 1, 0.3, 1] };

function format(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
}

/**
 * The working view of an AI agent: one line that says what it is doing now, and underneath,
 * every step it has taken on a rail that fills as steps finish. Tool steps open to show their
 * output. Folds into a summary when done.
 */
export function AgentTrace({
  steps,
  status: statusProp,
  runningLabel = "Working",
  elapsed: elapsedProp,
  collapseOnDone = true,
  defaultOpen = true,
  onStop,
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
    const timer = setTimeout(() => setOpen(false), 1100);
    return () => clearTimeout(timer);
  }, [status, collapseOnDone]);

  const current = [...steps].reverse().find((s) => s.status === "running");
  const doneCount = steps.filter((s) => s.status === "done").length;

  let headline: ReactNode;
  let headKey: string;
  if (running) {
    headline = current?.label ?? runningLabel;
    headKey = `r-${current?.id ?? ""}`;
  } else if (status === "error") {
    headline = "Stopped with an error";
    headKey = "error";
  } else if (status === "stopped") {
    headline = `Stopped after ${format(elapsed)}`;
    headKey = "stopped";
  } else {
    headline = `Worked for ${format(elapsed)}`;
    headKey = "done";
  }

  return (
    <MotionConfig reducedMotion="user">
      <div {...props} className={cn(styles.root, className)} data-status={status} data-open={open || undefined}>
        <div className={styles.header}>
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={open}
            aria-controls={`${id}-steps`}
            onClick={() => {
              touched.current = true;
              setOpen((v) => !v);
            }}
          >
            <span className={styles.state} aria-hidden="true">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={status}
                  className={styles.stateInner}
                  initial={{ scale: 0.6, opacity: 0, filter: "blur(2px)" }}
                  animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
                  exit={{ scale: 0.6, opacity: 0, filter: "blur(2px)" }}
                  transition={settle}
                >
                  {running ? (
                    <ThinkingOrb
                      variant="matrix"
                      size={18}
                      aria-hidden="true"
                      role="presentation"
                    />
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 18 18" className={styles.stateIcon}>
                      <circle cx="9" cy="9" r="9" className={styles.stateBg} />
                      {status === "done" ? (
                        <motion.path
                          d="M5.4 9.3l2.4 2.3 4.8-5"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.32, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                        />
                      ) : status === "stopped" ? (
                        <rect x="6.2" y="6.2" width="5.6" height="5.6" rx="1.2" className={styles.stopGlyph} />
                      ) : (
                        <path d="M9 5.2v4.6M9 12.6v.1" />
                      )}
                    </svg>
                  )}
                </motion.span>
              </AnimatePresence>
            </span>

            <span className={styles.headlineWrap}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={headKey}
                  className={cn(styles.headline, running && styles.shimmer)}
                  initial={{ y: 12, opacity: 0, filter: "blur(4px)" }}
                  animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                  exit={{ y: -12, opacity: 0, filter: "blur(4px)" }}
                  transition={settle}
                >
                  {headline}
                </motion.span>
              </AnimatePresence>
            </span>

            <span className={styles.count}>
              {running ? format(elapsed) : `${doneCount} ${doneCount === 1 ? "step" : "steps"}`}
            </span>
            <motion.svg
              className={styles.chevron}
              width="12"
              height="12"
              viewBox="0 0 12 12"
              aria-hidden="true"
              animate={{ rotate: open ? 180 : 0 }}
              transition={settle}
            >
              <path d="M3 4.5l3 3 3-3" />
            </motion.svg>
          </button>

          <AnimatePresence initial={false}>
            {running && onStop && (
              <motion.button
                type="button"
                className={styles.stop}
                onClick={onStop}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={settle}
                whileTap={{ scale: 0.92 }}
              >
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <rect x="1.5" y="1.5" width="7" height="7" rx="1.5" />
                </svg>
                Stop
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="fold"
              id={`${id}-steps`}
              className={styles.fold}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ height: grow, opacity: fade }}
            >
              <ol className={styles.steps} aria-label="Steps">
                <AnimatePresence initial={false}>
                  {steps.map((step, i) => (
                    <StepRow key={step.id} step={step} last={i === steps.length - 1} />
                  ))}
                </AnimatePresence>
              </ol>
            </motion.div>
          )}
        </AnimatePresence>

        <span className={styles.srOnly} aria-live="polite">
          {status === "done"
            ? `Finished in ${format(elapsed)}`
            : status === "error"
              ? "Stopped with an error"
              : status === "stopped"
                ? "Stopped"
                : ""}
        </span>
      </div>
    </MotionConfig>
  );
}

function StepRow({ step, last }: { step: AgentStep; last: boolean }) {
  const outputId = useId();
  const [showOutput, setShowOutput] = useState(false);
  const kind = step.kind ?? "tool";
  const started = step.status !== "pending";
  const expandable = Boolean(step.output) && started;
  const live = step.status === "running";

  const label = (
    <>
      <span className={cn(styles.label, live && styles.shimmer)}>{step.label}</span>
      <AnimatePresence initial={false}>
        {step.meta && started && (
          <motion.span
            className={styles.meta}
            initial={{ opacity: 0, x: 6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={settle}
          >
            {step.meta}
          </motion.span>
        )}
      </AnimatePresence>
      {expandable && (
        <motion.svg
          className={styles.caret}
          width="10"
          height="10"
          viewBox="0 0 10 10"
          aria-hidden="true"
          animate={{ rotate: showOutput ? 90 : 0 }}
          transition={settle}
        >
          <path d="M3.5 2l3 3-3 3" />
        </motion.svg>
      )}
      <span className={styles.srOnly}>
        {live ? "in progress" : step.status === "pending" ? "waiting" : step.status}
      </span>
    </>
  );

  return (
    <motion.li
      className={styles.step}
      data-status={step.status}
      aria-current={live ? "step" : undefined}
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ height: grow, opacity: fade }}
    >
      <div className={styles.stepInner}>
        <span className={styles.rail} aria-hidden="true">
          <span className={styles.node}>
            <AnimatePresence mode="popLayout" initial={false}>
              {live ? (
                <motion.span
                  key="orb"
                  className={styles.nodeGlyph}
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0, filter: "blur(2px)" }}
                  transition={settle}
                >
                  <ThinkingOrb variant={kindOrb[kind]} size={14} aria-hidden="true" role="presentation" />
                </motion.span>
              ) : (
                <motion.span
                  key="icon"
                  className={styles.nodeGlyph}
                  initial={{ scale: 0.6, opacity: 0, filter: "blur(2px)" }}
                  animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  transition={settle}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" className={styles.kind}>
                    {kindIcon[kind]}
                  </svg>
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          {!last && (
            <span className={styles.line}>
              <motion.span
                className={styles.lineFill}
                initial={false}
                animate={{ scaleY: step.status === "done" ? 1 : 0 }}
                transition={grow}
              />
            </span>
          )}
        </span>

        <div className={styles.content}>
          {expandable ? (
            <button
              type="button"
              className={cn(styles.row, styles.rowButton)}
              aria-expanded={showOutput}
              aria-controls={outputId}
              onClick={() => setShowOutput((v) => !v)}
            >
              {label}
            </button>
          ) : (
            <div className={styles.row}>{label}</div>
          )}

          {step.detail && started && (
            <motion.div
              className={styles.detail}
              initial={{ opacity: 0, y: 4, filter: "blur(3px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ ...settle, delay: 0.06 }}
            >
              {step.detail}
            </motion.div>
          )}

          <AnimatePresence initial={false}>
            {expandable && showOutput && (
              <motion.div
                key="output"
                id={outputId}
                className={styles.outputWrap}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ height: grow, opacity: fade }}
              >
                <div className={styles.output}>{step.output}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.li>
  );
}

/** Small rounded tags for a step's detail: files read, sources found, tools called. */
export function AgentChips({ items }: { items: ReactNode[] }) {
  return (
    <ul className={styles.chips}>
      {items.map((item, i) => (
        <motion.li
          key={i}
          className={styles.chip}
          initial={{ opacity: 0, y: 4, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...settle, delay: 0.08 + i * 0.05 }}
        >
          {item}
        </motion.li>
      ))}
    </ul>
  );
}

/**
 * A compact diff for an edit step. Lines starting with "+" are added, "-" removed, anything else
 * is context.
 */
export function AgentDiff({ file, lines }: { file: string; lines: string[] }) {
  const added = lines.filter((l) => l.startsWith("+")).length;
  const removed = lines.filter((l) => l.startsWith("-")).length;
  return (
    <div className={styles.diff}>
      <div className={styles.outputHead}>
        <span className={styles.outputTitle}>{file}</span>
        <span className={styles.diffStat}>
          <span data-tone="add">+{added}</span> <span data-tone="del">−{removed}</span>
        </span>
      </div>
      <pre className={styles.diffBody}>
        {lines.map((line, i) => {
          const tone = line.startsWith("+") ? "add" : line.startsWith("-") ? "del" : "ctx";
          return (
            <span key={i} className={styles.diffLine} data-tone={tone} style={{ "--i": i } as CSSProperties}>
              <span className={styles.diffSign} aria-hidden="true">
                {tone === "add" ? "+" : tone === "del" ? "−" : " "}
              </span>
              <span className={styles.srOnly}>{tone === "add" ? "added: " : tone === "del" ? "removed: " : ""}</span>
              {tone === "ctx" ? line.replace(/^ /, "") : line.slice(1)}
              {"\n"}
            </span>
          );
        })}
      </pre>
    </div>
  );
}

/** Terminal output for a run step: the command, then its lines. A line starting with "✓" reads as a pass. */
export function AgentTerminal({ command, lines }: { command: string; lines: string[] }) {
  return (
    <div className={styles.terminal}>
      <pre className={styles.terminalBody}>
        <span className={styles.prompt}>
          <span aria-hidden="true">$ </span>
          {command}
          {"\n"}
        </span>
        {lines.map((line, i) => (
          <motion.span
            key={i}
            className={styles.termLine}
            data-tone={line.startsWith("✓") ? "pass" : line.startsWith("✗") ? "fail" : undefined}
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...fade, delay: 0.05 + i * 0.04 }}
          >
            {line}
            {"\n"}
          </motion.span>
        ))}
      </pre>
    </div>
  );
}
