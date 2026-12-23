import { rand } from "./seed";
import { addDays, fromKey, isWeekend, type Key } from "./time";
import type { Person } from "./types";

/** Minutes a zone is ahead of UTC on a given date. */
function offset(tz: string | undefined, d: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    })
      .formatToParts(d)
      .map((x) => [x.type, +x.value]),
  );
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - d.getTime()) / 6e4);
}
/** Minutes to add to your clock to get theirs. */
export function shiftFor(p: Person, date: Key) {
  const noon = fromKey(date);
  noon.setHours(12);
  return offset(p.tz, noon) - offset(undefined, noon);
}
export type Cell = "off" | "edge" | "ok" | "busy";
/** Someone's day in your local time, one cell per half hour. */
export function cells(p: Person, date: Key, shift: number): Cell[] {
  const r = rand(p.id + date),
    busy = Array.from({ length: 3 }, () => {
      const s = p.hours[0] * 2 + Math.floor(r() * (p.hours[1] - p.hours[0]) * 2);
      return [s, s + 1 + Math.floor(r() * 3)];
    });
  return Array.from({ length: 48 }, (_, i) => {
    const l = i * 30 + shift,
      day = addDays(date, Math.floor(l / 1440)),
      s = (((l % 1440) + 1440) % 1440) / 30;
    if (isWeekend(day)) return "off";
    if (s >= p.hours[0] * 2 && s < p.hours[1] * 2) return busy.some(([a, b]) => s >= a && s < b) ? "busy" : "ok";
    return s >= p.hours[0] * 2 - 3 && s < p.hours[1] * 2 + 4 ? "edge" : "off";
  });
}
export const verdict = (c: Cell[]) =>
  c.includes("off") ? "Off hours" : c.includes("busy") ? "Busy" : c.includes("edge") ? "Early or late" : "Free";
