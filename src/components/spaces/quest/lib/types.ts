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
/** `days` are weekdays (0 is Sunday) and only apply to weekly repeats. `months` is how far ahead it runs. */
export type Repeat = { every: "day" | "week" | "month"; n: number; days?: number[]; months: number };
export type Step = { text: string; done?: boolean };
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
  /** Shown, but the time still counts as open. */
  free?: boolean;
  allDay?: boolean;
  /** Last day of an all-day event that runs longer than one. */
  until?: Key;
  /** Minutes of travel held before it starts. */
  travel?: number;
  /** Minutes before the start to remind. */
  remind?: number;
  steps?: Step[];
  repeat?: Repeat;
  series?: string;
};
export type Draft = Omit<Ev, "id">;
export type Task = { id: string; title: string; dur: number; cat: Cat };
/** Time that was actually spent, next to the plan. */
export type Log = { id: string; date: Key; start: number; end: number; title: string; cat: Cat };
export type LeaveType = "holiday" | "sick" | "unpaid";
export type LeaveStatus = "approved" | "pending" | "declined" | "cancelled";
export type Leave = { id: string; from: Key; to: Key; title: string; status: LeaveStatus; type?: LeaveType; half?: boolean; note?: string };
export type Holiday = { date: Key; name: string };
export type Person = { id: string; name: string; role: string; city: string; tz: string; cat: Cat; hours: [number, number] };
