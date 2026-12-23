import { useEffect, useMemo, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";
import { toast } from "sonner";
import { isLive } from "./lib/gaps";
import { holidaysFor, seedAllDay, seedEvents, seedLeaves, seedLogs, seedTasks } from "./lib/seed";
import { removeEvent, saveEvent, type Scope } from "./lib/series";
import { addDays, addMonths, diffDays, isWeekend, startOfWeek, toKey, type Key } from "./lib/time";
import type { Cat, Draft, Ev, Holiday, Leave, Log, Task } from "./lib/types";

export type Finish = "garnet" | "sapphire" | "malachite" | "amethyst";
export type Settings = {
  finish: Finish;
  mode: "light" | "dark";
  h24: boolean;
  ws: 0 | 1;
  hourH: number;
  sound: boolean;
  hidden: Cat[];
  weekends: boolean;
  /** The hour the week view opens on. */
  opens: number;
  /** Length and reminder given to new events, in minutes. */
  len: number;
  remind: number | null;
  desktop: boolean;
};
type Data = { events: Ev[]; tasks: Task[]; leaves: Leave[]; logs: Log[] };
/** A reminder that has gone off. */
export type Ping = { id: string; ev: string; title: string; cat: Cat; date: Key; start: number; at: number };
export type Timer = { title: string; cat: Cat; since: number };
type Store = Data & {
  settings: Settings;
  pings: Ping[];
  /** When the inbox was last opened. */
  seen: number;
  timer: Timer | null;
  past: Data[];
  future: Data[];
  /** Every edit goes through here so it can be undone. */
  edit: (fn: (d: Data) => Partial<Data>, message?: string) => void;
  undo: () => void;
  redo: () => void;
  set: (s: Partial<Settings>) => void;
  reset: () => void;
};
const today0 = toKey(new Date());
const fresh = (): Data => ({
  events: [...seedEvents(today0), ...seedAllDay(today0)],
  tasks: seedTasks(),
  leaves: seedLeaves(today0),
  logs: seedLogs(today0),
});
const pick = (s: Data): Data => ({ events: s.events, tasks: s.tasks, leaves: s.leaves, logs: s.logs });

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...fresh(),
      settings: {
        finish: "garnet",
        mode: "light",
        h24: false,
        ws: 1,
        hourH: 62,
        sound: false,
        hidden: [],
        weekends: true,
        opens: 7,
        len: 60,
        remind: 10,
        desktop: false,
      },
      pings: [],
      seen: 0,
      timer: null,
      past: [],
      future: [],
      edit: (fn, message) => {
        const before = pick(get());
        set((s) => ({ ...fn(before), past: [...s.past.slice(-39), before], future: [] }));
        if (message) toast(message, { action: { label: "Undo", onClick: () => get().undo() } });
      },
      undo: () => {
        const { past, future } = get();
        if (past.length) set({ ...past.at(-1)!, past: past.slice(0, -1), future: [pick(get()), ...future] });
      },
      redo: () => {
        const { past, future } = get();
        if (future.length) set({ ...future[0], future: future.slice(1), past: [...past, pick(get())] });
      },
      set: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      reset: () => get().edit(fresh, "Sample data restored"),
    }),
    {
      name: "quest-calendar-3",
      partialize: (s) => ({ ...pick(s), settings: s.settings, pings: s.pings, seen: s.seen, timer: s.timer }),
      // Calendars saved by an earlier version keep their events and gain the new sample data once.
      merge: (saved, now) => {
        const s = (saved ?? {}) as Partial<Store>;
        return {
          ...now,
          ...s,
          settings: { ...now.settings, ...s.settings },
          ...(s.events && !s.logs ? { logs: now.logs, events: [...s.events, ...seedAllDay(today0)] } : null),
        };
      },
    },
  ),
);

