import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPE } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckIcon, LinkIcon, MapPinIcon, RepeatIcon } from "./icons";
import { burst, tick } from "../lib/fx";
import { isLive } from "../lib/gaps";
import { layoutDay, type Placed } from "../lib/layout";
import { addDays, clamp, fmt, fmtDur, fmtRange, fromKey, snap, WD, weekday, type Key } from "../lib/time";
import type { Cat, Ev } from "../lib/types";
import {
  draft,
  go,
  holidayOn,
  justClosed,
  patch,
  remove,
  ui,
  useByDate,
  useNow,
  useSettings,
  useStore,
  useUI,
  copy,
  editEvent,
  useAllDay,
} from "../store";
import { Avatars } from "./bits";
import { beginDrag } from "./drag";

type Sel = { mode: "create" | "top" | "bottom"; id?: string; date: Key; start: number; end: number };
const pos = (s: number, e: number): CSSProperties => ({
  top: `calc(var(--hh) * ${s / 60})`,
  height: `calc(var(--hh) * ${(e - s) / 60} - 2px)`,
});

function Block({
  p,
  past,
  hourH,
  onResize,
}: {
  p: Placed;
  past: boolean;
  hourH: number;
  onResize: (e: RPE, ev: Ev, m: "top" | "bottom") => void;
}) {
  const { ev } = p,
    h24 = useSettings().h24,
    link = /^https?:/.test(ev.place ?? "");
  const hot = useUI((s) => s.hover === ev.id),
    on = useUI((s) => s.open === ev.id || s.menu?.id === ev.id),
    lifted = useUI((s) => s.drag?.id === ev.id);
  const dim = useUI((s) => !!s.isolate && s.isolate !== ev.cat);
  const px = ((ev.end - ev.start) / 60) * hourH,
    size = px < 34 ? "xs" : px < 56 ? "s" : "m";
  const open = () => ui({ open: ev.id });
  const nudge = (d: number, m: number) => {
    if (ev.start + m >= 0 && ev.end + m <= 1440) patch(ev.id, { date: addDays(ev.date, d), start: ev.start + m, end: ev.end + m });
  };
  return (
    <div
      data-ev={ev.id}
      className={`ev c-${ev.cat} ${size}${past ? " past" : ""}${hot ? " hot" : ""}${on ? " on" : ""}${lifted ? " lifted" : ""}${dim ? " dim" : ""}${ev.done ? " done" : ""}${ev.tentative ? " tent" : ""}${ev.free ? " open" : ""}`}
      style={{ ...pos(ev.start, ev.end), left: `${(p.col / p.cols) * 100}%`, width: `calc(${(p.span / p.cols) * 100}% - 4px)` }}
      onPointerEnter={() => !useUI.getState().drag && ui({ hover: ev.id })}
      onPointerLeave={() => ui({ hover: null })}
      onDoubleClick={() => editEvent(ev.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        ui({ menu: { x: e.clientX, y: e.clientY, id: ev.id }, open: null });
      }}
    >
      {!!ev.travel && (
        <i
          className="ev-trip"
          style={{ height: `calc(var(--hh) * ${Math.min(ev.travel, ev.start) / 60})` }}
          title={`${fmtDur(ev.travel)} travel`}
        />
      )}
      <button
        className="ev-main"
        aria-label={`${ev.title || "New event"}, ${WD[weekday(ev.date)]} ${fmtRange(ev.start, ev.end, h24)}`}
        onPointerDown={(e) =>
          beginDrag(e, { kind: "event", id: ev.id, title: ev.title, cat: ev.cat, dur: ev.end - ev.start, start: ev.start }, open)
        }
        onClick={(e) => {
          if (e.detail === 0 || (e.nativeEvent as PointerEvent).pointerType === "touch") open();
        }}
        onKeyDown={(e) => {
          const k = e.key;
          if (k === "Backspace" || k === "Delete") remove(ev.id);
          else if (k === "c" && (e.metaKey || e.ctrlKey)) copy(ev.id);
          else if (e.altKey && k.startsWith("Arrow")) {
            e.preventDefault();
            e.stopPropagation();
            if (k === "ArrowUp") nudge(0, -15);
            else if (k === "ArrowDown") nudge(0, 15);
            else nudge(k === "ArrowLeft" ? -1 : 1, 0);
          }
        }}
      >
        <b>{ev.title || "New event"}</b>
        <span className="ev-time">
          {ev.repeat && <RepeatIcon weight="bold" />}
          {size === "xs" ? fmt(ev.start, h24) : fmtRange(ev.start, ev.end, h24)}
        </span>
        {px > 84 && ev.place && (
          <span className="ev-place">
            {link ? <LinkIcon weight="bold" /> : <MapPinIcon weight="fill" />}
            {ev.place.replace(/^https?:\/\//, "")}
          </span>
        )}
        {px > 72 && !ev.place && ev.note && <span className="ev-place">{ev.note}</span>}
        {px > 104 && ev.people && <Avatars names={ev.people} max={3} />}
      </button>
      <button
        className="ev-check"
        tabIndex={-1}
        aria-label={ev.done ? "Mark as not done" : "Mark as done"}
        aria-pressed={!!ev.done}
        onClick={(e) => {
          if (!ev.done) {
            burst(e.currentTarget);
            tick(1800);
          }
          patch(ev.id, { done: !ev.done });
        }}
      >
        <CheckIcon weight="bold" />
      </button>
      <i className="rs top" onPointerDown={(e) => onResize(e, ev, "top")} />
      <i className="rs bottom" onPointerDown={(e) => onResize(e, ev, "bottom")} />
    </div>
  );
}

export function TimeGrid({ days }: { days: Key[] }) {
  const by = useByDate(),
    { today, min } = useNow(),
    { h24, hourH, opens, len } = useSettings();
  const { date, dir, drag, ghost } = useUI();
  const leaves = useStore((s) => s.leaves),
    long = useAllDay(),
    openId = useUI((s) => s.open);
  const [sel, setSel] = useState<Sel | null>(null);
  const scroll = useRef<HTMLDivElement>(null),
    hint = useRef<HTMLDivElement>(null),
    body = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    scroll.current!.scrollTop = hourH * opens - 10;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opens on the working day, once
  }, []); // open on the working day
  // Pinch or ctrl+scroll stretches the hours around the pointer.
  useEffect(() => {
    const el = scroll.current!;
    const f = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const { settings, set } = useStore.getState(),
        next = clamp(settings.hourH * Math.exp(-e.deltaY / 180), 40, 150);
      const y = e.clientY - body.current!.getBoundingClientRect().top;
      set({ hourH: next });
      requestAnimationFrame(() => {
        el.scrollTop += y * (next / settings.hourH - 1);
      });
    };
    el.addEventListener("wheel", f, { passive: false });
    return () => el.removeEventListener("wheel", f);
  }, []);

  const at = (y: number) => {
    const r = body.current!.getBoundingClientRect();
    return ((y - r.top) / r.height) * 1440;
  };
  const track = (first: Sel, y0: number, onDone: (s: Sel) => void) => {
    let cur = first,
      moved = false;
    const anchor = first.mode === "top" ? first.end : first.start;
    const mv = (m: PointerEvent) => {
      if (!moved && Math.abs(m.clientY - y0) < 4) return;
      moved = true;
      const t = clamp(snap(at(m.clientY)), 0, 1440);
      let a = Math.min(anchor, t),
        b = Math.max(anchor, t);
      if (b - a < 15) {
        if (t < anchor) a = b - 15;
        else b = a + 15;
      }
      if (a !== cur.start || b !== cur.end) {
        cur = { ...cur, start: a, end: b };
        setSel(cur);
        tick();
      }
    };
    const end = (ok: boolean) => {
      removeEventListener("pointermove", mv);
      removeEventListener("pointerup", up);
      removeEventListener("keydown", key, true);
      document.body.classList.remove("sizing");
      if (ok) onDone(cur);
      setSel(null);
    };
    const up = () => end(true),
      key = (k: KeyboardEvent) => {
        if (k.key === "Escape") {
          k.stopPropagation();
          end(false);
        }
      };
    document.body.classList.add("sizing");
    setSel(first);
    if (hint.current) hint.current.style.opacity = "0";
    addEventListener("pointermove", mv);
    addEventListener("pointerup", up);
    addEventListener("keydown", key, true);
  };
  const resize = (e: RPE, ev: Ev, mode: "top" | "bottom") => {
    if (e.button) return;
    e.stopPropagation();
    e.preventDefault();
    track({ mode, id: ev.id, date: ev.date, start: ev.start, end: ev.end }, e.clientY, (s) => {
      if (s.start !== ev.start || s.end !== ev.end)
        patch(ev.id, { start: s.start, end: s.end }, `Now ${fmtDur(s.end - s.start)}, ${fmtRange(s.start, s.end, h24)}`);
    });
  };
  const create = (e: RPE, d: Key) => {
    if (e.target !== e.currentTarget || e.button || e.pointerType === "touch") return;
    if (useUI.getState().open) return; // the first click outside only closes the open card
    const s = clamp(Math.floor(at(e.clientY) / 15) * 15, 0, 1380);
    track({ mode: "create", date: d, start: s, end: Math.min(1440, s + len) }, e.clientY, (x) => draft(x.date, x.start, x.end));
  };
  const showHint = (e: RPE, i: number) => {
    const el = hint.current!,
      on = e.target === e.currentTarget && !sel && !drag && e.pointerType !== "touch";
    el.style.opacity = on ? "1" : "0";
    if (!on) return;
    const t = Math.floor(at(e.clientY) / 15) * 15;
    el.style.transform = `translate(${i * 100}%, ${(t / 60) * hourH}px)`;
    el.firstChild!.textContent = fmt(t, h24);
  };

  // All-day spans clipped to the visible days
  const spans = useMemo(() => {
    const out: { id: string; a: number; b: number; title: string; kind: string; ev?: Ev }[] = [];
    days.forEach((d, i) => {
      const h = holidayOn(d);
      if (h) out.push({ id: d, a: i, b: i, title: h.name, kind: "hol" });
    });
    for (const l of leaves.filter(isLive)) {
      const a = days.findIndex((d) => d >= l.from && d <= l.to);
      if (a < 0) continue;
      let b = a;
      while (b + 1 < days.length && days[b + 1] <= l.to) b++;
      out.push({ id: l.id, a, b, title: l.title, kind: l.status });
    }
    for (const e of new Set(days.flatMap((d) => long.get(d) ?? []))) {
      const a = days.findIndex((d) => d >= e.date && d <= (e.until ?? e.date)),
        b = days.findLastIndex((d) => d <= (e.until ?? e.date));
      out.push({ id: e.id, a, b, title: e.title, kind: `c-${e.cat}`, ev: e });
    }
    return out;
  }, [days, leaves, long]);

  const cols = { "--n": days.length, "--hh": `${hourH}px` } as CSSProperties;
  const ghostAt = (d: Key): { start: number; end: number; cat: Cat; title: string; real?: boolean } | null => {
    if (drag?.target?.type === "grid" && drag.target.date === d)
      return { start: drag.target.start, end: drag.target.start + drag.dur, cat: drag.cat, title: "", real: true };
    if (ghost?.date === d) return ghost;
    return null;
  };
  return (
    <div className="grid-scroll" ref={scroll} style={cols}>
      <div className="grid-head">
        <div className="gut" />
        <div
          className={`heads slide-${dir}`}
          key={days[0]}
          title="Click below a day to add an all-day event"
          onClick={(e) => {
            if (e.target !== e.currentTarget || justClosed()) return;
            const r = e.currentTarget.getBoundingClientRect();
            draft(days[clamp(Math.floor(((e.clientX - r.left) / (r.width - 12)) * days.length), 0, days.length - 1)], 0, 1440, {
              allDay: true,
            });
          }}
        >
          {days.map((d) => (
            <button
              key={d}
              className={`dayhead${d === today ? " today" : ""}${d < today ? " gone" : ""}${d === date ? " sel" : ""}`}
              onClick={() => {
                go(d);
                ui({ view: "day" });
              }}
              aria-label={`Open ${WD[weekday(d)]} ${fromKey(d).getDate()}`}
            >
              <span>{WD[weekday(d)].slice(0, days.length > 1 ? 3 : 9)}</span>
              <b>{fromKey(d).getDate()}</b>
            </button>
          ))}
          {spans.map((s) =>
            s.ev ? (
              <button
                key={s.id}
                data-ev={s.id}
                className={`allday ev-day ${s.kind}${s.ev.free ? " open" : ""}${openId === s.id ? " on" : ""}${s.ev.date < days[s.a] ? " cut-a" : ""}${(s.ev.until ?? s.ev.date) > days[s.b] ? " cut-b" : ""}`}
                style={{ gridColumn: `${s.a + 1} / ${s.b + 2}` }}
                onClick={() => ui({ open: s.id })}
                onContextMenu={(e) => {
                  e.preventDefault();
                  ui({ menu: { x: e.clientX, y: e.clientY, id: s.id }, open: null });
                }}
              >
                {s.title}
              </button>
            ) : (
              <div key={s.id} className={`allday ${s.kind}`} style={{ gridColumn: `${s.a + 1} / ${s.b + 2}` }} title={s.title}>
                {s.title}
                {s.kind === "pending" && <em>pending</em>}
              </div>
            ),
          )}
        </div>
      </div>
      <div className="grid-body" ref={body}>
        <div className="gut" aria-hidden>
          {Array.from({ length: 23 }, (_, i) => (
            <span
              key={i}
              className={days.includes(today) && Math.abs(min - (i + 1) * 60) < 16 ? "hid" : ""}
              style={{ top: `calc(var(--hh) * ${i + 1})` }}
            >
              {h24 ? `${String(i + 1).padStart(2, "0")}:00` : fmt((i + 1) * 60)}
            </span>
          ))}
          {days.includes(today) && (
            <span className="nowpill" style={{ top: `calc(var(--hh) * ${min / 60})` }}>
              {fmt(min, h24).replace(/ [ap]m/, "")}
            </span>
          )}
        </div>
        <div
          className={`cols slide-${dir}`}
          key={days[0]}
          onPointerLeave={() => {
            hint.current!.style.opacity = "0";
          }}
        >
          <div className="hint" ref={hint} aria-hidden>
            <span />
          </div>
          {days.map((d, i) => {
            const list = (by.get(d) ?? []).map((e) => (sel?.id === e.id ? { ...e, start: sel.start, end: sel.end } : e)),
              g = ghostAt(d);
            return (
              <div
                key={d}
                data-col={d}
                className={`col${d === today ? " today" : ""}${weekday(d) % 6 === 0 ? " wknd" : ""}`}
                onPointerDown={(e) => create(e, d)}
                onPointerMove={(e) => showHint(e, i)}
                onContextMenu={(e) => {
                  if (e.target !== e.currentTarget) return;
                  e.preventDefault();
                  ui({
                    menu: { x: e.clientX, y: e.clientY, date: d, start: clamp(Math.floor(at(e.clientY) / 30) * 30, 0, 1380) },
                    open: null,
                  });
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget && (e.nativeEvent as PointerEvent).pointerType === "touch" && !justClosed()) {
                    const s = clamp(Math.floor(at(e.clientY) / 30) * 30, 0, 1380);
                    draft(d, s, Math.min(1440, s + len));
                  }
                }}
              >
                {layoutDay(list).map((p) => (
                  <Block key={p.ev.id} p={p} hourH={hourH} past={d < today || (d === today && p.ev.end <= min)} onResize={resize} />
                ))}
                {sel?.mode === "create" && sel.date === d && (
                  <div className="ev draft c-focus" style={{ ...pos(sel.start, sel.end), left: 0, width: "calc(100% - 4px)" }}>
                    <div className="ev-main">
                      <b>{fmtDur(sel.end - sel.start)}</b>
                      <span className="ev-time">{fmtRange(sel.start, sel.end, h24)}</span>
                    </div>
                  </div>
                )}
                <AnimatePresence>
                  {g && (
                    <motion.div
                      data-ghost={g.real || undefined}
                      key={g.real ? "drag" : "type"}
                      className={`slot c-${g.cat}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, transition: { duration: 0.1 } }}
                      transition={{ duration: 0.12 }}
                      style={pos(g.start, g.end)}
                    >
                      {g.title}
                    </motion.div>
                  )}
                </AnimatePresence>
                {d === today && <div className="now" style={{ top: `calc(var(--hh) * ${min / 60})` }} />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
