"use client";

import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type PointerEvent } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./teardown.module.css";

export type TeardownPart = {
  id: string;
  name: string;
  /** A short figure for the label, such as "7 blades". */
  spec?: string;
  /** One sentence shown while the part is picked. */
  detail: string;
  /** The outline from back to front, as [distance along the axis, radius]. */
  profile: [number, number][];
  /** Where the part's middle sits when everything is assembled. */
  at: number;
  /** Lines running front to back. More of them reads as a grip. */
  ribs?: number;
  /** Radius of a hole through the middle. */
  bore?: number;
  /** Drawn clearer, with a highlight. */
  glass?: boolean;
  /** Blades of an iris that closes while the part is lit. */
  blades?: number;
  /** Lugs standing out from the rim. */
  lugs?: number;
};

export type TeardownProps = Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> & {
  /** From back to front. */
  parts: TeardownPart[];
  /** Names the whole product. */
  label: string;
  /** How far apart it starts, 0 to 1. */
  defaultPull?: number;
  /** The part lit to begin with. */
  defaultPart?: string;
  onSelect?: (id: string | null) => void;
};

type Spring = { v: number; d: number };
type Point = [number, number];

const HEIGHT = 300;
const REST = { yaw: 1.02, pitch: 0.3 };
const SEG = 40;
const TAU = Math.PI * 2;
const ease = [0.23, 1, 0.32, 1] as const;

function pullTo(s: Spring, to: number, k: number, c: number, dt: number) {
  s.d += ((to - s.v) * k - s.d * c) * dt;
  s.v += s.d * dt;
  return Math.abs(to - s.v) + Math.abs(s.d) * 0.05;
}

function hull(points: Point[]) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const q of list) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2], out[out.length - 1]];
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half(p.reverse())];
}

function inside(poly: Point[], x: number, y: number) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/**
 * An x-ray of a product that comes apart in your hands. Pull it open, turn it, and
 * point at a part: it lights, its neighbours make room and a line runs up to its name.
 */
