import { addDays, addMonths, diffDays, startOfWeek, WD, weekday, type Key } from "./time";
import type { Draft, Ev, Repeat } from "./types";

export type Scope = "one" | "later" | "all";
/** Every date a rule lands on. The first day is always included. */
export function occurrences(from: Key, r: Repeat): Key[] {
  const end = addMonths(from, r.months),
    out: Key[] = [from];
  if (r.every === "day") for (let k = addDays(from, r.n); k < end; k = addDays(k, r.n)) out.push(k);
  else if (r.every === "month") for (let i = r.n; addMonths(from, i) < end; i += r.n) out.push(addMonths(from, i));
  else {
    const days = r.days?.length ? r.days : [weekday(from)];
    for (let w = startOfWeek(from, 1); w < end; w = addDays(w, 7 * r.n))
      for (let i = 0; i < 7; i++) {
        const k = addDays(w, i);
        if (k > from && k < end && days.includes(weekday(k))) out.push(k);
      }
  }
  return out;
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Which events of a series an edit reaches. */
const reach = (events: Ev[], ev: Ev, scope: Scope) =>
  new Set(
    scope === "one" || !ev.series
      ? [ev.id]
      : events.filter((e) => e.series === ev.series && (scope === "all" || e.date >= ev.date)).map((e) => e.id),
  );
const spread = (d: Draft, uid: () => string, firstId: string): Ev[] => {
  const { series: _old, ...base } = d;
  void _old;
  if (!base.repeat) return [{ ...base, id: firstId }];
  const series = uid(),
    len = base.until ? diffDays(base.date, base.until) : 0;
  return occurrences(base.date, base.repeat).map((date, i) => ({
    ...base,
    id: i ? uid() : firstId,
    series,
    date,
    until: base.until && addDays(date, len),
    // Ticks belong to one day, not to the whole series.
    done: i ? undefined : base.done,
    steps: i ? base.steps?.map((s) => ({ text: s.text })) : base.steps,
  }));
};
/** Create an event, or apply the changed fields of a draft to one event, the later ones or the whole series. */
export function saveEvent(events: Ev[], id: string | null, d: Draft, scope: Scope, uid: () => string): { events: Ev[]; id: string } {
  const old = events.find((e) => e.id === id);
  if (!old) {
    const made = spread(d, uid, uid());
    return { events: [...events, ...made], id: made[0].id };
  }
  if (scope === "one" && old.series) d = { ...d, repeat: old.repeat };
  // A new rule replaces this event and everything after it.
  if (!same(old.repeat, d.repeat)) {
    const gone = reach(events, old, "later");
    return { events: [...events.filter((e) => !gone.has(e.id)), ...spread(d, uid, old.id)], id: old.id };
  }
  const hit = reach(events, old, scope),
    shift = diffDays(old.date, d.date),
    len = d.until ? diffDays(d.date, d.until) : 0;
  const changed = Object.fromEntries(
    (Object.keys({ ...old, ...d }) as (keyof Ev)[])
      .filter((k) => k !== "id" && k !== "date" && k !== "until" && k !== "series" && !same(old[k], d[k as keyof Draft]))
      .map((k) => [k, d[k as keyof Draft]]),
  ) as Partial<Ev>;
  // Moving the series to another weekday moves its rule too.
  if (scope !== "one" && shift && old.repeat?.days)
    changed.repeat = { ...old.repeat, days: old.repeat.days.map((x) => (((x + shift) % 7) + 7) % 7) };
  return {
    id: old.id,
    events: events.map((e) => {
      if (!hit.has(e.id)) return e;
      const date = addDays(e.date, shift);
      return { ...e, ...changed, date, until: d.until && addDays(date, len) };
    }),
  };
}
export function removeEvent(events: Ev[], id: string, scope: Scope): Ev[] {
  const ev = events.find((e) => e.id === id);
  if (!ev) return events;
  const hit = reach(events, ev, scope);
  return events.filter((e) => !hit.has(e.id));
}
export function repeatText(r?: Repeat) {
  if (!r) return "Does not repeat";
  if (r.every === "day") return r.n === 1 ? "Every day" : `Every ${r.n} days`;
  if (r.every === "month") return r.n === 1 ? "Every month" : `Every ${r.n} months`;
  const days = [...(r.days ?? [])].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (r.n === 1 && days.join() === "1,2,3,4,5") return "Every weekday";
  const on = days.length ? ` on ${days.map((d) => WD[d].slice(0, 3)).join(", ")}` : "";
  return (r.n === 1 ? "Every week" : `Every ${r.n} weeks`) + on;
}
