"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./house-seats.module.css";

export type SeatTier = {
  id: string;
  name: string;
  /** Price of one seat, in whole currency units. */
  price: number;
  /** Colour of the upholstery, as a six-digit hex. */
  color: string;
  /** How many rows this tier has, counted back from the stage. */
  rows: number;
  /** Puts these rows upstairs. Balcony tiers go last. */
  balcony?: boolean;
};

export type HouseSeat = { id: string; row: string; number: number; tier: SeatTier };

export type HouseSeatsProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  /** Tiers from the stage back. Their rows build the hall. */
  tiers: SeatTier[];
  /** Seats already sold, as row and number: "B4". Someone is sitting in each. */
  taken?: string[];
  defaultSelected?: string[];
  /** Most seats one person can pick. */
  max?: number;
  currency?: string;
  locale?: string;
  onChange?: (seats: HouseSeat[]) => void;
  /** Called when someone sits down in a seat to see its view, and with null when they stand up. */
  onSit?: (seat: HouseSeat | null) => void;
  /** Called by the main button. Resolve to false if the seats went to someone else. */
  onReserve?: (seats: HouseSeat[]) => Promise<boolean | void> | boolean | void;
};

type Placed = HouseSeat & { angle: number; radius: number; floor: number; x: number; z: number; index: number; rowIndex: number };
type V3 = [number, number, number];

const ease = [0.23, 1, 0.32, 1] as const;
const flow = { type: "spring", stiffness: 380, damping: 32, mass: 0.9 } as const;

/* ---------- The hall, in metres. The stage is at the origin and the house runs towards +z. ---------- */

const SPREAD = 0.66;
const FIRST = 5;
const PITCH = 0.98;
const RISE = 0.24;
const SEAT = 0.64;
const EYE = 1.2;
const STAGE = 0.9;
const PROS = 0.4;
/** The front edge of the stage is an arc around this point. */
const APRON = { z: -3.2, r: 6 };

type Row = { tier: SeatTier; radius: number; floor: number };

function layRows(tiers: SeatTier[]): Row[] {
  const rows: Row[] = [];
  for (const tier of tiers) {
    for (let i = 0; i < tier.rows; i++) {
      const last = rows[rows.length - 1];
      const upstairs = !!tier.balcony && !last?.tier.balcony;
      rows.push({
        tier,
        radius: last ? last.radius + (upstairs ? 1.75 : PITCH) : FIRST,
        floor: last ? (upstairs ? Math.max(1.9, last.floor + 1.05) : last.floor + (tier.balcony ? 0.46 : RISE)) : 0,
      });
    }
  }
  return rows;
}

/** Rows are arcs around the stage, so every seat faces it. */
function place(rows: Row[]): Placed[] {
  const out: Placed[] = [];
  rows.forEach(({ tier, radius, floor }, rowIndex) => {
    const row = String.fromCharCode(65 + rowIndex);
    // Two aisles split each row in three; the middle block is the widest.
    const aisle = 0.55 / radius;
    let number = 1;
    for (const [from, to] of [
      [-SPREAD, -0.27 - aisle],
      [-0.27 + aisle, 0.27 - aisle],
      [0.27 + aisle, SPREAD],
    ]) {
      const count = Math.max(1, Math.floor(((to - from) * radius) / SEAT + 0.35));
      const gap = SEAT / radius;
      for (let n = 0; n < count; n++) {
        const angle = (from + to) / 2 + (n - (count - 1) / 2) * gap;
        out.push({
          id: `${row}${number}`,
          row,
          number: number++,
          tier,
          angle,
          radius,
          floor,
          x: Math.sin(angle) * radius,
          z: Math.cos(angle) * radius,
          index: out.length,
          rowIndex,
        });
      }
    }
  });
  return out;
}

/** Metres from a seat to the nearest part of the stage. */
const toStage = (s: Placed) => Math.hypot(s.x, s.z - APRON.z) - APRON.r;
const side = (s: Placed) => (Math.abs(s.angle) < 0.13 ? "centre" : `${Math.abs(s.angle) > 0.42 ? "far " : ""}${s.angle < 0 ? "left" : "right"}`);

/* ---------- Small maths ---------- */

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const random = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function multiply(a: Float32Array, b: Float32Array) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
function perspective(fov: number, aspect: number, near: number, far: number) {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}
function ortho(r: number, near: number, far: number) {
  return new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 2 / (near - far), 0, 0, 0, (far + near) / (near - far), 1]);
}
function lookAt(eye: V3, to: V3) {
  const z = unit(sub(eye, to));
  const x = unit(cross([0, 1, 0], z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}
/** sRGB hex to linear light. */
function tint(hex: string): V3 {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((c) => (c / 255) ** 2.2) as V3;
}

/* ---------- Modelling ---------- */

const PLAIN = 0;
const VELVET = 1;
const BOARDS = 2;
const CARPET = 3;
const PANEL = 4;
const MOON = 5;
const SKY = 6;
const HAIRY = 7;

const FIXED = 0;
const CLOTH = 1;
const CUSHION = 2;
const DRAPE = 3;
const HAIR = 4;
const SKIN = 5;
const LOCKS = 6;

const STRIDE = 13;

class Model {
  data: number[] = [];
  private color: V3 = [1, 1, 1];
  private kind = PLAIN;
  private gloss = 0.2;
  private glow = 0;
  private part = FIXED;

  paint(hex: string, kind = PLAIN, gloss = 0.2, glow = 0, part = FIXED) {
    this.color = tint(hex);
    this.kind = kind;
    this.gloss = gloss;
    this.glow = glow;
    this.part = part;
    return this;
  }

  private vertex(p: V3, n: V3) {
    this.data.push(...p, ...n, ...this.color, this.kind, this.gloss, this.glow, this.part);
  }

  /** A surface from a function of u and v, each 0 to 1. It faces du × dv. */
  surface(at: (u: number, v: number) => V3, nu: number, nv: number, flip = false) {
    const e = 1e-3;
    const points: { p: V3; n: V3 }[] = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const v = j / nv;
        const du = sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v));
        const dv = sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e)));
        const n = unit(cross(du, dv));
        points.push({ p: at(u, v), n: flip ? [-n[0], -n[1], -n[2]] : n });
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i;
        const order = [a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1];
        if (flip) order.reverse();
        for (const k of order) this.vertex(points[k].p, points[k].n);
      }
    }
    return this;
  }

  /** A box with soft edges. `bend` lets the caller curve it. */
  box(c: V3, size: V3, r = 0.02, seg = 2, bend: (p: V3) => V3 = (p) => p) {
    const h: V3 = [size[0] / 2, size[1] / 2, size[2] / 2];
    r = Math.min(r, ...h);
    // Steps bunch up at the edges, where the rounding is.
    const steps = (half: number) => {
      const out: number[] = [];
      for (let i = 0; i <= seg; i++) out.push(-half + r * (1 - Math.cos((i / seg) * (Math.PI / 2))));
      return [...out, ...out.map((v) => -v).reverse()];
    };
    for (let axis = 0; axis < 3; axis++) {
      const b = (axis + 1) % 3;
      const d = (axis + 2) % 3;
      const sb = steps(h[b]);
      const sd = steps(h[d]);
      for (const sign of [-1, 1]) {
        const corner = (i: number, j: number) => {
          const q: V3 = [0, 0, 0];
          q[axis] = h[axis] * sign;
          q[b] = sb[i];
          q[d] = sd[j];
          const core = q.map((v, k) => clamp(v, -(h[k] - r), h[k] - r)) as V3;
          const n = unit(sub(q, core));
          const p = core.map((v, k) => v + n[k] * r + c[k]) as V3;
          return { p: bend(p), n };
        };
        for (let i = 0; i < sb.length - 1; i++) {
          for (let j = 0; j < sd.length - 1; j++) {
            const quad = [corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
            if (sign < 0) quad.reverse();
            for (const { p, n } of quad) this.vertex(p, n);
          }
        }
      }
    }
    return this;
  }

  ball(c: V3, r: V3, nu = 16, nv = 10) {
    return this.surface(
      (u, v) => {
        const a = u * Math.PI * 2;
        const b = mix(0.001, Math.PI - 0.001, v);
        return [c[0] + Math.sin(b) * Math.sin(a) * r[0], c[1] - Math.cos(b) * r[1], c[2] + Math.sin(b) * Math.cos(a) * r[2]];
      },
      nu,
      nv,
      false,
    );
  }

  /** A tapering rod between two points. */
  rod(a: V3, b: V3, ra: number, rb = ra, nu = 10) {
    const w = unit(sub(b, a));
    const s = unit(cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w));
    const t = cross(w, s);
    return this.surface(
      (u, v) => {
        const k = u * Math.PI * 2;
        const r = mix(ra, rb, v);
        const m = mix3(a, b, v);
        return m.map((q, i) => q + (s[i] * Math.cos(k) + t[i] * Math.sin(k)) * r) as V3;
      },
      nu,
      1,
    );
  }

  /** A profile of [radius, height] pairs spun around a vertical axis. */
  spin(c: V3, profile: [number, number][], nu = 24, pleat = 0) {
    const at = (v: number) => {
      const k = clamp(v, 0, 1) * (profile.length - 1);
      const i = Math.min(profile.length - 2, Math.floor(k));
      return [mix(profile[i][0], profile[i + 1][0], k - i), mix(profile[i][1], profile[i + 1][1], k - i)];
    };
    return this.surface(
      (u, v) => {
        const [r, y] = at(v);
        const a = u * Math.PI * 2;
        const q = r * (1 + pleat * Math.sin(a * 9) * (1 - v));
        return [c[0] + Math.sin(a) * q, c[1] + y, c[2] + Math.cos(a) * q];
      },
      nu,
      (profile.length - 1) * 2,
    );
  }
}

/** A theatre seat facing -z. Its cushion hangs on a hinge. */
function modelSeat() {
  const m = new Model();
  const recline = (p: V3): V3 => [p[0], p[1], p[2] + (p[1] - 0.4) * 0.2 - Math.cos(p[0] * 4) * 0.035 + 0.035];
  m.paint("#ffffff", VELVET, 0.12, 0, CLOTH).box([0, 0.72, 0.2], [0.53, 0.62, 0.1], 0.05, 3, recline);
  m.paint("#2a1a12", PLAIN, 0.5).box([0, 0.68, 0.262], [0.49, 0.52, 0.03], 0.014, 1, recline);
  m.paint("#d8ab5c", PLAIN, 0.9).box([0, 0.86, 0.281], [0.075, 0.026, 0.012], 0.005, 1, recline);
  m.paint("#ffffff", VELVET, 0.12, 0, CUSHION).box([0, 0.45, -0.07], [0.48, 0.12, 0.45], 0.055, 3);
  for (const x of [-0.29, 0.29]) {
    m.paint("#3a2417", PLAIN, 0.55).box([x, 0.66, 0.0], [0.055, 0.045, 0.4], 0.02, 2);
    m.paint("#1b1412", PLAIN, 0.35).box([x, 0.33, 0.08], [0.035, 0.66, 0.2], 0.012, 1);
  }
  return m;
}

