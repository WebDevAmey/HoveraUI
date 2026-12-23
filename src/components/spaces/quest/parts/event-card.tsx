import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BellIcon,
  CheckIcon,
  CopyIcon,
  LinkIcon,
  MapPinIcon,
  PencilSimpleIcon,
  RepeatIcon,
  TimerIcon,
  TrashIcon,
  TrayArrowDownIcon,
  UsersIcon,
  VideoCameraIcon,
  WarningIcon,
} from "./icons";
import { findGap, takesTime } from "../lib/gaps";
import { from } from "../lib/layout";
import { repeatText } from "../lib/series";
import { dayLabel, diffDays, fmtDur, fmtRange, longDay } from "../lib/time";
import type { Ev } from "../lib/types";
import { card, duplicate, editEvent, go, patch, remove, shelve, ui, useNow, useSettings, useStore, useUI } from "../store";
import { HoldButton } from "./bits";
import { REMIND } from "./editor";

const W = 320;
const href = (s = "") => (/^https?:\/\//i.test(s) ? s : /^www\./i.test(s) ? `https://${s}` : null);
/** What an event is, next to where you clicked it. Editing happens in the editor. */
function Card({ ev }: { ev: Ev }) {
  const ref = useRef<HTMLDivElement>(null),
    events = useStore((s) => s.events),
    { h24 } = useSettings(),
    { today } = useNow();
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const close = () => {
    card.closed = Date.now();
    ui({ open: null });
  };
  const place = () => {
    if (innerWidth < 760) return setAt({ left: 0, top: 0 });
    const sel = `[data-ev="${ev.id}"]`,
      el = document.activeElement?.closest(sel) ?? document.querySelector(sel),
      h = ref.current?.offsetHeight ?? 260,
      r = el?.getBoundingClientRect() ?? new DOMRect(innerWidth / 2, innerHeight / 3, 0, 0);
    const right = r.right + 8 + W < innerWidth - 12,
      left = r.left - W - 8 > 12;
    setAt({
      left: right ? r.right + 8 : left ? r.left - W - 8 : Math.max(12, Math.min(r.left, innerWidth - W - 12)),
      top: Math.max(12, Math.min(right || left ? r.top : r.bottom + 8, innerHeight - h - 12)),
    });
  };
  // eslint-disable-next-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps -- the card is measured, then placed
  useLayoutEffect(place, [ev.date, ev.start, ev.end]);
  useEffect(() => {
    const out = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!ref.current?.contains(t) && !t.closest("[data-sonner-toaster]")) close();
    };
    const key = (e: KeyboardEvent) => {
      if ((e.target as Element).matches("input,textarea") || useUI.getState().editor) return;
      if (e.key === "Escape") close();
      if (e.key === "e") {
        e.preventDefault();
        editEvent(ev.id);
      }
    };
    // Wait a beat, so the click that opened it does not close it.
    const t = setTimeout(() => {
      document.addEventListener("pointerdown", out);
      document.addEventListener("scroll", place, true);
    }, 0);
    document.addEventListener("keydown", key);
    addEventListener("resize", place);
    return () => {
      clearTimeout(t);
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", key);
      removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- listeners follow the open event
  }, [ev.id]);

  const others = events.filter((e) => e.id !== ev.id && e.date === ev.date && takesTime(e)),
    clash = takesTime(ev) ? others.filter((e) => from(e) < ev.end && e.end > from(ev)) : [],
    dur = ev.end - ev.start;
  const gap = clash.length ? findGap(others, dur, ev.date, ev.start, { days: 1, weekends: true, close: Math.max(1080, ev.end) }) : null;
  const link = href(ev.place),
    days = ev.until ? diffDays(ev.date, ev.until) + 1 : 1;
  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-label={ev.title || "New event"}
      className={`card c-${ev.cat}`}
      style={{ left: at?.left, top: at?.top }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={{ duration: 0.14 }}
    >
      <div className="card-b">
        <i className="card-dot" />
        <div>
          <h3>{ev.title || "New event"}</h3>
          <p>
            {longDay(ev.date)}
            {ev.until && ` to ${longDay(ev.until)}`}
          </p>
          <p>{ev.allDay ? (days > 1 ? `All day, ${days} days` : "All day") : `${fmtRange(ev.start, ev.end, h24)}, ${fmtDur(dur)}`}</p>
          {ev.place && (
            <p className="row-i">
              {link ? <LinkIcon /> : <MapPinIcon />}
              <span>{link ? ev.place.replace(/^https?:\/\//i, "") : ev.place}</span>
              {!!ev.travel && <em>{fmtDur(ev.travel)} away</em>}
            </p>
          )}
          {ev.people && (
            <p className="row-i">
              <UsersIcon />
              <span>{ev.people.join(", ")}</span>
            </p>
          )}
          {ev.repeat && (
            <p className="row-i">
              <RepeatIcon />
              <span>{repeatText(ev.repeat)}</span>
            </p>
          )}
          {ev.remind !== undefined && !ev.allDay && (
            <p className="row-i">
              <BellIcon />
              <span>{REMIND.find((r) => r.id === ev.remind)?.name ?? `${fmtDur(ev.remind)} before`}</span>
            </p>
          )}
          {ev.note && <p className="card-note">{ev.note}</p>}
          {ev.steps && (
            <div className="steps read">
              {ev.steps.map((s, i) => (
                <button
                  key={i}
                  aria-pressed={!!s.done}
                  onClick={() => patch(ev.id, { steps: ev.steps!.map((x, k) => (k === i ? { ...x, done: !x.done } : x)) })}
                >
                  <i className="tickbox">
                    <CheckIcon weight="bold" />
                  </i>
                  {s.text}
                </button>
              ))}
            </div>
          )}
          {clash.length > 0 && (
            <p className="row-i warn">
              <WarningIcon weight="fill" />
              <span>Overlaps {clash.length === 1 ? clash[0].title || "New event" : `${clash.length} events`}</span>
              {gap && gap.start !== ev.start && (
                <button onClick={() => patch(ev.id, gap, `Moved to ${dayLabel(gap.date, today)}, ${fmtRange(gap.start, gap.end, h24)}`)}>
                  Move to {fmtRange(gap.start, gap.end, h24)}
                </button>
              )}
            </p>
          )}
        </div>
      </div>
      <footer>
        {ev.tentative && ev.people ? (
          <>
            <button className="btn primary" onClick={() => patch(ev.id, { tentative: undefined }, `You’re going to “${ev.title}”`)}>
              Accept
            </button>
            <button className="btn" onClick={() => remove(ev.id)}>
              Decline
            </button>
          </>
        ) : link ? (
          <a className="btn primary" href={link} target="_blank" rel="noreferrer">
            <VideoCameraIcon weight="fill" />
            Join
          </a>
        ) : null}
        <button className="btn" onClick={() => editEvent(ev.id)}>
          <PencilSimpleIcon />
          Edit
        </button>
        <span className="grow" />
        {!ev.allDay && (
          <button
            className="icon"
            aria-label="Start focus"
            title="Start focus"
            onClick={() => {
              go(ev.date);
              ui({ focus: ev.id, open: null });
            }}
          >
            <TimerIcon />
          </button>
        )}
        <button className="icon" aria-label="Duplicate" title="Duplicate" onClick={() => duplicate(ev.id)}>
          <CopyIcon />
        </button>
        <button className="icon" aria-label="Unschedule" title="Move to To place" onClick={() => shelve(ev.id)}>
          <TrayArrowDownIcon />
        </button>
        <HoldButton label="Hold to delete event" onDone={() => remove(ev.id)}>
          <TrashIcon />
        </HoldButton>
      </footer>
    </motion.div>
  );
}
export function EventCard() {
  const id = useUI((s) => s.open),
    ev = useStore((s) => s.events.find((e) => e.id === id));
  return <AnimatePresence>{ev && <Card key={ev.id} ev={ev} />}</AnimatePresence>;
}
