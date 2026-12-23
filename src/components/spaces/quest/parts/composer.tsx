import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowElbowDownLeftIcon, SparkleIcon } from "./icons";
import { findGap } from "../lib/gaps";
import { parse } from "../lib/parse";
import { NAMES } from "../lib/seed";
import { calm, tick } from "../lib/fx";
import { dayLabel, fmtRange } from "../lib/time";
import { catName } from "../lib/types";
import { add, dayOff, go, ui, useNow, useSettings, useStore } from "../store";

const TRY = [
  "Lunch with Maya fri 1pm for 45m",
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
    if (start === undefined) {
      const g = findGap(events, dur, date ?? today, !date || date === today ? min : 0, {
        weekends: !!date,
        blocked: date ? undefined : dayOff,
      });
      date = g?.date ?? date ?? today;
      start = g?.start ?? 540;
    } else date ??= start < min ? new Date(new Date(today + "T00:00").getTime() + 36 * 36e5).toLocaleDateString("sv") : today;
    return { ...p, date, start, end: Math.min(1440, start + dur), guessed };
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
    { h24 } = useSettings();
  useEffect(() => {
    if (v || calm()) return;
    const t = setInterval(() => setI((n) => (n + 1) % TRY.length), 4200);
    return () => clearInterval(t);
  }, [v]);
  useEffect(() => {
    ui({ ghost: s && s.title ? { id: "ghost", title: s.title, date: s.date, start: s.start, end: s.end, cat: s.cat } : null });
  }, [s]);
  useEffect(() => () => ui({ ghost: null }), []);
  const submit = () => {
    if (!v.trim()) return;
    if (!s?.title) {
      setShake((n) => n + 1);
      return;
    }
    add(
      {
        title: s.title,
        date: s.date,
        start: s.start,
        end: s.end,
        cat: s.cat,
        people: s.people.length ? s.people : undefined,
        place: s.place,
      },
      `Added ${dayLabel(s.date, today)}, ${fmtRange(s.start, s.end, h24)}`,
    );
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
            {dayLabel(s.date, today)}, {fmtRange(s.start, s.end, h24)}
            {s.guessed && <small>next free time</small>}
          </span>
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