/** Someone sitting in it, seen mostly from behind. */
function modelPerson() {
  const m = new Model();
  m.paint("#ffffff", PLAIN, 0.08, 0, CLOTH);
  m.spin([0, 0, 0.02], [[0.17, 0.5], [0.185, 0.66], [0.2, 0.82], [0.2, 0.93], [0.15, 1.0], [0.065, 1.045]], 18);
  m.ball([-0.17, 0.9, 0.02], [0.08, 0.1, 0.09], 10, 8).ball([0.17, 0.9, 0.02], [0.08, 0.1, 0.09], 10, 8);
  for (const x of [-1, 1]) {
    m.rod([x * 0.21, 0.9, 0.02], [x * 0.25, 0.66, -0.06], 0.062, 0.05);
    m.rod([x * 0.25, 0.66, -0.06], [x * 0.13, 0.6, -0.3], 0.05, 0.036);
    m.rod([x * 0.09, 0.57, 0], [x * 0.11, 0.56, -0.44], 0.09, 0.07);
    m.rod([x * 0.11, 0.56, -0.43], [x * 0.11, 0.08, -0.42], 0.065, 0.045);
  }
  m.paint("#ffffff", PLAIN, 0.2, 0, SKIN).rod([0, 1.0, 0.02], [0, 1.12, 0.0], 0.055, 0.05).ball([0, 1.2, -0.01], [0.083, 0.115, 0.1], 16, 12);
  m.ball([-0.084, 1.19, 0], [0.014, 0.03, 0.02], 6, 5).ball([0.084, 1.19, 0], [0.014, 0.03, 0.02], 6, 5);
  m.paint("#ffffff", HAIRY, 0.18, 0, HAIR).ball([0, 1.232, 0.018], [0.096, 0.107, 0.106], 16, 12);
  m.paint("#ffffff", HAIRY, 0.18, 0, LOCKS).ball([0, 1.14, 0.04], [0.097, 0.17, 0.082], 14, 10);
  return m;
}

type Hall = { solid: Model; shell: Model; sconces: V3[]; halos: { at: V3; size: number; color: V3; stage: number }[]; back: number; height: number; middle: V3 };

