import type { Ev } from "./types";
export type Placed = { ev: Ev; col: number; cols: number; span: number };
/** Side-by-side columns for overlapping events; each block widens into free columns to its right. */
export function layoutDay(evs: Ev[]): Placed[] {
  const s = [...evs].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed[] = [];
  let group: { ev: Ev; col: number }[] = [],
    ends: number[] = [],
    max = -1;
  const flush = () => {
    for (const g of group) {
      let span = 1;
      while (g.col + span < ends.length && !group.some((o) => o.col === g.col + span && o.ev.start < g.ev.end && o.ev.end > g.ev.start))
        span++;
      out.push({ ...g, cols: ends.length, span });
    }
    group = [];
    ends = [];
    max = -1;
  };
  for (const ev of s) {
    if (group.length && ev.start >= max) flush();
    let col = ends.findIndex((e) => e <= ev.start);
    if (col < 0) {
      col = ends.length;
      ends.push(ev.end);
    } else ends[col] = ev.end;
    group.push({ ev, col });
    max = Math.max(max, ev.end);
  }
  flush();
  return out;
}
