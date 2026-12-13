"use client";

import { useEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring, useTransform } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./compare-slider.module.css";

export type CompareSliderProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  before: ReactNode;
  after: ReactNode;
  beforeLabel?: string;
  afterLabel?: string;
  /** Starting position, 0 to 100. */
  defaultValue?: number;
  /** Sweep once when it first scrolls into view, to show it can be dragged. */
  hint?: boolean;
  /** Change it when before and after show something new, and the new pair fades in over the old. */
  sceneKey?: string | number;
};

/**
 * A before and after comparison. Drag the handle or click anywhere and the divider
 * springs there, the grip widens and its arrows part while held, each label
 * steps aside as the divider reaches it, and a new pair fades in out of a blur.
 */
export function CompareSlider({
  before,
  after,
  beforeLabel = "Before",
  afterLabel = "After",
  defaultValue = 50,
  hint = true,
  sceneKey = 0,
  className,
  ...props
}: CompareSliderProps) {
  const root = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const target = useMotionValue(defaultValue);
  const pos = useSpring(target, { stiffness: 900, damping: 60, mass: 0.6 });
  const [value, setValue] = useState(defaultValue);
  const [held, setHeld] = useState(false);
  const clip = useTransform(pos, (p) => `inset(0 ${100 - p}% 0 0)`);
  const left = useTransform(pos, (p) => `${p}%`);
  const beforeFade = useTransform(pos, [6, 22], [0, 1]);
  const afterFade = useTransform(pos, [78, 94], [1, 0]);
  const beforeShift = useTransform(pos, [6, 22], [-10, 0]);
  const afterShift = useTransform(pos, [78, 94], [0, 10]);

  useMotionValueEvent(target, "change", (v) => setValue(Math.round(v)));

  useEffect(() => {
    const el = root.current;
    if (!hint || reduce || !el) return;
    let controls: ReturnType<typeof animate> | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        controls = animate(target, [defaultValue, defaultValue + 14, defaultValue - 8, defaultValue], {
          duration: 1.6,
          delay: 0.4,
          ease: "easeInOut",
          times: [0, 0.35, 0.72, 1],
        });
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      controls?.stop();
    };
  }, [hint, reduce, target, defaultValue]);

  function moveTo(clientX: number) {
    const rect = root.current?.getBoundingClientRect();
    if (!rect) return;
    target.stop();
    target.set(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  }

  function onDown(event: PointerEvent<HTMLDivElement>) {
    if (held || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setHeld(true);
    moveTo(event.clientX);
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const by = event.shiftKey ? 10 : 2;
    const now = target.get();
    const next =
      event.key === "ArrowLeft" ? now - by : event.key === "ArrowRight" ? now + by : event.key === "Home" ? 0 : event.key === "End" ? 100 : null;
    if (next === null) return;
    event.preventDefault();
    target.stop();
    target.set(Math.min(100, Math.max(0, next)));
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={root}
        className={cn(styles.root, className)}
        data-held={held || undefined}
        onPointerDown={onDown}
        onPointerMove={(e) => held && moveTo(e.clientX)}
        onPointerUp={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
        {...props}
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={sceneKey}
            className={styles.scene}
            initial={{ opacity: 0, scale: 1.05, filter: "blur(10px)", zIndex: 1 }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)", zIndex: 1 }}
            exit={{ opacity: 0, zIndex: 0, transition: { duration: 0.3, delay: 0.3 } }}
            transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
          >
            <div className={styles.layer}>{after}</div>
            <motion.div className={styles.layer} style={{ clipPath: clip }}>
              {before}
            </motion.div>
          </motion.div>
        </AnimatePresence>

        <motion.span className={cn(styles.label, styles.labelLeft)} style={{ opacity: beforeFade, x: beforeShift }}>
          {beforeLabel}
        </motion.span>
        <motion.span className={cn(styles.label, styles.labelRight)} style={{ opacity: afterFade, x: afterShift }}>
          {afterLabel}
        </motion.span>

        <motion.div className={styles.divider} style={{ left }}>
          <div
            className={styles.grip}
            role="slider"
            tabIndex={0}
            aria-label={`${beforeLabel} and ${afterLabel}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={value}
            aria-valuetext={`${value}% ${beforeLabel.toLowerCase()}`}
            onKeyDown={onKey}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path className={styles.arrowL} d="M9.5 8 5.5 12l4 4" />
              <path className={styles.arrowR} d="m14.5 8 4 4-4 4" />
            </svg>
          </div>
        </motion.div>
      </div>
    </MotionConfig>
  );
}
