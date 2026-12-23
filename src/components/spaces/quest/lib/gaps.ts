import type { Ev, Holiday, Leave } from "./types";
import { from as begins } from "./layout";
import { addDays, isWeekend, type Key } from "./time";
/** Events that take time out of the day. All-day ones and ones marked free do not. */
export const takesTime = (e: Ev) => !e.allDay && !e.free;
/** Leave that counts: not declined and not cancelled. */
export const isLive = (l: Leave) => l.status === "approved" || l.status === "pending";
export type Slot = { date: Key; start: number; end: number };
/** First free stretch of `dur` minutes inside working hours, from a moment onward. */
export function findGap(
  evs: Ev[],
  dur: number,
  date: Key,
  from = 0,
  o: { open?: number; close?: number; days?: number; weekends?: boolean; blocked?: (k: Key) => boolean } = {},
): Slot | null {
  const { open = 540, close = 1080, days = 21, weekends = false, blocked } = o;
  for (let i = 0; i < days; i++) {
    const k = addDays(date, i);
    if ((!weekends && isWeekend(k)) || blocked?.(k)) continue;
    let t = Math.max(open, i === 0 ? Math.ceil(from / 15) * 15 : 0);
    for (const e of evs.filter((e) => e.date === k && takesTime(e)).sort((a, b) => begins(a) - begins(b))) {
      if (begins(e) - t >= dur) break;
      t = Math.max(t, e.end);
    }
    if (t + dur <= close) return { date: k, start: t, end: t + dur };
  }
  return null;
}
export type Bridge = { from: Key; to: Key; spend: number; off: number; start: Key; end: Key; name: string };
/** Working-day runs that join holidays and weekends into long breaks, best return first. */
export function findBridges(hols: Holiday[], leaves: Leave[], today: Key, maxSpend = 4): Bridge[] {
  const H = new Map(hols.map((h) => [h.date, h.name]));
  const free = (k: Key) => isWeekend(k) || H.has(k) || leaves.some((l) => isLive(l) && k >= l.from && k <= l.to);
  const best = new Map<string, Bridge>();
  for (const h of hols) {
    if (h.date <= today) continue;
    for (let off = -6; off <= 6; off++)
      for (let n = 1; n <= maxSpend; n++) {
        const from = addDays(h.date, off);
        if (from <= today || free(from)) continue;
        let to = from,
          spend = 1;
        while (spend < n) {
          to = addDays(to, 1);
          if (!free(to)) spend++;
        }
        const own = (k: Key) => free(k) || (k >= from && k <= to);
        let s = from,
          e = to;
        while (own(addDays(s, -1))) s = addDays(s, -1);
        while (own(addDays(e, 1))) e = addDays(e, 1);
        if (h.date < s || h.date > e) continue;
        let total = 0;
        for (let k = s; k <= e; k = addDays(k, 1)) total++;
        const b = { from, to, spend, off: total, start: s, end: e, name: h.name },
          month = h.date.slice(0, 7);
        // Two ideas per month: the cheapest long weekend and the longest break.
        const keep = (id: string, score: (x: Bridge) => number) => {
          const c = best.get(id);
          if (!c || score(b) > score(c)) best.set(id, b);
        };
        if (spend <= 2) keep(month + "a", (x) => x.off / x.spend + x.off / 20);
        else keep(month + "b", (x) => x.off + x.off / x.spend);
      }
  }
  return [...new Map([...best.values()].map((b) => [b.from + b.to, b])).values()]
    .filter((b) => b.off >= 4)
    .sort((a, b) => a.start.localeCompare(b.start));
}
export function workDays(from: Key, to: Key, hols: Holiday[]) {
  let n = 0;
  for (let k = from; k <= to; k = addDays(k, 1)) if (!isWeekend(k) && !hols.some((h) => h.date === k)) n++;
  return n;
}
