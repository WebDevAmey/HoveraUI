/** Days are local "YYYY-MM-DD" keys; times are minutes from midnight. */
export type Key = string;
export const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MO = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const p2 = (n: number) => String(n).padStart(2, "0");
export const toKey = (d: Date): Key => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const fromKey = (k: Key) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (k: Key, n: number) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return toKey(d);
};
export const addMonths = (k: Key, n: number) => {
  const d = fromKey(k),
    day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return toKey(d);
};
export const diffDays = (a: Key, b: Key) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 864e5);
export const weekday = (k: Key) => fromKey(k).getDay();
export const isWeekend = (k: Key) => weekday(k) % 6 === 0;
export const startOfWeek = (k: Key, ws: 0 | 1) => addDays(k, -((weekday(k) - ws + 7) % 7));
export const startOfMonth = (k: Key) => k.slice(0, 8) + "01";
export const range = (from: Key, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
export const monthGrid = (k: Key, ws: 0 | 1) => range(startOfWeek(startOfMonth(k), ws), 42);
export const isoWeek = (k: Key) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d.getTime() - w1.getTime()) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7);
};
export const snap = (m: number, s = 15) => Math.round(m / s) * s;
export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export const fmt = (m: number, h24 = false) => {
  const h = Math.floor(m / 60) % 24,
    mm = m % 60;
  if (h24) return `${p2(h)}:${p2(mm)}`;
  return `${h % 12 || 12}${mm ? ":" + p2(mm) : ""} ${h < 12 ? "am" : "pm"}`;
};
export const fmtRange = (a: number, b: number, h24 = false) => {
  if (h24) return `${fmt(a, true)}–${fmt(b, true)}`;
  const A = fmt(a),
    B = fmt(b);
  return A.slice(-2) === B.slice(-2) ? `${A.slice(0, -3)}–${B}` : `${A}–${B}`;
};
export const fmtDur = (m: number) => {
  const h = Math.floor(m / 60),
    r = Math.round(m % 60);
  return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
};
export const toInput = (m: number) => `${p2(Math.floor(m / 60) % 24)}:${p2(m % 60)}`;
export const fromInput = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};
export const dayLabel = (k: Key, today: Key) => {
  const n = diffDays(today, k);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return `${WD[weekday(k)].slice(0, 3)} ${fromKey(k).getDate()} ${MO[fromKey(k).getMonth()].slice(0, 3)}`;
};
/** Reads "9", "930", "9:30", "2pm" or "14:00". A bare 1 to 6 means the afternoon. */
export const readClock = (text: string): number | null => {
  const m = /^\s*(\d{1,2})(?:[:.]?(\d{2}))?\s*([ap])?\.?m?\.?\s*$/i.exec(text);
  if (!m) return null;
  let h = +m[1];
  const mm = +(m[2] ?? 0);
  if (h > 23 || mm > 59 || (m[3] && (h > 12 || !h))) return null;
  if (m[3]) h = (h % 12) + (/p/i.test(m[3]) ? 12 : 0);
  else if (h >= 1 && h <= 6 && m[1].length === 1) h += 12;
  return h * 60 + mm;
};
export const longDay = (k: Key) => `${WD[weekday(k)]}, ${fromKey(k).getDate()} ${MO[fromKey(k).getMonth()]}`;
export const shortDay = (k: Key) => `${fromKey(k).getDate()} ${MO[fromKey(k).getMonth()].slice(0, 3)}`;
