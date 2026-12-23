import { useRef, useState } from "react";
import { tick } from "../lib/fx";
import { layoutDay } from "../lib/layout";
import { dayLabel, fmt, fmtDur, fmtRange, snap, type Key } from "../lib/time";
import type { Ev } from "../lib/types";
import { draft, go, mins, ui, useByDate, useNow, useSettings, useUI } from "../store";

const C = 140;
/** Noon sits at the top and midnight at the bottom, like the sun. */
const pt = (m: number, r: number) => {
  const a = ((m / 1440) * 360 + 90) * (Math.PI / 180);
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
};
const arc = (a: number, b: number, r: number) => {
  const [x, y] = pt(a, r),
    [X, Y] = pt(b, r);
  return `M${x} ${y}A${r} ${r} 0 ${b - a > 720 ? 1 : 0} 1 ${X} ${Y}`;
};

export function Dial({ date }: { date: Key }) {
  const by = useByDate(),
    { today, min } = useNow(),
    { h24 } = useSettings(),
    hover = useUI((s) => s.hover),
    iso = useUI((s) => s.isolate),
    drag = useUI((s) => s.drag);
  const svg = useRef<SVGSVGElement>(null),
    [sweep, setSweep] = useState<[number, number] | null>(null);
  const list = by.get(date) ?? [],
    placed = layoutDay(list),
    isToday = date === today;
  const angle = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return (((Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI - 90 + 720) % 360) * 4;
  };
  const down = (e: React.PointerEvent) => {
    if (e.button) return;
    e.preventDefault();
    const a = Math.min(snap(angle(e)), 1410);
    let last = a,
      total = 0,
      cur: [number, number] = [a, a + 15];
    setSweep(cur);
    const mv = (m: PointerEvent) => {
      const t = angle(m);
      let d = t - last;
      if (d > 720) d -= 1440;
      if (d < -720) d += 1440;
      last = t;
      total += d;
      const b = Math.max(0, Math.min(1440, snap(a + total)));
      const n: [number, number] = b >= a ? [a, Math.max(b, a + 15)] : [b, a];
      if (n[0] !== cur[0] || n[1] !== cur[1]) {
        cur = n;
        setSweep(n);
        tick();
      }
    };
    const end = (ok: boolean) => {
      removeEventListener("pointermove", mv);
      removeEventListener("pointerup", up);
      removeEventListener("keydown", key, true);
      setSweep(null);
      if (ok) {
        const long = cur[1] - cur[0] > 15 ? cur[1] : Math.min(1440, cur[0] + 60);
        go(date);
        draft(date, cur[0], long);
      }
    };
    const up = () => end(true),
      key = (k: KeyboardEvent) => {
        if (k.key === "Escape") {
          k.stopPropagation();
          end(false);
        }
      };
    addEventListener("pointermove", mv);
    addEventListener("pointerup", up);
    addEventListener("keydown", key, true);
  };
  const h = list.find((e) => e.id === hover),
    cur = isToday ? list.find((e) => e.start <= min && e.end > min && !e.done) : undefined,
    next = isToday ? list.find((e) => e.start > min) : undefined;
  let mid: [string, string, string];
  if (sweep) mid = [fmtDur(sweep[1] - sweep[0]), fmtRange(sweep[0], sweep[1], h24), "Let go to add"];
  else if (h) mid = [fmt(h.start, h24), h.title || "New event", `${fmtDur(h.end - h.start)}${h.place ? ", " + h.place : ""}`];
  else if (cur) mid = [fmtDur(cur.end - min), cur.title, `left, ends ${fmt(cur.end, h24)}`];
  else if (next) mid = [fmtDur(next.start - min), next.title, `starts ${fmt(next.start, h24)}`];
  else
    mid = [
      list.length ? fmtDur(mins(list)) : "Free",
      list.length ? `${list.length} event${list.length > 1 ? "s" : ""}` : "Nothing booked",
      isToday && list.length ? "You’re done for today" : dayLabel(date, today),
    ];
  const show = (e: Ev) => {
    if (!drag) ui({ hover: e.id });
    document.querySelector(`[data-ev="${e.id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  return (
    <div className="dial">
      <svg ref={svg} viewBox="0 0 280 280" role="img" aria-label={`${list.length} events on ${dayLabel(date, today)}`}>
        <circle cx={C} cy={C} r={112} className="ring" />
        <path d={arc(1290, 1830, 112)} className="ring night" />
        <circle cx={C} cy={C} r={112} className="ring-hit" onPointerDown={down} />
        <g key={date} className="arcs">
          {placed.map(({ ev, col }) => (
            <path
              key={ev.id}
              d={arc(ev.start + 4, Math.max(ev.start + 10, ev.end - 4), col ? 89 : 112)}
              className={`arc c-${ev.cat}${col ? " in" : ""}${hover === ev.id ? " hot" : ""}${isToday && ev.end <= min ? " past" : ""}${iso && iso !== ev.cat ? " dim" : ""}`}
              onPointerEnter={() => show(ev)}
              onPointerLeave={() => ui({ hover: null })}
              onClick={() => {
                go(date);
                setTimeout(() => ui({ open: ev.id, isNew: false }));
              }}
            />
          ))}
        </g>
        {sweep && <path d={arc(sweep[0], Math.min(sweep[1], 1439.9), 112)} className="arc sweep" />}
        {Array.from({ length: 24 }, (_, i) => {
          const [x, y] = pt(i * 60, 131),
            [X, Y] = pt(i * 60, i % 6 ? 133 : 136);
          return <line key={i} x1={x} y1={y} x2={X} y2={Y} className={i % 6 ? "tk" : "tk big"} />;
        })}
        {isToday &&
          (() => {
            const [x, y] = pt(min, 98),
              [X, Y] = pt(min, 127);
            return (
              <g className="hand">
                <line x1={x} y1={y} x2={X} y2={Y} />
              </g>
            );
          })()}
      </svg>
      <div className="dial-mid" aria-live="off">
        <b className={mid[0].length > 6 ? "long" : ""}>{mid[0]}</b>
        <strong>{mid[1]}</strong>
        <span>{mid[2]}</span>
      </div>
    </div>
  );
}
