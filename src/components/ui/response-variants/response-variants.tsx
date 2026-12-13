"use client";

import { useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./response-variants.module.css";

export type ResponseVariant = { id: string; content: ReactNode; text?: string };

export type ResponseVariantsProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  variants: ResponseVariant[];
  /** Ask for another take. Add it to variants before resolving; the card moves to it. */
  onRegenerate?: () => Promise<void>;
  label?: string;
};

const ease = [0.23, 1, 0.32, 1] as const;
const grow = { type: "spring", stiffness: 300, damping: 34, mass: 0.9 } as const;

/**
 * An AI reply with every take kept. Regenerate pours in a shimmering draft that
 * resolves into the new answer, the arrows slide between takes the way you
 * moved, the card eases to each one's height, and the counter rolls along.
 */
export function ResponseVariants({ variants, onRegenerate, label = "Assistant", className, ...props }: ResponseVariantsProps) {
  const [index, setIndex] = useState(variants.length - 1);
  const [dir, setDir] = useState(0);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [spins, setSpins] = useState(0);
  const [height, setHeight] = useState<number | "auto">("auto");
  const inner = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(variants.length);

  if (variants.length !== seen) {
    setSeen(variants.length);
    if (variants.length > seen) {
      setDir(1);
      setIndex(variants.length - 1);
    }
  }

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(t);
  }, [copied]);

  const current = variants[Math.min(index, variants.length - 1)];

  function go(by: number) {
    const next = index + by;
    if (next < 0 || next >= variants.length || busy) return;
    setDir(by);
    setIndex(next);
  }

  async function regenerate() {
    if (!onRegenerate || busy) return;
    setSpins((s) => s + 1);
    setBusy(true);
    try {
      await onRegenerate();
    } finally {
      setBusy(false);
    }
  }

  function copy() {
    const text = current?.text ?? inner.current?.innerText ?? "";
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} {...props}>
        <div className={styles.head}>
          <span className={styles.mark} data-busy={busy || undefined} aria-hidden="true">
            <svg viewBox="0 0 16 16">
              <path d="M8 1.5c.4 3.1 1.9 4.6 5 5-3.1.4-4.6 1.9-5 5-.4-3.1-1.9-4.6-5-5 3.1-.4 4.6-1.9 5-5Z" />
            </svg>
          </span>
          <span className={styles.label}>{label}</span>
          {variants.length > 1 && (
            <motion.span className={styles.draft} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.24, ease }}>
              Take {index + 1}
            </motion.span>
          )}
        </div>

        <motion.div className={styles.viewport} animate={{ height }} transition={grow} initial={false}>
          <div ref={inner} className={styles.inner} aria-live="polite" aria-busy={busy}>
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              {busy ? (
                <motion.div
                  key="draft"
                  className={styles.skeleton}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, filter: "blur(4px)", transition: { duration: 0.16 } }}
                  transition={{ duration: 0.2 }}
                >
                  {[92, 100, 78, 58].map((w, n) => (
                    <motion.span
                      key={n}
                      style={{ width: `${w}%` }}
                      initial={{ scaleX: 0.3, opacity: 0 }}
                      animate={{ scaleX: 1, opacity: 1 }}
                      transition={{ duration: 0.4, delay: n * 0.06, ease }}
                    />
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  key={current?.id}
                  className={styles.body}
                  custom={dir}
                  variants={{
                    enter: (d: number) => ({ opacity: 0, x: d * 28, filter: "blur(6px)" }),
                    center: { opacity: 1, x: 0, filter: "blur(0px)" },
                    exit: (d: number) => ({ opacity: 0, x: d * -28, filter: "blur(6px)" }),
                  }}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.34, ease }}
                >
                  {current?.content}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        <div className={styles.bar}>
          <div className={styles.pager} data-hidden={variants.length < 2 || undefined}>
            <button type="button" onClick={() => go(-1)} disabled={index === 0 || busy} aria-label="Previous take">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
            </button>
            <span className={styles.count} aria-label={`Take ${index + 1} of ${variants.length}`}>
              <span className={styles.roll}>
                <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                  <motion.span
                    key={index}
                    custom={dir}
                    variants={{
                      a: (d: number) => ({ y: d >= 0 ? 10 : -10, opacity: 0 }),
                      b: { y: 0, opacity: 1 },
                      c: (d: number) => ({ y: d >= 0 ? -10 : 10, opacity: 0 }),
                    }}
                    initial="a"
                    animate="b"
                    exit="c"
                    transition={{ duration: 0.22, ease }}
                  >
                    {index + 1}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span className={styles.of}>/ {variants.length}</span>
            </span>
            <button type="button" onClick={() => go(1)} disabled={index >= variants.length - 1 || busy} aria-label="Next take">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3.5 4.5 4.5L6 12.5" /></svg>
            </button>
          </div>

          <div className={styles.tools}>
            <button type="button" className={styles.tool} onClick={copy} aria-label={copied ? "Copied" : "Copy reply"} disabled={busy}>
              <AnimatePresence mode="popLayout" initial={false}>
                {copied ? (
                  <motion.svg key="ok" viewBox="0 0 16 16" aria-hidden="true" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.18, ease }}>
                    <motion.path d="M3.5 8.5l3 3 6-7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.28, ease }} />
                  </motion.svg>
                ) : (
                  <motion.svg key="copy" viewBox="0 0 16 16" aria-hidden="true" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.18, ease }}>
                    <rect x="5.5" y="5.5" width="8" height="8" rx="2" />
                    <path d="M10.5 3.5A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 3.5 10.5" />
                  </motion.svg>
                )}
              </AnimatePresence>
            </button>
            {onRegenerate && (
              <button type="button" className={cn(styles.tool, styles.regen)} onClick={regenerate} disabled={busy} data-busy={busy || undefined}>
                <motion.svg
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  animate={{ rotate: spins * 360 }}
                  transition={{ duration: 0.7, ease }}
                >
                  <path d="M13 8a5 5 0 1 1-1.6-3.7" />
                  <path d="M13 2.5v3h-3" />
                </motion.svg>
                <span>{busy ? "Writing" : "Regenerate"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
