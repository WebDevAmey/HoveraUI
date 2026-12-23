import { addDays, addMonths, toKey, weekday, type Key } from "./time";
import type { Cat, Repeat } from "./types";
export type Tok = { from: number; to: number; type: "date" | "time" | "dur" | "who" | "place" | "cat" };
export type Parsed = {
  title: string;
  date?: Key;
  start?: number;
  dur?: number;
  cat: Cat;
  people: string[];
  place?: string;
  allDay?: boolean;
  repeat?: Repeat;
  toks: Tok[];
};

const GUESS: [Cat, RegExp][] = [
  ["travel", /\b(flight|fly|train|drive|commute|airport|trip|taxi)\b/i],
  ["health", /\b(gym|run|yoga|swim|walk|doctor|dentist|therapy|workout|pilates|climb|ride)\b/i],
  ["learning", /\b(read|reading|course|class|lesson|study|learn|workshop|book club|practice)\b/i],
  ["focus", /\b(focus|write|writing|deep work|build|draft|design|code|prep|plan)\b/i],
  ["personal", /\b(lunch|dinner|breakfast|brunch|drinks|birthday|family|date night|groceries|haircut|movie|party|pick ?up)\b/i],
  ["meeting", /\b(meet|meeting|call|sync|standup|review|1:1|interview|demo|retro|kickoff|catch ?up|coffee)\b/i],
];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MON = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";
const clock = (h: string, m?: string, ap?: string) => {
  let H = +h;
  if (ap) H = (H % 12) + (/p/i.test(ap) ? 12 : 0);
  else if (!m && H < 8) H += 12;
  return H * 60 + (m ? +m : 0);
};
/** Reads "Lunch with Maya fri 1pm for 45m @Dishoom #personal". */
export function parse(text: string, today: Key, names: string[] = []): Parsed {
  const toks: Tok[] = [];
  let rest = text;
  const r: Parsed = { title: "", cat: "meeting", people: [], toks };
  /** Take the first match, record it, and blank it out so later rules can't reuse it. */
  const take = (re: RegExp, type: Tok["type"], fn: (m: RegExpExecArray) => boolean | void, keep = false) => {
    const m = re.exec(rest);
    if (!m || fn(m) === false) return;
    toks.push({ from: m.index, to: m.index + m[0].length, type });
    if (!keep) rest = rest.slice(0, m.index) + "\0".repeat(m[0].length) + rest.slice(m.index + m[0].length);
  };
  let cat: Cat | undefined;
  take(/#(health|focus|meetings?|personal|learning|travel)\b/i, "cat", (m) => {
    cat = m[1].toLowerCase().replace("meetings", "meeting") as Cat;
  });
  take(
    /@\s?([^\s\0#@][^\0#@]*?)(?=\s+(?:for|on|at|from|with|today|tomorrow|next|in|mon|tue|wed|thu|fri|sat|sun|\d)|\s*$|\0|#)/i,
    "place",
    (m) => {
      r.place = m[1].trim();
    },
  );

  take(/\ball[- ]day\b/i, "time", () => {
    r.allDay = true;
  });
  take(
    /\b(?:every (other )?(day|weekday|week|month|sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs?|rsday)?|fri(?:day)?|sat(?:urday)?)s?|(daily|weekly|monthly))\b/i,
    "date",
    (m) => {
      const w = (m[2] ?? { daily: "day", weekly: "week", monthly: "month" }[m[3].toLowerCase()]!).toLowerCase(),
        n = m[1] ? 2 : 1,
        i = DAYS.indexOf(w.slice(0, 3));
      if (w === "weekday") {
        r.repeat = { every: "week", n, days: [1, 2, 3, 4, 5], months: 3 };
        r.date = [0, 6].includes(weekday(today)) ? addDays(today, weekday(today) ? 2 : 1) : today;
      } else if (w === "day" || w === "month") r.repeat = { every: w, n, months: w === "day" ? 1 : 12 };
      else if (w === "week") r.repeat = { every: "week", n, months: 3 };
      else {
        r.date = addDays(today, (i - weekday(today) + 7) % 7);
        r.repeat = { every: "week", n, days: [i], months: 3 };
      }
    },
  );
  if (!r.date)
    take(/\b(?:on )?(today|tonight|tomorrow|tmrw)\b/i, "date", (m) => {
      r.date = /^to(day|night)$/i.test(m[1]) ? today : addDays(today, 1);
      if (/night/i.test(m[1])) r.start = 1140;
    });
  if (!r.date)
    take(/\bin (\d{1,2}|a) (day|week|month)s?\b/i, "date", (m) => {
      const n = m[1] === "a" ? 1 : +m[1];
      r.date = /month/i.test(m[2]) ? addMonths(today, n) : addDays(today, n * (/week/i.test(m[2]) ? 7 : 1));
    });
  const md = (mon: string, d: string) => {
    const y = +today.slice(0, 4),
      i = MON.split("|").indexOf(mon.slice(0, 3).toLowerCase());
    const dt = new Date(y, i, +d);
    if (dt.getMonth() !== i) return false;
    r.date = toKey(dt);
    if (r.date < today) r.date = toKey(new Date(y + 1, i, +d));
  };
  if (!r.date) take(new RegExp(`\\b(?:on )?(${MON})[a-z]* (\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)`, "i"), "date", (m) => md(m[1], m[2]));
  if (!r.date) take(new RegExp(`\\b(?:on )?(\\d{1,2})(?:st|nd|rd|th)? (${MON})[a-z]*\\b`, "i"), "date", (m) => md(m[2], m[1]));
  if (!r.date)
    take(
      /\b(?:on )?(next )?(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs?|rsday)?|fri(?:day)?|sat(?:urday)?)\b/i,
      "date",
      (m) => {
        const t = DAYS.indexOf(m[2].slice(0, 3).toLowerCase());
        const n = (t - weekday(today) + 7) % 7;
        r.date = addDays(today, n + (m[1] ? 7 : 0));
      },
    );

  take(/\b(?:from |at )?(\d{1,2})(?::([0-5]\d))? ?(am|pm)? ?(?:-|–|to|until) ?(\d{1,2})(?::([0-5]\d))? ?(am|pm)?\b/i, "time", (m) => {
    if (!m[2] && !m[3] && !m[5] && !m[6] && !/^from|^at/i.test(m[0])) return false;
    if (+m[1] > 23 || +m[4] > 24) return false;
    const e = clock(m[4], m[5], m[6]);
    let s = clock(m[1], m[2], m[3] ?? m[6]);
    if (s >= e && !m[3]) s -= 720;
    if (s < 0 || e <= s) return false;
    r.start = s;
    r.dur = e - s;
  });
  const time = (re: RegExp, fn: (m: RegExpExecArray) => number) => {
    if (r.dur === undefined)
      take(re, "time", (m) => {
        const t = fn(m);
        if (t >= 1440) return false;
        r.start = t;
      });
  };
  let got = r.dur !== undefined;
  const once = (re: RegExp, fn: (m: RegExpExecArray) => number) => {
    if (!got) {
      const n = toks.length;
      time(re, fn);
      got = toks.length > n;
    }
  };
  once(/\b(?:at )?(1[0-2]|0?[1-9])(?::([0-5]\d))? ?(am|pm)\b/i, (m) => clock(m[1], m[2], m[3]));
  once(/\b(?:at )?([01]?\d|2[0-3]):([0-5]\d)\b/i, (m) => clock(m[1], m[2]));
  once(/\bat (\d{1,2})\b(?! ?(?:m|h))/i, (m) => clock(m[1]));
  once(/\b(?:at )?(noon|midday)\b/i, () => 720);
  if (r.dur === undefined)
    take(
      /\b(?:for )?(?:(\d{1,3}(?:\.\d+)?) ?(hours?|hrs?|h|minutes?|mins?|m)(?: ?(\d{1,2}) ?m(?:in)?)?|(half an hour|an hour))\b/i,
      "dur",
      (m) => {
        const d = m[4] ? (/half/i.test(m[4]) ? 30 : 60) : Math.round(+m[1] * (/^h/i.test(m[2]) ? 60 : 1)) + (m[3] ? +m[3] : 0);
        if (d < 5 || d > 1440) return false;
        r.dur = d;
      },
    );
  for (const n of names)
    take(
      new RegExp(`\\b${n}\\b`, "i"),
      "who",
      () => {
        r.people.push(n);
      },
      true,
    );

  r.title = rest
    .replace(/\0+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+(on|at|for|from)$/i, "")
    .trim();
  r.title = r.title ? r.title[0].toUpperCase() + r.title.slice(1) : "";
  r.cat = cat ?? GUESS.find(([, re]) => re.test(rest))?.[0] ?? (r.people.length ? "meeting" : "personal");
  toks.sort((a, b) => a.from - b.from);
  return r;
}
