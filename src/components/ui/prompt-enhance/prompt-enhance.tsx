"use client";

import { useEffect, useId, useRef, useState, type HTMLAttributes } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./prompt-enhance.module.css";

export type PromptEnhanceProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd" | "onChange"
> & {
  value: string;
  onChange: (value: string) => void;
  /** Rewrites the prompt into a clearer one. */
  enhance: (value: string) => Promise<string>;
  placeholder?: string;
  label?: string;
};

type Phase = "edit" | "busy" | "review";

const ease = [0.23, 1, 0.32, 1] as const;

function words(text: string) {
  return text.split(/(\s+)/).filter(Boolean);
}

/**
 * A prompt box that can rewrite itself. Enhance runs a glow around the field and a
 * sheen over the text, then the better prompt writes itself in word by word with
 * what it added lit up; Keep it or Undo, and the buttons swap back.
 */
export function PromptEnhance({
  value,
  onChange,
  enhance,
  placeholder = "Describe what you want…",
  label = "Prompt",
  className,
  ...props
}: PromptEnhanceProps) {
  const id = useId();
  const [phase, setPhase] = useState<Phase>("edit");
  const [original, setOriginal] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const run = useRef(0);

  useEffect(() => {
    if (phase === "edit") area.current?.focus({ preventScroll: true });
  }, [phase]);

  async function start() {
    if (!value.trim() || phase !== "edit") return;
    const mine = ++run.current;
    setOriginal(value);
    setPhase("busy");
    const next = await enhance(value);
    if (mine !== run.current) return;
    onChange(next);
    setPhase("review");
  }

  function undo() {
    run.current += 1;
    onChange(original);
    setPhase("edit");
  }

  function keep() {
    setPhase("edit");
  }

  const known = new Set(words(original.toLowerCase()).map((w) => w.replace(/[^\w]/g, "")));
  const tokens = words(value);
  const isSpace = (t: string) => /^\s+$/.test(t);
  const order = tokens.map((_, n) => tokens.slice(0, n).filter((t) => !isSpace(t)).length);
  const chars = value.length;

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} data-phase={phase} {...props}>
        <span className={styles.glow} aria-hidden="true" />
        <div className={styles.card}>
          <label htmlFor={id} className={styles.label}>
            {label}
          </label>

          <div className={styles.field}>
            {phase === "review" ? (
              <div className={styles.review} aria-live="polite">
                {tokens.map((t, n) => {
                  if (isSpace(t)) return <span key={n}>{t}</span>;
                  const added = !known.has(t.toLowerCase().replace(/[^\w]/g, ""));
                  const i = order[n];
                  return (
                    <motion.span
                      key={n}
                      className={styles.word}
                      data-added={added || undefined}
                      initial={{ opacity: 0, filter: "blur(4px)", y: 3 }}
                      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                      transition={{ duration: 0.3, delay: Math.min(i * 0.022, 0.9), ease }}
                    >
                      {t}
                    </motion.span>
                  );
                })}
              </div>
            ) : (
              <textarea
                ref={area}
                id={id}
                className={styles.area}
                value={value}
                placeholder={placeholder}
                readOnly={phase === "busy"}
                rows={4}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "e") {
                    e.preventDefault();
                    start();
                  }
                }}
              />
            )}
            {phase === "busy" && <span className={styles.sheen} aria-hidden="true" />}
          </div>

          <div className={styles.bar}>
            <span className={styles.meta}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={phase === "review" ? "r" : "c"}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease }}
                >
                  {phase === "review" ? `+${Math.max(0, chars - original.length)} characters of detail` : `${chars} characters`}
                </motion.span>
              </AnimatePresence>
            </span>

            <div className={styles.actions}>
              <AnimatePresence mode="popLayout" initial={false}>
                {phase === "review" ? (
                  <motion.div
                    key="review"
                    className={styles.pair}
                    initial={{ opacity: 0, scale: 0.94, filter: "blur(3px)" }}
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 0.94, filter: "blur(3px)" }}
                    transition={{ duration: 0.24, ease }}
                  >
                    <button type="button" className={styles.ghost} onClick={undo}>
                      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 4 2.5 7l3 3" /><path d="M2.5 7h7a4 4 0 0 1 0 8H8" /></svg>
                      Undo
                    </button>
                    <button type="button" className={styles.solid} onClick={keep}>
                      <svg viewBox="0 0 16 16" aria-hidden="true">
                        <motion.path d="M3.5 8.5l3 3 6-7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.12, ease }} />
                      </svg>
                      Keep
                    </button>
                  </motion.div>
                ) : (
                  <motion.button
                    key="enhance"
                    type="button"
                    className={styles.enhance}
                    onClick={start}
                    disabled={!value.trim() || phase === "busy"}
                    data-busy={phase === "busy" || undefined}
                    aria-keyshortcuts="Meta+E Control+E"
                    initial={{ opacity: 0, scale: 0.94, filter: "blur(3px)" }}
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 0.94, filter: "blur(3px)" }}
                    transition={{ duration: 0.24, ease }}
                  >
                    <svg viewBox="0 0 20 20" aria-hidden="true" className={styles.sparks}>
                      <path className={styles.sparkBig} d="M9 3c.5 3.4 2.2 5.1 5.6 5.6-3.4.5-5.1 2.2-5.6 5.6-.5-3.4-2.2-5.1-5.6-5.6C6.8 8.1 8.5 6.4 9 3Z" />
                      <path className={styles.sparkSmall} d="M15.5 12.5c.2 1.4.9 2.1 2.3 2.3-1.4.2-2.1.9-2.3 2.3-.2-1.4-.9-2.1-2.3-2.3 1.4-.2 2.1-.9 2.3-2.3Z" />
                    </svg>
                    <span>{phase === "busy" ? "Enhancing" : "Enhance"}</span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
