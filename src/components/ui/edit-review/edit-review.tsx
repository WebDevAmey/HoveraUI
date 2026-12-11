"use client";

import { useState, type HTMLAttributes } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./edit-review.module.css";

export type DiffLine = { type: "ctx" | "add" | "del"; text: string };

export type DiffHunk = {
  id: string;
  /** First line number in the old file. */
  start: number;
  lines: DiffLine[];
  /** What the AI says this change does. */
  note?: string;
};

export type HunkState = "pending" | "accepted" | "rejected";

export type EditReviewProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onChange" | "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  file: string;
  hunks: DiffHunk[];
  onChange?: (states: Record<string, HunkState>) => void;
  /** Called with the accepted hunk ids once everything is reviewed and Apply is pressed. */
  onApply?: (accepted: string[]) => Promise<void> | void;
};

const ease = [0.23, 1, 0.32, 1] as const;
const fold = { height: { duration: 0.32, ease }, opacity: { duration: 0.18, ease } };

function visible(line: DiffLine, state: HunkState) {
  if (state === "accepted") return line.type !== "del";
  if (state === "rejected") return line.type !== "add";
  return true;
}

function Hunk({
  hunk,
  state,
  onSet,
  delay,
}: {
  hunk: DiffHunk;
  state: HunkState;
  onSet: (state: HunkState) => void;
  delay: number;
}) {
  const numbered = hunk.lines.map((line, n) => {
    const before = hunk.lines.slice(0, n);
    const skip = line.type === "add" ? "del" : "add";
    // Once decided, number the lines as they now read.
    const counted = state === "pending" ? before.filter((l) => l.type !== skip) : before.filter((l) => visible(l, state));
    return { line, n, no: hunk.start + counted.length };
  });
  const adds = hunk.lines.filter((l) => l.type === "add").length;
  const dels = hunk.lines.filter((l) => l.type === "del").length;

  return (
    <motion.section layout="position" className={styles.hunk} data-state={state} transition={{ duration: 0.3, ease }}>
      <header className={styles.hunkHead}>
        <span className={styles.hunkMeta}>
          <span className={styles.at}>@@ {hunk.start}</span>
          {hunk.note ? <span className={styles.note}>{hunk.note}</span> : null}
        </span>
        <AnimatePresence mode="popLayout" initial={false}>
          {state === "pending" ? (
            <motion.span
              key="actions"
              className={styles.actions}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.18, ease }}
            >
              <motion.button type="button" className={styles.reject} onClick={() => onSet("rejected")} whileTap={{ scale: 0.95 }} aria-label={`Reject change at line ${hunk.start}`}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
                </svg>
                Reject
              </motion.button>
              <motion.button type="button" className={styles.accept} onClick={() => onSet("accepted")} whileTap={{ scale: 0.95 }} aria-label={`Accept change at line ${hunk.start}`}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
                Accept
              </motion.button>
            </motion.span>
          ) : (
            <motion.span
              key="stamp"
              className={styles.stamp}
              initial={{ opacity: 0, scale: 0.85, rotate: -6 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 520, damping: 24, delay }}
            >
              <span className={styles.stampLabel}>{state === "accepted" ? `Accepted +${adds}` : "Rejected"}</span>
              <button type="button" className={styles.undo} onClick={() => onSet("pending")}>
                Undo
              </button>
            </motion.span>
          )}
        </AnimatePresence>
      </header>
      <div className={styles.code} role="table" aria-label={`Change at line ${hunk.start}, ${adds} added, ${dels} removed`}>
        <AnimatePresence initial={false}>
          {numbered
            .filter(({ line }) => visible(line, state))
            .map(({ line, n, no }) => (
              <motion.div
                key={n}
                role="row"
                className={styles.line}
                data-type={line.type}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ ...fold, delay }}
              >
                <span role="cell" className={styles.no}>
                  {no}
                </span>
                <span role="cell" className={styles.sign} aria-label={line.type === "add" ? "added" : line.type === "del" ? "removed" : undefined}>
                  {state === "pending" ? (line.type === "add" ? "+" : line.type === "del" ? "−" : "") : ""}
                </span>
                <span role="cell" className={styles.text}>
                  {line.text || " "}
                </span>
              </motion.div>
            ))}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}

