import { addDays, startOfWeek, toKey, type Key } from "./time";
import type { Cat, Ev, Holiday, Leave, Person, Task } from "./types";

export const PEOPLE: Person[] = [
  { id: "maya", name: "Maya", role: "Design lead", city: "Lagos", tz: "Africa/Lagos", cat: "travel", hours: [9, 17] },
  { id: "theo", name: "Theo", role: "Engineering", city: "Stockholm", tz: "Europe/Stockholm", cat: "focus", hours: [8, 16] },
  { id: "priya", name: "Priya", role: "Product", city: "Bengaluru", tz: "Asia/Kolkata", cat: "meeting", hours: [10, 19] },
  { id: "jonah", name: "Jonah", role: "Partnerships", city: "New York", tz: "America/New_York", cat: "health", hours: [9, 18] },
  { id: "aiko", name: "Aiko", role: "Research", city: "Singapore", tz: "Asia/Singapore", cat: "learning", hours: [9, 18] },
];
export const NAMES = PEOPLE.map((p) => p.name);
export const rand = (seed: string) => {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
};
type Row = [wd: number, start: number, end: number, title: string, cat: Cat, extra?: Partial<Ev>];
const h = (x: number) => x * 60;
/** The current week, Monday = 0. */
const WEEK: Row[] = [
  [0, h(7), h(8), "Morning run", "health", { place: "Riverside loop" }],
  [0, h(9.5), h(10), "Week kickoff", "meeting", { people: ["Maya", "Theo", "Priya"] }],
  [0, h(10.5), h(12.5), "Write launch brief", "focus", { note: "Lead with the customer story. One page, no more." }],
  [0, h(14), h(15), "Partner call", "meeting", { people: ["Jonah"] }],
  [0, h(16.5), h(17.5), "Spanish lesson", "learning"],
  [1, h(9), h(11), "Prototype the new home", "focus"],
  [1, h(11.5), h(12), "1:1 with Theo", "meeting", { people: ["Theo"] }],
  [1, h(13), h(14), "Lunch at the market", "personal", { place: "North Hall" }],
  [1, h(15), h(16.5), "Research readout", "meeting", { people: ["Aiko", "Priya", "Maya"], place: "Studio 2" }],
  [1, h(18.5), h(19.5), "Climbing", "health", { place: "The Arch" }],
  [2, h(8), h(8.75), "Yoga", "health"],
  [2, h(9.5), h(11.5), "Design review prep", "focus"],
  [2, h(10.5), h(11.25), "Hiring sync", "meeting", { people: ["Priya"], tentative: true }],
  [2, h(13), h(14.5), "Design review", "meeting", { people: ["Maya", "Theo", "Aiko"], place: "Studio 1" }],
  [2, h(16), h(17), "Photography course", "learning"],
  [2, h(19.5), h(21.5), "Dinner with Noor", "personal", { place: "Casa Lumen" }],
  [3, h(7.5), h(9), "Train to the coast", "travel", { place: "Platform 4" }],
  [3, h(10), h(12), "Site visit", "meeting", { people: ["Jonah", "Maya"], place: "Harbour House" }],
  [3, h(12.5), h(13.5), "Seafood lunch", "personal"],
  [3, h(14.5), h(16.5), "Edit the pitch deck", "focus"],
  [3, h(17.5), h(19), "Train home", "travel"],
  [4, h(7), h(8), "Morning run", "health", { place: "Riverside loop" }],
  [4, h(9), h(12), "Deep work", "focus", { note: "Phone in the drawer." }],
  [4, h(14), h(14.75), "Demo hour", "meeting", { people: ["Maya", "Theo", "Priya", "Jonah"] }],
  [4, h(15.5), h(16.5), "Reading hour", "learning"],
  [4, h(19), h(21), "Film night", "personal", { place: "The Roxy" }],
  [5, h(9.5), h(11), "Long ride", "health"],
  [5, h(13), h(15), "Brunch with family", "personal"],
  [6, h(11), h(12), "Farmers market", "personal"],
  [6, h(17), h(18), "Plan the week", "focus"],
];
export function seedEvents(today: Key): Ev[] {
  const w0 = startOfWeek(today, 1),
    out: Ev[] = [];
  for (let w = -51; w <= 40; w++) {
    const r = rand("w" + w),
      busy = 0.6 + 0.24 * Math.sin(w / 2.6) + r() * 0.2;
    WEEK.forEach(([d, s, e, title, cat, x], i) => {
      if (w !== 0 && r() > busy) return;
      const shift = w === 0 ? 0 : Math.round((r() - 0.5) * 4) * 30;
      out.push({
        id: `s${w}_${i}`,
        title,
        date: addDays(w0, w * 7 + d),
        start: Math.max(360, s + shift),
        end: Math.min(1410, e + shift),
        cat,
        ...x,
      });
    });
  }
  return out;
}
export const seedTasks = (): Task[] => [
  { id: "t1", title: "Record product walkthrough", dur: 60, cat: "focus" },
  { id: "t2", title: "Book flights to Lisbon", dur: 30, cat: "travel" },
  { id: "t3", title: "Annual check-up", dur: 45, cat: "health" },
  { id: "t4", title: "Finish typography chapter", dur: 90, cat: "learning" },
];
export const seedLeaves = (today: Key): Leave[] => {
  const m = startOfWeek(addDays(today, 58), 1);
  return [{ id: "l1", from: addDays(m, 2), to: addDays(m, 4), title: "Lisbon", status: "approved" }];
};
/** Widely shared public holidays, computed so any year works. */
export function holidaysFor(y: number): Holiday[] {
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100;
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7;
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  const easter = toKey(new Date(y, Math.floor(f / 31) - 1, (f % 31) + 1));
  return [
    { date: `${y}-01-01`, name: "New Year’s Day" },
    { date: addDays(easter, -2), name: "Good Friday" },
    { date: addDays(easter, 1), name: "Easter Monday" },
    { date: `${y}-05-01`, name: "Labour Day" },
    { date: `${y}-12-25`, name: "Christmas Day" },
    { date: `${y}-12-26`, name: "Boxing Day" },
  ];
}