/** Everything that stays put. The shell is one-sided, so the walls nearest you open up like a doll's house. */
function modelHall(rows: Row[]): Hall {
  const solid = new Model();
  const shell = new Model();
  const last = rows[rows.length - 1];
  const back = last.radius + 0.95;
  const height = Math.max(7.4, last.floor + 3.3);
  const corner = { x: Math.sin(SPREAD + 0.045) * back, z: Math.cos(SPREAD + 0.045) * back };
  const wallX = (z: number) => mix(5.3, corner.x, (z - PROS) / (corner.z - PROS));
  /** How far round an arc goes before it meets a wall. */
  const reach = (r: number) => {
    let lo = 0;
    let hi = Math.PI / 2;
    for (let i = 0; i < 24; i++) {
      const a = (lo + hi) / 2;
      if (Math.cos(a) * r >= PROS && Math.sin(a) * r <= wallX(Math.cos(a) * r)) lo = a;
      else hi = a;
    }
    return lo;
  };
  const arc = (r: number, a: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
  const ring = (m: Model, r0: number, r1: number, y0: number, y1: number, flip = false) => {
    const n = Math.ceil((r1 - r0) * 5);
    const ends = Array.from({ length: n + 1 }, (_, i) => reach(mix(r0, r1, i / n)));
    const end = (v: number) => {
      const i = Math.min(n - 1, Math.floor(v * n));
      return mix(ends[i], ends[i + 1], v * n - i);
    };
    m.surface((u, v) => arc(mix(r0, r1, v), mix(-1, 1, u) * end(v), mix(y0, y1, v)), 48, n, flip);
  };

  // Terraces, one for each row, and the balcony standing over the back of the stalls.
  const upstairs = rows.findIndex((r) => r.tier.balcony);
  const steps = rows.map((r, i) => {
    const start = i === 0 ? 2 : i === upstairs ? r.radius - 0.62 : r.radius - PITCH / 2;
    return { start, floor: r.floor };
  });
  const floorAt = (r: number) => steps.reduce((y, s) => (r >= s.start ? s.floor : y), 0);
  steps.forEach((s, i) => {
    const next = steps[i + 1];
    const end = next ? next.start : back;
    solid.paint(i >= upstairs && upstairs > 0 ? "#3a2230" : "#43211f", CARPET, 0.05);
    ring(solid, s.start, end, s.floor, s.floor, true);
    if (i) {
      const from = steps[i - 1].floor;
      solid.paint(i === upstairs ? "#6b4a30" : "#2c1712", i === upstairs ? PANEL : PLAIN, 0.3);
      ring(solid, s.start, s.start + 0.001, from, s.floor, true);
    }
    if (i === upstairs && i > 0) {
      // The balcony front: a curved parapet with a brass rail and a string of lights.
      const top = s.floor + 0.62;
      const r = s.start;
      const a = reach(r) - 0.01;
      const lip = (r0: number, y0: number, r1: number, y1: number) => solid.surface((u, v) => arc(mix(r0, r1, v), mix(-a, a, u), mix(y0, y1, v)), 56, 1, true);
      solid.paint("#7a5638", PANEL, 0.35);
      lip(r - 0.16, s.floor - 0.42, r - 0.22, top);
      lip(r - 0.22, top, r - 0.04, top);
      lip(r - 0.04, top, r - 0.04, s.floor);
      lip(r, s.floor - 0.42, r - 0.16, s.floor - 0.42);
      solid.paint("#e0b566", PLAIN, 0.95);
      for (let k = 0; k < 40; k++) {
        const p = mix(-a, a, k / 40);
        const q = mix(-a, a, (k + 1) / 40);
        solid.rod(arc(r - 0.13, p, top + 0.07), arc(r - 0.13, q, top + 0.07), 0.022, 0.022, 6);
      }
      for (let k = 0; k < 17; k++) {
        solid.paint("#ffd9a0", PLAIN, 0, 3.2).ball(arc(r - 0.235, mix(-a, a, (k + 0.5) / 17), s.floor - 0.18), [0.045, 0.045, 0.045], 8, 6);
      }
    }
  });
  // Little lights at the aisle end of every step.
  for (const r of rows) {
    for (const a of [-0.27, 0.27]) {
      solid.paint("#ffc98a", PLAIN, 0, 1.6).box(arc(r.radius - PITCH / 2 + 0.03, a, r.floor + 0.012), [0.34, 0.012, 0.03], 0.005, 1);
    }
  }

  // The plinth the whole model stands on.
  const edge: V3[] = [];
  const N = 26;
  for (let i = 0; i <= N; i++) {
    const z = mix(PROS, corner.z, i / N);
    edge.push([wallX(z), 0, z]);
  }
  const span = Math.atan2(corner.x, corner.z);
  for (let i = 1; i < N * 2; i++) edge.push(arc(back, mix(span, -span, i / (N * 2)), 0));
  for (let i = N; i >= 0; i--) edge.push([-edge[i][0], 0, edge[i][2]]);
  edge.push([-5.3, 0, -6], [5.3, 0, -6], edge[0]);
  solid.paint("#6a4a34", PLAIN, 0.3);
  for (let i = 0; i < edge.length - 1; i++) {
    const a = edge[i];
    const b = edge[i + 1];
    const top = (p: V3) => (p[2] <= PROS ? STAGE : floorAt(Math.hypot(p[0], p[2]) - 0.02));
    solid.surface((u, v) => { const p = mix3(a, b, u); return [p[0], mix(-0.4, mix(top(a), top(b), u), v), p[2]]; }, 1, 1, false);
  }

  // Side and back walls with panels, sconces and their glow.
  const sconces: V3[] = [];
  const halos: Hall["halos"] = [];
  for (const s of [-1, 1]) {
    shell.paint("#5a3c2c", PANEL, 0.25);
    shell.surface((u, v) => { const z = mix(PROS, corner.z, u); return [s * wallX(z), mix(0, height, v), z]; }, 1, 1, s < 0);
    for (let i = 0; i < 3; i++) {
      const z = mix(PROS, corner.z, 0.2 + i * 0.27);
      const at: V3 = [s * (wallX(z) - 0.17), Math.max(3.1, floorAt(Math.hypot(wallX(z), z)) + 1.9), z];
      sconces.push([at[0] - s * 0.35, at[1] + 0.1, at[2]]);
      halos.push({ at, size: 1.0, color: [1, 0.62, 0.3], stage: 0 });
      shell.paint("#ffd6a0", PLAIN, 0, 4).rod([at[0], at[1] - 0.3, at[2]], [at[0], at[1] + 0.3, at[2]], 0.055, 0.055, 10);
      shell.paint("#d9a95a", PLAIN, 0.9);
      for (const y of [-0.34, 0.34]) shell.box([at[0], at[1] + y, at[2]], [0.15, 0.07, 0.15], 0.02, 1);
    }
  }
  shell.paint("#4c3226", PANEL, 0.25);
  shell.surface((u, v) => arc(back, mix(-span, span, u), mix(0, height, v)), 40, 1, true);

  // Ceiling with rings of downlights.
  shell.paint("#1d1613", PLAIN, 0.1);
  shell.surface((u, v) => { const z = mix(PROS, back, v); return [mix(-1, 1, u) * wallX(Math.min(z, corner.z)), height, z]; }, 1, 12);
  for (let k = 0; k < 4; k++) {
    const r = 3.4 + k * 2.6;
    shell.paint("#6b4c34", PLAIN, 0.4).surface((u, v) => { const a = mix(-0.5, 0.5, u); return arc(mix(r - 0.7, r - 0.55, v), a * 1.3, height - 0.06); }, 24, 1);
    for (let i = 0; i < 5; i++) {
      const c = arc(r, mix(-0.5, 0.5, i / 4), height - 0.03);
      shell.paint("#ffdcae", PLAIN, 0, 3.4).surface((u, v) => { const a = u * Math.PI * 2; return [c[0] + Math.cos(a) * v * 0.085, c[1], c[2] + Math.sin(a) * v * 0.085]; }, 12, 1, true);
    }
  }

  // The proscenium: a wall with an opening, framed in gilt.
  const W = 4.3;
  const TOP = 5.7;
  shell.paint("#4a2f25", PANEL, 0.25);
  const wall = (x0: number, x1: number, y0: number, y1: number) => shell.surface((u, v) => [mix(x0, x1, u), mix(y0, y1, v), PROS], 1, 1);
  wall(-5.3, -W, 0, height);
  wall(W, 5.3, 0, height);
  wall(-W, W, TOP, height);
  solid.paint("#c99a4c", PLAIN, 0.8);
  for (const s of [-1, 1]) {
    solid.box([s * (W + 0.1), (STAGE + TOP) / 2, PROS + 0.05], [0.24, TOP - STAGE + 0.36, 0.2], 0.05, 2);
    solid.box([s * (W + 0.32), (STAGE + TOP) / 2 + 0.1, PROS + 0.03], [0.09, TOP - STAGE + 0.72, 0.1], 0.03, 2);
  }
  solid.box([0, TOP + 0.1, PROS + 0.05], [W * 2 + 0.44, 0.24, 0.2], 0.05, 2);
  solid.box([0, TOP + 0.36, PROS + 0.03], [W * 2 + 0.73, 0.09, 0.1], 0.03, 2);
  solid.ball([0, TOP + 0.24, PROS + 0.14], [0.42, 0.26, 0.1], 20, 10);

  // Stage floor, its curved front, and footlights.
  const front = (x: number) => APRON.z + Math.sqrt(APRON.r ** 2 - x * x);
  const half = Math.sqrt(APRON.r ** 2 - (PROS - APRON.z) ** 2);
  solid.paint("#8a5531", BOARDS, 0.55);
  solid.surface((u, v) => [mix(-5.3, 5.3, u), STAGE, mix(-6, PROS, v)], 1, 1, true);
  solid.surface((u, v) => { const x = mix(-half, half, u); return [x, STAGE, mix(PROS, front(x), v)]; }, 40, 1, true);
  solid.paint("#5e3a25", PANEL, 0.4).surface((u, v) => { const x = mix(-half, half, u); return [x, mix(0, STAGE, v), front(x)]; }, 40, 1);
  solid.paint("#d3a354", PLAIN, 0.85);
  for (let i = 0; i < 40; i++) {
    const p = mix(-half, half, i / 40);
    const q = mix(-half, half, (i + 1) / 40);
    solid.rod([p, STAGE - 0.03, front(p) + 0.01], [q, STAGE - 0.03, front(q) + 0.01], 0.035, 0.035, 6);
  }
  for (let i = 0; i < 11; i++) {
    const x = mix(-3.9, 3.9, i / 10);
    solid.paint("#2a1c14", PLAIN, 0.4).box([x, STAGE + 0.04, front(x) - 0.12], [0.2, 0.1, 0.07], 0.03, 1);
    solid.paint("#ffd9a0", PLAIN, 0, 2.6).box([x, STAGE + 0.045, front(x) - 0.165], [0.15, 0.06, 0.02], 0.01, 1);
  }

  // Painted sky, dark wings.
  shell.paint("#22335e", SKY, 0.05).surface((u, v) => [mix(-5.3, 5.3, u), mix(STAGE, height - 0.4, v), -6], 1, 1);
  shell.paint("#120d0e", PLAIN, 0.05);
  // Black borders hide the top of the sky from the front rows.
  for (const [z, y0, y1] of [[-1.2, 5.2, 6.6], [-3.4, 5.1, height - 0.4]]) shell.surface((u, v) => [mix(-5.3, 5.3, u), mix(y0, y1, v), z], 1, 1);
  shell.surface((u, v) => [-5.3, mix(STAGE, height, v), mix(PROS, -6, u)], 1, 1);
  shell.surface((u, v) => [5.3, mix(STAGE, height, v), mix(PROS, -6, u)], 1, 1, true);

  // House curtain, drawn to the sides, and the swagged pelmet.
  for (const s of [-1, 1]) {
    solid.paint("#8e1420", VELVET, 0.14, 0, DRAPE);
    solid.surface((u, v) => {
      const x = mix(1.5, W + 0.1, u);
      const fold = Math.sin(u * 58) * 0.085 + Math.sin(u * 23 + 1) * 0.05;
      return [s * x, mix(STAGE + 0.02, TOP + 0.2, v), PROS - 0.42 + fold * mix(1.25, 0.7, v)];
    }, 110, 3, s < 0);
  }
  solid.paint("#9c1826", VELVET, 0.14);
  solid.surface((u, v) => {
    const x = mix(-W, W, u);
    const swag = Math.abs(Math.sin(u * Math.PI * 6));
    return [x, mix(TOP - 0.42 - swag * 0.34, TOP + 0.05, v), PROS - 0.12 + Math.sin(u * 130) * 0.045 * (1 - v * 0.5) + (1 - v) * swag * 0.06];
  }, 180, 3);
  solid.paint("#e2b45c", PLAIN, 0.7);
  for (let i = 0; i < 90; i++) {
    const at = (k: number): V3 => { const u = k / 90; return [mix(-W, W, u), TOP - 0.44 - Math.abs(Math.sin(u * Math.PI * 6)) * 0.34, PROS - 0.03]; };
    solid.rod(at(i), at(i + 1), 0.028, 0.028, 5);
  }

  modelSet(solid, halos);
  return { solid, shell, sconces, halos, back, height, middle: [0, 1.5, (back - 6) / 2 + 0.1] };
}

const MOON_AT: V3 = [-0.25, 3.55, -4.9];

/** Tonight's set: a stair of clouds, a paper moon, and someone standing against it. */
function modelSet(m: Model, halos: Hall["halos"]) {
  m.paint("#ffe9bd", MOON, 0, 0.95).ball(MOON_AT, [1.5, 1.5, 0.35], 48, 28);
  halos.push({ at: [MOON_AT[0], MOON_AT[1], MOON_AT[2] + 0.45], size: 5.2, color: [0.9, 0.72, 0.45], stage: 1 });

  for (let i = 0; i < 6; i++) {
    m.paint("#6d7ea8", PLAIN, 0.15).box([-2.75 + i * 0.44, STAGE + (i + 1) * 0.085, -3.5], [0.46, (i + 1) * 0.17, 1.3], 0.02, 1);
    m.paint("#e8c987", PLAIN, 0.6).box([-2.95 + i * 0.44, STAGE + (i + 1) * 0.17 - 0.01, -3.5], [0.03, 0.03, 1.31], 0.01, 1);
  }
  m.paint("#6d7ea8", PLAIN, 0.15).box([0.75, STAGE + 0.51, -3.5], [2.2, 1.02, 1.3], 0.02, 1);

  // Clouds roll in front of the platform.
  const puffs: [number, number, number, number][] = [
    [-0.35, 0.2, -2.62, 0.42], [0.15, 0.34, -2.6, 0.5], [0.75, 0.24, -2.5, 0.52], [1.35, 0.4, -2.62, 0.56], [1.95, 0.22, -2.62, 0.5], [2.45, 0.12, -2.8, 0.4],
    [2.3, 0.5, -3.7, 0.5], [2.9, 0.18, -3.5, 0.44], [-3.5, 0.16, -4.3, 0.5], [-3.0, 0.3, -4.5, 0.52], [-2.4, 0.2, -4.6, 0.5],
  ];
  m.paint("#c3cce4", PLAIN, 0.05);
  for (const [x, y, z, r] of puffs) m.ball([x, STAGE + y, z], [r, r * 0.8, r * 0.42], 20, 12);

  // Paper stars on threads.
  for (let i = 0; i < 9; i++) {
    const x = [-3.7, -2.9, -2.0, -1.35, 2.6, 3.3, 3.9, -3.3, 2.95][i];
    const y = [4.6, 3.7, 4.9, 4.1, 4.7, 3.8, 4.9, 2.9, 2.9][i];
    m.paint("#ffe6b0", PLAIN, 0, 2.2);
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3 + i;
      m.rod([x - Math.cos(a) * 0.11, y - Math.sin(a) * 0.11, -4.4], [x + Math.cos(a) * 0.11, y + Math.sin(a) * 0.11, -4.4], 0.014, 0.014, 5);
    }
    m.paint("#55586a", PLAIN, 0.1).rod([x, y, -4.4], [x, 6.4, -4.4], 0.005, 0.005, 4);
  }

  // A street lamp at the foot of the stair.
  const lamp: V3 = [-3.45, STAGE, -2.3];
  m.paint("#1c211f", PLAIN, 0.6).spin(lamp, [[0.19, 0], [0.19, 0.08], [0.1, 0.2], [0.05, 0.4], [0.04, 2.3], [0.09, 2.38], [0.12, 2.46]], 14);
  m.paint("#ffdca0", PLAIN, 0, 3).ball([lamp[0], lamp[1] + 2.66, lamp[2]], [0.18, 0.21, 0.18], 16, 10);
  m.paint("#1c211f", PLAIN, 0.6).spin([lamp[0], lamp[1] + 2.82, lamp[2]], [[0.17, 0], [0.09, 0.1], [0.001, 0.2]], 14);
  halos.push({ at: [lamp[0], lamp[1] + 2.66, lamp[2]], size: 1.7, color: [1, 0.66, 0.32], stage: 1 });

  // The performer: a long coat and a scarf, holding up a star they have taken down.
  const f: V3 = [0.85, STAGE + 1.02, -3.15];
  const [x, y, z] = f;
  m.paint("#0f5a5a", VELVET, 0.15).spin(f, [[0.36, 0.1], [0.3, 0.34], [0.215, 0.66], [0.15, 0.96], [0.165, 1.16], [0.185, 1.34], [0.13, 1.43], [0.055, 1.47]], 40, 0.09);
  m.paint("#171316", PLAIN, 0.6);
  for (const k of [-0.08, 0.08]) m.rod([x + k, y, z], [x + k, y + 0.2, z], 0.05, 0.055).box([x + k, y + 0.03, z + 0.05], [0.09, 0.07, 0.22], 0.03, 1);
  m.paint("#a86a4a", PLAIN, 0.25).rod([x, y + 1.42, z], [x, y + 1.55, z], 0.05, 0.045).ball([x, y + 1.63, z + 0.01], [0.085, 0.115, 0.1], 18, 12);
  m.paint("#1b1210", HAIRY, 0.2).ball([x, y + 1.665, z - 0.03], [0.1, 0.118, 0.1], 18, 12).ball([x - 0.02, y + 1.8, z - 0.06], [0.06, 0.055, 0.06], 12, 8);
  m.paint("#e8a13a", VELVET, 0.1).spin([x, y + 1.38, z], [[0.12, 0], [0.135, 0.05], [0.115, 0.1], [0.06, 0.12]], 20);
  m.box([x - 0.1, y + 1.16, z + 0.17], [0.09, 0.5, 0.03], 0.015, 1).box([x + 0.02, y + 1.24, z + 0.175], [0.08, 0.32, 0.03], 0.015, 1);
  const hand: V3 = [x + 0.46, y + 1.82, z + 0.12];
  m.paint("#0f5a5a", VELVET, 0.15).rod([x + 0.15, y + 1.34, z], [x + 0.36, y + 1.5, z + 0.08], 0.062, 0.052).rod([x + 0.36, y + 1.5, z + 0.08], hand, 0.052, 0.042);
  m.rod([x - 0.15, y + 1.34, z], [x - 0.33, y + 1.08, z + 0.06], 0.062, 0.052).rod([x - 0.33, y + 1.08, z + 0.06], [x - 0.5, y + 0.9, z + 0.16], 0.05, 0.04);
  m.paint("#a86a4a", PLAIN, 0.25).ball(hand, [0.045, 0.05, 0.045], 10, 8).ball([x - 0.53, y + 0.87, z + 0.18], [0.045, 0.05, 0.045], 10, 8);
  // A folded paper star, lit from inside.
  const star: V3 = [hand[0] + 0.04, hand[1] + 0.3, hand[2] + 0.02];
  m.paint("#ffcf6e", PLAIN, 0.1, 1.9);
  const tip = (k: number): V3 => { const a = (k * Math.PI) / 5; const q = k % 2 ? 0.115 : 0.27; return [star[0] + Math.sin(a) * q, star[1] + Math.cos(a) * q, star[2]]; };
  for (let k = 0; k < 10; k++) for (const face of [0.07, -0.07]) {
    m.surface((u, v) => { const e = mix3(tip(k), tip(k + 1), u); return mix3([star[0], star[1], star[2] + face], e, v); }, 1, 1, face > 0);
  }
  halos.push({ at: star, size: 1.9, color: [1, 0.72, 0.34], stage: 1 });
}

