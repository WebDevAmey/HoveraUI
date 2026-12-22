"use client";

import { useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from "react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./meridian.module.css";

export type MeridianCity = {
  id: string;
  name: string;
  /** IANA zone, such as "Europe/Lisbon". Daylight saving is worked out for the date. */
  timeZone: string;
};

export type MeridianProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  /** The first city is home: the line reads in its day. */
  cities: MeridianCity[];
  /** The day in question, as YYYY-MM-DD. */
  date: string;
  /** Starting hour in the first city, 0 to 24. */
  defaultHour?: number;
  /** Length of the meeting in minutes. */
  duration?: number;
  /** Minutes the line settles on. */
  step?: number;
  /** Working hours, used to judge a time and to find the best one. */
  workday?: [number, number];
  onChange?: (start: Date) => void;
  /** Called by the main button with the chosen start. */
  onHold?: (start: Date) => void;
};

const ease = [0.23, 1, 0.32, 1] as const;
const glide = { type: "spring", stiffness: 260, damping: 30, mass: 0.9 } as const;

/** The colour of the sky through a day: hour, then red, green and blue. */
const sky: [number, number, number, number][] = [
  [0, 25, 31, 62],
  [4.5, 42, 48, 92],
  [6, 158, 112, 138],
  [7, 244, 186, 150],
  [8.5, 214, 226, 232],
  [12, 158, 206, 240],
  [16, 188, 219, 236],
  [18, 248, 206, 142],
  [19.2, 232, 142, 122],
  [20.5, 104, 80, 128],
  [22, 38, 42, 82],
  [24, 25, 31, 62],
];

function skyAt(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  const n = sky.findIndex(([at]) => at > h);
  const a = sky[n - 1];
  const b = sky[n];
  const t = (h - a[0]) / (b[0] - a[0]);
  return `rgb(${[1, 2, 3].map((c) => Math.round(a[c] + (b[c] - a[c]) * t)).join(" ")})`;
}

/** Hours ahead of UTC on that day. */
function offsetOf(timeZone: string, date: string) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(new Date(`${date}T12:00:00Z`))
    .find((p) => p.type === "timeZoneName")?.value;
  const m = /GMT([+-])(\d+)(?::(\d+))?/.exec(name ?? "");
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) + Number(m[3] ?? 0) / 60) : 0;
}

function clock(hour: number) {
  const mins = Math.round((((hour % 24) + 24) % 24) * 60) % 1440;
  const h = Math.floor(mins / 60);
  return { time: `${h % 12 || 12}:${String(mins % 60).padStart(2, "0")}`, half: h < 12 ? "AM" : "PM" };
}

const say = (hour: number) => `${clock(hour).time} ${clock(hour).half}`;
const wrap = (hour: number) => ((hour % 24) + 24) % 24;

/** Digits that roll like an odometer. They retarget mid-roll, so fast drags stay smooth. */
function Roll({ text }: { text: string }) {
  return (
    <span className={styles.roll} aria-hidden="true">
      {[...text].map((c, i) =>
        /\d/.test(c) ? (
          <span key={text.length - i} className={styles.digit}>
            <span style={{ transform: `translateY(${-Number(c) * 10}%)` }}>
              {Array.from({ length: 10 }, (_, n) => (
                <i key={n}>{n}</i>
              ))}
            </span>
          </span>
        ) : (
          <span key={`s${text.length - i}`}>{c}</span>
        ),
      )}
    </span>
  );
}

type Mood = "work" | "early" | "late" | "asleep";

