import { describe, expect, it } from "vitest";
import { parse } from "./lib/parse";
import { layoutDay } from "./lib/layout";
import { findBridges, findGap, workDays } from "./lib/gaps";
import { addMonths, fmtRange, isoWeek, monthGrid, startOfWeek } from "./lib/time";
import type { Ev } from "./lib/types";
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