export function Teardown({
  parts,
  label,
  defaultPull = 0.85,
  defaultPart,
  onSelect,
  className,
  ...props
}: TeardownProps) {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const [pull, setPull] = useState(defaultPull);
  const [picked, setPicked] = useState<string | null>(defaultPart ?? null);
  const [hover, setHover] = useState<string | null>(null);
  const lit = hover ?? picked;
  const shown = parts.find((p) => p.id === lit) ?? null;

  const live = useRef({ parts, pull, picked, lit, reduce });
  const turn = useRef({ yaw: REST.yaw, pitch: REST.pitch, spin: 0, held: false });
  const drag = useRef<{ x: number; y: number; moved: number; id: number } | null>(null);
  const engine = useRef<{ wake: () => void; pick: (x: number, y: number) => string | null } | null>(null);

  useEffect(() => {
    live.current = { parts, pull, picked, lit, reduce };
    engine.current?.wake();
  }, [parts, pull, picked, lit, reduce]);

  useEffect(() => {
    const el = canvas.current;
    const box = stage.current;
    const ctx = el?.getContext("2d");
    if (!el || !box || !ctx) return;

    let width = 0;
    let frame = 0;
    let last = 0;
    let seen = false;
    const yaw: Spring = { v: REST.yaw + 0.7, d: 0 };
    const pitch: Spring = { v: REST.pitch, d: 0 };
    const zoom: Spring = { v: 1.2, d: 0 };
    const body = new Map<string, { z: Spring; glow: Spring; dim: Spring; iris: Spring; shape: Point[] }>();

    const state = (p: TeardownPart) => {
      let s = body.get(p.id);
      if (!s) {
        s = { z: { v: p.at, d: 0 }, glow: { v: 0, d: 0 }, dim: { v: 0, d: 0 }, iris: { v: 0, d: 0 }, shape: [] };
        body.set(p.id, s);
      }
      return s;
    };

    function draw(now: number) {
      const dt = Math.max(0, Math.min(0.032, (now - last) / 1000 || 0.016));
      last = now;
      const { parts: list, pull: open, picked: pin, lit: on, reduce: still } = live.current;
      const t = turn.current;
      const e = seen ? open : 0;
      const n = list.length;
      const at = list.findIndex((p) => p.id === on);
      let busy = 0;

      // A flick keeps turning, then settles where it was left.
      if (!t.held && Math.abs(t.spin) > 0.01) {
        t.yaw += t.spin * dt;
        t.spin *= Math.exp(-3.4 * dt);
        busy = 1;
      }
      const steps = still ? 1 : 2;
      const h = dt / steps;
      for (let s = 0; s < steps; s++) {
        const goals: [Spring, number, number, number][] = [
          [yaw, t.yaw + (pin ? -0.16 : 0), 90, 17],
          [pitch, t.pitch, 90, 17],
          [zoom, 1.42 - 0.44 * e, 70, 15],
        ];
        list.forEach((p, i) => {
          const b = state(p);
          const make = at < 0 || i === at ? 0 : Math.sign(i - at) * 15 * e;
          // Parts further from the middle answer a little later, so it opens as a wave.
          const off = Math.abs(i - (n - 1) / 2);
          goals.push([b.z, p.at + ((i - (n - 1) / 2) * 62 - p.at) * e + make, 150 - off * 26, 19 - off * 1.6]);
          goals.push([b.glow, i === at ? 1 : 0, 190, 26]);
          goals.push([b.dim, pin && i !== at ? 1 : 0, 120, 22]);
          goals.push([b.iris, i === at ? 1 : 0, 60, 11]);
        });
        for (const [spring, to, k, c] of goals) {
          if (still) {
            spring.v = to;
            spring.d = 0;
          } else busy = Math.max(busy, pullTo(spring, to, k, c, h));
        }
      }

      const fit = Math.min(1.12, width / 500) * zoom.v;
      const [sy, cy, sp, cp] = [Math.sin(yaw.v), Math.cos(yaw.v), Math.sin(pitch.v), Math.cos(pitch.v)];
      const cx = width / 2;
      const mid = HEIGHT / 2 + 18;
      const project = (r: number, a: number, z: number): Point => {
        const x0 = r * Math.cos(a);
        const y0 = r * Math.sin(a);
        const x1 = x0 * cy + z * sy;
        const z1 = -x0 * sy + z * cy;
        const y1 = y0 * cp - z1 * sp;
        const s = (900 / (900 - (y0 * sp + z1 * cp))) * fit;
        return [cx + x1 * s, mid + y1 * s];
      };
      const ring = (r: number, z: number, from = 0, to = TAU) => {
        const count = Math.max(3, Math.ceil((SEG * (to - from)) / TAU));
        return Array.from({ length: count + 1 }, (_, i) => project(r, from + ((to - from) * i) / count, z));
      };

      ctx!.clearRect(0, 0, width, HEIGHT);
      const trace = (path: Point[]) => {
        ctx!.beginPath();
        path.forEach(([x, y], i) => (i ? ctx!.lineTo(x, y) : ctx!.moveTo(x, y)));
      };
      const ink = (glow: number, a: number) => {
        const m = (from: number, to: number) => Math.round(from + (to - from) * Math.max(0, Math.min(1, glow)));
        return `rgba(${m(214, 255)},${m(212, 124)},${m(206, 66)},${a})`;
      };

      // The axis everything slides along.
      const ends = list.map((p) => state(p).z.v);
      ctx!.setLineDash([2, 5]);
      ctx!.lineWidth = 1;
      ctx!.strokeStyle = `rgba(214,212,206,${0.34 * Math.min(1, e * 2)})`;
      trace([project(0, 0, Math.min(...ends) - 46), project(0, 0, Math.max(...ends) + 46)]);
      ctx!.stroke();
      ctx!.setLineDash([]);

      const front = cy * cp >= 0;
      const order = front ? list : [...list].reverse();
      let anchor: Point | null = null;
      for (const p of order) {
        const b = state(p);
        const g = b.glow.v;
        const a = 1 - 0.42 * b.dim.v;
        const c = (p.profile[0][0] + p.profile[p.profile.length - 1][0]) / 2;
        const z = (d: number) => b.z.v + d - c;
        const rings = p.profile.map(([d, r]) => ring(r, z(d)));
        b.shape = hull(rings.flat());

        const top = b.shape.reduce((m, q) => (q[1] < m[1] ? q : m));
        const low = b.shape.reduce((m, q) => (q[1] > m[1] ? q : m));
        const wash = ctx!.createLinearGradient(0, top[1], 0, low[1]);
        const solid = p.glass ? 0.34 : 0.8;
        wash.addColorStop(0, g > 0.02 ? `rgba(${40 + 62 * g},${40 + 6 * g},${38 - 12 * g},${solid * a})` : `rgba(40,40,38,${solid * a})`);
        wash.addColorStop(1, `rgba(16,16,15,${solid * a})`);
        trace(b.shape);
        ctx!.closePath();
        ctx!.fillStyle = wash;
        ctx!.fill();

        const ribs = p.ribs ?? 12;
        ctx!.lineWidth = 0.8;
        for (let i = 0; i < ribs; i++) {
          const angle = (i / ribs) * TAU;
          const facing = Math.cos(angle) * -sy * cp + Math.sin(angle) * sp;
          ctx!.strokeStyle = ink(g, (facing > 0 ? 0.42 : 0.1) * a);
          trace(p.profile.map(([d, r]) => project(r, angle, z(d))));
          ctx!.stroke();
        }
        rings.forEach((path, i) => {
          const near = i === (front ? rings.length - 1 : 0);
          ctx!.lineWidth = near ? 1.15 : 0.8;
          ctx!.strokeStyle = ink(g, (near ? 0.86 : 0.32) * a);
          trace(path);
          ctx!.stroke();
        });

        const face = z(p.profile[front ? p.profile.length - 1 : 0][0]);
        if (p.bore) {
          trace(ring(p.bore, face));
          ctx!.fillStyle = `rgba(8,8,8,${0.5 * a})`;
          ctx!.fill();
          ctx!.strokeStyle = ink(g, 0.6 * a);
          ctx!.stroke();
        }
        if (p.blades && p.bore) {
          const shut = b.iris.v;
          const gap = p.bore * (0.86 - 0.58 * shut);
          const twist = 0.5 + shut * 0.85;
          const tips = Array.from({ length: p.blades }, (_, i) => project(gap, (i / p.blades!) * TAU + twist, face));
          ctx!.lineWidth = 1;
          ctx!.strokeStyle = ink(g, 0.72 * a);
          tips.forEach((tip, i) => {
            const root = (i / p.blades!) * TAU;
            const knee = project((p.bore! + gap) / 2, root + twist * 0.72, face);
            const from = project(p.bore!, root, face);
            ctx!.beginPath();
            ctx!.moveTo(...from);
            ctx!.quadraticCurveTo(...knee, ...tip);
            ctx!.lineTo(...tips[(i + 1) % tips.length]);
            ctx!.stroke();
          });
        }
        if (p.lugs) {
          const rim = p.profile[front ? p.profile.length - 1 : 0][1];
          ctx!.lineWidth = 2.4;
          ctx!.strokeStyle = ink(g, 0.7 * a);
          for (let i = 0; i < p.lugs; i++) {
            const from = (i / p.lugs) * TAU + 0.3;
            trace(ring(rim * 0.86, face, from, from + 0.7));
            ctx!.stroke();
          }
        }
        if (p.glass) {
          const r = p.profile[front ? p.profile.length - 1 : 0][1];
          ctx!.lineWidth = 1.6;
          ctx!.strokeStyle = `rgba(255,255,255,${0.5 * a})`;
          trace(ring(r * 0.7 + 6, face, 3.5, 4.4));
          ctx!.stroke();
        }
        trace(b.shape);
        ctx!.closePath();
        ctx!.lineWidth = 1 + 0.5 * g;
        ctx!.strokeStyle = ink(g, (0.5 + 0.5 * g) * a);
        ctx!.stroke();
        if (p.id === on) anchor = top;
      }

      // A line runs from the lit part up to its name.
      if (tag.current && anchor) {
        const [x, y] = anchor as Point;
        const half = tag.current.offsetWidth / 2;
        const lx = Math.max(half + 14, Math.min(width - half - 14, x));
        const grow = Math.max(0, Math.min(1, state(list[at]).glow.v));
        const end = 50;
        ctx!.lineWidth = 1;
        ctx!.strokeStyle = "rgba(255,124,66,0.9)";
        trace([[x, y], [x, y + (end - y) * grow]]);
        ctx!.stroke();
        ctx!.fillStyle = "#ff7c42";
        ctx!.beginPath();
        ctx!.arc(x, y, 2.6, 0, TAU);
        ctx!.fill();
        tag.current.style.transform = `translate(${lx - half}px, 0)`;
      }

      frame = busy > 0.004 || t.held ? requestAnimationFrame(draw) : 0;
    }

    const wake = () => {
      if (frame || !width) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const size = new ResizeObserver(() => {
      width = box.offsetWidth;
      const ratio = Math.min(3, (window.devicePixelRatio || 1) * 1.25);
      el.width = Math.round(width * ratio);
      el.height = Math.round(HEIGHT * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      wake();
    });
    size.observe(box);
    // It arrives whole and comes apart the first time it is seen.
    const view = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen = true;
        view.disconnect();
        wake();
      },
      { threshold: 0.4 },
    );
    view.observe(box);
    engine.current = {
      wake,
      pick: (x, y) => {
        const { parts: list } = live.current;
        const near = Math.cos(yaw.v) >= 0 ? [...list].reverse() : list;
        return near.find((p) => inside(state(p).shape, x, y))?.id ?? null;
      },
    };
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.disconnect();
      engine.current = null;
    };
  }, []);

  function spot(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const scale = e.currentTarget.offsetWidth / box.width;
    return engine.current?.pick((e.clientX - box.left) * scale, (e.clientY - box.top) * scale) ?? null;
  }

  function select(id: string | null) {
    const next = id === picked ? null : id;
    setPicked(next);
    setHover(null);
    onSelect?.(next);
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId };
    turn.current.spin = 0;
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) {
      if (e.pointerType === "mouse") setHover(spot(e));
      return;
    }
    if (d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.moved += Math.abs(dx) + Math.abs(dy);
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.moved < 5) return;
    const t = turn.current;
    t.held = true;
    t.yaw += dx * 0.009;
    t.pitch = Math.max(-0.5, Math.min(0.9, t.pitch - dy * 0.006));
    t.spin = reduce ? 0 : t.spin * 0.6 + dx * 0.009 * 60 * 0.4;
    engine.current?.wake();
  }

  function up(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    turn.current.held = false;
    if (d.moved < 5 && e.type === "pointerup") select(spot(e));
    engine.current?.wake();
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} role="group" aria-label={label} {...props}>
        <div
          ref={stage}
          className={styles.stage}
          style={{ height: HEIGHT }}
          data-over={hover !== null || undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerLeave={() => setHover(null)}
          onDoubleClick={() => {
            Object.assign(turn.current, REST, { spin: 0 });
            engine.current?.wake();
          }}
        >
          <canvas ref={canvas} aria-hidden="true" />
          <div ref={tag} className={styles.tag} data-on={shown ? "" : undefined} aria-hidden="true">
            <span>{shown?.name}</span>
            {shown?.spec && <span className={styles.spec}>{shown.spec}</span>}
          </div>
        </div>

        <label className={styles.pull} style={{ "--td-at": pull } as CSSProperties}>
          <span>Together</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={pull}
            onChange={(e) => setPull(Number(e.target.value))}
            aria-label="Pull apart"
            aria-valuetext={`${Math.round(pull * 100)}% apart`}
          />
          <span>Apart</span>
        </label>

        <div className={styles.parts}>
          {parts.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={picked === p.id}
              data-lit={lit === p.id || undefined}
              onClick={() => select(p.id)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHover(p.id)}
              onPointerLeave={() => setHover(null)}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className={styles.detail} aria-live={hover ? "off" : "polite"}>
          <AnimatePresence initial={false}>
            <motion.p
              key={shown?.id ?? "none"}
              initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, filter: "blur(4px)", transition: { duration: 0.1 } }}
              transition={{ duration: 0.24, ease }}
            >
              {shown?.detail ?? "Drag to turn it. Pick a part to see what it does."}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