function Row({
  name,
  shift,
  hour,
  mood,
  pos,
  order,
  span,
  held,
  grabbed,
}: {
  name: string;
  shift: number;
  hour: number;
  mood: Mood;
  pos: MotionValue<number>;
  order: number;
  span: number;
  held: boolean;
  grabbed: boolean;
}) {
  // Each row follows a touch later than the one above, so the line bends like a ribbon.
  const x = useSpring(pos, { stiffness: 760 - Math.min(order, 5) * 110, damping: 44, mass: 0.7 });
  const speed = useVelocity(x);
  const scaleX = useTransform(speed, [-2.4, 0, 2.4], [1.3, 1, 1.3]);
  const scaleY = useTransform(speed, [-2.4, 0, 2.4], [0.88, 1, 0.88]);
  const left = useTransform(x, (v) => `${(v + span / 2) * 100}%`);
  // The sun climbs to noon and sets; then the moon takes the same path.
  const lift = useTransform(x, (v) => {
    const local = (v + span / 2) * 24 + shift;
    return 9 - Math.abs(Math.sin(((local - 6.5) / 12) * Math.PI)) * 18;
  });
  const night = wrap(hour + shift) < 6.5 || wrap(hour + shift) >= 18.5;
  const day = Math.floor((hour + shift) / 24);
  const now = clock(hour + shift);

  const band = useMemo(
    () => `linear-gradient(90deg, ${Array.from({ length: 49 }, (_, n) => `${skyAt(n / 2 + shift)} ${((n / 48) * 100).toFixed(2)}%`).join(", ")})`,
    [shift],
  );

  return (
    <div className={styles.row} data-mood={mood}>
      <div className={styles.label}>
        <span className={styles.city}>{name}</span>
        <AnimatePresence initial={false} mode="popLayout">
          {day !== 0 && (
            <motion.span
              key={day}
              className={styles.day}
              initial={{ opacity: 0, x: -6, filter: "blur(3px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: -4, filter: "blur(3px)", transition: { duration: 0.12 } }}
              transition={{ duration: 0.22, ease }}
            >
              {day > 0 ? "Next day" : "Day before"}
            </motion.span>
          )}
        </AnimatePresence>
        <span className={styles.time}>
          <Roll text={now.time} />
          <small>{now.half}</small>
        </span>
      </div>
      <div className={styles.band}>
        <div className={styles.sky} style={{ background: band }} data-held={held || undefined} />
        <motion.div className={styles.window} style={{ left, scaleX, scaleY }} data-grabbed={grabbed || undefined} data-held={held || undefined}>
          <motion.span className={styles.orb} style={{ y: lift }} data-night={night || undefined} data-held={held || undefined} />
          <AnimatePresence>
            {held && (
              <motion.svg
                className={styles.tick}
                viewBox="0 0 16 16"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.12 } }}
                transition={{ ...glide, delay: order * 0.06 }}
              >
                <motion.path
                  d="M4 8.4 6.8 11 12 5.4"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.28, ease, delay: 0.08 + order * 0.06 }}
                />
              </motion.svg>
            )}
          </AnimatePresence>
          {held && <span className={styles.ripple} style={{ "--i": order } as CSSProperties} />}
        </motion.div>
      </div>
    </div>
  );
}

/**
 * Find a time that suits every city. One line crosses each city's day; drag it and
 * the suns and moons rise and set under it, the clocks roll, and the line below says
 * who would be up early, late or asleep.
 */