export type View = "day" | "week" | "month" | "year" | "agenda";
export type Page = "calendar" | "team" | "timeoff" | "time" | "insights";
export type Target = { type: "grid"; date: Key; start: number } | { type: "date"; date: Key } | { type: "tray" } | null;
export type Drag = {
  kind: "event" | "task";
  id: string;
  title: string;
  cat: Cat;
  dur: number;
  start?: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
  x: number;
  y: number;
  target: Target;
};
type UI = {
  page: Page;
  view: View;
  date: Key;
  dir: -1 | 0 | 1;
  hover: string | null;
  open: string | null;
  /** The event editor. Without an id it is making a new event. */
  editor: { id: string | null; draft: Draft } | null;
  menu: { x: number; y: number; id?: string; date?: Key; start?: number } | null;
  clip: Draft | null;
  ghost: Ev | null;
  isolate: Cat | null;
  drag: Drag | null;
  overlay: null | "palette" | "help" | "settings" | "inbox";
  focus: string | null;
  panel: boolean;
};
export const useUI = create<UI>(() => ({
  page: "calendar",
  view: "week",
  date: today0,
  dir: 0,
  hover: null,
  open: null,
  editor: null,
  menu: null,
  clip: null,
  ghost: null,
  isolate: null,
  drag: null,
  overlay: null,
  focus: null,
  panel: false,
}));
export const ui = useUI.setState;

/** `silent` skips the slide, used for keyboard navigation. */
export const go = (date: Key, silent = false) => {
  const c = useUI.getState().date;
  if (date !== c) ui({ date, open: null, dir: silent ? 0 : date > c ? 1 : -1 });
};
export const step = (n: 1 | -1, silent = false) => {
  const { date, view } = useUI.getState();
  go(
    view === "day"
      ? addDays(date, n)
      : view === "week" || view === "agenda"
        ? addDays(date, n * (view === "week" && innerWidth < 760 ? 3 : 7))
        : addMonths(date, n * (view === "year" ? 12 : 1)),
    silent,
  );
};
export const uid = () => Math.random().toString(36).slice(2, 10);
export const edit = (...a: Parameters<Store["edit"]>) => useStore.getState().edit(...a);
export const patch = (id: string, p: Partial<Ev>, msg?: string) =>
  edit((d) => ({ events: d.events.map((e) => (e.id === id ? { ...e, ...p } : e)) }), msg);
export const add = (e: Omit<Ev, "id">, msg?: string) => {
  const id = uid();
  edit((d) => ({ events: [...d.events, { ...e, id }] }), msg);
  return id;
};
export const remove = (id: string, scope: Scope = "one") => {
  const ev = useStore.getState().events.find((e) => e.id === id);
  if (!ev) return;
  ui({ open: null, hover: null, editor: null });
  const msg = !ev.series
    ? "Event deleted"
    : scope === "one"
      ? "Deleted just this one"
      : scope === "later"
        ? "Deleted this and later ones"
        : "Whole series deleted";
  edit((d) => ({ events: removeEvent(d.events, id, scope) }), msg);
};
/** Save a draft as a new event, or over an existing one. Repeats become real events, so each can be moved. */
export const save = (id: string | null, d: Draft, scope: Scope = "one", msg?: string) => {
  const r = saveEvent(useStore.getState().events, id, d, scope, uid);
  edit(() => ({ events: r.events }), msg);
  return r.id;
};
/** Open the editor on a new event. Nothing is saved until you create it. */
export const draft = (date: Key, start: number, end: number, extra: Partial<Draft> = {}) =>
  ui({
    open: null,
    menu: null,
    editor: {
      id: null,
      draft: { title: "", date, start, end, cat: "focus", remind: useStore.getState().settings.remind ?? undefined, ...extra },
    },
  });
