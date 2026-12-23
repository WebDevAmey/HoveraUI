import { animate, motion, motionValue, useSpring, useTransform, useVelocity } from "motion/react";
import type { PointerEvent as RPE } from "react";
import { findGap } from "../lib/gaps";
import { calm, tick } from "../lib/fx";
import { clamp, dayLabel, fmtRange, snap, toKey } from "../lib/time";
import type { Cat } from "../lib/types";
import { edit, ui, uid, useStore, useUI, type Drag, type Target } from "../store";

const mx = motionValue(0),
  my = motionValue(0);
let raf = 0;

function hit(x: number, y: number, dy: number, dur: number): Target {
  const els = document.elementsFromPoint(x, y);
  if (els.some((e) => e.closest("[data-drop-tray]"))) return { type: "tray" };
  const day = els.find((e) => e.closest("[data-drop-date]"))?.closest<HTMLElement>("[data-drop-date]");
  if (day) return { type: "date", date: day.dataset.dropDate! };
  if (els.some((e) => e.closest(".grid-head"))) return null;
  const col = els.find((e) => e.closest("[data-col]"))?.closest<HTMLElement>("[data-col]");
  if (!col) return null;
  const r = col.getBoundingClientRect();
  return { type: "grid", date: col.dataset.col!, start: clamp(snap(((y - dy - r.top) / r.height) * 1440), 0, 1440 - dur) };
}
const same = (a: Target, b: Target) => JSON.stringify(a) === JSON.stringify(b);

/** One drag system for events and tasks: lift, follow the pointer, drop on a time, a day or the tray. */
export function beginDrag(
  e: RPE,
  info: { kind: "event" | "task"; id: string; title: string; cat: Cat; dur: number; start?: number },
  onClick?: () => void,
) {
  if (e.button !== 0) return;
  if (e.pointerType === "touch") return; // touch scrolls; taps arrive through onClick
  const el = e.currentTarget as HTMLElement,
    sx = e.clientX,
    sy = e.clientY;
  const r = (el.closest("[data-ev]") ?? el).getBoundingClientRect();
  let d: Drag | null = null,
    px = sx,
    py = sy;
  const track = () => {
    if (!d) return;
    const sc = document.querySelector(".grid-scroll");
    if (sc) {
      const b = sc.getBoundingClientRect(),
        top = b.top + 110;
      if (px > b.left && px < b.right && py > b.top && py < b.bottom + 40)
        sc.scrollTop += py < top ? (py - top) / 7 : py > b.bottom - 50 ? (py - b.bottom + 50) / 5 : 0;
    }
    const t = hit(px, py, d.dy, d.dur);
    if (!same(t, d.target)) {
      d = { ...d, target: t };
      ui({ drag: d });
      if (t) tick();
    }
    raf = requestAnimationFrame(track);
  };
  const move = (m: PointerEvent) => {
    px = m.clientX;
    py = m.clientY;
    if (!d) {
      if (Math.hypot(px - sx, py - sy) < 4) return;
      const col = document.querySelector("[data-col]")?.getBoundingClientRect(),
        task = info.kind === "task";
      const w = task ? Math.min(col?.width ?? 170, 220) : r.width;
      const h = task ? Math.max(30, col ? (info.dur / 1440) * col.height : 34) : r.height;
      d = { ...info, w, h, dx: task ? 20 : sx - r.left, dy: task ? 14 : sy - r.top, x: r.left, y: r.top, target: null };
      mx.jump(px - d.dx);
      my.jump(py - d.dy);
      document.body.classList.add("dragging");
      ui({ drag: d, open: null, hover: null });
      track();
    }
    mx.set(px - d.dx);
    my.set(py - d.dy);
  };
  const done = (commit: boolean) => {
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", cancel);
    removeEventListener("keydown", key, true);
    cancelAnimationFrame(raf);
    document.body.classList.remove("dragging");
    if (!d) return;
    const g = d,
      t = commit ? g.target : null;
    const ghost = document.querySelector("[data-ghost]")?.getBoundingClientRect();
    const to = t ? (t.type === "grid" ? ghost : null) : { left: g.x, top: g.y };
    const finish = () => {
      if (t) drop(g, t);
      ui({ drag: null });
    };
    if (!to || calm()) return finish();
    const o = { type: "spring", duration: 0.26, bounce: 0.12 } as const;
    animate(mx, to.left, o);
    animate(my, to.top, o).then(finish);
  };
  const up = () => {
    const was = d;
    done(true);
    if (!was) onClick?.();
  };
  const cancel = () => done(false);
  const key = (k: KeyboardEvent) => {
    if (k.key === "Escape") {
      k.stopPropagation();
      done(false);
    }
  };
  addEventListener("pointermove", move);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", cancel);
  addEventListener("keydown", key, true);
}

function drop(g: Drag, t: NonNullable<Target>) {
  const today = toKey(new Date()),
    {
      events,
      settings: { h24 },
    } = useStore.getState();
  tick(900);
  if (g.kind === "event") {
    const ev = events.find((e) => e.id === g.id);
    if (!ev) return;
    if (t.type === "tray")
      return edit(
        (d) => ({
          events: d.events.filter((e) => e.id !== g.id),
          tasks: [{ id: uid(), title: ev.title, dur: g.dur, cat: ev.cat }, ...d.tasks],
        }),
        `“${ev.title}” is back in To place`,
      );
    const start = t.type === "grid" ? t.start : ev.start;
    if (t.date === ev.date && start === ev.start) return;
    edit(
      (d) => ({ events: d.events.map((e) => (e.id === g.id ? { ...e, date: t.date, start, end: start + g.dur } : e)) }),
      `Moved to ${dayLabel(t.date, today)}, ${fmtRange(start, start + g.dur, h24)}`,
    );
  } else if (t.type !== "tray") {
    const start = t.type === "grid" ? t.start : (findGap(events, g.dur, t.date, 0, { days: 1, weekends: true, close: 1320 })?.start ?? 540);
    edit(
      (d) => ({
        tasks: d.tasks.filter((x) => x.id !== g.id),
        events: [...d.events, { id: uid(), title: g.title, cat: g.cat, date: t.date, start, end: start + g.dur }],
      }),
      `Placed ${dayLabel(t.date, today)}, ${fmtRange(start, start + g.dur, h24)}`,
    );
  }
}

export function DragLayer() {
  const d = useUI((s) => s.drag),
    h24 = useStore((s) => s.settings.h24);
  const tilt = useSpring(useTransform(useVelocity(mx), [-1600, 1600], [-5, 5]), { stiffness: 260, damping: 24 });
  if (!d) return null;
  const t = d.target,
    start = t?.type === "grid" ? t.start : d.start;
  const when =
    t?.type === "tray"
      ? "Keep for later"
      : t
        ? `${dayLabel(t.date, toKey(new Date()))}${start !== undefined ? ", " + fmtRange(start, start + d.dur, h24) : ""}`
        : "Drop on a time or day";
  return (
    <motion.div
      className={`lift c-${d.cat}`}
      style={{ x: mx, y: my, rotate: calm() ? 0 : tilt, width: d.w, height: d.h, transformOrigin: `${d.dx}px ${d.dy}px` }}
    >
      <b>{d.title || "New event"}</b>
      <span>{when}</span>
    </motion.div>
  );
}
