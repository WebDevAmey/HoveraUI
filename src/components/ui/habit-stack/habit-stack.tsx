"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./habit-stack.module.css";

export type StackHabit = {
  id: string;
  name: string;
  goal: number;
  /** What is counted, such as "glasses". */
  unit: string;
  /** How much one notch adds. */
  step?: number;
  /** The gesture on its card: fill it, wind it, roll along it, or cover the sun. */
  control: "fill" | "dial" | "track" | "eclipse";
  /** Card, accent and text colours. */
  colors: { card: string; accent: string; ink: string };
};
/** date is YYYY-MM-DD, values are amounts by habit id. */
export type StackDay = { date: string; values: Record<string, number> };

export type HabitStackProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  habits: StackHabit[];
  /** The last seven are shown, oldest first. The last one is today. */
  history: StackDay[];
  locale?: string;
  onChange?: (day: StackDay) => void;
  /** Called when the last habit of a day reaches its goal. */
  onDayDone?: (day: StackDay) => void;
};

const TAB = 62;
const OPEN = 316;
const move = { type: "spring", stiffness: 380, damping: 36, mass: 0.9 } as const;
const pop = { type: "spring", duration: 0.45, bounce: 0.3 } as const;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

type ControlProps = {
  habit: StackHabit;
  value: number;
  active: boolean;
  /** settled is true when the hand lets go. */
  onValue: (value: number, settled: boolean) => void;
};

/** Runs a frame function until it returns false. */
function useLoop(frame: (dt: number, now: number) => boolean) {
  const id = useRef(0);
  const last = useRef(0);
  const run = useEffectEvent(frame);
  const tick = useRef<(now: number) => void>(() => {});
  useEffect(() => {
    tick.current = (now) => {
      const dt = clamp((now - last.current) / 1000, 0, 0.032);
      last.current = now;
      id.current = run(dt, now) ? requestAnimationFrame((t) => tick.current(t)) : 0;
    };
    return () => {
      cancelAnimationFrame(id.current);
      id.current = 0;
    };
  }, []);
  return useCallback(() => {
    if (id.current) return;
    last.current = performance.now();
    id.current = requestAnimationFrame((t) => tick.current(t));
  }, []);
}

function sliderKeys(e: KeyboardEvent, { habit, value, onValue }: ControlProps) {
  const step = habit.step ?? 1;
  const to = { ArrowUp: value + step, ArrowRight: value + step, ArrowDown: value - step, ArrowLeft: value - step, Home: 0, End: habit.goal }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  onValue(clamp(to, 0, habit.goal), true);
}

const sliderProps = ({ habit, value, active }: ControlProps) => ({
  role: "slider",
  tabIndex: active ? 0 : -1,
  "aria-label": habit.name,
  "aria-valuemin": 0,
  "aria-valuemax": habit.goal,
  "aria-valuenow": value,
  "aria-valuetext": `${value.toLocaleString("en-US")} of ${habit.goal.toLocaleString("en-US")} ${habit.unit}`,
});

