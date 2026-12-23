"use client";

import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from "react";
import { AnimatePresence, MotionConfig, animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./tumble.module.css";

export type TumbleColumn = {
  id: string;
  label: string;
  /** A few real values, in row order. They fill the card as columns land. */
  samples: string[];
};
export type TumbleField = {
  id: string;
  label: string;
  required?: boolean;
  /** Other names "Sort them for me" should accept. */
  aliases?: string[];
};
export type TumbleAnswer = { id: string; label: string; example?: string };
/** Something only a person can decide. Asked only if the column was used. */
export type TumbleQuestion = { id: string; column: string; title: string; value?: string; left: TumbleAnswer; right: TumbleAnswer };
/** Column id to field id. */
export type TumbleLinks = Record<string, string>;

export type TumbleProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  columns: TumbleColumn[];
  fields: TumbleField[];
  questions?: TumbleQuestion[];
  /** How many rows will be poured in. */
  total: number;
  /** What the rows are, such as "contacts". */
  noun?: string;
  onChange?: (links: TumbleLinks) => void;
  /** Called when the last row lands. answers is question id to answer id. */
  onDone?: (links: TumbleLinks, answers: Record<string, string>) => void;
  onUndo?: () => void;
};

type Stage = "drop" | "ask" | "pour" | "full";
type Dot = { x: number; y: number; ox: number; oy: number };
type Pill = {
  id: string;
  w: number;
  p: Dot;
  q: Dot;
  state: "free" | "held" | "dock" | "off";
  /** Where along its length it is held, 0 to 1, and by what. */
  grip: number;
  to: { x: number; y: number };
  field: string | null;
  vx: number;
  vy: number;
  a: number;
  va: number;
  wait: number;
};

const R = 24;
const paints = [
  { fill: "#ff6b3d", ink: "#3d0f00" },
  { fill: "#ffd02e", ink: "#3b2b00" },
  { fill: "#5d8bff", ink: "#04123d" },
  { fill: "#59c878", ink: "#04290f" },
  { fill: "#ff9ec7", ink: "#460a26" },
  { fill: "#b59cff", ink: "#1d0a57" },
  { fill: "#5fd0d6", ink: "#022c2f" },
];
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const TAU = Math.PI * 2;

/** The closest points of two segments, as shares along each. */
function nearest(a: Pill, b: Pill) {
  const [d1x, d1y, d2x, d2y] = [a.q.x - a.p.x, a.q.y - a.p.y, b.q.x - b.p.x, b.q.y - b.p.y];
  const [rx, ry] = [a.p.x - b.p.x, a.p.y - b.p.y];
  const A = d1x * d1x + d1y * d1y || 1e-6;
  const E = d2x * d2x + d2y * d2y || 1e-6;
  const F = d2x * rx + d2y * ry;
  const C = d1x * rx + d1y * ry;
  const B = d1x * d2x + d1y * d2y;
  const den = A * E - B * B;
  let s = den > 1e-6 ? clamp((B * F - C * E) / den, 0, 1) : 0.5;
  let t = (B * s + F) / E;
  if (t < 0 || t > 1) {
    t = clamp(t, 0, 1);
    s = clamp((B * t - C) / A, 0, 1);
  }
  return { s, t };
}

