"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { AnimatePresence, MotionConfig, animate, motion, useMotionValue, useTransform } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./context-meter.module.css";

export type ContextSegment = {
  id: string;
  label: string;
  tokens: number;
  color?: string;
};

export type ContextMeterProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  segments: ContextSegment[];
  /** Size of the context window in tokens. */
  limit: number;
  /** Pass to show the Compact button. Resolve when the new segments are in. */
  onCompact?: () => Promise<void> | void;
  /** Where the panel opens relative to the pill. */
  side?: "top" | "bottom";
};

const ease = [0.23, 1, 0.32, 1] as const;
const palette = ["#8a8f98", "#d0713a", "#2f6fe4", "#8a4fd8", "#1f9d5a"];

function short(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1).replace(/\.0$/, "")}k`;
  return String(Math.round(n));
}

/** A number that rolls to its new value instead of jumping. */
function Rolling({ value, format }: { value: number; format: (n: number) => string }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, format);
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.6, ease });
    return () => controls.stop();
  }, [mv, value]);
  return <motion.span className={styles.rolling}>{text}</motion.span>;
}

/**
 * How full an AI conversation's context window is. A ring in the pill fills segment
 * by segment; open it for a stacked bar and legend where hovering a row lights its
 * slice, and Compact squeezes the conversation back down.
 */
export function ContextMeter({ segments, limit, onCompact, side = "top", className, ...props }: ContextMeterProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [compacting, setCompacting] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const used = segments.reduce((sum, s) => sum + s.tokens, 0);
  const ratio = Math.min(1, used / limit);
  const level = ratio >= 0.9 ? "full" : ratio >= 0.7 ? "warm" : "ok";
  const colored = segments.map((s, n) => ({ ...s, color: s.color ?? palette[n % palette.length] }));

  useEffect(() => {
    if (!open) return;
    function onDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function compact() {
    if (!onCompact || compacting) return;
    setCompacting(true);
    try {
      await onCompact();
    } finally {
      setCompacting(false);
    }
  }

  // Ring arcs: each segment starts where the last ended.
  const arcs = colored.map((s, n) => {
    const start = Math.min(1, colored.slice(0, n).reduce((sum, p) => sum + p.tokens, 0) / limit);
    return { ...s, start, len: Math.min(s.tokens / limit, 1 - start) };
  });

  return (
    <MotionConfig reducedMotion="user">
      <div ref={root} className={cn(styles.root, className)} data-side={side} data-level={level} {...props}>
        <motion.button
          type="button"
          className={styles.pill}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          aria-label={`Context ${Math.round(ratio * 100)}% used`}
          onClick={() => setOpen((o) => !o)}
          whileTap={{ scale: 0.96 }}
        >
          <svg viewBox="0 0 20 20" className={styles.ring} aria-hidden="true">
            <circle cx="10" cy="10" r="7.5" className={styles.ringTrack} pathLength={1} />
            {arcs.map((a) => (
              <circle
                key={a.id}
                cx="10"
                cy="10"
                r="7.5"
                pathLength={1}
                className={styles.ringArc}
                data-dim={(focus && focus !== a.id) || undefined}
                style={{
                  stroke: a.color,
                  strokeDasharray: `${Math.max(0, a.len - 0.012)} 1`,
                  strokeDashoffset: -a.start,
                }}
              />
            ))}
          </svg>
          <span className={styles.pct}>
            <Rolling value={ratio * 100} format={(n) => `${Math.round(n)}%`} />
          </span>
        </motion.button>

        <AnimatePresence>
          {open ? (
            <motion.div
              id={`${id}-panel`}
              role="dialog"
              aria-label="Context window"
              className={styles.panel}
              initial={{ opacity: 0, scale: 0.96, y: side === "top" ? 6 : -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12, ease } }}
              transition={{ duration: 0.2, ease }}
            >
              <div className={styles.head}>
                <span className={styles.title}>Context window</span>
                <span className={styles.total}>
                  <Rolling value={used} format={short} /> / {short(limit)}
                </span>
              </div>

              <div className={styles.bar} aria-hidden="true">
                {colored.map((s) => (
                  <motion.span
                    key={s.id}
                    layout
                    className={styles.slice}
                    data-dim={(focus && focus !== s.id) || undefined}
                    style={{ width: `${(s.tokens / limit) * 100}%`, background: s.color }}
                    transition={{ layout: { duration: 0.5, ease } }}
                  />
                ))}
                <span className={styles.limit} style={{ left: "95%" }} />
              </div>

              <ul className={styles.legend}>
                {colored.map((s) => (
                  <li
                    key={s.id}
                    className={styles.row}
                    data-dim={(focus && focus !== s.id) || undefined}
                    onPointerEnter={() => setFocus(s.id)}
                    onPointerLeave={() => setFocus(null)}
                  >
                    <span className={styles.swatch} style={{ "--cm-c": s.color } as CSSProperties} />
                    <span className={styles.rowLabel}>{s.label}</span>
                    <span className={styles.rowValue}>
                      <Rolling value={s.tokens} format={short} />
                    </span>
                    <span className={styles.rowPct}>{((s.tokens / limit) * 100).toFixed(1)}%</span>
                  </li>
                ))}
              </ul>

              <div className={styles.foot}>
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={level}
                    className={styles.note}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease }}
                  >
                    {level === "full"
                      ? "Nearly full. Compact to keep going."
                      : level === "warm"
                        ? "Getting full. Auto-compacts at 95%."
                        : `${short(limit - used)} left`}
                  </motion.span>
                </AnimatePresence>
                {onCompact ? (
                  <motion.button
                    type="button"
                    className={styles.compact}
                    onClick={compact}
                    disabled={compacting}
                    data-busy={compacting || undefined}
                    whileTap={{ scale: 0.96 }}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M5 2.5L8 5.5l3-3M5 13.5l3-3 3 3" />
                    </svg>
                    {compacting ? "Compacting" : "Compact"}
                  </motion.button>
                ) : null}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