/** Each digit rolls in from the side the number is heading. */
function Digits({ value }: { value: number }) {
  const [seen, setSeen] = useState({ value, up: true });
  if (seen.value !== value) setSeen({ value, up: value > seen.value });
  const text = value.toLocaleString("en-US");
  const from = seen.up ? 1 : -1;
  return (
    <span className={styles.digits} aria-hidden="true">
      {[...text].map((c, i) => (
        <span key={text.length - i} className={styles.digit}>
          <AnimatePresence initial={false} mode="popLayout" custom={from}>
            <motion.span
              key={c}
              custom={from}
              variants={{
                in: (d: number) => ({ y: `${d * 70}%`, opacity: 0 }),
                on: { y: "0%", opacity: 1 },
                out: (d: number) => ({ y: `${d * -70}%`, opacity: 0, transition: { duration: 0.12 } }),
              }}
              initial="in"
              animate="on"
              exit="out"
              transition={{ type: "spring", duration: 0.32, bounce: 0.2 }}
            >
              {c}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

/* ---------- Fill: pull the water up ---------- */

function Fill(props: ControlProps) {
  const { habit, value, active, onValue } = props;
  const id = useId();
  const reduce = useReducedMotion();
  const zone = useRef<HTMLDivElement>(null);
  const water = useRef<SVGPathElement>(null);
  const shape = useRef<SVGPathElement>(null);
  const back = useRef<SVGPathElement>(null);
  const cols = 26;
  const sim = useRef({ level: value / habit.goal, v: 0, h: new Float32Array(cols), hv: new Float32Array(cols), drag: null as null | { id: number; level: number; x: number; y: number }, w: 0, tall: 0 });

  function paint() {
    const s = sim.current;
    // Empty leaves a sliver at the bottom, full stops under the name.
    const base = s.tall - 6 - s.level * (s.tall - 72);
    const line = (dy: number, k: number) => {
      let d = `M0 ${s.tall} L0 ${base + dy + s.h[0] * k}`;
      for (let i = 0; i < cols - 1; i++) {
        const x = (i / (cols - 1)) * s.w;
        const nx = ((i + 1) / (cols - 1)) * s.w;
        const [y, ny] = [base + dy + s.h[i] * k, base + dy + s.h[i + 1] * k];
        d += ` Q${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`;
      }
      return `${d} L${s.w} ${base + dy + s.h[cols - 1] * k} L${s.w} ${s.tall}Z`;
    };
    const d = line(0, 1);
    water.current?.setAttribute("d", d);
    shape.current?.setAttribute("d", d);
    back.current?.setAttribute("d", line(-7, -0.7));
  }

  const wake = useLoop((dt) => {
    const s = sim.current;
    const goal = s.drag ? s.drag.level : value / habit.goal;
    let busy = !!s.drag;
    if (reduce) {
      s.level = goal;
      s.h.fill(0);
      paint();
      return false;
    }
    s.v += ((goal - s.level) * 190 - s.v * 17) * dt;
    s.level += s.v * dt;
    for (let n = 0; n < 2; n++) {
      for (let i = 0; i < cols; i++) {
        const [l, r] = [s.h[Math.max(0, i - 1)], s.h[Math.min(cols - 1, i + 1)]];
        s.hv[i] += ((l + r - 2 * s.h[i]) * 620 - s.h[i] * 26 - s.hv[i] * 2.4) * (dt / 2);
      }
      for (let i = 0; i < cols; i++) s.h[i] = clamp(s.h[i] + s.hv[i] * (dt / 2), -26, 26);
    }
    for (let i = 0; i < cols; i++) if (Math.abs(s.h[i]) + Math.abs(s.hv[i]) * 0.1 > 0.12) busy = true;
    if (Math.abs(goal - s.level) + Math.abs(s.v) > 0.001) busy = true;
    paint();
    return busy;
  });

  function splash(x: number, power: number) {
    const s = sim.current;
    const at = (x / s.w) * (cols - 1);
    for (let i = 0; i < cols; i++) s.hv[i] += power * Math.exp(-((i - at) ** 2) / 9);
    wake();
  }

  const measure = useEffectEvent(() => {
    const el = zone.current!;
    Object.assign(sim.current, { w: el.offsetWidth, tall: el.offsetHeight });
    paint();
  });
  useEffect(() => {
    const size = new ResizeObserver(() => measure());
    size.observe(zone.current!);
    return () => size.disconnect();
  }, []);
  useEffect(() => wake(), [value, active, wake]);

  const at = (e: PointerEvent) => {
    const r = zone.current!.getBoundingClientRect();
    const k = sim.current.w / r.width;
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
  };
  const snap = (level: number) => {
    const step = habit.step ?? 1;
    return clamp(Math.round((level * habit.goal) / step) * step, 0, habit.goal);
  };
  function release(e: PointerEvent) {
    const s = sim.current;
    if (s.drag?.id !== e.pointerId) return;
    const to = snap(s.drag.level);
    s.drag = null;
    splash(at(e).x, 60);
    onValue(to, true);
  }

  const text = (
    <span className={styles.big}>
      <Digits value={value} />
      <small>
        of {habit.goal} {habit.unit}
      </small>
    </span>
  );
  return (
    <div
      ref={zone}
      className={styles.zone}
      data-grab="y"
      {...sliderProps(props)}
      aria-orientation="vertical"
      onKeyDown={(e) => sliderKeys(e, props)}
      onPointerDown={(e) => {
        const s = sim.current;
        if (e.button !== 0 || s.drag) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const p = at(e);
        s.drag = { id: e.pointerId, level: s.level, ...p };
        splash(p.x, -90);
      }}
      onPointerMove={(e) => {
        const s = sim.current;
        const p = at(e);
        if (!s.drag || s.drag.id !== e.pointerId) {
          // Skimming the surface leaves a wake.
          const top = s.tall - 6 - s.level * (s.tall - 72);
          if (e.pointerType === "mouse" && Math.abs(p.y - top) < 26) splash(p.x, clamp(e.movementY * 3, -40, 40) + 5);
          return;
        }
        s.drag.level = clamp(s.drag.level - (p.y - s.drag.y) / (s.tall - 72), -0.02, 1.03);
        splash(p.x, clamp((p.y - s.drag.y) * 5, -70, 70));
        Object.assign(s.drag, p);
        const to = snap(s.drag.level);
        if (to !== value) onValue(to, false);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      {text}
      <svg className={styles.liquid} aria-hidden="true">
        <clipPath id={id}>
          <path ref={shape} />
        </clipPath>
        <path ref={back} className={styles.behind} />
        <path ref={water} className={styles.water} />
      </svg>
      {/* The same words again in white, seen only under water. */}
      <div className={styles.under} style={{ clipPath: `url(#${CSS_ID(id)})` }} aria-hidden="true">
        {text}
      </div>
      <span className={styles.notches} aria-hidden="true">
        {Array.from({ length: Math.min(12, Math.round(habit.goal / (habit.step ?? 1))) }, (_, i) => (
          <i key={i} />
        ))}
      </span>
      {value === 0 && <span className={styles.hint}>Pull up to pour</span>}
    </div>
  );
}
const CSS_ID = (id: string) => id.replace(/([^\w-])/g, "\\$1");

/* ---------- Dial: wind the minutes on ---------- */

const TICKS = 72;
function Dial(props: ControlProps) {
  const { habit, value, active, onValue } = props;
  const reduce = useReducedMotion();
  const ticks = useRef<(SVGLineElement | null)[]>([]);
  const knob = useRef<SVGGElement>(null);
  const sim = useRef({ at: value / habit.goal, v: 0, lift: 0, drag: null as null | { id: number; angle: number; turn: number } });

  const wake = useLoop((dt) => {
    const s = sim.current;
    const goal = s.drag ? s.drag.turn : value / habit.goal;
    if (reduce) [s.at, s.v] = [goal, 0];
    s.v += ((goal - s.at) * 420 - s.v * 30) * dt;
    s.at += s.v * dt;
    s.lift += ((s.drag ? 1 : 0.45) - s.lift) * Math.min(1, dt * 12);
    // Ticks stretch towards the knob, like a crowd leaning in.
    ticks.current.forEach((el, i) => {
      const p = i / TICKS;
      let d = Math.abs(p - s.at);
      d = Math.min(d, 1 - d);
      const near = Math.exp(-((d * 17) ** 2)) * s.lift;
      el?.setAttribute("y1", String(-(82 + near * 17)));
      el?.setAttribute("y2", String(-(70 - near * 3)));
      if (el) el.dataset.on = p < s.at - 0.002 ? "" : "off";
    });
    knob.current?.setAttribute("transform", `rotate(${s.at * 360})`);
    return !!s.drag || Math.abs(goal - s.at) + Math.abs(s.v) > 0.0008 || Math.abs(0.45 - s.lift) > 0.01;
  });
  useEffect(() => wake(), [value, active, wake]);

  const angle = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) / (Math.PI * 2);
  };
  const snap = (n: number) => clamp(Math.round((n * habit.goal) / (habit.step ?? 1)) * (habit.step ?? 1), 0, habit.goal);
  function release(e: PointerEvent) {
    const s = sim.current;
    if (s.drag?.id !== e.pointerId) return;
    const to = snap(s.drag.turn);
    s.drag = null;
    onValue(to, true);
    wake();
  }
  return (
    <div
      className={styles.dial}
      data-grab=""
      {...sliderProps(props)}
      onKeyDown={(e) => sliderKeys(e, props)}
      onPointerDown={(e) => {
        const s = sim.current;
        if (e.button !== 0 || s.drag) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        s.drag = { id: e.pointerId, angle: angle(e), turn: s.at };
        wake();
      }}
      onPointerMove={(e) => {
        const d = sim.current.drag;
        if (!d || d.id !== e.pointerId) return;
        const a = angle(e);
        d.turn = clamp(d.turn + a - d.angle - Math.round(a - d.angle), 0, 1);
        d.angle = a;
        const to = snap(d.turn);
        if (to !== value) onValue(to, false);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <svg viewBox="-106 -106 212 212" aria-hidden="true">
        {Array.from({ length: TICKS }, (_, i) => (
          <line
            key={i}
            ref={(el) => {
              ticks.current[i] = el;
            }}
            transform={`rotate(${(i / TICKS) * 360})`}
            y1="-82"
            y2="-70"
          />
        ))}
        <g ref={knob}>
          <circle className={styles.knob} cy="-57" r="7" />
        </g>
      </svg>
      <span className={styles.big} data-mid="">
        <Digits value={value} />
        <small>
          of {habit.goal} {habit.unit}
        </small>
      </span>
    </div>
  );
}

/* ---------- Track: roll it over the hills ---------- */

const HILLS = "M22 128 C52 128 58 74 92 74 S132 134 170 134 S212 52 250 52 S296 104 330 96";
function Track(props: ControlProps) {
  const { habit, value, active, onValue } = props;
  const reduce = useReducedMotion();
  const path = useRef<SVGPathElement>(null);
  const trail = useRef<SVGPathElement>(null);
  const ball = useRef<SVGGElement>(null);
  const spin = useRef<SVGGElement>(null);
  const sim = useRef({ at: value / habit.goal, v: 0, coast: 0, drag: null as null | { id: number; x: number; goal: number; t: number } });
  const snap = (n: number) => clamp(Math.round((n * habit.goal) / (habit.step ?? 1)) * (habit.step ?? 1), 0, habit.goal);

  const wake = useLoop((dt) => {
    const s = sim.current;
    const line = path.current;
    if (!line) return false;
    if (s.coast) {
      s.at += s.coast * dt;
      s.coast *= Math.exp(-dt * 2.6);
      if (s.at >= 1 || s.at <= 0 || Math.abs(s.coast) < 0.06) {
        s.at = clamp(s.at, 0, 1);
        s.coast = 0;
        s.v = 0;
        onValue(snap(s.at), true);
      } else if (snap(s.at) !== value) onValue(snap(s.at), false);
    } else {
      const goal = s.drag ? s.drag.goal : value / habit.goal;
      if (reduce) [s.at, s.v] = [goal, 0];
      s.v += ((goal - s.at) * 520 - s.v * 38) * dt;
      s.at += s.v * dt;
      if (!s.drag && Math.abs(goal - s.at) + Math.abs(s.v) < 0.0008) s.at = goal;
    }
    const all = line.getTotalLength();
    const len = clamp(s.at, 0, 1) * all;
    const p = line.getPointAtLength(len);
    const [a, b] = [line.getPointAtLength(Math.max(0, len - 1)), line.getPointAtLength(Math.min(all, len + 1))];
    const tilt = Math.atan2(b.y - a.y, b.x - a.x);
    // The ball rides on top of the line, not through it.
    ball.current?.setAttribute("transform", `translate(${p.x + Math.sin(tilt) * 18} ${p.y - Math.cos(tilt) * 18})`);
    spin.current?.setAttribute("transform", `rotate(${(len / 15) * (180 / Math.PI)})`);
    trail.current?.setAttribute("stroke-dasharray", `${len} ${all}`);
    return !!s.drag || !!s.coast || Math.abs(value / habit.goal - s.at) + Math.abs(s.v) > 0.0008;
  });
  useEffect(() => wake(), [value, active, wake]);

  function release(e: PointerEvent) {
    const s = sim.current;
    if (s.drag?.id !== e.pointerId) return;
    s.drag = null;
    if (!reduce && Math.abs(s.v) > 0.45) s.coast = clamp(s.v, -2.4, 2.4);
    else onValue(snap(s.at), true);
    wake();
  }
  return (
    <div
      className={styles.track}
      data-grab=""
      {...sliderProps(props)}
      onKeyDown={(e) => sliderKeys(e, props)}
      onPointerDown={(e) => {
        const s = sim.current;
        if (e.button !== 0 || s.drag) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        s.coast = 0;
        s.drag = { id: e.pointerId, x: e.clientX, goal: s.at, t: 0 };
        wake();
      }}
      onPointerMove={(e) => {
        const d = sim.current.drag;
        if (!d || d.id !== e.pointerId) return;
        d.goal = clamp(d.goal + (e.clientX - d.x) / (e.currentTarget.getBoundingClientRect().width * 0.86), 0, 1);
        d.x = e.clientX;
        if (snap(d.goal) !== value) onValue(snap(d.goal), false);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <span className={styles.big}>
        <Digits value={value} />
        <small>
          of {habit.goal.toLocaleString("en-US")} {habit.unit}
        </small>
      </span>
      <svg viewBox="0 0 352 160" aria-hidden="true">
        <path ref={path} className={styles.hill} d={HILLS} />
        <path ref={trail} className={styles.trail} d={HILLS} />
        <g ref={ball} className={styles.ball}>
          <g ref={spin}>
            <circle r="15" />
            <path d="M-15 0A15 15 0 0 1 15 0Z" />
          </g>
        </g>
      </svg>
    </div>
  );
}

/* ---------- Eclipse: slide the moon over the sun ---------- */

function Eclipse(props: ControlProps) {
  const { habit, value, active, onValue } = props;
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const moon = useRef<HTMLDivElement>(null);
  const sim = useRef({ at: value ? 1 : 0, v: 0, drag: null as null | { id: number; x: number; goal: number } });
  const wake = useLoop((dt) => {
    const s = sim.current;
    const goal = s.drag ? s.drag.goal : value ? 1 : 0;
    if (reduce) [s.at, s.v] = [goal, 0];
    s.v += ((goal - s.at) * 210 - s.v * 21) * dt;
    s.at += s.v * dt;
    const el = box.current;
    if (!el || !moon.current) return false;
    const reach = el.offsetWidth - 124 - 48;
    moon.current.style.transform = `translateX(${s.at * reach}px)`;
    // Night only falls once the discs touch.
    const over = clamp((s.at * reach - (reach - 124)) / 124, 0, 1);
    el.style.setProperty("--hs-night", String(over));
    return !!s.drag || Math.abs(goal - s.at) + Math.abs(s.v) > 0.001;
  });
  useEffect(() => {
    const size = new ResizeObserver(() => wake());
    size.observe(box.current!);
    return () => size.disconnect();
  }, [wake]);
  useEffect(() => wake(), [value, active, wake]);
  function release(e: PointerEvent) {
    const s = sim.current;
    if (s.drag?.id !== e.pointerId) return;
    const there = s.at + s.v * 0.12 > 0.6;
    s.drag = null;
    onValue(there ? habit.goal : 0, true);
    wake();
  }
  return (
    <div
      ref={box}
      className={styles.eclipse}
      data-grab=""
      role="switch"
      aria-checked={value > 0}
      aria-label={habit.name}
      tabIndex={active ? 0 : -1}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " " && !e.key.startsWith("Arrow")) return;
        e.preventDefault();
        onValue(value ? 0 : habit.goal, true);
      }}
      onPointerDown={(e) => {
        const s = sim.current;
        if (e.button !== 0 || s.drag) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        s.drag = { id: e.pointerId, x: e.clientX, goal: s.at };
        wake();
      }}
      onPointerMove={(e) => {
        const d = sim.current.drag;
        if (!d || d.id !== e.pointerId) return;
        const r = e.currentTarget.getBoundingClientRect();
        d.goal = clamp(d.goal + (e.clientX - d.x) / (r.width * 0.56), -0.04, 1.03);
        d.x = e.clientX;
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <span className={styles.night} aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37 + 9) % 97}%`, top: `${(i * 53 + 11) % 92}%`, "--n": i % 5 } as CSSProperties} />
        ))}
      </span>
      <span className={styles.sun} aria-hidden="true" />
      <div ref={moon} className={styles.moon} aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <span className={styles.say} aria-hidden="true">
        {value ? "Lights out" : "Slide the moon across"}
      </span>
    </div>
  );
}

const controls = { fill: Fill, dial: Dial, track: Track, eclipse: Eclipse };

function Check() {
  return (
    <motion.svg className={styles.check} viewBox="0 0 28 28" aria-hidden="true" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.1 } }} transition={pop}>
      <circle cx="14" cy="14" r="14" />
      <motion.path d="m8.500 14.400 3.900 3.900 7.300-8" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.26, delay: 0.1, ease: [0.23, 1, 0.32, 1] }} />
    </motion.svg>
  );
}

/**
 * Today's habits as a wallet of colour cards, each with its own gesture. A finished card
 * drops to the back and the next one opens, until the whole hand fans out.
 */
export function HabitStack({ habits, history, locale = "en-US", onChange, onDayDone, className, ...props }: HabitStackProps) {
  const reduce = useReducedMotion();
  const [days, setDays] = useState(history);
  const [sel, setSel] = useState(history.length - 1);
  const isDone = (h: StackHabit, d: StackDay) => (d.values[h.id] ?? 0) >= h.goal;
  const sorted = (d: StackDay) => [...habits.filter((h) => !isDone(h, d)), ...habits.filter((h) => isDone(h, d))].map((h) => h.id);
  const [order, setOrder] = useState(() => sorted(history[history.length - 1]));
  const [open, setOpen] = useState<string | null>(() => habits.find((h) => !isDone(h, history[history.length - 1]))?.id ?? null);
  const [moved, setMoved] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(days);
  useEffect(() => () => clearTimeout(timer.current), []);

  const today = days.length - 1;
  const first = Math.max(0, days.length - 7);
  const week = days.slice(first);
  const day = days[sel];
  const left = habits.filter((h) => !isDone(h, day)).length;
  const fan = open === null;
  const height = OPEN + TAB * (habits.length - 1);
  const full = (d: StackDay) => habits.every((h) => isDone(h, d));
  const fullDays = week.filter(full).length;

  function look(n: number, list = days) {
    clearTimeout(timer.current);
    setSel(n);
    setMoved(null);
    setOrder(sorted(list[n]));
    setOpen(habits.find((h) => !isDone(h, list[n]))?.id ?? null);
  }

  function setValue(h: StackHabit, value: number, settled: boolean) {
    const list = latest.current.map((d, n) => (n === sel ? { ...d, values: { ...d.values, [h.id]: value } } : d));
    latest.current = list;
    setDays(list);
    if (!settled) return;
    const now = list[sel];
    onChange?.(now);
    clearTimeout(timer.current);
    if (value < h.goal) return;
    if (!reduce && "vibrate" in navigator && navigator.userActivation?.hasBeenActive) navigator.vibrate(12);
    if (full(now)) onDayDone?.(now);
    // Let the finished card be seen before it goes to the back.
    timer.current = setTimeout(
      () => {
        setMoved(h.id);
        setOrder(sorted(now));
        setOpen(habits.find((x) => !isDone(x, now))?.id ?? null);
      },
      reduce ? 250 : 820,
    );
  }

  const name = (d: StackDay, style: "narrow" | "long") => new Intl.DateTimeFormat(locale, { weekday: style, timeZone: "UTC" }).format(new Date(`${d.date}T12:00:00Z`));
  const where = sel === today ? "today" : `on ${name(day, "long")}`;
  const title = left ? `${left} left ${where}` : sel === today ? "That's today done" : `${name(day, "long")} is done`;

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} {...props}>
        <div className={styles.head}>
          <h3 className={styles.title} role="status">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={title}
                initial={{ opacity: 0, y: 22, rotateX: -50 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                exit={{ opacity: 0, y: -18, rotateX: 40, transition: { duration: 0.14 } }}
                transition={{ type: "spring", duration: 0.5, bounce: 0.2 }}
              >
                {title}
              </motion.span>
            </AnimatePresence>
          </h3>
          <p>
            {fullDays} full {fullDays === 1 ? "day" : "days"} out of the last {week.length}
          </p>
        </div>

        <div className={styles.week} role="group" aria-label="Last seven days">
          {week.map((d, i) => {
            const n = first + i;
            const whole = full(d);
            return (
              <button
                key={d.date}
                type="button"
                className={styles.day}
                data-full={whole || undefined}
                data-link={(whole && i > 0 && full(week[i - 1])) || undefined}
                aria-pressed={n === sel}
                aria-label={`${name(d, "long")}, ${habits.filter((h) => isDone(h, d)).length} of ${habits.length} done`}
                onClick={() => look(n)}
              >
                <span className={styles.bars}>
                  {habits.map((h) => (
                    <i key={h.id} style={{ "--fill": h.colors.accent, "--part": clamp((d.values[h.id] ?? 0) / h.goal, 0, 1) } as CSSProperties} />
                  ))}
                </span>
                <span>{name(d, "narrow")}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.stack} style={{ height }} data-fan={fan || undefined}>
          {habits.map((h) => {
            const at = order.indexOf(h.id);
            const openAt = open ? order.indexOf(open) : -1;
            const y = at * TAB + (openAt >= 0 && at > openAt ? OPEN - TAB : 0);
            const mid = at - (habits.length - 1) / 2;
            const value = day.values[h.id] ?? 0;
            const done = value >= h.goal;
            const active = open === h.id;
            const Control = controls[h.control];
            return (
              <motion.div
                key={h.id}
                className={styles.card}
                data-open={active || undefined}
                data-done={done || undefined}
                style={{ zIndex: at + 1, "--card": h.colors.card, "--accent": h.colors.accent, "--ink": h.colors.ink } as CSSProperties}
                initial={false}
                animate={
                  fan
                    ? { x: mid * 62, y: 72 + mid * mid * 9, rotate: mid * 9, scale: 0.6 }
                    : { x: 0, y, rotate: 0, scale: 1 }
                }
                transition={fan ? { type: "spring", stiffness: 210, damping: 19, delay: at * 0.055 } : h.id === moved ? { type: "spring", stiffness: 230, damping: 27 } : move}
                drag={fan}
                dragSnapToOrigin
                dragElastic={0.7}
                whileHover={fan ? { y: 40 + mid * mid * 9, transition: { type: "spring", duration: 0.35, bounce: 0.25 } } : undefined}
                whileDrag={{ scale: 0.66, zIndex: 20 }}
              >
                <button
                  type="button"
                  className={styles.tab}
                  aria-expanded={active}
                  onClick={() => {
                    clearTimeout(timer.current);
                    setMoved(null);
                    setOpen(h.id);
                  }}
                >
                  <span>{h.name}</span>
                  <AnimatePresence initial={false} mode="popLayout">
                    {done ? (
                      <Check key="check" />
                    ) : (
                      !active && (
                        <motion.span key="left" className={styles.left} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
                          {h.goal === 1 ? h.unit : `${value.toLocaleString("en-US")} of ${h.goal.toLocaleString("en-US")}`}
                        </motion.span>
                      )
                    )}
                  </AnimatePresence>
                </button>
                <span className={styles.face} aria-hidden="true">
                  {h.control === "eclipse" ? <i /> : h.goal.toLocaleString("en-US")}
                  <small>{h.unit}</small>
                </span>
                <div className={styles.body} inert={!active}>
                  <Control key={day.date} habit={h} value={value} active={active} onValue={(v, settled) => setValue(h, v, settled)} />
                </div>
              </motion.div>
            );
          })}
          <AnimatePresence>
            {fan && (
              <motion.p
                className={styles.bye}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0, transition: { delay: 0.35, duration: 0.3 } }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
              >
                Tap a card to change it
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
