import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CaretLeftIcon,
  CaretRightIcon,
  ChartBarIcon,
  CalendarDotsIcon,
  CheckIcon,
  GearSixIcon,
  IslandIcon,
  MagicWandIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  StopIcon,
  TimerIcon,
  UsersThreeIcon,
  XIcon,
} from "./icons";
import { flyTo } from "../lib/fx";
import { findGap } from "../lib/gaps";
import { parse } from "../lib/parse";
import { addDays, addMonths, dayLabel, fmtDur, fmtRange, fromKey, MO, monthGrid, range, startOfWeek, WD, weekday } from "../lib/time";
import { CATS, type Ev, type Task } from "../lib/types";
import { dayOff, edit, go, mins, ui, uid, useByDate, useNow, useSettings, useStore, useUI, type Page, stopTimer } from "../store";
import { Dot } from "./bits";
import { beginDrag } from "./drag";
import { Dial } from "./day-dial";
import { Bell } from "./inbox";
import { Clock } from "../screens/timesheet";

export const NAV: { id: Page; name: string; Icon: typeof GearSixIcon }[] = [
  { id: "calendar", name: "Calendar", Icon: CalendarDotsIcon },
  { id: "team", name: "Team", Icon: UsersThreeIcon },
  { id: "timeoff", name: "Time off", Icon: IslandIcon },
  { id: "time", name: "Timesheet", Icon: TimerIcon },
  { id: "insights", name: "Insights", Icon: ChartBarIcon },
];
function MiniMonth() {
  const { date, view, drag } = useUI(),
    { ws } = useSettings(),
    { today } = useNow(),
    by = useByDate();
  const [m, setM] = useState({ for: date, at: date });
  const at = m.for === date ? m.at : date,
    move = (n: number) => setM({ for: date, at: addMonths(at, n) });
  const wk = startOfWeek(date, ws),
    end = addDays(wk, 6);
  return (
    <section className="mini">
      <header>
        <h2>
          {MO[fromKey(at).getMonth()]} <span>{at.slice(0, 4)}</span>
        </h2>
        <button className="icon" aria-label="Previous month" onClick={() => move(-1)}>
          <CaretLeftIcon weight="bold" />
        </button>
        <button className="icon" aria-label="Next month" onClick={() => move(1)}>
          <CaretRightIcon weight="bold" />
        </button>
      </header>
      <div className="mini-g">
        {range(startOfWeek(at, ws), 7).map((d) => (
          <span key={d}>{WD[weekday(d)][0]}</span>
        ))}
        {monthGrid(at, ws).map((d) => (
          <button
            key={d}
            data-drop-date={d}
            aria-label={`${fromKey(d).getDate()} ${MO[fromKey(d).getMonth()]}`}
            aria-current={d === today ? "date" : undefined}
            onClick={() => {
              ui({ page: "calendar" });
              go(d);
            }}
            className={`${d.slice(0, 7) !== at.slice(0, 7) ? "out " : ""}${d === today ? "today " : ""}${d === date ? "sel " : ""}${view === "week" && d >= wk && d <= end ? "wk " : ""}${d === wk ? "a " : ""}${d === end ? "z " : ""}${drag?.target?.type === "date" && drag.target.date === d ? "over" : ""}`}
          >
            {fromKey(d).getDate()}
            {by.has(d) && <i />}
          </button>
        ))}
      </div>
    </section>
  );
}
export function Sidebar() {
  const { page, isolate } = useUI(),
    { hidden } = useSettings(),
    set = useStore((s) => s.set),
    timer = useStore((s) => s.timer);
  return (
    <aside className="side">
      <div className="brand">
        <svg viewBox="0 0 32 32" aria-hidden>
          <circle cx="16" cy="16" r="11" />
          <path d="M16 5a11 11 0 0 1 11 11" />
        </svg>
        <b>Quest</b>
        <span className="grow" />
        <Bell />
      </div>
      <button className="find" onClick={() => ui({ overlay: "palette" })}>
        <MagnifyingGlassIcon weight="bold" />
        Search or jump to<kbd>⌘K</kbd>
      </button>
      <nav aria-label="Main">
        {NAV.map(({ id, name, Icon }) => (
          <button key={id} aria-current={page === id ? "page" : undefined} onClick={() => ui({ page: id, open: null })}>
            {page === id && <motion.i layoutId="nav" className="nav-pill" transition={{ type: "spring", duration: 0.4, bounce: 0.16 }} />}
            <Icon weight={page === id ? "fill" : "regular"} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
      {timer && page !== "time" && (
        <div className={`run-chip c-${timer.cat}`}>
          <button onClick={() => ui({ page: "time" })}>
            <b>
              <Clock since={timer.since} />
            </b>
            <span>{timer.title || "Untitled"}</span>
          </button>
          <button className="icon" aria-label="Stop and log" title="Stop and log" onClick={() => stopTimer()}>
            <StopIcon weight="fill" />
          </button>
        </div>
      )}
      <MiniMonth />
      <section className="cals">
        <h2>Calendars</h2>
        {CATS.map((c) => {
          const off = hidden.includes(c.id);
          return (
            <button
              key={c.id}
              className={`cal c-${c.id}`}
              aria-pressed={!off}
              onPointerEnter={() => !off && ui({ isolate: c.id })}
              onPointerLeave={() => isolate && ui({ isolate: null })}
              onClick={() => {
                ui({ isolate: null });
                set({ hidden: off ? hidden.filter((x) => x !== c.id) : [...hidden, c.id] });
              }}
            >
              <i className="tickbox">
                <CheckIcon weight="bold" />
              </i>
              {c.name}
            </button>
          );
        })}
      </section>
      <button className="cal gear" onClick={() => ui({ overlay: "settings" })}>
        <GearSixIcon />
        Settings
      </button>
    </aside>
  );
}

export function Panel() {
  const { date, drag, isolate, panel } = useUI(),
    { ws, h24 } = useSettings(),
    by = useByDate(),
    { today, min } = useNow(),
    { tasks, events } = useStore();
  const [v, setV] = useState("");
  const wk = range(startOfWeek(date, ws), 7).flatMap((d) => by.get(d) ?? []),
    total = mins(wk);
  const rows = CATS.map((c) => ({ ...c, m: mins(wk.filter((e) => e.cat === c.id)) })).filter((r) => r.m);
  const place = (list: Task[]) => {
    const made: Ev[] = [],
      from = new Map(list.map((t) => [t.id, document.querySelector(`[data-task="${t.id}"]`)!.getBoundingClientRect()]));
    for (const t of list) {
      const g = findGap([...events, ...made], t.dur, today, min, { blocked: dayOff });
      if (g) made.push({ id: "p" + uid() + "_" + t.id, title: t.title, cat: t.cat, ...g });
    }
    if (!made.length) return;
    const src = (e: Ev) => e.id.split("_").slice(1).join("_");
    edit(
      (d) => ({ tasks: d.tasks.filter((t) => !made.some((e) => src(e) === t.id)), events: [...d.events, ...made] }),
      made.length > 1
        ? `${made.length} tasks placed in your free time`
        : `Placed ${dayLabel(made[0].date, today)}, ${fmtRange(made[0].start, made[0].end, h24)}`,
    );
    ui({ page: "calendar", view: useUI.getState().view === "year" ? "week" : useUI.getState().view });
    go(made[0].date, true);
    made.forEach((e, i) => flyTo(from.get(src(e))!, e.id, i * 90));
  };
  const addTask = () => {
    if (!v.trim()) return;
    const p = parse(v, today);
    edit((d) => ({ tasks: [...d.tasks, { id: uid(), title: p.title || v.trim(), dur: p.dur ?? 60, cat: p.cat }] }));
    setV("");
  };
  return (
    <aside className={`panel${panel ? " open" : ""}`} aria-label="Day overview">
      <div className="panel-h">
        <h2>{dayLabel(date, today)}</h2>
        <span>{by.get(date)?.length ? `${fmtDur(mins(by.get(date)))} booked` : "Open day"}</span>
        <button className="icon close" aria-label="Close panel" onClick={() => ui({ panel: false })}>
          <XIcon weight="bold" />
        </button>
      </div>
      <Dial date={date} />
      {total > 0 && (
        <section className="bal">
          <h2>
            This week<span>{fmtDur(total)}</span>
          </h2>
          <div className="bal-bar">
            {rows.map((r) => (
              <i
                key={r.id}
                className={`c-${r.id}${isolate && isolate !== r.id ? " dim" : ""}`}
                style={{ flexGrow: r.m }}
                onPointerEnter={() => ui({ isolate: r.id })}
                onPointerLeave={() => ui({ isolate: null })}
              />
            ))}
          </div>
          <p>
            {(() => {
              const r = rows.find((x) => x.id === isolate) ?? [...rows].sort((a, b) => b.m - a.m)[0];
              return (
                <>
                  <Dot cat={r.id} />
                  {r.name} <b>{fmtDur(r.m)}</b> {Math.round((r.m / total) * 100)}%
                </>
              );
            })()}
          </p>
        </section>
      )}
      <section className={`tray${drag?.kind === "event" ? " ready" : ""}${drag?.target?.type === "tray" ? " over" : ""}`} data-drop-tray>
        <h2>
          To place
          {tasks.length > 1 && (
            <button className="mini-btn" onClick={() => place(tasks)}>
              <MagicWandIcon weight="fill" />
              Place all
            </button>
          )}
        </h2>
        <div className="tasks">
          <AnimatePresence initial={false} mode="popLayout">
            {tasks.map((t) => (
              <motion.div
                layout="position"
                key={t.id}
                data-task={t.id}
                className={`task c-${t.cat}${drag?.id === t.id ? " lifted" : ""}`}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={{ type: "spring", duration: 0.35, bounce: 0.1 }}
              >
                <div
                  className="task-grab"
                  onPointerDown={(e) => beginDrag(e, { kind: "task", id: t.id, title: t.title, cat: t.cat, dur: t.dur })}
                >
                  <b>{t.title}</b>
                  <span>{fmtDur(t.dur)}</span>
                </div>
                <button
                  className="icon"
                  title="Place in the next free time"
                  aria-label={`Place ${t.title} in the next free time`}
                  onClick={() => place([t])}
                >
                  <MagicWandIcon />
                </button>
                <button
                  className="icon"
                  title="Remove"
                  aria-label={`Remove ${t.title}`}
                  onClick={() => edit((d) => ({ tasks: d.tasks.filter((x) => x.id !== t.id) }), "Task removed")}
                >
                  <XIcon />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
          {!tasks.length && (
            <p className="empty">
              {drag?.kind === "event"
                ? "Drop here to keep it for later."
                : "All placed. Add a task, or drag an event here to free up its time."}
            </p>
          )}
        </div>
        <form
          className="task-add"
          onSubmit={(e) => {
            e.preventDefault();
            addTask();
          }}
        >
          <PlusIcon weight="bold" />
          <input value={v} onChange={(e) => setV(e.target.value)} placeholder="Add a task, like Edit reel 90m" aria-label="Add a task" />
        </form>
      </section>
    </aside>
  );
}