/* ---------- Shaders ---------- */

const NOISE = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}`;

const VERTEX = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec3 aCol;
layout(location=3) in vec3 aMat;
layout(location=4) in float aPart;
layout(location=5) in vec4 iPos;
layout(location=6) in vec4 iCol;
layout(location=7) in vec4 iState;
uniform mat4 uView;
uniform float uOpen, uTime;
uniform int uMode;
out vec3 vPos, vNor, vCol, vMat;
out float vGlow, vFade;
out vec3 vLocal;
vec3 pick(vec3 a,vec3 b,vec3 c,vec3 d,float s){float k=fract(s*7.31)*4.;return k<1.?a:k<2.?b:k<3.?c:d;}
void main(){
  vec3 p=aPos,n=aNor,col=aCol;
  vLocal=uMode==0?aPos-vec3(.85,0.,-3.15):aPos;
  int part=int(aPart+.5);
  vGlow=0.;vFade=1.;
  if(part==3){float s=sign(p.x);p.x=s*(4.4-(4.4-abs(p.x))*mix(1.,.36,uOpen));p.z+=sin(p.x*2.+uTime*.8)*.012*(5.7-p.y);}
  if(uMode>0){
    float seed=iCol.w;
    if(uMode==1){
      if(part==2){
        float a=iCol.w*1.32;vec2 h=vec2(.45,.13);vec2 q=p.yz-h;float c=cos(a),s=sin(a);
        p.yz=h+vec2(q.x*c-q.y*s,q.x*s+q.y*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);
      }
      if(part==1||part==2){col=iCol.rgb;vGlow=iState.y;}
    }else{
      if(part==1)col=iCol.rgb;
      if(part==5)col=pick(vec3(.62,.36,.24),vec3(.36,.18,.1),vec3(.75,.5,.36),vec3(.16,.075,.045),seed);
      if(part==4||part==6)col=pick(vec3(.018,.012,.01),vec3(.09,.04,.018),vec3(.3,.17,.07),vec3(.32,.3,.28),seed*1.7);
      if(part==6&&fract(seed*3.7)<.5)p=vec3(0.,1.2,0.);
      // People shift a little in their seats, and lean together.
      float w=smoothstep(.5,1.2,p.y),t=uTime*(.35+seed*.3)+seed*40.;
      float turn=sin(t*.7)*.22*smoothstep(1.05,1.12,p.y);
      p.x+=sin(t)*.016*w;p.z+=cos(t*.8)*.01*w;
      p.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p.xz;
      p.y*=.95+fract(seed*5.3)*.1;
    }
    vFade=iState.z;
    p*=iState.w;
    float c=cos(iPos.w),s=sin(iPos.w);
    p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);
    p+=iPos.xyz;p.y+=iState.x;
  }
  vPos=p;vNor=n;vCol=col;vMat=aMat;
  gl_Position=uView*vec4(p,1.);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vPos, vNor, vCol, vMat;
in float vGlow, vFade;
in vec3 vLocal;
uniform vec3 uEye, uKeyAt, uKeyTo, uMoon;
uniform vec3 uSconce[6];
uniform float uHouse, uShow, uTime, uSit;
uniform bool uShell;
uniform float uCut;
uniform vec2 uSize;
uniform mat4 uHouseView, uKeyView;
uniform sampler2DShadow uHouseMap, uKeyMap;
out vec4 outColor;
${NOISE}
float shade(sampler2DShadow map,mat4 m,vec3 p,float soft,float bias){
  vec4 q=m*vec4(p,1.);vec3 s=q.xyz/q.w*.5+.5;
  if(q.w<=0.||s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;
  float r=hash(gl_FragCoord.xy)*6.283,o=0.;
  for(int i=0;i<9;i++){float a=r+float(i)*2.4;float d=sqrt((float(i)+.5)/9.)*soft;o+=texture(map,vec3(s.xy+vec2(cos(a),sin(a))*d,s.z-bias));}
  return o/9.;
}
vec3 N,V;float gloss;vec3 diff,spec;
void lit(vec3 L,vec3 c){
  float d=max(dot(N,L),0.);
  diff+=c*d;
  float p=mix(6.,90.,gloss);
  spec+=c*pow(max(dot(N,normalize(L+V)),0.),p)*(p+8.)*.028*gloss*step(0.,dot(N,L));
}
void main(){
  N=normalize(vNor);V=normalize(uEye-vPos);
  // One-sided walls: from outside, you look straight through them.
  if(uShell&&(dot(N,V)<0.||(abs(vPos.x)>4.9&&vPos.z>.5&&uEye.x*sign(vPos.x)>abs(vPos.x)+.5)))discard;
  if(dot(N,V)<0.)N=-N;
  // Seen from outside, the building is sliced open at one height, like an architect's model.
  if(vPos.y>uCut||(vPos.z<.3&&vPos.y>uCut-1.1)||(uShell&&uCut<7.&&abs(vPos.x)>5.25&&vPos.z<.3))discard;
  int kind=int(vMat.x+.5);
  gloss=vMat.y;
  vec3 base=vCol;float glow=vMat.z;
  if(kind==1){float n=noise(vPos.xy*95.)*.5+noise(vPos.zy*140.)*.5;base*=.8+.4*n;}
  else if(kind==2){
    float k=floor(vPos.x/.17),e=fract(vPos.x/.17);
    float g=fbm(vec2(vPos.x*26.+k*9.,vPos.z*1.3+k*3.));
    base*=(.62+.5*hash(vec2(k,2.)))*(.6+.75*g);
    base*=smoothstep(0.,.05,e)*smoothstep(1.,.95,e)*.6+.4;
    gloss*=.6+.6*g;
  }
  else if(kind==3){base*=.65+.7*noise(vPos.xz*46.);float r=length(vPos.xz);base*=1.+.35*smoothstep(.4,.5,fract(r*3.))*smoothstep(.4,.5,noise(vPos.xz*5.));}
  else if(kind==4){
    // Tall panels with a bead round each one.
    float along=abs(N.y)>.5?0.:dot(vPos.xz,vec2(-N.z,N.x));
    vec2 c=vec2(fract(along/1.15)-.5,fract((vPos.y+.2)/2.2)-.5);
    vec2 d=abs(c)*vec2(1.15,2.2);vec2 b=vec2(.44,.96);
    float f=max(d.x-b.x,d.y-b.y);
    float bead=smoothstep(.03,.01,abs(f));
    base*=(.72+.4*fbm(vec2(along*14.,vPos.y*1.2)))*(f<0.?1.12:.86)*(1.-.45*smoothstep(.05,.0,abs(f+.05)));
    base=mix(base,vec3(.5,.31,.12),bead*.55);gloss=mix(gloss,.7,bead);
  }
  else if(kind==5){
    vec2 q=vPos.xy-uMoon.xy;
    float m=fbm(q*1.5+3.),s=fbm(q*4.+9.);
    base*=mix(1.03,.74,smoothstep(.42,.68,m))*(.84+.3*s);
    base*=.62+.5*pow(max(N.z,0.),.5);
  }
  else if(kind==6){
    float h=(vPos.y-.9)/6.;
    base=mix(vec3(.10,.16,.36),vec3(.012,.02,.07),smoothstep(0.,.85,h));
    base+=vec3(.42,.2,.13)*exp(-h*7.);
    base*=.75+.5*fbm(vPos.xy*vec2(.5,1.4)+2.);
    vec2 g=floor(vPos.xy*5.);vec2 o=fract(vPos.xy*5.)-.5-(vec2(hash(g),hash(g+9.))-.5)*.7;
    float st=step(.8,hash(g+3.))*smoothstep(.07,.0,length(o))*smoothstep(.15,.45,h);
    base+=st*vec3(1.4,1.3,1.)*(.6+.4*sin(uTime*1.6+hash(g)*40.));
    glow=1.15;
  }
  else if(kind==7){float n=noise(vec2(atan(vLocal.x,vLocal.z)*26.,vLocal.y*9.));base*=.55+.9*n;gloss*=.5+n;}
  diff=vec3(0.);spec=vec3(0.);
  float ground=mix(.5,1.,smoothstep(-.4,.5,N.y));
  vec3 up=vec3(.3,.97,.25);up=normalize(up);
  float hs=shade(uHouseMap,uHouseView,vPos+N*.03,.0045,.0012);
  diff+=mix(vec3(.2,.13,.1),vec3(.42,.36,.33),N.y*.5+.5)*ground*uHouse*mix(.62,1.,hs);
  lit(up,vec3(1.25,1.02,.8)*uHouse*hs);
  // Sconces along both walls.
  for(int i=0;i<6;i++){
    vec3 l=uSconce[i]-vPos;float d=length(l);
    lit(l/d,vec3(1.,.56,.27)*(.5+.5*uHouse)*2.4/(.6+d*d));
  }
  // Moonlight and the lamp spill off the stage into the house.
  vec3 l=uMoon+vec3(0,0,1.)-vPos;float d=length(l);
  lit(l/d,vec3(1.,.86,.62)*uShow*8./(3.+d*d));
  l=vec3(-3.45,3.56,-2.3)-vPos;d=length(l);
  lit(l/d,vec3(1.,.62,.3)*uShow*1.5/(.5+d*d));
  // The follow spot, with a real shadow.
  l=uKeyAt-vPos;d=length(l);l/=d;
  float cone=smoothstep(.945,.975,dot(-l,normalize(uKeyTo-uKeyAt)));
  float ks=cone>0.&&vPos.z<3.?shade(uKeyMap,uKeyView,vPos+N*.02,.0022,.0006):0.;
  lit(l,vec3(1.35,1.2,1.)*uShow*cone*ks*1.7);
  // Cool light from behind picks out the edges of whoever is on stage.
  lit(normalize(vec3(-.3,.7,-.65)),vec3(.4,.55,1.)*uShow*.8*smoothstep(.3,-2.,vPos.z));
  float rim=pow(1.-max(dot(N,V),0.),3.);
  vec3 c=base*diff+spec*mix(vec3(1.),base*3.,.45);
  if(kind==1)c+=base*rim*(diff*1.3+.1);
  c+=base*glow*(kind==5||kind==6?uShow:mix(.8,1.,uShow));
  c+=base*vGlow*(.55+rim*1.2);
  if(kind==6)c=base*uShow*1.25;
  if(kind==5)c=base*uShow*1.15;
  c*=vFade;
  if(uShell&&vPos.z>.3)c=mix(c,vec3(.5,.36,.22),smoothstep(uCut-.1,uCut-.09,vPos.y));
  // Film response, then a soft vignette once you are in your seat.
  c*=1.18;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=pow(clamp(c,0.,1.),vec3(1./2.2));
  vec2 q=gl_FragCoord.xy/uSize-.5;
  c*=1.-uSit*dot(q,q)*.75;
  c+=(hash(gl_FragCoord.xy+fract(uTime))-.5)*.022;
  outColor=vec4(c,1.);
}`;

