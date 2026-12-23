import { useMemo } from "react";
import { CheckIcon, LinkIcon, MapPinIcon, PlusIcon, RepeatIcon } from "./icons";
import { isLive, takesTime } from "../lib/gaps";
import { from } from "../lib/layout";
import { dayLabel, fmt, fmtDur, fromKey, isWeekend, longDay, MO, range } from "../lib/time";
import type { Ev } from "../lib/types";
import { draft, go, holidayOn, mins, patch, ui, useAllDay, useByDate, useNow, useSettings, useStore, useUI } from "../store";
import { Avatars } from "./bits";

type Row = { ev: Ev } | { free: [number, number] };
/** The next three weeks as a list. Open stretches of a workday are listed too, so you can fill them. */
export function Agenda() {
  const { date, open, isolate } = useUI(),
    by = useByDate(),
    long = useAllDay(),
    leaves = useStore((s) => s.leaves),
    { today, min } = useNow(),
    { h24 } = useSettings();
  const days = useMemo(
    () =>
      range(date, 21)
        .map((d) => {
          const es = by.get(d) ?? [],
            rows: Row[] = [];
          let t = d === today ? Math.max(540, Math.ceil(min / 30) * 30) : 540;
          const gap = (to: number) => {
            if (!isWeekend(d) && d >= today && to - t >= 60) rows.push({ free: [t, to] });
          };
          for (const ev of es) {
            if (takesTime(ev)) {
              gap(Math.min(from(ev), 1080));
              t = Math.max(t, ev.end);
            }
            rows.push({ ev });
          }
          if (es.length) gap(1080);
          return { d, es, rows, all: long.get(d) ?? [], hol: holidayOn(d), off: leaves.find((l) => isLive(l) && d >= l.from && d <= l.to) };
        })
        .filter((x) => x.rows.length || x.all.length || x.hol || x.off),
    [date, by, long, leaves, today, min],
  );
  return (
    <div className="scroll pad agenda" key={date}>
      {days.map(({ d, es, rows, all, hol, off }) => (
        <section key={d} className={d === today ? "today" : undefined}>
          <header>
            <button
              onClick={() => {
                go(d);
                ui({ view: "day" });
              }}
              aria-label={`Open ${longDay(d)}`}
            >
              <b>{fromKey(d).getDate()}</b>
              <span>
                {dayLabel(d, today).split(" ")[0]}
                <small>{MO[fromKey(d).getMonth()].slice(0, 3)}</small>
              </span>
            </button>
            {es.length > 0 && <em>{fmtDur(mins(es))}</em>}
          </header>
          <div>
            {(hol || off || all.length > 0) && (
              <div className="ag-all">
                {hol && <span className="allday hol">{hol.name}</span>}
                {off && <span className={`allday ${off.status}`}>{off.title}</span>}
                {all.map((e) => (
                  <button
                    key={e.id}
                    data-ev={e.id}
                    className={`allday ev-day c-${e.cat}${e.free ? " open" : ""}${open === e.id ? " on" : ""}`}
                    onClick={() => ui({ open: e.id })}
                  >
                    {e.title}
                  </button>
                ))}
              </div>
            )}
            {rows.map((r, i) =>
              "free" in r ? (
                <button key={i} className="ag-free" onClick={() => draft(d, r.free[0], Math.min(r.free[1], r.free[0] + 60))}>
                  <PlusIcon weight="bold" />
                  {fmtDur(r.free[1] - r.free[0])} open from {fmt(r.free[0], h24)}
                </button>
              ) : (
                <div
                  key={r.ev.id}
                  data-ev={r.ev.id}
                  className={`ag c-${r.ev.cat}${open === r.ev.id ? " on" : ""}${r.ev.done ? " done" : ""}${isolate && isolate !== r.ev.cat ? " dim" : ""}${r.ev.date < today || (d === today && r.ev.end <= min) ? " past" : ""}`}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    ui({ menu: { x: e.clientX, y: e.clientY, id: r.ev.id }, open: null });
                  }}
                >
                  <button
                    className="tickbox"
                    aria-label={r.ev.done ? `Mark ${r.ev.title} as not done` : `Mark ${r.ev.title} as done`}
                    aria-pressed={!!r.ev.done}
                    onClick={() => patch(r.ev.id, { done: !r.ev.done })}
                  >
                    <CheckIcon weight="bold" />
                  </button>
                  <button className="ag-m" onClick={() => ui({ open: r.ev.id })}>
                    <span className="ag-t">
                      {fmt(r.ev.start, h24)}
                      <small>{fmtDur(r.ev.end - r.ev.start)}</small>
                    </span>
                    <b>
                      {r.ev.title || "New event"}
                      {r.ev.repeat && <RepeatIcon weight="bold" />}
                    </b>
                    {r.ev.place && (
                      <span className="ag-p">
                        {/^https?:/.test(r.ev.place) ? <LinkIcon /> : <MapPinIcon />}
                        {r.ev.place.replace(/^https?:\/\//, "")}
                      </span>
                    )}
                    {r.ev.people && <Avatars names={r.ev.people} max={3} />}
                  </button>
                </div>
              ),
            )}
          </div>
        </section>
      ))}
      {!days.length && <p className="empty">Nothing in the next three weeks. Press N to add something.</p>}
    </div>
  );
}
