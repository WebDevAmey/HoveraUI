import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRightIcon,
  CopyIcon,
  MapPinIcon,
  NoteIcon,
  TimerIcon,
  TrashIcon,
  TrayArrowDownIcon,
  UsersIcon,
  WarningIcon,
  XIcon,
} from "./icons";
import { findGap } from "../lib/gaps";
import { PEOPLE } from "../lib/seed";
import { dayLabel, fmtDur, fmtRange, fromInput, toInput } from "../lib/time";
import { CATS, catName, type Ev } from "../lib/types";
import { add, card, edit, go, patch, remove, ui, uid, useNow, useSettings, useStore, useUI } from "../store";
import { HoldButton } from "./bits";

const W = 336;
function Card({ ev }: { ev: Ev }) {
  const ref = useRef<HTMLDivElement>(null),
    name = useRef<HTMLInputElement>(null),
    isNew = useUI((s) => s.isNew),
    events = useStore((s) => s.events),
    { h24 } = useSettings(),
    { today } = useNow();
  const [at, setAt] = useState<{ left: number; top: number; ox: string } | null>(null);
  const [title, setTitle] = useState(ev.title);
  const close = (drop = false) => {
    card.closed = Date.now();
    const v = useStore.getState().events.find((e) => e.id === ev.id);
    if (drop && v && !v.title) edit((d) => ({ events: d.events.filter((e) => e.id !== ev.id) }));
    else if (v && !v.title) edit((d) => ({ events: d.events.map((e) => (e.id === ev.id ? { ...e, title: "New event" } : e)) }));
    ui({ open: null, isNew: false });
  };
  const place = () => {
    const el = document.querySelector(`[data-ev="${ev.id}"]`),
      h = ref.current?.offsetHeight ?? 420;
    if (innerWidth < 760) return setAt({ left: 0, top: 0, ox: "50% 100%" });
    const r = el?.getBoundingClientRect() ?? new DOMRect(innerWidth / 2, innerHeight / 3, 0, 0);
    const right = r.right + 10 + W < innerWidth - 12,
      left = right ? r.right + 10 : Math.max(12, r.left - W - 10);
    const top = Math.min(Math.max(12, r.top - 20), innerHeight - h - 12);
    setAt({ left, top, ox: `${right ? 0 : 100}% ${Math.max(0, Math.min(h, r.top + 14 - top))}px` });
  };
  // eslint-disable-next-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps -- the card is measured, then placed
  useLayoutEffect(place, [ev.date, ev.start, ev.end]);
  useEffect(() => {
    if (isNew) name.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- first open only
  }, []);
  useEffect(() => {
    const out = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!ref.current?.contains(t) && !t.closest("[data-sonner-toaster]")) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    const t = setTimeout(() => document.addEventListener("pointerdown", out));
    document.addEventListener("keydown", key);
    addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    return () => {
      clearTimeout(t);
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", key);
      removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- listeners follow the open event
  }, [ev.id]);
  const save = () => {
    const t = title.trim();
    if (t && t !== ev.title) patch(ev.id, { title: t });
  };
  const time = (k: "start" | "end", v: string) => {
    if (!v) return;
    const m = fromInput(v),
      dur = ev.end - ev.start;
    if (k === "start") patch(ev.id, { start: m, end: Math.min(1440, m + dur) });
    else if (m > ev.start) patch(ev.id, { end: m });
  };
  const clash = events.filter((e) => e.id !== ev.id && e.date === ev.date && e.start < ev.end && e.end > ev.start);
  const gap = clash.length
    ? findGap(
        events.filter((e) => e.id !== ev.id),
        ev.end - ev.start,
        ev.date,
        ev.start,
        { weekends: true, close: Math.max(1080, ev.end) },
      )
    : null;
  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-label={ev.title || "New event"}
      className={`card c-${ev.cat}`}
      style={{ left: at?.left, top: at?.top, transformOrigin: at?.ox }}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
      transition={{ type: "spring", duration: 0.3, bounce: 0.14 }}
    >
      <header>
        <input
          className="card-title"
          ref={name}
          value={title}
          placeholder="Name this event"
          aria-label="Title"
          onChange={(e) => setTitle(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              save();
              close();
            }
          }}
        />
        <button
          className="icon on"
          aria-label="Close"
          onClick={() => {
            save();
            close();
          }}
        >
          <XIcon weight="bold" />
        </button>
      </header>
      <div className="card-body">
        <div className="swatches" role="group" aria-label="Calendar">
          {CATS.map((c) => (
            <button
              key={c.id}
              className={`swatch c-${c.id}`}
              aria-pressed={c.id === ev.cat}
              aria-label={c.name}
              title={c.name}
              onClick={() => patch(ev.id, { cat: c.id })}
            />
          ))}
          <span>{catName(ev.cat)}</span>
        </div>
        <div className="when">
          <input
            type="date"
            aria-label="Date"
            value={ev.date}
            onChange={(e) => {
              if (e.target.value) {
                patch(ev.id, { date: e.target.value });
                go(e.target.value);
                ui({ open: ev.id });
              }
            }}
          />
          <input type="time" step={300} aria-label="Starts" value={toInput(ev.start)} onChange={(e) => time("start", e.target.value)} />
          <ArrowRightIcon aria-hidden />
          <input type="time" step={300} aria-label="Ends" value={toInput(ev.end)} onChange={(e) => time("end", e.target.value)} />
          <em>{fmtDur(ev.end - ev.start)}</em>
        </div>
        {clash.length > 0 && (
          <div className="clash">
            <WarningIcon weight="fill" />
            <p>Overlaps {clash.length === 1 ? clash[0].title || "New event" : `${clash.length} events`}</p>
            {gap && (gap.start !== ev.start || gap.date !== ev.date) && (
              <button
                onClick={() => {
                  patch(ev.id, gap, `Moved to ${dayLabel(gap.date, today)}, ${fmtRange(gap.start, gap.end, h24)}`);
                  go(gap.date);
                  ui({ open: ev.id });
                }}
              >
                Move to {gap.date === ev.date ? fmtRange(gap.start, gap.end, h24) : dayLabel(gap.date, today)}
              </button>
            )}
          </div>
        )}
        <label className="line">
          <MapPinIcon />
          <input
            defaultValue={ev.place}
            placeholder="Add a place"
            aria-label="Place"
            onBlur={(e) => e.target.value !== (ev.place ?? "") && patch(ev.id, { place: e.target.value || undefined })}
          />
        </label>
        <div className="line">
          <UsersIcon />
          <div className="who">
            {PEOPLE.map((p) => {
              const on = !!ev.people?.includes(p.name);
              return (
                <button
                  key={p.id}
                  aria-pressed={on}
                  onClick={() => patch(ev.id, { people: on ? ev.people!.filter((n) => n !== p.name) : [...(ev.people ?? []), p.name] })}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>
        <label className="line top">
          <NoteIcon />
          <textarea
            rows={2}
            defaultValue={ev.note}
            placeholder="Add a note"
            aria-label="Note"
            onBlur={(e) => e.target.value !== (ev.note ?? "") && patch(ev.id, { note: e.target.value || undefined })}
          />
        </label>
      </div>
      <footer>
        <button
          className="btn"
          onClick={() => {
            save();
            ui({ focus: ev.id, open: null });
          }}
        >
          <TimerIcon weight="fill" />
          Start focus
        </button>
        <span className="grow" />
        <button
          className="icon"
          aria-label="Duplicate"
          title="Duplicate"
          onClick={() => {
            const { id, ...r } = ev;
            void id;
            add(
              {
                ...r,
                title: title || "New event",
                start: Math.min(ev.end, 1440 - (ev.end - ev.start)),
                end: Math.min(1440, ev.end * 2 - ev.start),
              },
              "Duplicated",
            );
            close();
          }}
        >
          <CopyIcon />
        </button>
        <button
          className="icon"
          aria-label="Unschedule"
          title="Move to To place"
          onClick={() => {
            ui({ open: null });
            edit(
              (d) => ({
                events: d.events.filter((e) => e.id !== ev.id),
                tasks: [{ id: uid(), title: title || "New event", dur: ev.end - ev.start, cat: ev.cat }, ...d.tasks],
              }),
              "Moved to To place",
            );
          }}
        >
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
