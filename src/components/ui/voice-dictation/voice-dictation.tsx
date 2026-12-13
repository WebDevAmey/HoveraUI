"use client";

import { useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes } from "react";
import { AnimatePresence, MotionConfig, motion, useMotionValue, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./voice-dictation.module.css";

export type VoiceDictationProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  /** Turns the recording into text. Gets how long it ran, in milliseconds. */
  transcribe: (duration: number) => Promise<string>;
  onTranscript?: (text: string) => void;
  /** Input level from 0 to 1, read about fourteen times a second. Simulated when left out. */
  getLevel?: () => number;
  /** Called when recording starts, for wiring up a real microphone. */
  onStart?: () => void;
};

type Phase = "idle" | "rec" | "busy" | "done";

const ease = [0.23, 1, 0.32, 1] as const;
const grow = { type: "spring", stiffness: 340, damping: 32, mass: 0.9 } as const;
const BARS = 26;
const FLOOR = 0.1;

function clock(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function fake(t: number) {
  const speech = Math.max(0, Math.sin(t * 1.7) * 0.5 + Math.sin(t * 4.3) * 0.3 + 0.35);
  return Math.min(1, speech * (0.55 + Math.random() * 0.6));
}

/**
 * Dictation for an AI composer. The mic you press stretches into a recording bar
 * and becomes its stop button; the waveform flows in from the right and the dot
 * swells with your voice. Stopping eases the wave into a slow ripple while it
 * transcribes, then a tick lands and the bar folds back into the mic.
 */
export function VoiceDictation({ transcribe, onTranscript, getLevel, onStart, className, ...props }: VoiceDictationProps) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const [secs, setSecs] = useState(0);
  const [full, setFull] = useState(240);
  const row = useRef<HTMLDivElement>(null);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const hist = useRef<number[]>(Array(BARS).fill(FLOOR));
  const shown = useRef<number[]>(Array(BARS).fill(FLOOR));
  const started = useRef(0);
  const run = useRef(0);
  const voice = useMotionValue(1);

  const open = phase === "rec" || phase === "busy";

  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFull(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The wave runs on its own frame loop so it flows instead of stepping.
  useEffect(() => {
    if (!open) return;
    let raf = 0;
    let last = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const t = (now - t0) / 1000;
      const h = hist.current;
      if (phase === "rec" && now - last > 70) {
        last = now;
        h.shift();
        h.push(Math.max(FLOOR, getLevel ? getLevel() : fake(t)));
        voice.set(1 + h[BARS - 1] * 0.7);
      }
      for (let i = 0; i < BARS; i++) {
        const target =
          phase === "busy" ? (reduce ? 0.2 : 0.16 + 0.16 * (0.5 + 0.5 * Math.sin(t * 6 - i * 0.5))) : h[i];
        shown.current[i] += (target - shown.current[i]) * (phase === "busy" ? 0.12 : 0.26);
        const el = bars.current[i];
        if (el) el.style.transform = `scaleY(${shown.current[i].toFixed(3)})`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [open, phase, getLevel, reduce, voice]);

  useEffect(() => {
    if (phase !== "rec") return;
    const tick = setInterval(() => setSecs(Math.floor((performance.now() - started.current) / 1000)), 250);
    return () => clearInterval(tick);
  }, [phase]);

  useEffect(() => {
    if (phase !== "done") return;
    const t = setTimeout(() => setPhase("idle"), 1200);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== "rec") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      run.current += 1;
      setPhase("idle");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  function start() {
    run.current += 1;
    started.current = performance.now();
    hist.current = Array(BARS).fill(FLOOR);
    shown.current = Array(BARS).fill(FLOOR);
    voice.set(1);
    setSecs(0);
    setPhase("rec");
    onStart?.();
  }

  function cancel() {
    run.current += 1;
    setPhase("idle");
  }

  async function stop() {
    const mine = run.current;
    setPhase("busy");
    voice.set(1);
    const text = await transcribe(performance.now() - started.current);
    if (mine !== run.current) return;
    onTranscript?.(text);
    setPhase("done");
  }

  function press() {
    if (phase === "idle") start();
    else if (phase === "rec") stop();
  }

  const label =
    phase === "idle" ? "Start dictation" : phase === "rec" ? "Stop and transcribe" : phase === "busy" ? "Transcribing" : "Done";

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className={cn(styles.root, className)}
        data-phase={phase}
        initial={false}
        animate={{ width: open ? full : 44 }}
        transition={grow}
        {...props}
      >
        <div ref={row} className={styles.row}>
          <motion.div
            className={styles.track}
            inert={!open}
            initial={false}
            animate={open ? { opacity: 1, x: 0, filter: "blur(0px)" } : { opacity: 0, x: 16, filter: "blur(4px)" }}
            transition={open ? { duration: 0.32, ease, delay: 0.06 } : { duration: 0.14, ease }}
          >
            <button type="button" className={styles.ghost} onClick={cancel} aria-label="Cancel recording">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="m4.5 4.5 7 7m0-7-7 7" />
              </svg>
            </button>

            <motion.span className={styles.rec} style={{ scale: voice }} data-busy={phase === "busy" || undefined} />

            <div className={styles.wave} data-busy={phase === "busy" || undefined} aria-hidden="true">
              {Array.from({ length: BARS }, (_, n) => (
                <span
                  key={n}
                  ref={(el) => {
                    bars.current[n] = el;
                  }}
                />
              ))}
            </div>

            <span className={styles.time} aria-live="polite">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={phase === "busy" ? "busy" : "time"}
                  initial={{ opacity: 0, y: 8, filter: "blur(3px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -8, filter: "blur(3px)" }}
                  transition={{ duration: 0.24, ease }}
                >
                  {phase === "busy" ? "Transcribing" : clock(secs)}
                </motion.span>
              </AnimatePresence>
            </span>
          </motion.div>

          <motion.button
            type="button"
            className={styles.main}
            onClick={press}
            aria-label={label}
            aria-disabled={phase === "busy" || phase === "done" || undefined}
            initial={false}
            animate={open ? { width: 36, height: 36, marginRight: 4 } : { width: 44, height: 44, marginRight: 0 }}
            transition={grow}
            whileTap={phase === "idle" || phase === "rec" ? { scale: 0.92 } : undefined}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={phase}
                className={styles.icon}
                initial={{ opacity: 0, scale: 0.5, rotate: -45, filter: "blur(2px)" }}
                animate={{ opacity: 1, scale: 1, rotate: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, scale: 0.5, rotate: 45, filter: "blur(2px)" }}
                transition={{ duration: 0.26, ease }}
              >
                {phase === "idle" && (
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <rect className={styles.capsule} x="7" y="2.5" width="6" height="10" rx="3" />
                    <path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5" />
                  </svg>
                )}
                {phase === "rec" && (
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <rect className={styles.square} x="4.5" y="4.5" width="7" height="7" rx="1.8" />
                  </svg>
                )}
                {phase === "busy" && <span className={styles.spin} />}
                {phase === "done" && (
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <motion.path
                      d="M5 10.5 8.5 14 15 6.5"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.34, ease, delay: 0.08 }}
                    />
                  </svg>
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>
      </motion.div>
    </MotionConfig>
  );
}
