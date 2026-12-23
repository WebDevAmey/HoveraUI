import { useRef, type CSSProperties, type PointerEvent as RPE } from "react";
import { tick } from "../lib/fx";
import { clamp, fmt, snap } from "../lib/time";
import type { Cat, Ev } from "../lib/types";
import { useSettings } from "../store";

/** The day as one line. Drag the event along it, or pull an end, and see what is already there. */
export function DayStrip({
  events,
  start,
  end,
  travel = 0,
  cat,
  onChange,
}: {
  events: Ev[];
  start: number;
  end: number;
  travel?: number;
  cat: Cat;
  onChange: (start: number, end: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    { h24 } = useSettings();
  // Starts at six, or earlier when something does.
  const a0 = Math.min(360, ...[start - travel, ...events.map((e) => e.start)].map((m) => Math.max(0, Math.floor(m / 60) * 60))),
    span = 1440 - a0;
  const at = (m: number) => `${((Math.max(m, a0) - a0) / span) * 100}%`;
  const box = (a: number, b: number): CSSProperties => ({ left: at(a), width: `${((b - Math.max(a, a0)) / span) * 100}%` });
  const down = (e: RPE<HTMLDivElement>) => {
    if (e.button) return;
    e.preventDefault();
    const el = e.currentTarget,
      r = ref.current!.getBoundingClientRect(),
      dur = end - start,
      min = (x: number) => a0 + ((x - r.left) / r.width) * span;
    const mode = (e.target as HTMLElement).dataset.end ?? "move",
      m0 = min(e.clientX);
    // Pressed on open space, the event comes to the pointer.
    const grip = m0 >= start && m0 <= end ? m0 - start : dur / 2;
    let was = `${start}-${end}`;
    const set = (a: number, b: number) => {
      if (`${a}-${b}` === was) return;
      was = `${a}-${b}`;
      onChange(a, b);
      tick();
    };
    const move = (x: number) => {
      const m = min(x);
      if (mode === "a") set(clamp(snap(m), 0, end - 15), end);
      else if (mode === "b") set(start, clamp(snap(m), start + 15, 1440));
      else {
        const s = clamp(snap(m - grip), 0, 1440 - dur);
        set(s, s + dur);
      }
    };
    el.setPointerCapture(e.pointerId);
    const mv = (p: PointerEvent) => move(p.clientX),
      up = () => {
        el.removeEventListener("pointermove", mv);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
      };
    if (mode === "move") move(e.clientX);
    el.addEventListener("pointermove", mv);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  const hours = Array.from({ length: Math.ceil(span / 180) }, (_, i) => Math.ceil(a0 / 180) * 180 + i * 180).filter((m) => m < 1440);
  return (
    <div className="strip" aria-hidden="true">
      <div className="strip-b" ref={ref} onPointerDown={down}>
        {hours.map((m) => (
          <u key={m} style={{ left: at(m) }} />
        ))}
        {events.map((e) => (
          <i key={e.id} className={`c-${e.cat}`} style={box(e.start, e.end)} title={e.title} />
        ))}
        {travel > 0 && <s className={`c-${cat}`} style={box(start - travel, start)} />}
        <div className={`strip-e c-${cat}`} style={box(start, end)}>
          <span data-end="a" />
          <span data-end="b" />
        </div>
      </div>
      <div className="strip-h">
        {hours.map((m) => (
          <span key={m} style={{ left: at(m) }}>
            {fmt(m, h24)}
          </span>
        ))}
      </div>
    </div>
  );
}
