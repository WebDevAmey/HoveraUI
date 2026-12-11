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
const settle = { type: "spring", stiffness: 260, damping: 30, mass: 0.9 } as const;
const palette = ["#8a8f98", "#d0713a", "#2f6fe4", "#8a4fd8", "#1f9d5a"];

function short(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1).replace(/\.0$/, "")}k`;
  return String(Math.round(n));
}

/** A number that rolls to its new value instead of jumping. */
function Rolling({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, format);
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.8, ease });
    return () => controls.stop();
  }, [mv, value]);
  return <motion.span className={cn(styles.rolling, className)}>{text}</motion.span>;
}

/**
 * How full an AI conversation's context window is. A ring in the pill fills segment
 * by segment; open it for a stacked bar and legend where hovering a row lifts its
 * slice, and Compact squeezes the conversation back down.
 */
export function ContextMeter({ segments, limit, onCompact, side = "top", className, ...props }: ContextMeterProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [compacting, setCompacting] = useState(false);
  const [freed, setFreed] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const used = segments.reduce((sum, s) => sum + s.tokens, 0);
  const ratio = Math.min(1, used / limit);
  const level = ratio >= 0.9 ? "full" : ratio >= 0.7 ? "warm" : "ok";
  const colored = segments.map((s, n) => ({ ...s, color: s.color ?? palette[n % palette.length] }));
  const usedRef = useRef(used);

  useEffect(() => {
    usedRef.current = used;
  }, [used]);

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

  useEffect(() => {
    if (freed === null) return;
    const t = setTimeout(() => setFreed(null), 2600);
    return () => clearTimeout(t);
  }, [freed]);

  async function compact() {
    if (!onCompact || compacting) return;
    const before = used;
    setCompacting(true);
    setFreed(null);
    try {
      await onCompact();
      // Read after the parent has re-rendered with the new segments.
      requestAnimationFrame(() => {
        const gone = before - usedRef.current;
        if (gone > 0) setFreed(gone);
      });
    } finally {
      setCompacting(false);
    }
  }

  // Ring arcs: each segment starts where the last ended.
  const arcs = colored.map((s, n) => {
    const start = Math.min(1, colored.slice(0, n).reduce((sum, p) => sum + p.tokens, 0) / limit);
    return { ...s, start, len: Math.min(s.tokens / limit, 1 - start) };
  });

  const note = freed
    ? `Freed ${short(freed)} tokens`
    : level === "full"
      ? "Nearly full, compact soon"
      : level === "warm"
        ? "Auto-compacts at 95%"
        : `${short(limit - used)} tokens left`;

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={root}
        className={cn(styles.root, className)}
        data-side={side}
        data-level={level}
        data-open={open || undefined}
        {...props}
      >
        <motion.button
          type="button"
          className={styles.pill}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          aria-label={`Context ${Math.round(ratio * 100)}% used`}
          onClick={() => setOpen((o) => !o)}
          whileTap={{ scale: 0.95 }}
          transition={{ type: "spring", stiffness: 600, damping: 30 }}
        >
          <span className={styles.halo} aria-hidden="true" />
          <svg viewBox="0 0 24 24" className={styles.ring} aria-hidden="true">
            <circle cx="12" cy="12" r="9" className={styles.ringTrack} />
            {arcs.map((a, n) => (
              <motion.circle
                key={a.id}
                cx="12"
                cy="12"
                r="9"
                pathLength={1}
                className={styles.ringArc}
                data-dim={(focus && focus !== a.id) || undefined}
                style={{ stroke: a.color }}
                initial={{ strokeDasharray: "0 1", strokeDashoffset: 0 }}
                animate={{
                  strokeDasharray: `${Math.max(0, a.len - 0.014)} 1`,
                  strokeDashoffset: -a.start,
                }}
                transition={{ ...settle, delay: 0.1 + n * 0.06 }}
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
              initial={{ opacity: 0, scale: 0.94, y: side === "top" ? 10 : -10, filter: "blur(4px)" }}
              animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.97, y: side === "top" ? 4 : -4, filter: "blur(2px)", transition: { duration: 0.14, ease } }}
              transition={{ type: "spring", stiffness: 420, damping: 32, mass: 0.8 }}
            >
              <div className={styles.head}>
                <div className={styles.big}>
                  <Rolling value={ratio * 100} format={(n) => `${Math.round(n)}`} className={styles.bigNum} />
                  <span className={styles.bigUnit}>%</span>
                </div>
                <div className={styles.headText}>
                  <span className={styles.title}>Context used</span>
                  <span className={styles.total}>
                    <Rolling value={used} format={short} /> of {short(limit)} tokens
                  </span>
                </div>
              </div>

              <motion.div
                className={styles.bar}
                data-busy={compacting || undefined}
                aria-hidden="true"
                initial={{ clipPath: "inset(0 100% 0 0 round 99px)" }}
                animate={{ clipPath: "inset(0 0% 0 0 round 99px)" }}
                transition={{ duration: 0.7, ease, delay: 0.06 }}
              >
                {colored.map((s) => (
                  <motion.span
                    key={s.id}
                    layout
                    className={styles.slice}
                    data-dim={(focus && focus !== s.id) || undefined}
                    data-lift={focus === s.id || undefined}
                    style={{ width: `${(s.tokens / limit) * 100}%`, "--cm-c": s.color } as CSSProperties}
                    transition={{ layout: settle }}
                  />
                ))}
                <span className={styles.limit} style={{ left: "95%" }} />
              </motion.div>

              <ul className={styles.legend} onPointerLeave={() => setFocus(null)}>
                {colored.map((s, n) => (
                  <motion.li
                    key={s.id}
                    className={styles.row}
                    data-dim={(focus && focus !== s.id) || undefined}
                    onPointerEnter={() => setFocus(s.id)}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.36, ease, delay: 0.1 + n * 0.035 }}
                  >
                    {focus === s.id ? (
                      <motion.span
                        layoutId={`${id}-row`}
                        className={styles.rowPlate}
                        transition={{ type: "spring", stiffness: 520, damping: 40 }}
                      />
                    ) : null}
                    <span className={styles.swatch} style={{ "--cm-c": s.color } as CSSProperties} />
                    <span className={styles.rowLabel}>{s.label}</span>
                    <span className={styles.rowValue}>
                      <Rolling value={s.tokens} format={short} />
                    </span>
                    <span className={styles.rowPct}>{((s.tokens / limit) * 100).toFixed(1)}%</span>
                  </motion.li>
                ))}
              </ul>

              <div className={styles.foot}>
                <span className={styles.noteSlot}>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={note}
                      className={styles.note}
                      data-freed={freed ? true : undefined}
                      initial={{ opacity: 0, y: 8, filter: "blur(3px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: -8, filter: "blur(3px)" }}
                      transition={{ duration: 0.28, ease }}
                    >
                      {freed ? (
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
                        </svg>
                      ) : null}
                      {note}
                    </motion.span>
                  </AnimatePresence>
                </span>
                {onCompact ? (
                  <motion.button
                    type="button"
                    className={styles.compact}
                    onClick={compact}
                    disabled={compacting}
                    data-busy={compacting || undefined}
                    whileTap={{ scale: 0.95 }}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path className={styles.arrowTop} d="M5 2.5L8 5.5l3-3" />
                      <path className={styles.arrowBottom} d="M5 13.5l3-3 3 3" />
                    </svg>
                    <span>{compacting ? "Compacting" : "Compact"}</span>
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
