"use client";

import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
  type Transition,
} from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./onboarding-checklist.module.css";

export type ChecklistStep = {
  id: string;
  title: string;
  description?: ReactNode;
  /** A button inside the open step. Pressing it runs onClick, then marks the step done. */
  action?: { label: string; onClick?: () => void };
};

export type OnboardingChecklistProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  title: ReactNode;
  steps: ChecklistStep[];
  /** Ids of finished steps, when you control them. */
  completed?: string[];
  defaultCompleted?: string[];
  onCompletedChange?: (completed: string[]) => void;
  /** Heading once every step is done. */
  doneTitle?: ReactNode;
  /** Shows a dismiss button once every step is done. */
  onDismiss?: () => void;
};

const settle: Transition = { type: "spring", stiffness: 420, damping: 30, mass: 0.7 };
const grow: Transition = { type: "spring", stiffness: 300, damping: 34, mass: 0.9 };

/**
 * A "get started" card: a ring fills as steps are checked off, the finished step strikes through
 * and folds, the next one opens on its own, and the whole card celebrates once everything is done.
 */
export function OnboardingChecklist({
  title,
  steps,
  completed: completedProp,
  defaultCompleted = [],
  onCompletedChange,
  doneTitle = "You're all set",
  onDismiss,
  className,
  ...props
}: OnboardingChecklistProps) {
  const id = useId();
  const [own, setOwn] = useState<string[]>(defaultCompleted);
  const completed = completedProp ?? own;
  const done = new Set(completed);
  const firstOpen = steps.find((s) => !done.has(s.id))?.id ?? null;
  const [open, setOpen] = useState<string | null>(firstOpen);
  const allDone = steps.length > 0 && steps.every((s) => done.has(s.id));
  const advance = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(advance.current), []);

  const set = (next: string[]) => {
    if (completedProp === undefined) setOwn(next);
    onCompletedChange?.(next);
  };

  const toggle = (stepId: string) => {
    clearTimeout(advance.current);
    if (done.has(stepId)) {
      set(completed.filter((c) => c !== stepId));
      setOpen(stepId);
      return;
    }
    const next = [...completed, stepId];
    set(next);
    // Let the check land, then open the next unfinished step.
    const after = steps.find((s, i) => i > steps.findIndex((x) => x.id === stepId) && !next.includes(s.id)) ?? steps.find((s) => !next.includes(s.id));
    advance.current = setTimeout(() => setOpen(after?.id ?? null), 420);
  };

  const count = steps.filter((s) => done.has(s.id)).length;

  return (
    <MotionConfig reducedMotion="user">
      <div {...props} className={cn(styles.root, className)} data-done={allDone || undefined}>
        <div className={styles.header}>
          <div className={styles.headText}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.h3
                key={allDone ? "done" : "todo"}
                className={styles.title}
                initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                transition={settle}
              >
                {allDone ? doneTitle : title}
              </motion.h3>
            </AnimatePresence>
            <p className={styles.sub} aria-live="polite">
              {allDone ? `All ${steps.length} steps finished` : `${count} of ${steps.length} done`}
            </p>
          </div>
          <Ring value={steps.length ? count / steps.length : 0} done={allDone} />
        </div>

        <AnimatePresence initial={false}>
          {!allDone && (
            <motion.ol
              key="steps"
              className={styles.steps}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ height: grow, opacity: { duration: 0.2 } }}
            >
              {steps.map((step) => {
                const isDone = done.has(step.id);
                const isOpen = open === step.id && !isDone;
                const bodyId = `${id}-${step.id}`;
                return (
                  <li key={step.id} className={styles.step} data-done={isDone || undefined} data-open={isOpen || undefined}>
                    <div className={styles.row}>
                      <motion.button
                        type="button"
                        className={styles.check}
                        aria-pressed={isDone}
                        aria-label={`${isDone ? "Mark not done" : "Mark done"}: ${step.title}`}
                        onClick={() => toggle(step.id)}
                        whileTap={{ scale: 0.85 }}
                      >
                        <motion.span
                          className={styles.checkFill}
                          initial={false}
                          animate={{ scale: isDone ? 1 : 0, opacity: isDone ? 1 : 0 }}
                          transition={settle}
                        />
                        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                          <motion.path
                            d="M6 10.4l2.6 2.5L14 7.4"
                            initial={false}
                            animate={{ pathLength: isDone ? 1 : 0, opacity: isDone ? 1 : 0 }}
                            transition={{ duration: 0.28, delay: isDone ? 0.1 : 0, ease: [0.16, 1, 0.3, 1] }}
                          />
                        </svg>
                      </motion.button>
                      <button
                        type="button"
                        className={styles.stepTitle}
                        aria-expanded={isOpen}
                        aria-controls={bodyId}
                        disabled={isDone}
                        onClick={() => setOpen(isOpen ? null : step.id)}
                      >
                        <span className={styles.titleText}>
                          {step.title}
                          <motion.span
                            className={styles.strike}
                            initial={false}
                            animate={{ scaleX: isDone ? 1 : 0 }}
                            transition={{ duration: 0.32, ease: [0.65, 0, 0.35, 1] }}
                            aria-hidden="true"
                          />
                        </span>
                        {!isDone && (
                          <motion.svg
                            className={styles.chevron}
                            width="12"
                            height="12"
                            viewBox="0 0 12 12"
                            aria-hidden="true"
                            animate={{ rotate: isOpen ? 180 : 0 }}
                            transition={settle}
                          >
                            <path d="M3 4.5l3 3 3-3" />
                          </motion.svg>
                        )}
                      </button>
                    </div>
                    <AnimatePresence initial={false}>
                      {isOpen && (step.description || step.action) && (
                        <motion.div
                          key="body"
                          id={bodyId}
                          className={styles.body}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ height: grow, opacity: { duration: 0.2 } }}
                        >
                          <motion.div
                            className={styles.bodyInner}
                            initial={{ y: -6, filter: "blur(3px)" }}
                            animate={{ y: 0, filter: "blur(0px)" }}
                            exit={{ y: -6, filter: "blur(3px)" }}
                            transition={settle}
                          >
                            {step.description && <p className={styles.description}>{step.description}</p>}
                            {step.action && (
                              <motion.button
                                type="button"
                                className={styles.action}
                                whileTap={{ scale: 0.96 }}
                                onClick={() => {
                                  step.action?.onClick?.();
                                  toggle(step.id);
                                }}
                              >
                                {step.action.label}
                                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                                  <path d="M2.5 6h7M6.5 3l3 3-3 3" />
                                </svg>
                              </motion.button>
                            )}
                          </motion.div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </li>
                );
              })}
            </motion.ol>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {allDone && (
            <motion.div
              key="done"
              className={styles.doneRow}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ ...settle, delay: 0.15 }}
            >
              <p className={styles.description}>Everything is in place. You can find these again in Settings.</p>
              {onDismiss && (
                <button type="button" className={styles.dismiss} onClick={onDismiss}>
                  Dismiss
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

const R = 17;
const C = 2 * Math.PI * R;

function Ring({ value, done }: { value: number; done: boolean }) {
  const reduce = useReducedMotion();
  const spring = useSpring(value, { stiffness: 140, damping: 22, mass: 0.8 });
  useEffect(() => {
    if (reduce) spring.jump(value);
    else spring.set(value);
  }, [value, spring, reduce]);
  const offset = useTransform(spring, (v) => C * (1 - v));
  const percent = useTransform(spring, (v) => `${Math.round(v * 100)}%`);

  return (
    <div className={styles.ring} aria-hidden="true">
      <svg width="44" height="44" viewBox="0 0 44 44">
        <circle cx="22" cy="22" r={R} className={styles.track} />
        <motion.circle
          cx="22"
          cy="22"
          r={R}
          className={styles.arc}
          strokeDasharray={C}
          style={{ strokeDashoffset: offset }}
          transform="rotate(-90 22 22)"
        />
      </svg>
      <AnimatePresence mode="popLayout" initial={false}>
        {done ? (
          <motion.svg
            key="check"
            className={styles.ringCheck}
            width="16"
            height="16"
            viewBox="0 0 16 16"
            initial={{ scale: 0.3, opacity: 0, rotate: -30 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 18 }}
          >
            <path d="M3.5 8.4l3 2.9 6-6.3" />
          </motion.svg>
        ) : (
          <motion.span key="pct" className={styles.percent} exit={{ scale: 0.5, opacity: 0 }} transition={settle}>
            {percent}
          </motion.span>
        )}
      </AnimatePresence>
      {done && !reduce && <Burst />}
    </div>
  );
}

/** A small ring of sparks thrown out of the progress ring when the last step lands. */
function Burst() {
  const sparks = Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * Math.PI * 2;
    const dist = 30 + (i % 3) * 6;
    return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, hue: [150, 210, 40, 280][i % 4] };
  });
  return (
    <span className={styles.burst}>
      {sparks.map((s, i) => (
        <motion.span
          key={i}
          className={styles.spark}
          style={{ background: `oklch(0.75 0.16 ${s.hue})` }}
          initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
          animate={{ x: s.x, y: s.y, scale: [0.4, 1, 0], opacity: [1, 1, 0] }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1], delay: 0.05 }}
        />
      ))}
    </span>
  );
}
