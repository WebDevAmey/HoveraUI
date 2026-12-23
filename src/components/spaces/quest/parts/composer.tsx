import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowElbowDownLeftIcon, SlidersHorizontalIcon, SparkleIcon } from "./icons";
import { findGap } from "../lib/gaps";
import { parse } from "../lib/parse";
import { NAMES } from "../lib/seed";
import { repeatText } from "../lib/series";
import { calm, tick } from "../lib/fx";
import { dayLabel, fmtRange } from "../lib/time";
import { catName } from "../lib/types";
import { draft, save, dayOff, go, ui, useNow, useSettings, useStore } from "../store";

const TRY = [
  "Lunch with Maya fri 1pm for 45m",
  "Yoga every tue 7am",
  "Gym tomorrow 7-8am",
  "Write proposal 2h #focus",
  "Flight to Lisbon jan 14 at 9:40",
  "Catch up with Theo next tue @Studio 2",
];
/** Turn a sentence into a slot. Anything left out is filled from the next free gap. */
export function useSlot(text: string) {
  const { today, min } = useNow(),
    events = useStore((s) => s.events);
  return useMemo(() => {
    if (!text.trim()) return null;
    const p = parse(text, today, NAMES),
      dur = p.dur ?? (p.cat === "focus" ? 90 : 60);
    let date = p.date,
      start = p.start;
    const guessed = start === undefined;
    if (p.allDay) {
      date ??= today;
      start = 0;
    } else if (start === undefined) {
      const g = findGap(events, dur, date ?? today, !date || date === today ? min : 0, {
        weekends: !!date,
        blocked: date ? undefined : dayOff,
      });
      date = g?.date ?? date ?? today;
      start = g?.start ?? 540;
    } else date ??= start < min ? new Date(new Date(today + "T00:00").getTime() + 36 * 36e5).toLocaleDateString("sv") : today;
    return { ...p, date, start, end: p.allDay ? 1440 : Math.min(1440, start + dur), guessed: guessed && !p.allDay };
  }, [text, today, min, events]);
}
export function Composer() {
  const [v, setV] = useState(""),
    [i, setI] = useState(0),
    [on, setOn] = useState(false),
    [shake, setShake] = useState(0);
  const input = useRef<HTMLInputElement>(null),
    mirror = useRef<HTMLDivElement>(null);
  const s = useSlot(v),
    { today } = useNow(),
    { h24, remind } = useSettings();
  type Slot = NonNullable<typeof s>;
  const when = (x: Slot) =>
    `${dayLabel(x.date, today)}, ${x.allDay ? "all day" : fmtRange(x.start, x.end, h24)}${x.repeat ? `, ${repeatText(x.repeat).split(" on ")[0].toLowerCase()}` : ""}`;
  const extra = (x: Slot) => ({
    cat: x.cat,
    people: x.people.length ? x.people : undefined,
    place: x.place,
    allDay: x.allDay,
    repeat: x.repeat,
    remind: x.allDay ? undefined : (remind ?? undefined),
  });
  useEffect(() => {
    if (v || calm()) return;
    const t = setInterval(() => setI((n) => (n + 1) % TRY.length), 4200);
    return () => clearInterval(t);
  }, [v]);
  useEffect(() => {
    ui({ ghost: s && s.title && !s.allDay ? { id: "ghost", title: s.title, date: s.date, start: s.start, end: s.end, cat: s.cat } : null });
  }, [s]);
  useEffect(() => () => ui({ ghost: null }), []);
  const submit = () => {
    if (!v.trim()) return;
    if (!s?.title) {
      setShake((n) => n + 1);
      return;
    }
    save(null, { ...extra(s), title: s.title, date: s.date, start: s.start, end: s.end }, "one", `Added ${when(s)}`);
    tick(1200);
    setV("");
    go(s.date);
  };
  const parts: React.ReactNode[] = [];
  let at = 0;
  s?.toks.forEach((t, k) => {
    if (t.from < at) return;
    parts.push(
      v.slice(at, t.from),
      <mark key={k} className={t.type === "cat" ? `c-${s.cat}` : t.type}>
        {v.slice(t.from, t.to)}
      </mark>,
    );
    at = t.to;
  });
  parts.push(v.slice(at));
  return (
    <motion.form
      className={`composer${on ? " on" : ""}`}
      key="c"
      animate={shake ? { x: [0, -6, 5, -3, 0] } : undefined}
      transition={{ duration: 0.3 }}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onClick={() => input.current?.focus()}
    >
      <SparkleIcon weight="fill" className="composer-i" />
      <div className="composer-f">
        <div className="mirror" ref={mirror} aria-hidden>
          {parts}
        </div>
        <input
          id="composer"
          ref={input}
          value={v}
          aria-label="Add an event in your own words"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setV(e.target.value)}
          onFocus={() => setOn(true)}
          onBlur={() => setOn(false)}
          onScroll={(e) => {
            mirror.current!.scrollLeft = e.currentTarget.scrollLeft;
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setV("");
              e.currentTarget.blur();
            }
            if (e.key === "Tab" && !v && !e.shiftKey) {
              e.preventDefault();
              setV(TRY[i]);
            }
          }}
        />
        {!v && (
          <AnimatePresence mode="wait">
            <motion.span
              key={i}
              className="ph"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              {on ? "" : "Try "}
              {TRY[i]}
            </motion.span>
          </AnimatePresence>
        )}
      </div>
      {s ? (
        <div className="composer-r">
          <span className={`pill c-${s.cat}`}>{catName(s.cat)}</span>
          <span className="composer-w">
            {when(s)}
            {s.guessed && <small>next free time</small>}
          </span>
          <button
            className="icon"
            type="button"
            aria-label="More options"
            title="More options"
            onClick={(e) => {
              e.stopPropagation();
              draft(s.date, s.start, s.end, { ...extra(s), title: s.title });
              setV("");
            }}
          >
            <SlidersHorizontalIcon weight="bold" />
          </button>
          <button className="btn go" type="submit" aria-label="Add event">
            <ArrowElbowDownLeftIcon weight="bold" />
          </button>
        </div>
      ) : (
        <kbd>{on ? "Tab to try it" : "N"}</kbd>
      )}
    </motion.form>
  );
}