/** One question. Throw it to the side of the answer you want. */
function Ask({ question, depth, colour, onAnswer }: { question: TumbleQuestion; depth: number; colour: (typeof paints)[number]; onAnswer: (id: string) => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-260, 260], [-17, 17]);
  const leftOn = useTransform(x, [-110, -20], [1, 0]);
  const rightOn = useTransform(x, [20, 110], [0, 1]);
  const leftScale = useTransform(x, [-130, 0], [1.12, 1]);
  const rightScale = useTransform(x, [0, 130], [1, 1.12]);
  const gone = useRef(false);
  const reduce = useReducedMotion();

  function throwIt(way: -1 | 1, speed = 0) {
    if (gone.current) return;
    gone.current = true;
    const id = way < 0 ? question.left.id : question.right.id;
    if (reduce) return onAnswer(id);
    void animate(x, way * 620, { type: "spring", stiffness: 160, damping: 26, velocity: speed });
    setTimeout(() => onAnswer(id), 190);
  }
  return (
    <motion.div
      className={styles.ask}
      inert={depth > 0}
      style={{ x, rotate, zIndex: 10 - depth, "--fill": colour.fill, "--ink": colour.ink } as unknown as CSSProperties}
      initial={{ y: 260, scale: 0.92 }}
      animate={{ y: depth * 11, scale: 1 - depth * 0.055 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ type: "spring", stiffness: 260, damping: 25, delay: depth * 0.06 }}
      drag={depth === 0 ? "x" : false}
      dragSnapToOrigin
      dragElastic={1}
      onDragEnd={(_, info) => {
        const far = info.offset.x + info.velocity.x * 0.16;
        if (Math.abs(far) > 105) throwIt(far < 0 ? -1 : 1, info.velocity.x);
      }}
      whileDrag={{ cursor: "grabbing" }}
    >
      <p>{question.title}</p>
      {question.value && <strong>{question.value}</strong>}
      <div className={styles.answers}>
        {([
          [question.left, -1, leftOn, leftScale],
          [question.right, 1, rightOn, rightScale],
        ] as const).map(([a, way, on, scale]) => (
          <motion.button key={a.id} type="button" style={{ scale, originX: way < 0 ? 0 : 1 }} onClick={() => throwIt(way)}>
            <motion.i style={{ opacity: on }} aria-hidden="true" />
            <span>{a.label}</span>
            {a.example && <small>{a.example}</small>}
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}

/**
 * Import a spreadsheet by hand. Columns are heavy pills in a pit: throw them into a
 * contact card and it fills with real data, swipe through the odd question, then hold to
 * pour every row in.
 */
export function Tumble({ columns, fields, questions = [], total, noun = "rows", onChange, onDone, onUndo, className, ...props }: TumbleProps) {
  const reduce = useReducedMotion();
  const arena = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tally = useRef<HTMLSpanElement>(null);
  const [links, setLinks] = useState<TumbleLinks>({});
  const [landed, setLanded] = useState<Record<string, number>>({});
  const [stage, setStage] = useState<Stage>("drop");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [hand, setHand] = useState<string | null>(null);
  const [aim, setAim] = useState<string | null>(null);
  const [row, setRow] = useState(0);
  const [missed, setMissed] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [pouring, setPouring] = useState(false);

  const latest = useRef(links);
  const press = useRef<{ id: number; x: number; y: number; pill: string; slot: string | null; moved: boolean } | null>(null);
  const hold = useRef({ at: 0, running: false });
  const arrive = useRef<(pill: string, width: number) => void>(() => {});
  const filled = useRef<() => void>(() => {});
  const still = useRef(!!reduce);
  const engine = useRef<{
    grab: (id: string, x: number, y: number, slot: string | null) => void;
    drag: (x: number, y: number) => string | null;
    release: () => void;
    dock: (id: string, field: string, wait?: number) => void;
    eject: (id: string) => void;
    hop: (id: string) => void;
    trap: (open: boolean) => void;
    refill: () => void;
    pour: (on: boolean) => void;
    empty: () => void;
    stir: (p: { x: number; y: number } | null) => void;
  } | null>(null);

  const colourOf = (id: string) => paints[Math.max(0, columns.findIndex((c) => c.id === id)) % paints.length];
  const columnIn = (field: string) => columns.find((c) => links[c.id] === field);
  const rows = Math.max(1, ...columns.map((c) => c.samples.length));
  const asked = questions.filter((q) => links[q.column]);
  const waiting = asked.filter((q) => !answers[q.id]);
  const used = Object.keys(links).length;

  useEffect(() => {
    still.current = !!reduce;
  }, [reduce]);

  useEffect(() => {
    const box = arena.current;
    const el = canvas.current;
    const c = el?.getContext("2d");
    if (!box || !el || !c) return;
    let [W, H, top, frame, last, spare, quiet] = [0, 0, 0, 0, 0, 0, 0];
    let open = false;
    let pointer = { x: 0, y: 0 };
    let hovering = false;
    const pills = new Map<string, Pill>();
    const els = new Map<string, HTMLElement>();
    const slots = new Map<string, { x: number; y: number; w: number; h: number }>();
    box.querySelectorAll<HTMLElement>("[data-pill]").forEach((n) => els.set(n.dataset.pill!, n));

    /* Every row is a ball. */
    const most = Math.min(total, 240);
    const balls: (Dot & { tone: number })[] = [];
    let radius = 8;
    let flow = false;
    let owed = 0;
    let poured = 0;

    const dot = (x: number, y: number): Dot => ({ x, y, ox: x, oy: y });
    const free = (b: Pill) => b.state === "free" || b.state === "held";

    function place(b: Pill, x: number, y: number, a: number) {
      const half = b.w / 2 - R;
      b.p = dot(x - Math.cos(a) * half, y - Math.sin(a) * half);
      b.q = dot(x + Math.cos(a) * half, y + Math.sin(a) * half);
    }

    /** Lines the loose pills up above the pit so they rain in. */
    function rain() {
      let n = 0;
      for (const b of pills.values()) {
        if (b.field) continue;
        b.state = "free";
        const x = W * [0.28, 0.7, 0.46, 0.22, 0.76, 0.5, 0.3][n % 7];
        place(b, clamp(x, b.w / 2, W - b.w / 2), -40 - n * 80, ((n * 37) % 50) / 60 - 0.4);
        n++;
      }
    }

    function solve(h: number) {
      const list = [...pills.values()].filter(free);
      for (const b of list) {
        for (const d of [b.p, b.q]) {
          const vx = clamp((d.x - d.ox) * 0.997, -26, 26);
          const vy = clamp((d.y - d.oy) * 0.997, -26, 26);
          d.ox = d.x;
          d.oy = d.y;
          d.x += vx;
          d.y += vy + 2500 * h * h;
        }
      }
      const floor = open ? H + 400 : H;
      for (let n = 0; n < 8; n++) {
        for (const b of list) {
          const dx = b.q.x - b.p.x;
          const dy = b.q.y - b.p.y;
          const len = Math.hypot(dx, dy) || 0.001;
          const off = ((len - (b.w - R * 2)) / len) * 0.5;
          b.p.x += dx * off;
          b.p.y += dy * off;
          b.q.x -= dx * off;
          b.q.y -= dy * off;
          if (b.state === "held") {
            const g = b.grip;
            const [hx, hy] = [b.p.x + (b.q.x - b.p.x) * g, b.p.y + (b.q.y - b.p.y) * g];
            const k = 0.55 / ((1 - g) ** 2 + g * g);
            const [ex, ey] = [(b.to.x - hx) * k, (b.to.y - hy) * k];
            b.p.x += ex * (1 - g);
            b.p.y += ey * (1 - g);
            b.q.x += ex * g;
            b.q.y += ey * g;
          }
        }
        for (let i = 0; i < list.length; i++) {
          for (let j = i + 1; j < list.length; j++) {
            const [a, b] = [list[i], list[j]];
            const { s, t } = nearest(a, b);
            const nx = b.p.x + (b.q.x - b.p.x) * t - a.p.x - (a.q.x - a.p.x) * s;
            const ny = b.p.y + (b.q.y - b.p.y) * t - a.p.y - (a.q.y - a.p.y) * s;
            const dist = Math.hypot(nx, ny) || 0.001;
            if (dist >= R * 2) continue;
            const push = ((R * 2 - dist) / dist) * 0.5;
            const ka = push / ((1 - s) ** 2 + s * s);
            const kb = push / ((1 - t) ** 2 + t * t);
            for (const [d, k] of [[a.p, -ka * (1 - s)], [a.q, -ka * s], [b.p, kb * (1 - t)], [b.q, kb * t]] as const) {
              d.x += nx * k;
              d.y += ny * k;
              // Rubbing takes a little speed off.
              d.ox += (d.x - d.ox) * 0.02;
              d.oy += (d.y - d.oy) * 0.02;
            }
          }
        }
        for (const b of list) {
          for (const d of [b.p, b.q]) {
            if (d.x < R) d.x = R;
            if (d.x > W - R) d.x = W - R;
            if (d.y > floor - R) {
              d.y = floor - R;
              d.ox += (d.x - d.ox) * 0.09;
            }
          }
        }
      }
      let speed = 0;
      for (const b of list) {
        for (const d of [b.p, b.q]) speed = Math.max(speed, Math.abs(d.x - d.ox) + Math.abs(d.y - d.oy));
        if (open && Math.min(b.p.y, b.q.y) > H + 60) b.state = "off";
        if (b.state === "held") speed = 1;
      }
      return speed;
    }

    const cells = new Map<number, number[]>();
    function solveBalls(h: number) {
      const floor = open ? H + 500 : H;
      for (const b of balls) {
        const vx = (b.x - b.ox) * 0.996;
        const vy = clamp((b.y - b.oy) * 0.996, -14, 14);
        b.ox = b.x;
        b.oy = b.y;
        b.x += vx;
        b.y += vy + 1700 * h * h;
      }
      const size = radius * 2;
      for (let n = 0; n < 3; n++) {
        cells.clear();
        balls.forEach((b, i) => {
          const k = Math.floor(b.x / size) + Math.floor(b.y / size) * 1000;
          const cell = cells.get(k);
          if (cell) cell.push(i);
          else cells.set(k, [i]);
        });
        balls.forEach((b, i) => {
          const k = Math.floor(b.x / size) + Math.floor(b.y / size) * 1000;
          for (const o of [-1001, -1000, -999, -1, 0, 1, 999, 1000, 1001]) {
            for (const j of cells.get(k + o) ?? []) {
              if (j <= i) continue;
              const q = balls[j];
              const dx = q.x - b.x;
              const dy = q.y - b.y;
              const d = Math.hypot(dx, dy) || 0.01;
              if (d >= size) continue;
              const m = ((size - d) / d) * 0.5;
              b.x -= dx * m;
              b.y -= dy * m;
              q.x += dx * m;
              q.y += dy * m;
            }
          }
          if (hovering && !open) {
            const dx = b.x - pointer.x;
            const dy = b.y - pointer.y;
            const d = Math.hypot(dx, dy) || 0.01;
            if (d < 30 + radius) {
              b.x += (dx / d) * (30 + radius - d) * 0.4;
              b.y += (dy / d) * (30 + radius - d) * 0.4;
            }
          }
          b.x = clamp(b.x, radius, W - radius);
          if (b.y > floor - radius) {
            b.y = floor - radius;
            b.ox += (b.x - b.ox) * 0.2;
          }
        });
      }
      let speed = 0;
      for (const b of balls) speed = Math.max(speed, Math.abs(b.x - b.ox) + Math.abs(b.y - b.oy));
      return speed;
    }

    function show(b: Pill) {
      const node = els.get(b.id);
      if (!node) return;
      const x = (b.p.x + b.q.x) / 2;
      const y = (b.p.y + b.q.y) / 2;
      let a = Math.atan2(b.q.y - b.p.y, b.q.x - b.p.x);
      // A pill looks the same turned over, so its label never ends up upside down.
      if (a > Math.PI / 2) a -= Math.PI;
      if (a < -Math.PI / 2) a += Math.PI;
      node.style.transform = `translate(${x - b.w / 2}px, ${y - R}px) rotate(${a}rad)`;
      node.style.visibility = b.state === "off" ? "hidden" : "visible";
    }

    function dockStep(b: Pill, dt: number) {
      const s = slots.get(b.field ?? "");
      if (!s) return;
      if (b.wait > 0) {
        b.wait -= dt;
        return;
      }
      const [tx, ty] = [s.x + s.w / 2, s.y + s.h / 2];
      let x = (b.p.x + b.q.x) / 2;
      let y = (b.p.y + b.q.y) / 2;
      if (still.current) [x, y, b.a, b.vx, b.vy, b.va] = [tx, ty, 0, 0, 0, 0];
      b.vx += ((tx - x) * 300 - b.vx * 27) * dt;
      b.vy += ((ty - y) * 300 - b.vy * 27) * dt;
      b.va += (-b.a * 340 - b.va * 25) * dt;
      x += b.vx * dt;
      y += b.vy * dt;
      b.a += b.va * dt;
      place(b, x, y, b.a);
      if (Math.hypot(tx - x, ty - y) < 3 && Math.abs(b.a) < 0.06) {
        b.state = "off";
        arrive.current(b.id, b.w);
      }
    }

    function paint() {
      c!.clearRect(0, 0, W, H);
      for (let t = 0; t < paints.length; t++) {
        c!.fillStyle = paints[t].fill;
        c!.beginPath();
        for (const b of balls) {
          if (b.tone !== t) continue;
          c!.moveTo(b.x + radius - 0.4, b.y);
          c!.arc(b.x, b.y, radius - 0.4, 0, TAU);
        }
        c!.fill();
      }
    }

    function draw(now: number) {
      const dt = clamp((now - last) / 1000, 0, 0.032);
      last = now;
      spare += dt;
      let speed = 0;
      if (flow && poured < most) {
        owed += dt * 58;
        while (owed >= 1 && poured < most) {
          owed--;
          const x = W / 2 + Math.sin(poured * 1.9) * 9;
          balls.push({ x, y: top + 2, ox: x - Math.sin(poured * 2.7) * 1.3, oy: top - 3, tone: poured % paints.length });
          poured++;
        }
        if (tally.current) tally.current.textContent = Math.round((poured / most) * total).toLocaleString("en-US");
        if (poured >= most) {
          flow = false;
          filled.current();
        }
        speed = 1;
      }
      while (spare >= 1 / 120) {
        spare -= 1 / 120;
        speed = Math.max(speed, solve(1 / 120));
        if (balls.length) speed = Math.max(speed, solveBalls(1 / 120));
      }
      for (const b of pills.values()) {
        if (b.state === "dock") {
          dockStep(b, dt);
          speed = 1;
        }
        show(b);
      }
      if (open && balls.length && balls.every((b) => b.y > H + 20)) balls.length = 0;
      paint();
      quiet = speed < 0.09 ? quiet + 1 : 0;
      frame = quiet < 24 || flow || hovering ? requestAnimationFrame(draw) : 0;
    }
    const wake = () => {
      quiet = 0;
      if (frame || !W) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };

    const measure = () => {
      const r = box.getBoundingClientRect();
      const wide = box.offsetWidth;
      const k = wide / r.width;
      const start = !W;
      W = wide;
      H = box.offsetHeight;
      top = card.current!.offsetHeight;
      radius = Math.sqrt((W * (H - top) * 0.6 * 0.82) / most / Math.PI);
      box.querySelectorAll<HTMLElement>("[data-slot]").forEach((n) => {
        const s = n.getBoundingClientRect();
        slots.set(n.dataset.slot!, { x: (s.left - r.left) * k, y: (s.top - r.top) * k, w: s.width * k, h: s.height * k });
      });
      for (const [id, node] of els) {
        const w = node.offsetWidth;
        const b = pills.get(id);
        if (b) b.w = w;
        else pills.set(id, { id, w, p: dot(0, 0), q: dot(0, 0), state: "off", grip: 0.5, to: { x: 0, y: 0 }, field: latest.current[id] ?? null, vx: 0, vy: 0, a: 0, va: 0, wait: 0 });
      }
      const ratio = Math.min(3, (window.devicePixelRatio || 1) * 1.25);
      el.width = Math.round(W * ratio);
      el.height = Math.round(H * ratio);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (start) {
        rain();
        if (still.current) for (let i = 0; i < 500; i++) solve(1 / 120);
      }
      for (const b of pills.values()) show(b);
      wake();
    };
    const size = new ResizeObserver(measure);
    size.observe(box);

    const heldPill = () => [...pills.values()].find((b) => b.state === "held");
    engine.current = {
      grab: (id, x, y, slot) => {
        const b = pills.get(id);
        if (!b) return;
        const s = slot ? slots.get(slot) : null;
        if (s) place(b, clamp(x, s.x + b.w / 2, s.x + s.w - b.w / 2 + 1) || s.x + s.w / 2, s.y + s.h / 2, 0);
        const [dx, dy] = [b.q.x - b.p.x, b.q.y - b.p.y];
        b.grip = clamp(((x - b.p.x) * dx + (y - b.p.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        b.state = "held";
        b.field = null;
        b.to = { x, y };
        wake();
      },
      drag: (x, y) => {
        const b = heldPill();
        if (!b) return null;
        b.to = { x, y };
        wake();
        for (const [id, s] of slots) if (x > s.x - 5 && x < s.x + s.w + 5 && y > s.y - 16 && y < s.y + s.h + 6) return id;
        return null;
      },
      release: () => {
        const b = heldPill();
        if (b) b.state = "free";
        wake();
      },
      dock: (id, field, wait = 0) => {
        const b = pills.get(id);
        if (!b) return;
        let a = Math.atan2(b.q.y - b.p.y, b.q.x - b.p.x);
        if (a > Math.PI / 2) a -= Math.PI;
        if (a < -Math.PI / 2) a += Math.PI;
        const speed = b.state === "held" ? 60 : 0;
        Object.assign(b, { state: "dock", field, wait, a, va: 0, vx: (b.p.x - b.p.ox) * speed, vy: wait || !speed ? -420 : (b.p.y - b.p.oy) * speed });
        wake();
      },
      eject: (id) => {
        const b = pills.get(id);
        const s = slots.get(b?.field ?? "");
        if (!b || !s) return;
        place(b, s.x + s.w / 2, s.y + s.h / 2, 0);
        b.state = "free";
        b.field = null;
        b.p.oy += 5;
        b.q.oy += 3;
        wake();
      },
      hop: (id) => {
        const b = pills.get(id);
        if (!b || still.current) return;
        b.p.oy += 6;
        b.q.oy += 4;
        wake();
      },
      trap: (o) => {
        open = o;
        wake();
      },
      refill: () => {
        open = false;
        rain();
        wake();
      },
      pour: (on) => {
        if (on && still.current) {
          // Without motion the pit is simply full.
          while (poured < most) {
            balls.push({ ...dot(radius + ((poured * 2 * radius) % (W - radius * 2)), top + Math.floor((poured * 2 * radius) / (W - radius * 2)) * radius * 2), tone: poured % paints.length });
            poured++;
          }
          for (let i = 0; i < 400; i++) solveBalls(1 / 120);
          if (tally.current) tally.current.textContent = total.toLocaleString("en-US");
          filled.current();
        } else flow = on;
        wake();
      },
      empty: () => {
        open = true;
        flow = false;
        poured = 0;
        owed = 0;
        wake();
      },
      stir: (p) => {
        hovering = !!p && balls.length > 0;
        if (p) pointer = p;
        if (hovering) wake();
      },
    };
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      engine.current = null;
    };
  }, [total]);

  function commit(next: TumbleLinks) {
    latest.current = next;
    setLinks(next);
    onChange?.(next);
  }

  useEffect(() => {
    arrive.current = (pill, width) => {
      setLanded((l) => ({ ...l, [pill]: width }));
      if (!reduce && navigator.userActivation?.hasBeenActive && "vibrate" in navigator) navigator.vibrate(8);
    };
    filled.current = () => {
      setPouring(false);
      hold.current.running = false;
      setStage("full");
      onDone?.(links, answers);
    };
  });

  // Rows flick through the card while they are being poured.
  useEffect(() => {
    if (!pouring || reduce) return;
    const t = setInterval(() => setRow((r) => (r + 1) % rows), 260);
    return () => clearInterval(t);
  }, [pouring, reduce, rows]);

  function loosen(pill: string) {
    const next = { ...latest.current };
    delete next[pill];
    commit(next);
    setLanded((l) => {
      const rest = { ...l };
      delete rest[pill];
      return rest;
    });
  }

  function put(pill: string, field: string, wait = 0) {
    const old = Object.keys(latest.current).find((id) => latest.current[id] === field);
    if (old === pill) return;
    if (old) {
      engine.current?.eject(old);
      loosen(old);
    }
    engine.current?.dock(pill, field, wait);
    commit({ ...latest.current, [pill]: field });
    setHand(null);
    setNote(null);
  }

  function pop(pill: string) {
    engine.current?.eject(pill);
    loosen(pill);
  }

  function sortAll() {
    setHand(null);
    let n = 0;
    for (const col of columns) {
      if (latest.current[col.id]) continue;
      const taken = new Set(Object.values(latest.current));
      const fit = fields.find((f) => !taken.has(f.id) && [f.id, f.label, ...(f.aliases ?? [])].some((x) => plain(x) === plain(col.label)));
      if (fit) put(col.id, fit.id, reduce ? 0 : n++ * 0.09 + 0.001);
    }
    if (!n && !reduce) setNote("No more names match");
  }

  function local(e: PointerEvent) {
    const r = arena.current!.getBoundingClientRect();
    const k = arena.current!.offsetWidth / r.width;
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
  }

  function choose(pill: string) {
    if (hand === pill) return setHand(null);
    setHand(pill);
    setNote(`Now tap where ${columns.find((c) => c.id === pill)?.label} goes`);
    engine.current?.hop(pill);
  }

  function tapSlot(field: string) {
    if (stage !== "drop") return;
    const inside = columnIn(field);
    if (hand) put(hand, field);
    else if (inside) pop(inside.id);
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || press.current || stage !== "drop") return;
    const t = e.target as Element;
    const slot = t.closest<HTMLElement>("[data-slot]")?.dataset.slot ?? null;
    const pill = t.closest<HTMLElement>("[data-pill]")?.dataset.pill ?? (slot ? columnIn(slot)?.id : undefined);
    if (!pill) return;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, pill, slot, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function moveTo(e: PointerEvent<HTMLDivElement>) {
    const p = local(e);
    const d = press.current;
    if (!d || d.id !== e.pointerId) {
      if (stage === "pour" || stage === "full") engine.current?.stir(e.pointerType === "mouse" || e.pressure > 0 ? p : null);
      return;
    }
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
      d.moved = true;
      engine.current?.grab(d.pill, p.x, p.y, d.slot);
      if (d.slot) loosen(d.pill);
      setHand(d.pill);
      setNote(null);
    }
    setAim(engine.current?.drag(p.x, p.y) ?? null);
  }

  function up(e: PointerEvent<HTMLDivElement>) {
    const d = press.current;
    if (!d || d.id !== e.pointerId) return;
    press.current = null;
    if (d.moved) {
      const p = local(e);
      const at = e.type === "pointerup" ? engine.current?.drag(p.x, p.y) : null;
      if (at) put(d.pill, at);
      else engine.current?.release();
      setHand(null);
      setAim(null);
    } else if (e.type === "pointerup") {
      if (d.slot) tapSlot(d.slot);
      else choose(d.pill);
    }
  }

  function forward() {
    const missing = fields.find((f) => f.required && !columnIn(f.id));
    if (missing) {
      setMissed((n) => n + 1);
      setNote(`${missing.label} still needs a column`);
      return;
    }
    setHand(null);
    setNote(null);
    engine.current?.trap(true);
    if (waiting.length) setStage("ask");
    else toPour();
  }

  function toPour() {
    setStage("pour");
    if (tally.current) tally.current.textContent = "0";
    setTimeout(() => engine.current?.trap(false), reduce ? 0 : 420);
  }

  function answer(q: TumbleQuestion, id: string) {
    setAnswers((a) => ({ ...a, [q.id]: id }));
    if (waiting.length <= 1) toPour();
  }

  function run(on: boolean) {
    hold.current.running = on;
    setPouring(on);
    engine.current?.pour(on);
  }

  function undo() {
    engine.current?.empty();
    setStage("drop");
    setAnswers({});
    setRow(0);
    setNote("Tipped out. Nothing was kept");
    setTimeout(() => engine.current?.refill(), reduce ? 0 : 900);
    onUndo?.();
  }

  const first = columnIn(fields[0]?.id)?.id;
  const who = first && landed[first] !== undefined ? columns.find((c) => c.id === first)?.samples[row] : undefined;
  const title = {
    drop: used === fields.length ? "Everything has a place" : "Throw each column where it belongs",
    ask: waiting.length > 1 ? `${waiting.length} quick questions` : "One quick question",
    pour: pouring ? "Here they come" : "Ready to pour",
    full: `${total.toLocaleString("en-US")} ${noun} are in`,
  }[stage];

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} onKeyDown={(e: KeyboardEvent) => e.key === "Escape" && setHand(null)} {...props}>
        <h3 className={styles.title} role="status">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14, transition: { duration: 0.12 } }}
              transition={{ type: "spring", duration: 0.45, bounce: 0.2 }}
            >
              {title}
            </motion.span>
          </AnimatePresence>
        </h3>

        <div
          ref={arena}
          className={styles.arena}
          data-stage={stage}
          onPointerDown={down}
          onPointerMove={moveTo}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerLeave={() => engine.current?.stir(null)}
        >
          <div ref={card} className={styles.card} data-pouring={pouring || undefined}>
            <div className={styles.who}>
              <span className={styles.face} style={{ background: paints[(row + 2) % paints.length].fill, color: paints[(row + 2) % paints.length].ink }} aria-hidden="true">
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span key={who ?? "none"} initial={{ y: "80%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-80%", opacity: 0 }} transition={{ duration: 0.18 }}>
                    {who ? who.split(" ").map((w) => w[0]).slice(0, 2).join("") : "?"}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span className={styles.nth}>
                Row {row + 1} <small>of {total.toLocaleString("en-US")}</small>
              </span>
              <button type="button" aria-label="Previous row" onClick={() => setRow((r) => (r + rows - 1) % rows)}>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m12 5-5 5 5 5" />
                </svg>
              </button>
              <button type="button" aria-label="Next row" onClick={() => setRow((r) => (r + 1) % rows)}>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m8 5 5 5-5 5" />
                </svg>
              </button>
            </div>
            <div className={styles.fields}>
              {fields.map((f, n) => {
                const col = columnIn(f.id);
                const width = col ? landed[col.id] : undefined;
                const paint = col ? colourOf(col.id) : null;
                const value = col?.samples[row % Math.max(1, col.samples.length)] ?? "";
                const lacking = f.required && !col && missed > 0;
                return (
                  <button
                    key={`${f.id}-${lacking ? missed : 0}`}
                    type="button"
                    className={styles.slot}
                    data-slot={f.id}
                    data-aim={aim === f.id || undefined}
                    data-ready={(hand !== null && !col) || undefined}
                    data-lacking={lacking || undefined}
                    aria-label={col ? `${f.label}: ${col.label}, ${value}. Take it out` : `${f.label}, empty${f.required ? ", required" : ""}`}
                    onClick={(e) => e.detail === 0 && tapSlot(f.id)}
                    onPointerUp={(e) => {
                      // An empty field is not a drag, so the arena never sees this tap.
                      if (hand && !col && !press.current && e.button === 0) tapSlot(f.id);
                    }}
                  >
                    <span className={styles.name}>
                      {f.label}
                      {f.required && <small>Needed</small>}
                    </span>
                    {col && paint && width !== undefined && (
                      <motion.span
                        className={styles.fill}
                        style={{ background: paint.fill, color: paint.ink }}
                        initial={{ clipPath: `inset(0px calc(50% - ${width / 2}px) round 24px)` }}
                        animate={{ clipPath: "inset(0px calc(0% - 0px) round 24px)" }}
                        transition={{ type: "spring", duration: 0.5, bounce: 0.3 }}
                      >
                        <AnimatePresence initial={false} mode="popLayout">
                          <motion.span
                            key={value}
                            initial={{ y: 20, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: -20, opacity: 0, transition: { duration: 0.1 } }}
                            transition={{ type: "spring", duration: 0.34, bounce: 0.22, delay: pouring ? 0 : n * 0.028 }}
                          >
                            {value}
                          </motion.span>
                        </AnimatePresence>
                        <small>{f.label}</small>
                      </motion.span>
                    )}
                  </button>
                );
              })}
            </div>
            <span className={styles.spout} aria-hidden="true" />
          </div>
          <div className={styles.pit} aria-hidden="true" />
          <canvas ref={canvas} aria-hidden="true" />

          <AnimatePresence>
            {stage === "ask" &&
              waiting.slice(0, 3).map((q, n) => <Ask key={q.id} question={q} depth={n} colour={colourOf(q.column)} onAnswer={(id) => answer(q, id)} />)}
          </AnimatePresence>

          {columns.map((col) => (
            <button
              key={col.id}
              type="button"
              className={styles.pill}
              data-pill={col.id}
              data-hand={hand === col.id || undefined}
              tabIndex={links[col.id] || stage !== "drop" ? -1 : 0}
              aria-hidden={!!links[col.id] || stage !== "drop"}
              aria-pressed={hand === col.id}
              style={{ background: colourOf(col.id).fill, color: colourOf(col.id).ink }}
              onClick={(e) => e.detail === 0 && choose(col.id)}
            >
              {col.label}
            </button>
          ))}
        </div>

        <div className={styles.foot}>
          {stage === "drop" ? (
            <>
              <span role="status">{note ?? `${used} of ${fields.length} in place`}</span>
              <button type="button" className={styles.soft} onClick={sortAll} disabled={used === Math.min(columns.length, fields.length)}>
                Sort them for me
              </button>
              <button type="button" className={styles.go} onClick={forward}>
                Next
              </button>
            </>
          ) : stage === "ask" ? (
            <span>Swipe the card, or tap an answer</span>
          ) : (
            <>
              <span>
                <b ref={tally}>0</b> of {total.toLocaleString("en-US")} {noun}
              </span>
              {stage === "full" ? (
                <button type="button" className={styles.soft} onClick={undo}>
                  Tip them out
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.go}
                  data-on={pouring || undefined}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    hold.current.at = performance.now();
                    if (!hold.current.running) run(true);
                    else hold.current.at = -1;
                  }}
                  onPointerUp={() => {
                    // A tap leaves it running, a long press pours only while held.
                    if (hold.current.at < 0 || performance.now() - hold.current.at > 260) run(false);
                  }}
                  onPointerCancel={() => run(false)}
                  onClick={(e) => e.detail === 0 && run(!hold.current.running)}
                >
                  {pouring ? "Pouring" : "Hold to pour"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </MotionConfig>
  );
}