const DEPTH = `#version 300 es
precision mediump float;
void main(){}`;

/** Glows, beams, dust and the shadow under the model: soft things that only add or darken. */
const SOFT_VERTEX = `#version 300 es
layout(location=0) in vec3 aAt;
layout(location=1) in vec4 aColor;
layout(location=2) in vec3 aShape;
uniform mat4 uView;
uniform vec3 uRight,uUp,uEye;
uniform float uTime,uShow,uSit;
out vec4 vColor;out vec2 vUv;flat out int vKind;
void main(){
  vec3 p=aAt;vUv=aShape.xy;vKind=int(aShape.z+.5);vColor=aColor;
  if(vKind==0){float s=aColor.a*step(uEye.x*sign(p.x),max(abs(p.x),abs(p.x)<4.9?99.:0.)+.5);p+=aColor.a>2.?vec3(vUv*s,0.):(uRight*vUv.x+uUp*vUv.y)*s;vColor.a=1.;}
  if(vKind==1)vColor.rgb*=uShow*uSit;
  if(vKind==2){
    float k=aColor.a;p+=vec3(sin(uTime*.13+k*40.)*.5,sin(uTime*.09+k*70.)*.4,cos(uTime*.11+k*55.)*.5);
    p+=(uRight*vUv.x+uUp*vUv.y)*(.008+.012*fract(k*9.));
    vColor=vec4(vec3(1.,.85,.6)*(.35+.35*sin(uTime*.7+k*90.))*uSit*uShow,1.);
  }
  gl_Position=uView*vec4(p,1.);
}`;
const SOFT_FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;in vec2 vUv;flat in int vKind;
uniform float uSit;
out vec4 outColor;
void main(){
  float r=length(vUv);
  if(vKind==3){float a=smoothstep(1.,.35,r)*.42*(1.-uSit);outColor=vec4(0.,0.,0.,a);return;}
  if(vKind==1){float a=pow(1.-vUv.x*vUv.x,2.)*pow(vUv.y,1.6)*.16;outColor=vec4(vColor.rgb*a,0.);return;}
  float a=vKind==2?smoothstep(1.,0.,r):pow(max(1.-r,0.),2.6)*.5;
  outColor=vec4(vColor.rgb*a,0.);
}`;

/* ---------- The renderer ---------- */

type Spring = { v: number; to: number; s: number };
const spring = (v: number): Spring => ({ v, to: v, s: 0 });
/** Moves a spring on by dt. Returns whether it is still going. */
function step(p: Spring, k: number, c: number, dt: number) {
  for (let i = 0, n = Math.ceil(dt / 0.004), h = dt / n; i < n; i++) {
    p.s += (k * (p.to - p.v) - c * p.s) * h;
    p.v += p.s * h;
  }
  if (Math.abs(p.to - p.v) < 1e-4 && Math.abs(p.s) < 1e-3) {
    p.v = p.to;
    p.s = 0;
    return false;
  }
  return true;
}

type Look = { picked: Set<number>; taken: Set<number>; hover: number; tier: string | null; reserved: boolean };
type Camera = { eye: V3; to: V3; fov: number; sit: number };

const YAW = -0.42;
const PITCH_UP = 0.86;

function createHall(canvas: HTMLCanvasElement, rows: Row[], seats: Placed[], onFrame: (project: (p: V3) => { x: number; y: number; w: number }, sit: number) => void) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl || gl.isContextLost()) return null;

  const compile = (vs: string, fs: string) => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    const names = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!names.has(name)) names.set(name, gl.getUniformLocation(program, name));
      return names.get(name)!;
    };
    return { program, at };
  };
  const main = compile(VERTEX, FRAGMENT);
  const depth = compile(VERTEX, DEPTH);
  const soft = compile(SOFT_VERTEX, SOFT_FRAGMENT);

  const hall = modelHall(rows);
  const buffers: WebGLBuffer[] = [];
  const arrays: WebGLVertexArrayObject[] = [];
  const upload = (data: Float32Array, usage: number) => {
    const b = gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return b;
  };
  const vao = () => {
    const a = gl.createVertexArray();
    arrays.push(a);
    gl.bindVertexArray(a);
    return a;
  };
  const attributes = (sizes: number[], stride: number, first = 0, divisor = 0) => {
    let offset = 0;
    sizes.forEach((size, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, size, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(first + i, divisor);
      offset += size;
    });
  };
  const mesh = (m: Model, instances?: Float32Array) => {
    const array = vao();
    upload(new Float32Array(m.data), gl.STATIC_DRAW);
    attributes([3, 3, 3, 3, 1], STRIDE);
    let buffer: WebGLBuffer | null = null;
    if (instances) {
      buffer = upload(instances, gl.DYNAMIC_DRAW);
      attributes([4, 4, 4], 12, 5, 1);
    }
    return { array, buffer, count: m.data.length / STRIDE };
  };
  const seatData = new Float32Array(seats.length * 12);
  const peopleData = new Float32Array(seats.length * 12);
  const solid = mesh(hall.solid);
  const shell = mesh(hall.shell);
  const chairs = mesh(modelSeat(), seatData);
  const people = mesh(modelPerson(), peopleData);

  // Soft layers: halos, three beams, dust, and the shadow under the plinth.
  const puffs: number[] = [];
  const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  const shadowCount = 6;
  const middle = (hall.back - 6) / 2;
  for (const [u, v] of quad) puffs.push(u * 10.5, -0.42, middle + v * 11.5, 0, 0, 0, 1, u, v, 3);
  for (const h of hall.halos) for (const [u, v] of quad) puffs.push(...h.at, ...h.color, h.size / 2, u, v, 0);
  for (const [from, to, wide] of [[[-3.4, 7, 4.6], [0.3, 2.4, -3.2], 1.1], [[3.2, 7, 4.2], [0.6, 1.6, -2.6], 1.3], [[0, 7.1, 5.4], [-2.2, 1.4, -2.8], 1]] as [V3, V3, number][]) {
    const across = unit(cross(sub(to, from), [0, 0.3, 1]));
    for (const [u, v] of quad) {
      const t = (v + 1) / 2;
      const p = mix3(from, to, t);
      const w = mix(0.05, wide, t);
      puffs.push(p[0] + across[0] * u * w, p[1] + across[1] * u * w, p[2] + across[2] * u * w, 1, 0.86, 0.62, 1, u, 1 - t, 1);
    }
  }
  for (let i = 0; i < 90; i++) for (const [u, v] of quad) puffs.push((random(i) - 0.5) * 9, 1.4 + random(i + 200) * 4.4, -2 + random(i + 400) * 9, 1, 1, 1, random(i + 600), u, v, 2);
  const softArray = vao();
  upload(new Float32Array(puffs), gl.STATIC_DRAW);
  attributes([3, 4, 3], 10);
  const softCount = puffs.length / 10;
  gl.bindVertexArray(null);

  const shadow = (size: number) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { texture, frame, size };
  };
  const houseMap = shadow(2048);
  const keyMap = shadow(1024);
  const centre: V3 = [0, 1, middle];
  const houseView = multiply(ortho(hall.back * 0.86, 1, 60), lookAt([centre[0] + 9, centre[1] + 29, centre[2] + 7.5], centre));
  const keyAt: V3 = [-3.4, 5.6, 4.6];
  const keyTo: V3 = [0.6, 2.4, -3];
  const keyView = multiply(perspective(0.62, 1, 2, 18), lookAt(keyAt, keyTo));

  /* What the hall is doing */
  const look: Look = { picked: new Set(), taken: new Set(), hover: -1, tier: null, reserved: false };
  const sim = seats.map((s) => ({ tip: spring(1), lift: spring(0), glow: 0, fade: 1, color: tint(s.tier.color), own: tint(s.tier.color) }));
  const ivory = tint("#f2dfb8");
  const clothes = ["#23283a", "#3b2f2c", "#40463f", "#54323a", "#2c3b46", "#6b5a48", "#1d1c20", "#5a5f6e"].map(tint);
  const sit = spring(0);
  const eye = [spring(0), spring(3), spring(9)];
  const yaw = spring(YAW - 0.5);
  yaw.to = YAW;
  const pitch = spring(PITCH_UP);
  const headYaw = spring(0);
  const headPitch = spring(0);
  const dim = spring(0);
  let pointer: { x: number; y: number } | null = null;
  let entered = 0;
  let still = false;
  let time = 0;
  let stamp = 0;
  let frame = 0;
  let running = false;
  let shadowsDirty = true;
  let alive = true;
  let view = new Float32Array(16);

  const eyeOf = (s: Placed): V3 => [s.x + Math.sin(s.angle) * 0.02, s.floor + EYE, s.z + Math.cos(s.angle) * 0.02];
  /** What someone in this seat naturally looks at: the middle of the set. */
  const focus: V3 = [0, 2.5, -2.6];

  const orbit = (aspect: number): Camera => {
    const fov = 0.44;
    const half = Math.min(fov / 2, Math.atan(Math.tan(fov / 2) * aspect));
    const d = (Math.max(hall.back, 10.8) * (aspect < 1 ? 0.88 : 0.8)) / Math.sin(half);
    const y = clamp(pitch.v, 0.25, 1.35);
    return {
      eye: [hall.middle[0] + Math.sin(yaw.v) * Math.cos(y) * d, hall.middle[1] + Math.sin(y) * d, hall.middle[2] + Math.cos(yaw.v) * Math.cos(y) * d],
      to: hall.middle,
      fov,
      sit: 0,
    };
  };
  const seated = (at: V3, aspect: number, turn = 0, nod = 0): Camera => {
    const d = sub(focus, at);
    const a = Math.atan2(d[0], -d[2]) + turn;
    const b = Math.atan2(d[1], Math.hypot(d[0], d[2])) * 0.8 + nod;
    // The same lens for every seat, so two views can be compared honestly.
    const fov = 2 * Math.atan(Math.tan(0.58) / Math.max(0.75, Math.min(1.15, aspect)));
    return { eye: at, to: [at[0] + Math.sin(a) * Math.cos(b) * 4, at[1] + Math.sin(b) * 4, at[2] - Math.cos(a) * Math.cos(b) * 4], fov, sit: 1 };
  };
  const camera = (aspect: number): Camera => {
    const t = clamp(sit.v, 0, 1);
    const away = orbit(aspect);
    if (t <= 0) return away;
    const speed = Math.hypot(eye[0].s, eye[2].s);
    const near = seated([eye[0].v, eye[1].v + Math.min(0.16, speed * 0.05), eye[2].v], aspect, headYaw.v, headPitch.v);
    if (t >= 1) return near;
    // One unbroken move: over the house, then down into the seat from just behind it.
    const out = unit([near.eye[0], 0, near.eye[2]]);
    const over: V3 = [near.eye[0] + out[0] * 1.8, near.eye[1] + 5.2, near.eye[2] + out[2] * 1.8];
    const p = mix3(mix3(away.eye, over, t), mix3(over, near.eye, t), t);
    const aim = smooth(clamp(t * 1.15, 0, 1));
    const ahead = unit(sub(near.to, near.eye));
    const far: V3 = [near.eye[0] + ahead[0] * 9, near.eye[1] + ahead[1] * 9, near.eye[2] + ahead[2] * 9];
    return { eye: p, to: mix3(away.to, far, aim), fov: mix(away.fov, near.fov, smooth(t)), sit: t };
  };

  function writeInstances() {
    let n = 0;
    seats.forEach((s, i) => {
      const m = sim[i];
      const grow = still ? 1 : clamp((entered - s.rowIndex * 0.07 - Math.abs(s.angle) * 0.25) / 0.45, 0, 1);
      const pop = 1 - (1 - grow) ** 3;
      seatData.set([s.x, s.floor, s.z, s.angle, ...m.color, m.tip.v, m.lift.v - (1 - pop) * 0.5, m.glow, m.fade, Math.max(0.001, pop)], i * 12);
      if (look.taken.has(i)) {
        const seed = random(i + 3);
        const cloth = clothes[Math.floor(random(i + 77) * clothes.length)];
        peopleData.set([s.x, s.floor, s.z, s.angle + (random(i + 9) - 0.5) * 0.16, ...cloth, seed, -(1 - pop) * 0.5, 0, m.fade, Math.max(0.001, pop)], n++ * 12);
      }
    });
    gl!.bindBuffer(gl!.ARRAY_BUFFER, chairs.buffer);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, seatData);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, people.buffer);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, peopleData);
    return n;
  }

  function scene(p: typeof main, crowd: number, withShell: boolean, hide = -1) {
    gl!.uniform1i(p.at("uMode"), 0);
    gl!.bindVertexArray(solid.array);
    gl!.drawArrays(gl!.TRIANGLES, 0, solid.count);
    if (withShell) {
      gl!.uniform1i(p.at("uShell"), 1);
      gl!.bindVertexArray(shell.array);
      gl!.drawArrays(gl!.TRIANGLES, 0, shell.count);
      gl!.uniform1i(p.at("uShell"), 0);
    }
    gl!.uniform1i(p.at("uMode"), 1);
    gl!.bindVertexArray(chairs.array);
    gl!.drawArraysInstanced(gl!.TRIANGLES, 0, chairs.count, seats.length);
    if (crowd && hide < 0) {
      gl!.uniform1i(p.at("uMode"), 2);
      gl!.bindVertexArray(people.array);
      gl!.drawArraysInstanced(gl!.TRIANGLES, 0, people.count, crowd);
    }
  }

  function paintShadows(crowd: number) {
    gl!.useProgram(depth.program);
    gl!.uniform1f(depth.at("uOpen"), 1);
    gl!.uniform1f(depth.at("uTime"), 0);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.disable(gl!.BLEND);
    for (const [map, m] of [[houseMap, houseView], [keyMap, keyView]] as const) {
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, map.frame);
      gl!.viewport(0, 0, map.size, map.size);
      gl!.clear(gl!.DEPTH_BUFFER_BIT);
      gl!.uniformMatrix4fv(depth.at("uView"), false, m);
      scene(depth, crowd, false);
    }
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
  }

  function paint(cam: Camera, crowd: number, dark: number) {
    const w = canvas.width;
    const h = canvas.height;
    const v = lookAt(cam.eye, cam.to);
    const near = mix(8, 0.09, clamp(cam.sit * 3, 0, 1));
    const m = multiply(perspective(cam.fov, w / h, near, 110), v);
    const house = mix(mix(0.78, 0.24, smooth(cam.sit)), 0.16, dark);
    const show = mix(mix(0.55, 0.72, cam.sit), 0.86, dark);
    gl!.viewport(0, 0, w, h);
    gl!.clearColor(0, 0, 0, clamp(cam.sit * 10 - 9, 0, 1));
    gl!.depthMask(true);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.disable(gl!.BLEND);

    gl!.useProgram(main.program);
    gl!.uniformMatrix4fv(main.at("uView"), false, m);
    gl!.uniformMatrix4fv(main.at("uHouseView"), false, houseView);
    gl!.uniformMatrix4fv(main.at("uKeyView"), false, keyView);
    gl!.uniform3fv(main.at("uEye"), cam.eye);
    gl!.uniform3fv(main.at("uKeyAt"), keyAt);
    gl!.uniform3fv(main.at("uKeyTo"), keyTo);
    gl!.uniform3fv(main.at("uMoon"), MOON_AT);
    gl!.uniform3fv(main.at("uSconce"), hall.sconces.flat());
    gl!.uniform1f(main.at("uHouse"), house);
    gl!.uniform1f(main.at("uShow"), show);
    gl!.uniform1f(main.at("uTime"), time);
    gl!.uniform1f(main.at("uCut"), 6.15 + 14 * smooth(clamp(cam.sit * 3 - 1.5, 0, 1)));
    gl!.uniform1f(main.at("uSit"), cam.sit);
    gl!.uniform1f(main.at("uOpen"), mix(0.55, 1, cam.sit));
    gl!.uniform2f(main.at("uSize"), w, h);
    gl!.uniform1i(main.at("uHouseMap"), 0);
    gl!.uniform1i(main.at("uKeyMap"), 1);
    gl!.activeTexture(gl!.TEXTURE1);
    gl!.bindTexture(gl!.TEXTURE_2D, keyMap.texture);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, houseMap.texture);
    scene(main, crowd, true);

    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    gl!.depthMask(false);
    gl!.useProgram(soft.program);
    gl!.uniformMatrix4fv(soft.at("uView"), false, m);
    gl!.uniform3f(soft.at("uRight"), v[0], v[4], v[8]);
    gl!.uniform3f(soft.at("uUp"), v[1], v[5], v[9]);
    gl!.uniform3fv(soft.at("uEye"), cam.eye);
    gl!.uniform1f(soft.at("uTime"), time);
    gl!.uniform1f(soft.at("uShow"), show);
    gl!.uniform1f(soft.at("uSit"), smooth(cam.sit));
    gl!.bindVertexArray(softArray);
    gl!.drawArrays(gl!.TRIANGLES, cam.sit > 0.99 ? shadowCount : 0, cam.sit > 0.99 ? softCount - shadowCount : softCount);
    gl!.depthMask(true);
    gl!.bindVertexArray(null);
    return m;
  }

  const project = (p: V3) => {
    const w = view[3] * p[0] + view[7] * p[1] + view[11] * p[2] + view[15];
    return {
      x: ((view[0] * p[0] + view[4] * p[1] + view[8] * p[2] + view[12]) / w) * 0.5 + 0.5,
      y: 0.5 - ((view[1] * p[0] + view[5] * p[1] + view[9] * p[2] + view[13]) / w) * 0.5,
      w,
    };
  };

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function settle(dt: number) {
    let moving = false;
    const go = (p: Spring, k: number, c: number) => {
      if (still) {
        p.v = p.to;
        p.s = 0;
      } else if (step(p, k, c, dt)) moving = true;
    };
    // Going in takes its time; standing up is quicker.
    go(sit, sit.to ? 17 : 26, sit.to ? 8.4 : 10.4);
    for (const e of eye) go(e, 58, 14.5);
    go(yaw, 70, 15);
    go(pitch, 70, 15);
    go(headYaw, 90, 18);
    go(headPitch, 90, 18);
    go(dim, 12, 7);
    const ease = still ? 1 : 1 - Math.exp(-dt * 11);
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    seats.forEach((s, i) => {
      const m = sim[i];
      const on = look.picked.has(i);
      const hot = look.hover === i;
      let near = 0;
      if (pointer && !still && sit.to === 0) {
        const q = project([s.x, s.floor + 0.6, s.z]);
        near = Math.max(0, 1 - Math.hypot((q.x - pointer.x) * aspect, q.y - pointer.y) / 0.12) ** 2;
      }
      const full = look.taken.has(i);
      const lit = look.tier === s.tier.id;
      m.tip.to = on || hot || full ? 0 : 1 - near * 0.75;
      m.lift.to = (on ? 0.1 : 0) + (hot && !full ? 0.14 : near * 0.07) + (lit ? 0.09 : 0);
      if (sit.to) m.lift.to = 0;
      go(m.tip, 210, on ? 17 : 21);
      go(m.lift, 260, 19);
      const glow = on ? mix(0.22, 0.06, sit.v) : hot && !full ? 0.55 : lit ? 0.22 : 0;
      const fade = (look.tier && !lit && !on) || (look.reserved && !on) ? 0.3 : 1;
      const color = on ? ivory : m.own;
      const drift = Math.abs(glow - m.glow) + Math.abs(fade - m.fade) + Math.abs(color[0] - m.color[0]) + Math.abs(color[2] - m.color[2]);
      if (drift > 0.004) moving = true;
      m.glow = mix(m.glow, glow, ease);
      m.fade = mix(m.fade, mix(fade, 1, sit.v), ease);
      m.color = mix3(m.color, color, ease);
    });
    if (!still && entered < 1.4) {
      entered += dt;
      moving = true;
    }
    return moving;
  }

  function draw(dt: number) {
    const moving = settle(dt);
    resize();
    const crowd = writeInstances();
    if (shadowsDirty || (!still && entered < 1.4)) {
      paintShadows(crowd);
      shadowsDirty = false;
    }
    const cam = camera(canvas.width / canvas.height);
    view = paint(cam, crowd, dim.v) as Float32Array<ArrayBuffer>;
    onFrame(project, cam.sit);
    return moving;
  }

  function tick(now: number) {
    frame = 0;
    if (!alive || !running) return;
    const dt = Math.min(0.05, stamp ? (now - stamp) / 1000 : 0.016);
    stamp = now;
    if (!still) time += dt;
    const moving = draw(dt);
    // In the hall it sleeps when nothing moves. In a seat the house stays alive.
    if (moving || (sit.v > 0.02 && !still)) frame = requestAnimationFrame(tick);
    else stamp = 0;
  }
  const wake = () => {
    if (alive && running && !frame) frame = requestAnimationFrame(tick);
  };

  return {
    wake,
    run(on: boolean) {
      running = on;
      if (on) wake();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
        stamp = 0;
      }
    },
    calm(on: boolean) {
      still = on;
      wake();
    },
    show(next: Look) {
      const crowd = [...next.taken].join() !== [...look.taken].join();
      Object.assign(look, next);
      if (crowd) shadowsDirty = true;
      dim.to = next.reserved ? 1 : 0;
      wake();
    },
    sitAt(s: Placed | null) {
      if (s) {
        const at = eyeOf(s);
        const fresh = sit.to === 0 && sit.v < 0.05;
        eye.forEach((e, i) => {
          e.to = at[i];
          if (fresh) {
            e.v = at[i];
            e.s = 0;
          }
        });
        headYaw.to = 0;
        headPitch.to = 0;
      }
      sit.to = s ? 1 : 0;
      wake();
    },
    /** Drags the model round, or turns your head once you are sitting. */
    turn(dx: number, dy: number, direct: boolean) {
      const [a, b] = sit.to ? [headYaw, headPitch] : [yaw, pitch];
      if (sit.to) {
        a.to = clamp(a.to - dx * 1.5, -1.5, 1.5);
        b.to = clamp(b.to + dy * 1.1, -0.55, 0.7);
      } else {
        a.to = clamp(a.to - dx * 2.6, -1.05, 1.05);
        b.to = clamp(b.to + dy * 1.6, 0.42, 1.25);
      }
      if (direct) {
        a.v = a.to;
        b.v = b.to;
        a.s = b.s = 0;
      }
      wake();
    },
    point(p: { x: number; y: number } | null) {
      pointer = p;
      wake();
    },
    /** The seat drawn nearest a point, both 0 to 1 across the canvas. */
    nearest(x: number, y: number, touch: boolean) {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      let best = -1;
      let near = touch ? 24 : 18;
      seats.forEach((s, i) => {
        const q = project([s.x, s.floor + 0.55, s.z]);
        const d = Math.hypot((q.x - x) * w, (q.y - y) * h);
        if (d < near) {
          near = d;
          best = i;
        }
      });
      return best;
    },
    /** Takes a still from a seat and copies it to a ticket. */
    still(s: Placed, to: HTMLCanvasElement) {
      resize();
      if (canvas.width < 2) return;
      const crowd = writeInstances();
      if (shadowsDirty) {
        paintShadows(crowd);
        shadowsDirty = false;
      }
      paint(seated(eyeOf(s), canvas.width / canvas.height), crowd, 0);
      const c = to.getContext("2d");
      const scale = Math.max(to.width / canvas.width, to.height / canvas.height);
      const w = canvas.width * scale;
      const h = canvas.height * scale;
      if (c) {
        c.imageSmoothingQuality = "high";
        c.drawImage(canvas, (to.width - w) / 2, (to.height - h) * 0.42, w, h);
      }
      paint(camera(canvas.width / canvas.height), crowd, dim.v);
      wake();
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(frame);
      buffers.forEach((b) => gl.deleteBuffer(b));
      arrays.forEach((a) => gl.deleteVertexArray(a));
      for (const m of [houseMap, keyMap]) {
        gl.deleteTexture(m.texture);
        gl.deleteFramebuffer(m.frame);
      }
      for (const p of [main, depth, soft]) gl.deleteProgram(p.program);
    },
  };
}

type HallView = NonNullable<ReturnType<typeof createHall>>;

/* ---------- Interface ---------- */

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

/** One line of text swapping for another. */
function Swap({ children, className }: { children: string; className?: string }) {
  return (
    <span className={cn(styles.swap, className)}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={children}
          initial={{ opacity: 0, y: 10, filter: "blur(3px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -10, filter: "blur(3px)", transition: { duration: 0.12 } }}
          transition={{ duration: 0.24, ease }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** The view from a seat, printed on its ticket. */
function Still({ hall, seat }: { hall: HallView | null; seat: Placed }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (hall && ref.current) hall.still(seat, ref.current);
  }, [hall, seat]);
  return <canvas ref={ref} width={184} height={116} aria-hidden="true" data-ready={!!hall || undefined} />;
}

const arrow = { left: "M7.5 2.5 4 6l3.5 3.5", right: "M4.5 2.5 8 6 4.5 9.5", closer: "M2.5 7.5 6 4l3.5 3.5", back: "M2.5 4.5 6 8l3.5-3.5" };

/**
 * Pick seats in a model of the hall, then sit in one. The camera drops from above
 * into the seat, the house lights go down, and you see the stage past the people
 * who will really be in front of you. Every pick prints a ticket with its own view.
 */
export function HouseSeats({
  tiers,
  taken = [],
  defaultSelected = [],
  max = 6,
  currency = "USD",
  locale = "en-US",
  onChange,
  onSit,
  onReserve,
  className,
  id = "house",
  ...props
}: HouseSeatsProps) {
  const reduce = !!useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const chip = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; x: number; y: number; moved: boolean; touch: boolean; vx: number; vy: number; at: number } | null>(null);
  const rows = useMemo(() => layRows(tiers), [tiers]);
  const seats = useMemo(() => place(rows), [rows]);
  const byId = useMemo(() => new Map(seats.map((s) => [s.id, s])), [seats]);
  const sold = useMemo(() => new Set(taken), [taken]);
  const first = useMemo(() => {
    const free = seats.filter((s) => !sold.has(s.id));
    const mid = Math.floor(rows.length / 2);
    return (free.length ? free : seats).reduce((a, b) => (Math.abs(b.rowIndex - mid) + Math.abs(b.angle) * 3 < Math.abs(a.rowIndex - mid) + Math.abs(a.angle) * 3 ? b : a));
  }, [seats, sold, rows]);

  const [hall, setHall] = useState<HallView | null>(null);
  const [flat, setFlat] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [picked, setPicked] = useState<string[]>(() => defaultSelected.filter((p) => byId.has(p)));
  const [hover, setHover] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string>(() => picked[picked.length - 1] ?? first.id);
  const [focused, setFocused] = useState(false);
  const [sitting, setSitting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [tier, setTier] = useState<string | null>(null);
  const [status, setStatus] = useState<"choosing" | "reserving" | "reserved">("choosing");
  const [note, setNote] = useState<string | null>(null);
  const [nudge, setNudge] = useState(0);

  const shown = byId.get((sitting ? null : hover) ?? cursor) ?? first;
  const locked = status !== "choosing";
  const fmt = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 });
  const metres = new Intl.NumberFormat(locale, { style: "unit", unit: "meter", maximumFractionDigits: 1 });
  const chosen = picked.map((p) => byId.get(p)).filter((s): s is Placed => !!s);
  const total = chosen.reduce((sum, s) => sum + s.tier.price, 0);
  const isPicked = picked.includes(shown.id);
  const isTaken = sold.has(shown.id);

  /** Pins the label above its seat, every frame. */
  const follow = useEffectEvent((project: (p: V3) => { x: number; y: number; w: number }, sit: number) => {
    const el = chip.current;
    const box = canvas.current;
    if (!el || !box) return;
    const q = project([shown.x, shown.floor + 1.35, shown.z]);
    el.style.transform = `translate(${(q.x * box.clientWidth).toFixed(1)}px, ${(q.y * box.clientHeight).toFixed(1)}px)`;
    el.style.opacity = String(clamp(1 - sit * 6, 0, 1));
  });

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const made = createHall(el, rows, seats, (project, sit) => follow(project, sit));
    setHall(made);
    setFlat(!made);
    const lost = (e: Event) => {
      e.preventDefault();
      made?.run(false);
    };
    const restored = () => setGeneration((g) => g + 1);
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", restored);
    let inView = false;
    const sync = () => made?.run(inView && !document.hidden);
    const seen = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    seen.observe(el);
    const sized = new ResizeObserver(() => made?.wake());
    sized.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", sync);
      seen.disconnect();
      sized.disconnect();
      made?.destroy();
    };
  }, [rows, seats, generation]);

  useEffect(() => hall?.calm(reduce), [hall, reduce]);
  useEffect(() => {
    const at = (ids: Iterable<string>) => new Set([...ids].map((s) => byId.get(s)?.index ?? -1).filter((i) => i >= 0));
    hall?.show({
      picked: at(picked),
      taken: at(sold),
      hover: locked || sitting ? -1 : (byId.get(hover ?? (focused ? cursor : ""))?.index ?? -1),
      tier,
      reserved: status === "reserved",
    });
  }, [hall, byId, picked, sold, hover, cursor, focused, tier, status, sitting, locked]);
  useEffect(() => {
    hall?.sitAt(sitting ? (byId.get(cursor) ?? null) : null);
  }, [hall, sitting, cursor, byId]);

  const warn = (text: string) => {
    setNote(text);
    setNudge((n) => n + 1);
  };

  function commit(next: string[]) {
    setPicked(next);
    onChange?.(next.map((p) => byId.get(p)).filter((s): s is Placed => !!s));
  }

  function toggle(s: Placed) {
    if (locked) return;
    if (picked.includes(s.id)) {
      setNote(null);
      commit(picked.filter((p) => p !== s.id));
    } else if (sold.has(s.id)) warn(`Seat ${s.id} is taken`);
    else if (picked.length >= max) warn(`${max} seats is the most in one go`);
    else {
      setNote(null);
      if (!reduce && "vibrate" in navigator) navigator.vibrate(8);
      commit([...picked, s.id]);
    }
    if (!sold.has(s.id)) setCursor(s.id);
  }

  function sitIn(s: Placed) {
    setNote(null);
    setHover(null);
    setCursor(s.id);
    setSitting(true);
    hall?.point(null);
    onSit?.(s);
  }
  function stand() {
    setSitting(false);
    onSit?.(null);
  }

  /** The next seat in a direction. When you are sitting, it skips the ones with people in. */
  function beside(way: keyof typeof arrow): Placed | null {
    const at = byId.get(cursor) ?? first;
    const open = (s: Placed) => !sitting || !sold.has(s.id) || picked.includes(s.id);
    if (way === "left" || way === "right") {
      const d = way === "left" ? -1 : 1;
      for (let i = at.index + d; seats[i]?.rowIndex === at.rowIndex; i += d) if (open(seats[i])) return seats[i];
      return null;
    }
    const d = way === "closer" ? -1 : 1;
    for (let r = at.rowIndex + d; r >= 0 && r < rows.length; r += d) {
      const row = seats.filter((s) => s.rowIndex === r && open(s));
      if (row.length) return row.reduce((a, b) => (Math.abs(b.angle - at.angle) < Math.abs(a.angle - at.angle) ? b : a));
    }
    return null;
  }
  function move(way: keyof typeof arrow) {
    const next = beside(way);
    if (!next) return;
    setNote(null);
    setHover(null);
    setCursor(next.id);
    if (sitting) onSit?.(next);
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const way = ({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "closer", ArrowDown: "back" } as const)[e.key];
    if (way) {
      e.preventDefault();
      if (locked && !sitting) return;
      setFocused(true);
      move(way);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle(byId.get(cursor) ?? first);
    }
  }

  const where = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height, w: box.width, h: box.height };
  };

  function onDown(e: PointerEvent<HTMLDivElement>) {
    if (press.current || e.button) return;
    const p = where(e);
    press.current = { id: e.pointerId, x: p.x, y: p.y, moved: false, touch: e.pointerType !== "mouse", vx: 0, vy: 0, at: e.timeStamp };
  }

  function onMove(e: PointerEvent<HTMLDivElement>) {
    const p = where(e);
    const d = press.current;
    if (d && d.id === e.pointerId) {
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      if (!d.moved) {
        if (Math.hypot(dx * p.w, dy * p.h) < 6) return;
        d.moved = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        setHover(null);
        hall?.point(null);
      }
      const dt = Math.max(1, e.timeStamp - d.at);
      // On a phone, up and down in the hall belongs to the page.
      const vertical = d.touch && !sitting ? 0 : dy;
      hall?.turn(dx, vertical, !reduce);
      d.vx = mix(d.vx, dx / dt, 0.5);
      d.vy = mix(d.vy, vertical / dt, 0.5);
      d.x = p.x;
      d.y = p.y;
      d.at = e.timeStamp;
      return;
    }
    if (e.pointerType !== "mouse" || locked || sitting || !hall) return;
    hall.point(p);
    const i = hall.nearest(p.x, p.y, false);
    const next = i < 0 ? null : seats[i].id;
    if (next !== hover) {
      setHover(next);
      if (next) setNote(null);
    }
  }

  function onUp(e: PointerEvent<HTMLDivElement>) {
    const d = press.current;
    if (!d || d.id !== e.pointerId) return;
    press.current = null;
    setDragging(false);
    if (d.moved) {
      // Let go mid-swing and it carries on, then settles.
      if (!reduce && e.timeStamp - d.at < 60) hall?.turn(d.vx * 130, d.vy * 130, false);
      return;
    }
    if (sitting || !hall || e.type === "pointercancel") return;
    const p = where(e);
    const i = hall.nearest(p.x, p.y, d.touch);
    if (i >= 0) toggle(seats[i]);
  }

  async function reserve() {
    if (status === "reserved") {
      setStatus("choosing");
      stand();
      return;
    }
    if (!chosen.length || status === "reserving") return;
    setStatus("reserving");
    setNote(null);
    setTier(null);
    let ok: boolean | void = true;
    try {
      ok = await onReserve?.(chosen);
    } catch {
      ok = false;
    }
    if (ok === false) {
      setStatus("choosing");
      warn("Those seats just went. Pick others and try again");
    } else {
      setStatus("reserved");
      if (!chosen.some((s) => s.id === cursor) || !sitting) sitIn(chosen[0]);
    }
  }

  const action = status === "reserving" ? "Reserving" : status === "reserved" ? "Change seats" : chosen.length > 1 ? `Reserve ${chosen.length} seats` : "Reserve seat";
  const detail =
    note ??
    (status === "reserved"
      ? `Reserved. ${chosen.length === 1 ? "See you there" : chosen.length === 2 ? "Both are yours" : `All ${chosen.length} are yours`}`
      : isTaken
        ? "Taken"
        : `${metres.format(toStage(shown))} from the stage, ${side(shown)}`);
  const flatHeight = rows[rows.length - 1].radius + 1;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(styles.root, className)}
        data-status={status}
        data-sitting={sitting || undefined}
        id={id}
        {...props}
        onKeyDown={(e) => {
          props.onKeyDown?.(e);
          if (e.key === "Escape" && sitting && status !== "reserving" && !e.defaultPrevented) {
            e.preventDefault();
            if (status === "reserved") setStatus("choosing");
            stand();
          }
        }}
      >
        <div className={styles.hall} data-flat={flat || undefined} data-ready={!!hall || undefined} data-dragging={dragging || undefined}>
          <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
          <div
            className={styles.plan}
            role="listbox"
            aria-multiselectable="true"
            aria-label="Seats"
            aria-activedescendant={`${id}-${cursor}`}
            aria-disabled={locked || undefined}
            tabIndex={0}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={() => {
              if (press.current) return;
              setHover(null);
              hall?.point(null);
            }}
            onKeyDown={onKey}
            onFocus={(e) => setFocused(e.currentTarget.matches(":focus-visible"))}
            onBlur={() => setFocused(false)}
          >
            {seats.map((s) => (
              <span
                key={s.id}
                id={`${id}-${s.id}`}
                role="option"
                aria-selected={picked.includes(s.id)}
                aria-disabled={sold.has(s.id) || undefined}
                aria-label={`Row ${s.row}, seat ${s.number}, ${fmt.format(s.tier.price)}, ${metres.format(toStage(s))} from the stage, ${side(s)}${sold.has(s.id) ? ", taken" : ""}`}
                data-active={(focused && cursor === s.id) || undefined}
                onClick={flat ? () => toggle(s) : undefined}
                style={{ left: `${(50 + (s.x / flatHeight) * 85).toFixed(2)}%`, top: `${((s.z / flatHeight) * 96).toFixed(2)}%`, "--hs-tone": s.tier.color } as CSSProperties}
              />
            ))}
          </div>
          {!flat && (
            <div ref={chip} className={styles.chip} data-on={(!sitting && !dragging && (hover !== null || focused || isPicked)) || undefined} aria-hidden="true">
              <span data-taken={isTaken || undefined}>
                <b>{shown.id}</b>
                {isTaken ? "Taken" : fmt.format(shown.tier.price)}
              </span>
            </div>
          )}
          <AnimatePresence>
            {sitting && status !== "reserved" && (
              <motion.div
                className={styles.pad}
                role="group"
                aria-label="Try another seat"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease, delay: reduce ? 0 : 0.7 } }}
                exit={{ opacity: 0, y: 10, transition: { duration: 0.14 } }}
              >
                {(["left", "closer", "seat", "back", "right"] as const).map((way) =>
                  way === "seat" ? (
                    <button key={way} type="button" className={styles.pick} aria-pressed={isPicked} disabled={isTaken || locked} onClick={() => toggle(shown)}>
                      <svg viewBox="0 0 12 12" aria-hidden="true">
                        <path pathLength="1" d="M6 2.5v7" />
                        <path pathLength="1" d="M2.5 6h7" />
                        <path pathLength="1" d="m2.4 6.3 2.4 2.4 4.8-5" />
                      </svg>
                      <Swap>{shown.id}</Swap>
                      <span className={styles.srOnly}>{isPicked ? "Picked. Remove it" : "Pick this seat"}</span>
                    </button>
                  ) : (
                    <button
                      key={way}
                      type="button"
                      aria-label={{ left: "Seat to the left", right: "Seat to the right", closer: "A row closer", back: "A row back" }[way]}
                      disabled={!beside(way)}
                      data-way={way}
                      onClick={() => move(way)}
                    >
                      <svg viewBox="0 0 12 12" aria-hidden="true">
                        <path d={arrow[way]} />
                      </svg>
                    </button>
                  ),
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className={styles.about}>
          <div>
            <strong>
              Row <Swap>{shown.row}</Swap>, seat <Swap>{String(shown.number)}</Swap>
            </strong>
            <span key={nudge} className={styles.detail} data-nudge={nudge > 0 || undefined} aria-live="polite">
              {detail}
            </span>
          </div>
          {!flat && (
            <button type="button" className={styles.sit} aria-pressed={sitting} disabled={status !== "choosing" || (!sitting && isTaken)} onClick={() => (sitting ? stand() : sitIn(shown))}>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M6 3.5v8" />
                <path className={styles.flap} d="M6 11.5h7.5" />
                <path d="M9 11.5v5M6 16.5h6" />
              </svg>
              <Swap>{sitting ? "Stand up" : "Sit here"}</Swap>
            </button>
          )}
        </div>

        <div className={styles.tiers} role="group" aria-label="Highlight a price">
          {tiers.map((t) => (
            <button key={t.id} type="button" aria-pressed={tier === t.id} disabled={sitting || locked} onClick={() => setTier(tier === t.id ? null : t.id)}>
              <i style={{ background: t.color }} />
              {t.name}
              <span>{fmt.format(t.price)}</span>
            </button>
          ))}
        </div>

        <div className={styles.tickets}>
          <AnimatePresence initial={false} mode="popLayout">
            {chosen.length === 0 && (
              <motion.span
                key="empty"
                className={styles.empty}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={{ duration: 0.24, ease }}
              >
                Pick up to {max} seats to compare their views
              </motion.span>
            )}
            {chosen.map((s) => (
              <motion.div
                key={s.id}
                layout
                className={styles.ticket}
                data-here={(sitting && cursor === s.id) || undefined}
                initial={{ opacity: 0, y: -26, scale: 0.86, rotate: -5 }}
                animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, y: 16, scale: 0.92, rotate: 3, transition: { duration: 0.18, ease } }}
                transition={flow}
              >
                <button type="button" className={styles.see} onClick={() => sitIn(s)} disabled={flat || status === "reserving"} aria-label={`See the view from row ${s.row}, seat ${s.number}`}>
                  {!flat && <Still hall={hall} seat={s} />}
                  <span>{s.id}</span>
                </button>
                {!locked && (
                  <button type="button" className={styles.remove} onClick={() => toggle(s)} aria-label={`Remove row ${s.row}, seat ${s.number}`}>
                    <svg viewBox="0 0 12 12" aria-hidden="true">
                      <path d="m3.5 3.5 5 5m0-5-5 5" />
                    </svg>
                  </button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <div className={styles.foot}>
          <span className={styles.total} data-empty={!chosen.length || undefined}>
            <Roll text={fmt.format(total)} />
          </span>
          <button type="button" className={styles.reserve} onClick={reserve} disabled={!chosen.length} aria-busy={status === "reserving" || undefined} data-status={status}>
            <Swap>{action}</Swap>
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
