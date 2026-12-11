"use client";

import { useState, type HTMLAttributes } from "react";
import { AnimatePresence, MotionConfig, motion, type Transition } from "motion/react";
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
const spring: Transition = { type: "spring", stiffness: 320, damping: 36, mass: 0.9 };
const snappy: Transition = { type: "spring", stiffness: 560, damping: 32 };

function visible(line: DiffLine, state: HunkState) {
  if (state === "accepted") return line.type !== "del";
  if (state === "rejected") return line.type !== "add";
  return true;
}

/** A small number that rolls up or down when it changes. */
function Roll({ value }: { value: number }) {
  return (
    <span className={styles.roll}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: "-90%", opacity: 0, filter: "blur(2px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: "90%", opacity: 0, filter: "blur(2px)" }}
          transition={{ duration: 0.28, ease }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Mark({ state, index }: { state: HunkState; index: number }) {
  return (
    <span className={styles.mark} data-state={state} aria-hidden="true">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={state}
          className={styles.markInner}
          initial={{ scale: 0.6, opacity: 0, rotate: -30 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={{ scale: 0.6, opacity: 0, rotate: 30 }}
          transition={snappy}
        >
          {state === "pending" ? (
            index + 1
          ) : (
            <svg viewBox="0 0 16 16">
              <path d={state === "accepted" ? "M3.5 8.5l3 3 6-7" : "M4.5 4.5l7 7M11.5 4.5l-7 7"} pathLength={1} />
            </svg>
          )}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Hunk({
  hunk,
  index,
  state,
  onSet,
  delay,
}: {
  hunk: DiffHunk;
  index: number;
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
    <motion.section
      className={styles.hunk}
      data-state={state}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease, delay: 0.08 + index * 0.05 }}
    >
      <header className={styles.hunkHead}>
        <Mark state={state} index={index} />
        <span className={styles.hunkMeta}>
          {hunk.note ? <span className={styles.note}>{hunk.note}</span> : null}
          <span className={styles.at}>
            Line {hunk.start}
            {adds ? <span className={styles.atAdd}>+{adds}</span> : null}
            {dels ? <span className={styles.atDel}>−{dels}</span> : null}
          </span>
        </span>
        <span className={styles.slot}>
          <AnimatePresence mode="popLayout" initial={false}>
            {state === "pending" ? (
              <motion.span
                key="actions"
                className={styles.actions}
                initial={{ opacity: 0, x: 8, filter: "blur(3px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: -8, filter: "blur(3px)" }}
                transition={{ duration: 0.24, ease }}
              >
                <motion.button
                  type="button"
                  className={styles.reject}
                  onClick={() => onSet("rejected")}
                  whileTap={{ scale: 0.94 }}
                  aria-label={`Reject change at line ${hunk.start}`}
                >
                  Reject
                </motion.button>
                <motion.button
                  type="button"
                  className={styles.accept}
                  onClick={() => onSet("accepted")}
                  whileTap={{ scale: 0.94 }}
                  aria-label={`Accept change at line ${hunk.start}`}
                >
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
                initial={{ opacity: 0, x: 8, scale: 0.96, filter: "blur(3px)" }}
                animate={{ opacity: 1, x: 0, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: -8, filter: "blur(3px)" }}
                transition={{ ...snappy, delay }}
              >
                <span className={styles.stampLabel}>{state === "accepted" ? "Accepted" : "Rejected"}</span>
                <button type="button" className={styles.undo} onClick={() => onSet("pending")}>
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M5.5 4L3 6.5 5.5 9M3 6.5h6.5a3.5 3.5 0 0 1 0 7H8" />
                  </svg>
                  Undo
                </button>
              </motion.span>
            )}
          </AnimatePresence>
        </span>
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
                initial={{ height: 0, opacity: 0, x: line.type === "del" ? -10 : 10 }}
                animate={{ height: "auto", opacity: 1, x: 0 }}
                exit={{ height: 0, opacity: 0, x: line.type === "del" ? -10 : 10 }}
                transition={{ height: { ...spring, delay }, opacity: { duration: 0.22, ease, delay }, x: { ...spring, delay } }}
              >
                <span role="cell" className={styles.no}>
                  {no}
                </span>
                <span
                  role="cell"
                  className={styles.sign}
                  aria-label={line.type === "add" ? "added" : line.type === "del" ? "removed" : undefined}
                >
                  {line.type === "add" ? "+" : line.type === "del" ? "−" : ""}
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

  const slash = file.lastIndexOf("/");
  const dir = slash >= 0 ? file.slice(0, slash + 1) : "";
  const name = slash >= 0 ? file.slice(slash + 1) : file;
  const ext = name.includes(".") ? name.split(".").pop()!.slice(0, 3).toUpperCase() : "TXT";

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
      wave[h.id] = n * 0.06;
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
      <div className={cn(styles.root, className)} data-done={done || undefined} {...props}>
        <header className={styles.head}>
          <span className={styles.fileIcon} aria-hidden="true">
            {ext}
          </span>
          <span className={styles.file}>
            <span className={styles.fileName}>{name}</span>
            {dir ? <span className={styles.fileDir}>{dir}</span> : null}
          </span>
          <span className={styles.counts} aria-live="polite">
            <span className={styles.plus}>
              +<Roll value={added} />
            </span>
            <span className={styles.minus}>
              −<Roll value={removed} />
            </span>
          </span>
        </header>

        <div className={styles.progress} aria-hidden="true">
          {hunks.map((h) => (
            <span key={h.id} className={styles.track}>
              <span className={styles.fill} data-state={states[h.id]} style={{ transitionDelay: `${(delays[h.id] ?? 0) * 1000}ms` }} />
            </span>
          ))}
        </div>

        <div className={styles.hunks}>
          {hunks.map((h, n) => (
            <Hunk key={h.id} hunk={h} index={n} state={states[h.id]} onSet={(s) => setOne(h.id, s)} delay={delays[h.id] ?? 0} />
          ))}
        </div>

        <footer className={styles.foot}>
          <span className={styles.status}>
            <Roll value={reviewed} /> of {hunks.length} reviewed
          </span>
          <span className={styles.slot}>
            <AnimatePresence mode="popLayout" initial={false}>
              {!done ? (
                <motion.span
                  key="bulk"
                  className={styles.bulk}
                  initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
                  transition={{ duration: 0.24, ease }}
                >
                  <button type="button" className={styles.link} onClick={() => setAll("rejected")}>
                    Reject all
                  </button>
                  <button type="button" className={styles.link} data-strong onClick={() => setAll("accepted")}>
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
                  initial={{ opacity: 0, y: 6, scale: 0.96, filter: "blur(3px)" }}
                  animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
                  transition={snappy}
                  whileTap={{ scale: 0.96 }}
                >
                  <span className={styles.spinner} aria-hidden="true" />
                  <svg viewBox="0 0 16 16" className={styles.applyTick} aria-hidden="true">
                    <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
                  </svg>
                  <span className={styles.applyLabel}>
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={applied}
                        initial={{ y: 10, opacity: 0, filter: "blur(2px)" }}
                        animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                        exit={{ y: -10, opacity: 0, filter: "blur(2px)" }}
                        transition={{ duration: 0.22, ease }}
                      >
                        {applied === "done" ? "Applied" : applied === "busy" ? "Applying" : "Apply changes"}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </motion.button>
              )}
            </AnimatePresence>
          </span>
        </footer>
      </div>
    </MotionConfig>
  );
}
