import { useMemo, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CaretLeftIcon, CaretRightIcon, PlusIcon, SidebarSimpleIcon } from "./icons";
import { tick } from "../lib/fx";
import { addDays, clamp, fmtDur, fromKey, isoWeek, MO, startOfWeek, WD, weekday, type Key } from "../lib/time";
import { CATS } from "../lib/types";
import { draft, go, mins, step, ui, useByDate, useNow, useSettings, useStore, useUI, type View } from "../store";
import { Seg } from "./bits";
import { Bell } from "./inbox";

const VIEWS: { id: View; name: string; key: string }[] = [
  { id: "day", name: "Day", key: "D" },
  { id: "week", name: "Week", key: "W" },
  { id: "month", name: "Month", key: "M" },
  { id: "year", name: "Year", key: "Y" },
  { id: "agenda", name: "Agenda", key: "A" },
];
export const newEvent = () => {
  const { date } = useUI.getState(),
    n = new Date();
  const s = Math.min(1380, Math.ceil((n.getHours() * 60 + n.getMinutes()) / 30) * 30);
  if (useUI.getState().view === "year") ui({ view: "week" });
  setTimeout(() => draft(date, s, Math.min(1440, s + useStore.getState().settings.len)));
};

export function Header({ days }: { days: Key[] }) {
  const { view, date, dir } = useUI(),
    { today } = useNow();
  const d = fromKey(date),
    main = view === "year" ? date.slice(0, 4) : view === "day" ? `${d.getDate()} ${MO[d.getMonth()]}` : MO[d.getMonth()];
  const sub =
    view === "year"
      ? "Every day at a glance"
      : view === "day"
        ? `${WD[weekday(date)]}, week ${isoWeek(date)}`
        : view === "week"
          ? `${date.slice(0, 4)}, week ${isoWeek(days[Math.min(3, days.length - 1)])}`
          : view === "agenda"
            ? "The next three weeks"
            : date.slice(0, 4);
  return (
    <header className="head">
      <div className="head-t">
        <h1 aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.span
              key={main}
              custom={dir}
              variants={{
                a: (n: number) => ({ opacity: 0, y: n * 18 }),
                b: { opacity: 1, y: 0 },
                c: (n: number) => ({ opacity: 0, y: n * -18 }),
              }}
              initial="a"
              animate="b"
              exit="c"
              transition={{ duration: dir ? 0.24 : 0, ease: [0.23, 1, 0.32, 1] }}
            >
              {main}
            </motion.span>
          </AnimatePresence>
        </h1>
        <p>{sub}</p>
      </div>
      <div className="stepper">
        <button className="icon" aria-label="Previous" title="Previous (←)" onClick={() => step(-1)}>
          <CaretLeftIcon weight="bold" />
        </button>
        <button className="today-b" disabled={date === today} onClick={() => go(today)} title="Today (T)">
          Today
        </button>
        <button className="icon" aria-label="Next" title="Next (→)" onClick={() => step(1)}>
          <CaretRightIcon weight="bold" />
        </button>
      </div>
      <Seg id="view" label="View" value={view} options={VIEWS} onChange={(v) => ui({ view: v, dir: 0, open: null })} />
      <button className="btn primary" onClick={newEvent}>
        <PlusIcon weight="bold" />
        <span>New event</span>
      </button>
      <span className="head-bell">
        <Bell />
      </span>
      <button className="icon panel-t" aria-label="Day overview" onClick={() => ui({ panel: true })}>
        <SidebarSimpleIcon style={{ transform: "scaleX(-1)" }} />
      </button>
    </header>
  );
}

const N = 53;
/** Fifty-three weeks as a colour wave. Hover to magnify, drag to travel. */
export function Ribbon() {
  const { date } = useUI(),
    by = useByDate(),
    { ws } = useSettings(),
    { today } = useNow();
  const ref = useRef<HTMLDivElement>(null),
    tip = useRef<HTMLDivElement>(null);
  const w0 = startOfWeek(today, ws),
    first = addDays(w0, -26 * 7),
    sel = Math.round((fromKey(startOfWeek(date, ws)).getTime() - fromKey(first).getTime()) / 6048e5);
  const weeks = useMemo(
    () =>
      Array.from({ length: N }, (_, i) => {
        const k = addDays(first, i * 7),
          es = Array.from({ length: 7 }, (_, d) => by.get(addDays(k, d)) ?? []).flat();
        return {
          k,
          total: mins(es),
          parts: CATS.map((c) => ({ id: c.id, m: mins(es.filter((e) => e.cat === c.id)) })).filter((p) => p.m),
          month: (i > 0 && k.slice(5, 7) !== addDays(k, -7).slice(5, 7)) || i === 0,
        };
      }),
    // eslint-disable-next-line react-hooks/preserve-manual-memoization -- a year of weeks is worth keeping
    [by, first],
  );
  const max = Math.max(...weeks.map((w) => w.total), 1);
  const at = (x: number) => {
    const r = ref.current!.getBoundingClientRect();
    return clamp(Math.floor(((x - r.left) / r.width) * N), 0, N - 1);
  };
  const swell = (x: number | null) => {
    const el = ref.current!,
      r = el.getBoundingClientRect();
    el.querySelectorAll<HTMLElement>(".rw-b").forEach((b, i) => {
      const d = x === null ? 9 : Math.abs((x - r.left) / (r.width / N) - i - 0.5);
      b.style.transform = d < 5 ? `scaleY(${1 + 0.75 * Math.cos((d / 5) * (Math.PI / 2)) ** 2})` : "";
    });
    const t = tip.current!;
    if (x === null) {
      t.style.opacity = "0";
      return;
    }
    const w = weeks[at(x)],
      d = fromKey(w.k);
    t.textContent = `${d.getDate()} ${MO[d.getMonth()].slice(0, 3)}, ${w.total ? fmtDur(w.total) : "open"}`;
    t.style.opacity = "1";
    t.style.transform = `translateX(clamp(0px, calc(${x - r.left}px - 50%), calc(${r.width}px - 100%)))`;
  };
  const jump = (x: number) => {
    const k = addDays(weeks[at(x)].k, (weekday(today) - ws + 7) % 7);
    if (k !== useUI.getState().date) {
      go(k, true);
      tick();
    }
  };
  return (
    <div className="ribbon">
      <div className="ribbon-tip" ref={tip} aria-hidden />
      <div
        className="ribbon-b"
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="Travel through the year by week"
        aria-valuemin={0}
        aria-valuemax={N - 1}
        aria-valuenow={clamp(sel, 0, N - 1)}
        aria-valuetext={`Week of ${fromKey(weeks[clamp(sel, 0, N - 1)].k).toDateString()}`}
        onPointerMove={(e) => {
          swell(e.clientX);
          if (e.buttons) jump(e.clientX);
        }}
        onPointerLeave={() => swell(null)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          jump(e.clientX);
        }}
      >
        {weeks.map((w, i) => (
          <div key={w.k} className={`rw${i === sel ? " sel" : ""}${i === 26 ? " cur" : ""}`}>
            <div className="rw-b" style={{ height: `${10 + (w.total / max) * 48}%` }}>
              {w.parts.map((p) => (
                <i key={p.id} className={`c-${p.id}`} style={{ flexGrow: p.m }} />
              ))}
            </div>
            {w.month && i < N - 2 && !(i === 0 && weeks.slice(1, 4).some((x) => x.month)) && (
              <span>{MO[+addDays(w.k, 6).slice(5, 7) - 1].slice(0, 3)}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
