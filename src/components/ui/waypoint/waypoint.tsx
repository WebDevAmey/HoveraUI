"use client";

import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./waypoint.module.css";

export type WaypointStop = {
  id: string;
  name: string;
  /** One line shown while this is the next stop. */
  detail?: string;
  /** Where it sits along the route, 0 to 1. The first should be 0 and the last 1. */
  at: number;
  /** Planned minutes after the start. */
  minutes: number;
};

export type WaypointProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  /** Points the route bends through, in a 480 by 210 box. */
  route: [number, number][];
  /** Stops in order, from start to finish. */
  stops: WaypointStop[];
  /** Where the trip is now, 0 to 1. */
  progress: number;
  /** Clock time of the start, as minutes after midnight. */
  startsAt: number;
  /** Minutes behind plan. Moves everything still to come. */
  delay?: number;
  /** Stretch of the route with slow traffic. */
  slow?: [number, number];
  /** Called while someone looks along the route, and with null when they return to live. */
  onScrub?: (progress: number | null) => void;
};

const ease = [0.23, 1, 0.32, 1] as const;
const flow = { type: "spring", stiffness: 380, damping: 34, mass: 0.9 } as const;
const W = 480;
const H = 210;
const N = 320;

const round = (v: number) => Math.round(v * 100) / 100;

type Point = { x: number; y: number };

