import { addDays, type Key } from "./time";
import { catName, type Ev } from "./types";

const esc = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/([,;])/g, "\\$1");
const p2 = (n: number) => String(n).padStart(2, "0");
const day = (k: Key) => k.replace(/-/g, "");
/** Local time without a zone, so an event stays at the hour you see. Midnight belongs to the next day. */
const stamp = (k: Key, m: number) => (m >= 1440 ? `${day(addDays(k, 1))}T000000` : `${day(k)}T${p2(Math.floor(m / 60))}${p2(m % 60)}00`);
/** Lines may not pass 75 bytes, so long ones continue on the next with a leading space. */
const fold = (line: string) => {
  const out: string[] = [];
  let cur = "",
    size = 0;
  for (const c of line) {
    const n = new TextEncoder().encode(c).length;
    if (size + n > 73) {
      out.push(cur);
      cur = " ";
      size = 1;
    }
    cur += c;
    size += n;
  }
  return [...out, cur].join("\r\n");
};
export function toIcs(events: Ev[], now = new Date()): string {
  const at = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const rows = events.flatMap((e) => [
    "BEGIN:VEVENT",
    `UID:${e.id}@quest`,
    `DTSTAMP:${at}`,
    `SUMMARY:${esc(e.title || "New event")}`,
    ...(e.allDay
      ? [`DTSTART;VALUE=DATE:${day(e.date)}`, `DTEND;VALUE=DATE:${day(addDays(e.until ?? e.date, 1))}`]
      : [`DTSTART:${stamp(e.date, e.start)}`, `DTEND:${stamp(e.date, e.end)}`]),
    `CATEGORIES:${catName(e.cat)}`,
    ...(e.place ? [`LOCATION:${esc(e.place)}`] : []),
    ...(e.note ? [`DESCRIPTION:${esc(e.note)}`] : []),
    `STATUS:${e.tentative ? "TENTATIVE" : "CONFIRMED"}`,
    `TRANSP:${e.free ? "TRANSPARENT" : "OPAQUE"}`,
    ...(e.remind !== undefined && !e.allDay
      ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title || "New event")}`, `TRIGGER:-PT${e.remind}M`, "END:VALARM"]
      : []),
    "END:VEVENT",
  ]);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Quest//Calendar//EN", ...rows, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
export function saveIcs(events: Ev[], name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([toIcs(events)], { type: "text/calendar" }));
  a.download = `${name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "event"}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