/**
 * Review an AI's proposed edit hunk by hunk. Accepting folds the old lines away and
 * settles the new ones into place; rejecting does the opposite. Every choice can be
 * undone, and Apply lights up once nothing is left to review.
 */
export function EditReview({ file, hunks, onChange, onApply, className, ...props }: EditReviewProps) {
  const [states, setStates] = useState<Record<string, HunkState>>(() =>
    Object.fromEntries(hunks.map((h) => [h.id, "pending" as HunkState])),
  );
  const [delays, setDelays] = useState<Record<string, number>>({});
  const [applied, setApplied] = useState<"idle" | "busy" | "done">("idle");

  const reviewed = hunks.filter((h) => states[h.id] !== "pending").length;
  const pending = hunks.filter((h) => states[h.id] === "pending");
  const added = pending.reduce((sum, h) => sum + h.lines.filter((l) => l.type === "add").length, 0);
  const removed = pending.reduce((sum, h) => sum + h.lines.filter((l) => l.type === "del").length, 0);
  const done = reviewed === hunks.length;

  function update(next: Record<string, HunkState>, wave: Record<string, number> = {}) {
    setStates(next);
    setDelays(wave);
    setApplied("idle");
    onChange?.(next);
  }

  function setOne(hunkId: string, state: HunkState) {
    update({ ...states, [hunkId]: state });
  }

  function setAll(state: HunkState) {
    const wave: Record<string, number> = {};
    pending.forEach((h, n) => {
      wave[h.id] = n * 0.07;
    });
    update({ ...states, ...Object.fromEntries(pending.map((h) => [h.id, state])) }, wave);
  }

  async function apply() {
    if (!done || applied !== "idle") return;
    setApplied("busy");
    try {
      await onApply?.(hunks.filter((h) => states[h.id] === "accepted").map((h) => h.id));
      setApplied("done");
    } catch {
      setApplied("idle");
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} {...props}>
        <header className={styles.head}>
          <span className={styles.file}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 1.5h5l3.5 3.5v9.5H4z" />
              <path d="M9 1.5V5h3.5" />
            </svg>
            <span className={styles.fileName}>{file}</span>
          </span>
          <span className={styles.counts} aria-live="polite">
            <span className={styles.plus}>
              +
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={added} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} transition={{ duration: 0.2, ease }}>
                  {added}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className={styles.minus}>
              −
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={removed} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} transition={{ duration: 0.2, ease }}>
                  {removed}
                </motion.span>
              </AnimatePresence>
            </span>
          </span>
        </header>

        <div className={styles.progress} aria-hidden="true">
          {hunks.map((h) => (
            <span key={h.id} className={styles.tick} data-state={states[h.id]} />
          ))}
        </div>

        <div className={styles.hunks}>
          {hunks.map((h) => (
            <Hunk key={h.id} hunk={h} state={states[h.id]} onSet={(s) => setOne(h.id, s)} delay={delays[h.id] ?? 0} />
          ))}
        </div>

        <footer className={styles.foot}>
          <span className={styles.status}>
            {reviewed} of {hunks.length} reviewed
          </span>
          <AnimatePresence mode="popLayout" initial={false}>
            {!done ? (
              <motion.span
                key="bulk"
                className={styles.bulk}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.2, ease }}
              >
                <button type="button" className={styles.link} onClick={() => setAll("rejected")}>
                  Reject all
                </button>
                <button type="button" className={styles.link} onClick={() => setAll("accepted")}>
                  Accept all
                </button>
              </motion.span>
            ) : (
              <motion.button
                key="apply"
                type="button"
                className={styles.apply}
                data-state={applied}
                onClick={apply}
                disabled={applied !== "idle"}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: "spring", stiffness: 480, damping: 28 }}
                whileTap={{ scale: 0.96 }}
              >
                <span className={styles.spinner} aria-hidden="true" />
                <svg viewBox="0 0 16 16" className={styles.applyTick} aria-hidden="true">
                  <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
                </svg>
                {applied === "done" ? "Applied" : applied === "busy" ? "Applying" : "Apply changes"}
              </motion.button>
            )}
          </AnimatePresence>
        </footer>
      </div>
    </MotionConfig>
  );
}
