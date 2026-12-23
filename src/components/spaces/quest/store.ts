import { useEffect, useMemo, useState } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useShallow } from "zustand/react/shallow";
import { toast } from "sonner";
import { holidaysFor, seedEvents, seedLeaves, seedTasks } from "./lib/seed";
import { addDays, addMonths, toKey, type Key } from "./lib/time";
import type { Cat, Ev, Holiday, Leave, Task } from "./lib/types";

export type Finish = "garnet" | "sapphire" | "malachite" | "amethyst";
export type Settings = { finish: Finish; mode: "light" | "dark"; h24: boolean; ws: 0 | 1; hourH: number; sound: boolean; hidden: Cat[] };
type Data = { events: Ev[]; tasks: Task[]; leaves: Leave[] };
type Store = Data & {
  settings: Settings;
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
const fresh = (): Data => ({ events: seedEvents(today0), tasks: seedTasks(), leaves: seedLeaves(today0) });
const pick = (s: Data): Data => ({ events: s.events, tasks: s.tasks, leaves: s.leaves });

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...fresh(),
      settings: { finish: "garnet", mode: "light", h24: false, ws: 1, hourH: 62, sound: false, hidden: [] },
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
    { name: "quest-calendar-3", partialize: (s) => ({ ...pick(s), settings: s.settings }) },
  ),
);

export type View = "day" | "week" | "month" | "year";
export type Page = "calendar" | "team" | "timeoff" | "insights";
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
  isNew: boolean;
  ghost: Ev | null;
  isolate: Cat | null;
  drag: Drag | null;
  overlay: null | "palette" | "help" | "settings";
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
  isNew: false,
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
      : view === "week"
        ? addDays(date, n * (innerWidth < 760 ? 3 : 7))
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
export const remove = (id: string, msg = "Event deleted") => {
  ui({ open: null, hover: null });
  edit((d) => ({ events: d.events.filter((e) => e.id !== id) }), msg);
};
/** Create an untitled event and open its card. */
export const draft = (date: Key, start: number, end: number, cat: Cat = "focus") => {
  const id = add({ title: "", date, start, end, cat });
  ui({ open: id, isNew: true });
  return id;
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
      if (!hidden.includes(e.cat)) {
        const a = m.get(e.date);
        if (a) a.push(e);
        else m.set(e.date, [e]);
      }
    for (const a of m.values()) a.sort((x, y) => x.start - y.start);
    return m;
  }, [events, hidden]);
}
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
export const dayOff = (k: Key) => !!holidayOn(k) || useStore.getState().leaves.some((l) => k >= l.from && k <= l.to);
