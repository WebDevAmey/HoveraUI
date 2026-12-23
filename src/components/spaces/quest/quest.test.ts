import { describe, expect, it } from "vitest";
import { parse } from "./lib/parse";
import { layoutDay } from "./lib/layout";
import { findBridges, findGap, workDays } from "./lib/gaps";
import { toIcs } from "./lib/ics";
import { occurrences, removeEvent, repeatText, saveEvent } from "./lib/series";
import { addDays, addMonths, fmtRange, isoWeek, monthGrid, readClock, startOfWeek } from "./lib/time";
import type { Draft, Ev } from "./lib/types";
const T = "2026-12-23"; // a Wednesday
const ev = (id: string, start: number, end: number, date = T): Ev => ({ id, title: id, date, start, end, cat: "focus" });

describe("parse", () => {
  it("reads a full sentence", () => {
    const p = parse("Lunch with Maya fri 1pm for 45m @Dishoom", T, ["Maya"]);
    expect(p).toMatchObject({
      title: "Lunch with Maya",
      date: "2026-12-25",
      start: 780,
      dur: 45,
      place: "Dishoom",
      people: ["Maya"],
      cat: "personal",
    });
  });
  it("reads ranges", () => {
    expect(parse("Workshop 9-11am tomorrow", T)).toMatchObject({ start: 540, dur: 120, date: "2026-12-24", title: "Workshop" });
    expect(parse("Review 11-1pm", T)).toMatchObject({ start: 660, dur: 120 });
    expect(parse("Sync 14:30-15:15", T)).toMatchObject({ start: 870, dur: 45 });
  });
  it("does not mistake 1:1 or plain numbers for times", () => {
    for (const t of ["1:1 with Theo", "Plan 2027 budget"]) {
      const p = parse(t, T);
      expect([p.title, p.start, p.date]).toEqual([t, undefined, undefined]);
    }
  });
  it("reads dates", () => {
    expect(parse("Dentist jan 4 at 9", T)).toMatchObject({ date: "2027-01-04", start: 540, title: "Dentist" });
    expect(parse("Run in 2 weeks", T).date).toBe("2027-01-06");
    expect(parse("Gym next mon noon #health", T)).toMatchObject({ date: "2027-01-04", start: 720, cat: "health", title: "Gym" });
  });
  it("reads durations with hours", () => {
    expect(parse("Write memo 1.5h", T).dur).toBe(90);
    expect(parse("Write 1h 30m", T).dur).toBe(90);
  });
  it("does not find words inside words", () => {
    const p = parse("Buy a monitor and marble", T);
    expect([p.title, p.date]).toEqual(["Buy a monitor and marble", undefined]);
  });
});
describe("layout", () => {
  it("splits overlaps and widens into free space", () => {
    const p = Object.fromEntries(
      layoutDay([ev("a", 0, 60), ev("b", 0, 120), ev("c", 30, 60), ev("d", 60, 120), ev("e", 200, 230)]).map((x) => [x.ev.id, x]),
    );
    expect(p.b.cols).toBe(3);
    expect(p.e.cols).toBe(1);
    expect(p.d.span).toBe(2);
  });
});
describe("gaps", () => {
  it("finds the first opening, then rolls to the next workday", () => {
    expect(findGap([ev("a", 540, 600), ev("b", 630, 1080)], 30, T)).toEqual({ date: T, start: 600, end: 630 });
    expect(findGap([ev("a", 540, 1080, "2026-12-25")], 60, "2026-12-25")?.date).toBe("2026-12-28");
    expect(findGap([ev("a", 480, 1080), ev("b", 500, 520)], 60, T)?.date).toBe("2026-12-24");
  });
  it("finds bridges and counts working days", () => {
    const h = [
      { date: "2026-12-25", name: "Christmas Day" },
      { date: "2027-01-01", name: "New Year" },
    ];
    const b = findBridges(h, [], T);
    expect(b.some((x) => x.off >= 9)).toBe(true);
    expect(b.every((x) => workDays(x.from, x.to, h) === x.spend)).toBe(true);
    expect(workDays("2026-12-24", "2026-12-28", h)).toBe(2);
  });
});
describe("time", () => {
  it("handles edges", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(isoWeek("2027-01-01")).toBe(53);
    expect(startOfWeek("2026-12-23", 1)).toBe("2026-12-21");
    expect(monthGrid("2026-12-01", 1)[0]).toBe("2026-11-30");
    expect(fmtRange(690, 780)).toBe("11:30 am–1 pm");
    expect(fmtRange(540, 600)).toBe("9–10 am");
  });
});
describe("series", () => {
  let n = 0;
  const uid = () => "u" + n++;
  const base: Draft = { title: "Standup", date: "2026-12-23", start: 540, end: 555, cat: "meeting" };
  it("finds the days of a rule", () => {
    expect(occurrences("2026-12-23", { every: "week", n: 1, days: [1, 3], months: 1 }).slice(0, 4)).toEqual([
      "2026-12-23",
      "2026-12-28",
      "2026-12-30",
      "2027-01-04",
    ]);
    expect(occurrences("2026-12-23", { every: "week", n: 2, months: 1 })).toEqual(["2026-12-23", "2027-01-06", "2027-01-20"]);
    expect(occurrences("2027-01-31", { every: "month", n: 1, months: 3 })).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
    expect(occurrences("2026-12-23", { every: "day", n: 1, months: 1 })).toHaveLength(31);
  });
  it("edits one, later or all", () => {
    const made = saveEvent([], null, { ...base, repeat: { every: "week", n: 1, days: [3], months: 1 } }, "one", uid).events;
    expect(made).toHaveLength(5);
    const second = made[1],
      d: Draft = { ...second, title: "Sync", start: 600, end: 615 };
    const titles = (e: Ev[]) => e.map((x) => x.title);
    expect(titles(saveEvent(made, second.id, d, "one", uid).events)).toEqual(["Standup", "Sync", "Standup", "Standup", "Standup"]);
    expect(titles(saveEvent(made, second.id, d, "later", uid).events)).toEqual(["Standup", "Sync", "Sync", "Sync", "Sync"]);
    const all = saveEvent(made, second.id, { ...d, date: addDays(second.date, 1) }, "all", uid).events;
    expect(all.map((e) => e.date)[0]).toBe("2026-12-24");
    expect(all[0].repeat?.days).toEqual([4]);
    expect(removeEvent(made, second.id, "later")).toHaveLength(1);
  });
  it("replaces the rest when the rule changes, and stops when it is removed", () => {
    const made = saveEvent([], null, { ...base, repeat: { every: "week", n: 1, months: 1 } }, "one", uid).events;
    const ended = saveEvent(made, made[2].id, { ...made[2], repeat: undefined }, "later", uid).events;
    expect(ended).toHaveLength(3);
    expect(ended[2].series).toBeUndefined();
  });
  it("names rules", () => {
    expect(repeatText({ every: "week", n: 1, days: [1, 2, 3, 4, 5], months: 3 })).toBe("Every weekday");
    expect(repeatText({ every: "week", n: 2, days: [2], months: 3 })).toBe("Every 2 weeks on Tue");
  });
});
describe("travel, free and all-day", () => {
  it("counts travel, and skips what does not take time", () => {
    expect(findGap([{ ...ev("a", 600, 660), travel: 30 }], 60, T)).toEqual({ date: T, start: 660, end: 720 });
    expect(
      findGap(
        [
          { ...ev("a", 0, 1440), allDay: true },
          { ...ev("b", 540, 600), free: true },
        ],
        60,
        T,
      )?.start,
    ).toBe(540);
  });
});
describe("export", () => {
  it("writes valid calendar text", () => {
    const t = toIcs([
      { ...ev("a", 1380, 1440), title: "Late, late; show", note: "x".repeat(200), remind: 10 },
      { ...ev("b", 0, 1440), allDay: true, until: "2026-12-25" },
    ]);
    expect(t).toContain("SUMMARY:Late\\, late\\; show");
    expect(t).toContain("DTEND:20261224T000000");
    expect(t).toContain("DTEND;VALUE=DATE:20261226");
    expect(t).toContain("TRIGGER:-PT10M");
    expect(t.split("\r\n").every((l) => l.length <= 75)).toBe(true);
  });
});
describe("typing", () => {
  it("reads clocks", () => {
    expect(["9", "930", "2", "2pm", "14:05", "12am", "25", "x"].map(readClock)).toEqual([540, 570, 840, 840, 845, 0, null, null]);
  });
  it("reads repeats and all day", () => {
    expect(parse("Yoga every tue 7am", T)).toMatchObject({
      title: "Yoga",
      date: "2026-12-29",
      start: 420,
      repeat: { every: "week", days: [2] },
    });
    expect(parse("Standup every weekday at 9:15", T)).toMatchObject({ title: "Standup", date: T, start: 555 });
    expect(parse("Birthday all day jan 4", T)).toMatchObject({ title: "Birthday", allDay: true, date: "2027-01-04" });
  });
});
