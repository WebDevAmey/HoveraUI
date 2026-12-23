import type { Key } from "./time";
export type Cat = "health" | "focus" | "meeting" | "personal" | "learning" | "travel";
/** Order is validated for colour-blind separation between neighbours. Keep it. */
export const CATS: { id: Cat; name: string }[] = [
  { id: "health", name: "Health" },
  { id: "focus", name: "Focus" },
  { id: "meeting", name: "Meetings" },
  { id: "personal", name: "Personal" },
  { id: "learning", name: "Learning" },
  { id: "travel", name: "Travel" },
];
export const catName = (c: Cat) => CATS.find((x) => x.id === c)!.name;
export type Ev = {
  id: string;
  title: string;
  date: Key;
  start: number;
  end: number;
  cat: Cat;
  place?: string;
  people?: string[];
  note?: string;
  done?: boolean;
  tentative?: boolean;
};
export type Task = { id: string; title: string; dur: number; cat: Cat };
export type Leave = { id: string; from: Key; to: Key; title: string; status: "approved" | "pending" };
export type Holiday = { date: Key; name: string };
export type Person = { id: string; name: string; role: string; city: string; tz: string; cat: Cat; hours: [number, number] };