export function Meridian({
  cities,
  date,
  defaultHour = 15,
  duration = 60,
  step = 30,
  workday = [9, 18],
  onChange,
  onHold,
  className,
  ...props
}: MeridianProps) {
  const reduce = useReducedMotion();
  const span = duration / 60 / 24;
  const last = 24 - duration / 60;
  const [from, to] = workday;
  const [hour, setHour] = useState(Math.min(last, Math.max(0, defaultHour)));
  const [grabbed, setGrabbed] = useState(false);
  const [held, setHeld] = useState(false);
  const [nudge, setNudge] = useState(0);
  const pos = useMotionValue(hour / 24);
  const ghost = useMotionValue(0);
  const ghostLeft = useTransform(ghost, (v) => `${v * 100}%`);
  const grip = useRef(0);

  const shifts = useMemo(() => {
    const home = offsetOf(cities[0].timeZone, date);
    return cities.map((c) => offsetOf(c.timeZone, date) - home);
  }, [cities, date]);

  const moodAt = (local: number): Mood => {
    const start = wrap(local);
    const end = start + duration / 60;
    if (start >= from && end <= to) return "work";
    if (start < 7 || end > 22.5) return "asleep";
    return start < from ? "early" : "late";
  };
  const cost = { work: 0, early: 1, late: 1, asleep: 6 };
  const hours = Array.from({ length: Math.floor((last * 60) / step) + 1 }, (_, n) => (n * step) / 60);
  const score = (h: number) => shifts.reduce((sum, s) => sum + cost[moodAt(h + s)], 0);
  const least = Math.min(...hours.map(score));
  const good = hours.filter((h) => score(h) === least);
  const best = good.reduce((a, b) => (Math.abs(b - hour) < Math.abs(a - hour) ? b : a), good[0]);
  const isBest = score(hour) === least;

  const moods = shifts.map((s) => moodAt(hour + s));
  const names = (m: Mood) => cities.filter((_, n) => moods[n] === m).map((c) => c.name);
  const list = (all: string[]) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`);
  const verdict = moods.every((m) => m === "work")
    ? "Working hours everywhere"
    : moods.includes("asleep")
      ? `Asleep in ${list(names("asleep"))}`
      : [names("early").length && `Early in ${list(names("early"))}`, names("late").length && `late in ${list(names("late"))}`]
          .filter(Boolean)
          .join(", ")
          .replace(/^l/, "L");
  const tone = moods.includes("asleep") ? "asleep" : moods.every((m) => m === "work") ? "work" : "edge";

  const dateFor = (h: number) => new Date(Date.parse(`${date}T00:00:00Z`) + (h - offsetOf(cities[0].timeZone, date)) * 3_600_000);

  const settle = (h: number) => Math.min(last, Math.max(0, Math.round((h * 60) / step) * (step / 60)));

  function go(h: number, how: "drag" | "glide" | "jump") {
    const next = settle(h);
    // While dragging, each notch tugs the line a little toward itself.
    if (how === "drag") pos.set((Math.min(last, Math.max(0, h)) * 0.6 + next * 0.4) / 24);
    else if (how === "jump" || reduce) pos.set(next / 24);
    else animate(pos, next / 24, glide);
    if (next !== hour) {
      setHour(next);
      onChange?.(dateFor(next));
    }
  }

  const fraction = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return (e.clientX - box.left) / box.width;
  };

  function onDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    if (held) {
      setNudge((n) => n + 1);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = fraction(e);
    const middle = hour / 24 + span / 2;
    // Grabbing the line keeps it under the finger; pressing elsewhere brings it over.
    grip.current = Math.abs(at - middle) < 0.04 ? at - hour / 24 : span / 2;
    pos.stop();
    setGrabbed(true);
    if (grip.current === span / 2) go((at - grip.current) * 24, "glide");
  }

  function onMove(e: PointerEvent<HTMLDivElement>) {
    ghost.set(Math.min(1, Math.max(0, fraction(e))));
    if (grabbed && (e.movementX !== 0 || e.pointerType !== "mouse")) go((fraction(e) - grip.current) * 24, "drag");
  }

  function onUp() {
    if (!grabbed) return;
    setGrabbed(false);
    go(hour, "glide");
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const by = step / 60;
    const next =
      e.key === "ArrowLeft" || e.key === "ArrowDown"
        ? hour - by
        : e.key === "ArrowRight" || e.key === "ArrowUp"
          ? hour + by
          : e.key === "PageDown"
            ? hour - 3
            : e.key === "PageUp"
              ? hour + 3
              : e.key === "Home"
                ? 0
                : e.key === "End"
                  ? last
                  : null;
    if (next === null) return;
    e.preventDefault();
    if (held) setNudge((n) => n + 1);
    else go(next, "jump");
  }

  function hold() {
    if (!held) onHold?.(dateFor(hour));
    setHeld((h) => !h);
  }

  const top = clock(hour);

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} data-tone={tone} {...props}>
        <div className={styles.head}>
          <div className={styles.now}>
            <Roll text={top.time} />
            <small>{top.half}</small>
          </div>
          <div className={styles.verdict} aria-live="polite">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={verdict}
                initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -8, filter: "blur(4px)", transition: { duration: 0.12 } }}
                transition={{ duration: 0.24, ease }}
              >
                {verdict}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>

        <div
          key={`rows-${nudge}`}
          className={styles.rows}
          role="slider"
          tabIndex={0}
          aria-label={`Meeting time in ${cities[0].name}`}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={hour}
          aria-valuetext={cities.map((c, n) => `${say(hour + shifts[n])} in ${c.name}`).join(", ")}
          aria-disabled={held || undefined}
          data-grabbed={grabbed || undefined}
          data-held={held || undefined}
          data-nudge={nudge > 0 || undefined}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
        >
          <div className={styles.best} aria-hidden="true">
            {good.map((h) => (
              <span key={h} style={{ left: `${(h / 24) * 100}%`, width: `${(Math.max(step, duration) / 1440) * 100}%` }} />
            ))}
          </div>
          <motion.span className={styles.ghost} style={{ left: ghostLeft }} />
          {cities.map((c, n) => (
            <Row
              key={c.id}
              name={c.name}
              shift={shifts[n]}
              hour={hour}
              mood={moods[n]}
              pos={pos}
              order={n}
              span={span}
              held={held}
              grabbed={grabbed}
            />
          ))}
        </div>

        <div className={styles.foot}>
          <button type="button" className={styles.find} onClick={() => go(best, "glide")} disabled={isBest || held}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="8" cy="8" r="2.6" />
              <path d="M8 1.8v1.4M8 12.8v1.4M1.8 8h1.4M12.8 8h1.4M3.6 3.6l1 1M11.4 11.4l1 1M12.4 3.6l-1 1M4.6 11.4l-1 1" />
            </svg>
            {isBest ? "Best time" : "Find best time"}
          </button>
          <button type="button" className={styles.hold} onClick={hold} data-held={held || undefined}>
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={held ? "held" : "hold"}
                initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -12, filter: "blur(4px)", transition: { duration: 0.14 } }}
                transition={{ duration: 0.26, ease }}
              >
                {held ? "Change time" : "Hold this time"}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