export const editEvent = (id: string) => {
  const ev = useStore.getState().events.find((e) => e.id === id);
  if (!ev) return;
  const { id: _id, ...rest } = ev;
  void _id;
  ui({ open: null, menu: null, editor: { id, draft: rest } });
};
export const duplicate = (id: string) => {
  const ev = useStore.getState().events.find((e) => e.id === id);
  if (!ev) return;
  const { id: _id, series: _series, repeat: _repeat, done: _done, ...r } = ev;
  void [_id, _series, _repeat, _done];
  const dur = ev.end - ev.start,
    start = ev.allDay ? ev.start : Math.min(ev.end, 1440 - dur);
  ui({ open: null, menu: null });
  return add({ ...r, start, end: start + dur }, "Duplicated");
};
export const copy = (id: string) => {
  const ev = useStore.getState().events.find((e) => e.id === id);
  if (!ev) return;
  const { id: _id, series: _series, repeat: _repeat, done: _done, ...clip } = ev;
  void [_id, _series, _repeat, _done];
  ui({ clip, menu: null });
  toast("Copied. Right-click a time to paste it.");
};
export const paste = (date: Key, start?: number) => {
  const c = useUI.getState().clip;
  if (!c) return;
  const dur = c.end - c.start,
    s = start === undefined ? c.start : Math.min(start, 1440 - dur);
  ui({ menu: null });
  add({ ...c, date, start: s, end: s + dur, until: c.until && addDays(date, diffDays(c.date, c.until)) }, "Pasted");
};
/** Unschedule: the event goes back to the tray as a task. */
export const shelve = (id: string) => {
  const ev = useStore.getState().events.find((e) => e.id === id);
  if (!ev) return;
  ui({ open: null, menu: null, hover: null });
  edit(
    (d) => ({
      events: d.events.filter((e) => e.id !== id),
      tasks: [{ id: uid(), title: ev.title || "New event", dur: ev.allDay ? 60 : ev.end - ev.start, cat: ev.cat }, ...d.tasks],
    }),
    "Moved to To place",
  );
};
export const startTimer = (title: string, cat: Cat) => {
  if (useStore.getState().timer) stopTimer(true);
  useStore.setState({ timer: { title, cat, since: Date.now() } });
};
/** Stop the clock and keep the time, split at midnight if it ran past it. */
export const stopTimer = (quiet = false) => {
  const t = useStore.getState().timer;
  if (!t) return;
  useStore.setState({ timer: null });
  const a = new Date(t.since),
    b = new Date(),
    m = (d: Date) => d.getHours() * 60 + d.getMinutes(),
    ka = toKey(a),
    kb = toKey(b);
  if (b.getTime() - t.since < 60e3) {
    if (!quiet) toast("Under a minute, so nothing was logged");
    return;
  }
  const row = (date: Key, start: number, end: number): Log => ({ id: uid(), date, start, end, title: t.title || "Untitled", cat: t.cat });
  const rows = ka === kb ? [row(ka, m(a), m(b))] : [row(ka, m(a), 1440), row(kb, 0, m(b))];
  edit((d) => ({ logs: [...d.logs, ...rows.filter((r) => r.end > r.start)] }), quiet ? undefined : "Time logged");
};

export const useSettings = () => useStore((s) => s.settings);
export function useNow() {
  const [n, set] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => set(new Date()), 15e3);
    return () => clearInterval(t);
  }, []);
  return { today: toKey(n), min: n.getHours() * 60 + n.getMinutes() };
}
export function useByDate() {
  const { events, hidden } = useStore(useShallow((s) => ({ events: s.events, hidden: s.settings.hidden })));
  return useMemo(() => {
    const m = new Map<Key, Ev[]>();
    for (const e of events)
      if (!e.allDay && !hidden.includes(e.cat)) {
        const a = m.get(e.date);
        if (a) a.push(e);
        else m.set(e.date, [e]);
      }
    for (const a of m.values()) a.sort((x, y) => x.start - y.start);
    return m;
  }, [events, hidden]);
}
/** All-day events, listed on every day they cover. */
export function useAllDay() {
  const { events, hidden } = useStore(useShallow((s) => ({ events: s.events, hidden: s.settings.hidden })));
  return useMemo(() => {
    const m = new Map<Key, Ev[]>();
    for (const e of events)
      if (e.allDay && !hidden.includes(e.cat))
        for (let k = e.date; k <= (e.until ?? e.date); k = addDays(k, 1)) m.set(k, [...(m.get(k) ?? []), e]);
    return m;
  }, [events, hidden]);
}
/** The days the week view shows. */
export const weekOf = (k: Key, ws: 0 | 1, weekends = true) =>
  Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(k, ws), i)).filter((d) => weekends || !isWeekend(d));
const hcache = new Map<number, Holiday[]>();
export const holidays = (y: number) => {
  if (!hcache.has(y)) hcache.set(y, holidaysFor(y));
  return hcache.get(y)!;
};
export const holidayOn = (k: Key) => holidays(+k.slice(0, 4)).find((h) => h.date === k);
export const mins = (es: Ev[] = []) => es.reduce((n, e) => n + e.end - e.start, 0);
export function useWidth() {
  const [w, set] = useState(innerWidth);
  useEffect(() => {
    const f = () => set(innerWidth);
    addEventListener("resize", f);
    return () => removeEventListener("resize", f);
  }, []);
  return w;
}
/** When the event card last closed, so the same click doesn't also create an event. */
export const card = { closed: 0 };
export const justClosed = () => Date.now() - card.closed < 350;
/** Automatic scheduling leaves public holidays and booked leave alone. */
export const dayOff = (k: Key) => !!holidayOn(k) || useStore.getState().leaves.some((l) => isLive(l) && k >= l.from && k <= l.to);