/** A smooth line through the points, sampled at even steps, so progress maps straight to distance. */
function trace(route: [number, number][]): Point[] {
  const raw: Point[] = [];
  const at = (i: number) => route[Math.min(route.length - 1, Math.max(0, i))];
  for (let i = 0; i < route.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let n = 0; n < 60; n++) {
      const t = n / 60;
      const mix = (k: 0 | 1) =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      raw.push({ x: mix(0), y: mix(1) });
    }
  }
  raw.push({ x: at(route.length)[0], y: at(route.length)[1] });
  const lengths = [0];
  for (let i = 1; i < raw.length; i++) lengths.push(lengths[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
  const full = lengths[lengths.length - 1];
  const even: Point[] = [];
  let k = 0;
  for (let i = 0; i <= N; i++) {
    const want = (full * i) / N;
    while (k < raw.length - 2 && lengths[k + 1] < want) k++;
    const t = (want - lengths[k]) / (lengths[k + 1] - lengths[k] || 1);
    even.push({ x: round(raw[k].x + (raw[k + 1].x - raw[k].x) * t), y: round(raw[k].y + (raw[k + 1].y - raw[k].y) * t) });
  }
  return even;
}

const draw = (points: Point[]) => points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");

const between = (points: Point[], p: number): Point => {
  const f = Math.min(1, Math.max(0, p)) * N;
  const i = Math.min(N - 1, Math.floor(f));
  const t = f - i;
  return { x: points[i].x + (points[i + 1].x - points[i].x) * t, y: points[i].y + (points[i + 1].y - points[i].y) * t };
};

function clock(minutes: number) {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return { time: `${h % 12 || 12}:${String(m % 60).padStart(2, "0")}`, half: h < 12 ? "AM" : "PM" };
}

/** Digits that roll like an odometer, retargeting mid-roll. */
function Roll({ text }: { text: string }) {
  return (
    <span className={styles.roll}>
      <span className={styles.srOnly}>{text}</span>
      {[...text].map((c, i) =>
        /\d/.test(c) ? (
          <span key={text.length - i} className={styles.digit} aria-hidden="true">
            <span style={{ transform: `translateY(${-Number(c) * 10}%)` }}>
              {Array.from({ length: 10 }, (_, n) => (
                <i key={n}>{n}</i>
              ))}
            </span>
          </span>
        ) : (
          <span key={`s${text.length - i}`} aria-hidden="true">
            {c}
          </span>
        ),
      )}
    </span>
  );
}

/** A stop on the line. It swells as the marker comes near, then fills once passed. */
function Pin({ point, at, pos, passed, last }: { point: Point; at: number; pos: MotionValue<number>; passed: boolean; last: boolean }) {
  const scale = useTransform(pos, (p) => Math.round((1 + 0.55 * Math.exp(-(((p - at) / 0.05) ** 2))) * 1000) / 1000);
  return (
    <g transform={`translate(${point.x} ${point.y})`}>
      <motion.g style={{ scale }}>
        <circle className={styles.pin} r={last ? 8 : 6} data-passed={passed || undefined} />
        {last && <circle className={styles.goal} r="3" data-passed={passed || undefined} />}
      </motion.g>
    </g>
  );
}

/**
 * Follow a delivery or a trip along its route. The line draws itself up to where things
 * are now; drag the marker to look back or ahead, and the clock, the stops and the marker
 * all follow. Let go and one tap brings it back to live.
 */
export function Waypoint({
  route,
  stops,
  progress,
  startsAt,
  delay = 0,
  slow,
  onScrub,
  className,
  ...props
}: WaypointProps) {
  const reduce = useReducedMotion();
  const map = useRef<HTMLDivElement>(null);
  const points = useMemo(() => trace(route), [route]);
  const [scrub, setScrub] = useState<number | null>(null);
  const [grabbed, setGrabbed] = useState(false);
  const shown = scrub ?? progress;
  const pos = useSpring(progress, { stiffness: 210, damping: 30, mass: 0.8 });
  const [seen, setSeen] = useState(progress);
  const done = progress >= 1;

  useEffect(() => {
    if (reduce) pos.jump(shown);
    else pos.set(shown);
  }, [shown, pos, reduce]);

  // Stops react to where the marker is drawn, so ticks land as it passes and not before.
  useMotionValueEvent(pos, "change", (p) => {
    const step = Math.round(p * 400) / 400;
    if (step !== seen) setSeen(step);
  });

  const x = useTransform(pos, (p) => between(points, p).x);
  const y = useTransform(pos, (p) => between(points, p).y);
  const left = useTransform(x, (v) => `${((v / W) * 100).toFixed(3)}%`);
  const top = useTransform(y, (v) => `${((v / H) * 100).toFixed(3)}%`);
  const rotate = useTransform(pos, (p) => {
    const a = between(points, p - 0.012);
    const b = between(points, p + 0.012);
    return Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 1800) / Math.PI) / 10;
  });

  const planned = (p: number) => {
    const n = Math.max(1, stops.findIndex((s) => s.at >= p));
    const a = stops[n - 1];
    const b = stops[n];
    return a.minutes + ((p - a.at) / (b.at - a.at || 1)) * (b.minutes - a.minutes);
  };
  // Only what is still to come runs late.
  const timeAt = (p: number) => startsAt + planned(p) + (p > progress ? delay : 0);

  const goal = stops[stops.length - 1];
  const next = Math.max(1, stops.findIndex((s) => s.at > seen + 0.001) === -1 ? stops.length - 1 : stops.findIndex((s) => s.at > seen + 0.001));
  const arrived = seen >= 0.999;
  const eta = startsAt + goal.minutes + delay;
  const left_ = Math.max(1, Math.round(goal.minutes + delay - planned(progress)));
  const big = clock(scrub === null ? eta : timeAt(shown));
  const headline =
    scrub === null
      ? done
        ? "Delivered"
        : `Arriving in ${left_} min${delay > 0 ? `, ${delay} late` : ""}`
      : shown <= progress
        ? `Left ${stops[next - 1].name}`
        : arrived
          ? `Reaching ${goal.name}`
          : `On the way to ${stops[next].name}`;

  function look(p: number | null) {
    // Coming within a hair of now counts as now.
    const value = p === null || Math.abs(p - progress) < 0.012 ? null : Math.min(1, Math.max(0, p));
    setScrub(value);
    onScrub?.(value);
  }

  function follow(e: PointerEvent<HTMLDivElement>, anywhere: boolean) {
    const box = map.current?.getBoundingClientRect();
    if (!box) return;
    const px = ((e.clientX - box.left) / box.width) * W;
    const py = ((e.clientY - box.top) / box.height) * H;
    let best = 0;
    let near = Infinity;
    points.forEach((p, i) => {
      // Staying close to the current spot stops the marker jumping between bends.
      const d = Math.hypot(p.x - px, p.y - py) + (anywhere ? 0 : Math.abs(i / N - shown) * 90);
      if (d < near) {
        near = d;
        best = i / N;
      }
    });
    look(best);
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const by = e.shiftKey ? 0.1 : 0.02;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") look(shown + by);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") look(shown - by);
    else if (e.key === "Home") look(0);
    else if (e.key === "End") look(1);
    else if (e.key === "Escape") look(null);
    else return;
    e.preventDefault();
  }

  const livePoint = between(points, progress);
  const at = clock(timeAt(shown));

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} data-scrubbing={scrub !== null || undefined} {...props}>
        <div className={styles.head}>
          <div className={styles.eta}>
            <Roll text={big.time} />
            <small>{big.half}</small>
          </div>
          <div className={styles.side}>
            <span className={styles.headline} aria-live={scrub === null ? "polite" : "off"}>
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={headline.replace(/\d+/g, "")}
                  initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -8, filter: "blur(4px)", transition: { duration: 0.12 } }}
                  transition={{ duration: 0.24, ease }}
                >
                  {headline}
                </motion.span>
              </AnimatePresence>
            </span>
            <button type="button" className={styles.live} onClick={() => look(null)} data-on={scrub !== null || undefined} disabled={scrub === null}>
              <i />
              <span>{scrub !== null ? (done ? "Back to the end" : "Back to live") : done ? "Complete" : "Live"}</span>
              <svg viewBox="0 0 12 12" aria-hidden="true">
                <path d="M9.5 6A3.5 3.5 0 1 1 8 3.1M8.3 1.2v2.2H6.1" />
              </svg>
            </button>
          </div>
        </div>

        <div
          ref={map}
          className={styles.map}
          role="slider"
          tabIndex={0}
          aria-label="Position along the route"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(shown * 100)}
          aria-valuetext={`${at.time} ${at.half}, ${headline}`}
          data-grabbed={grabbed || undefined}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setGrabbed(true);
            follow(e, true);
          }}
          onPointerMove={(e) => grabbed && follow(e, false)}
          onPointerUp={() => setGrabbed(false)}
          onPointerCancel={() => setGrabbed(false)}
          onKeyDown={onKey}
        >
          <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
            <path className={styles.road} d={draw(points)} />
            {slow && <path className={styles.slow} d={draw(points.slice(Math.round(slow[0] * N), Math.round(slow[1] * N) + 1))} />}
            <path className={styles.ahead} d={draw(points)} />
            <motion.path className={styles.driven} d={draw(points)} style={{ pathLength: pos }} />
            {stops.map((s, n) => (
              <Pin key={s.id} point={between(points, s.at)} at={s.at} pos={pos} passed={seen >= s.at - 0.001} last={n === stops.length - 1} />
            ))}
            {scrub !== null && <circle className={styles.ghost} cx={livePoint.x} cy={livePoint.y} r="6" />}
          </svg>
          <motion.div className={styles.marker} style={{ left, top }}>
            {scrub === null && !done && <span className={styles.pulse} />}
            <span className={styles.puck} data-grabbed={grabbed || undefined} data-done={(arrived && done) || undefined}>
              <motion.svg viewBox="0 0 20 20" style={{ rotate: arrived && done ? 0 : rotate }} aria-hidden="true">
                {arrived && done ? (
                  <motion.path
                    className={styles.check}
                    d="M5.5 10.4 8.7 13.6 14.6 7"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.34, ease }}
                  />
                ) : (
                  <path className={styles.arrow} d="M14.8 10 6.6 5.6 8.4 10l-1.8 4.4Z" />
                )}
              </motion.svg>
            </span>
            <AnimatePresence>
              {scrub !== null && (
                <motion.span
                  className={styles.bubble}
                  initial={{ opacity: 0, y: 6, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.96, transition: { duration: 0.12 } }}
                  transition={{ duration: 0.18, ease }}
                >
                  {at.time}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        <ol className={styles.stops}>
          {stops.map((s, n) => {
            const passed = seen >= s.at - 0.001;
            const open = n === next;
            const t = clock(startsAt + s.minutes + (s.at > progress ? delay : 0));
            return (
              <li key={s.id} data-passed={passed || undefined} data-open={open || undefined} aria-current={open && scrub === null ? "step" : undefined}>
                <button type="button" onClick={() => look(s.at)}>
                  <span className={styles.mark}>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path pathLength="1" d="M4.6 8.3 7 10.7l4.4-5" />
                    </svg>
                  </span>
                  <span className={styles.name}>{s.name}</span>
                  <span className={styles.when}>
                    <Roll text={t.time} />
                  </span>
                </button>
                <motion.div
                  className={styles.fold}
                  initial={false}
                  animate={{ height: open ? 26 : 0, opacity: open ? 1 : 0 }}
                  transition={flow}
                  aria-hidden={!open}
                >
                  <span>{s.detail}</span>
                </motion.div>
              </li>
            );
          })}
        </ol>
      </div>
    </MotionConfig>
  );
}
