import { useLayoutEffect, useRef, type ReactNode } from "react";
import { addDays, addMonths, fmt, fromKey, MO, monthGrid, startOfMonth, startOfWeek, WD, weekday, type Key } from "../lib/time";
import {
  draft,
  editEvent,
  go,
  holidayOn,
  justClosed,
  mins,
  ui,
  useAllDay,
  useByDate,
  useNow,
  useSettings,
  useStore,
  useUI,
} from "../store";
import { isLive } from "../lib/gaps";
import { beginDrag } from "./drag";

export function MonthView() {
  const { date, dir, drag, isolate } = useUI(),
    by = useByDate(),
    { today, min } = useNow(),
    { ws, h24, len } = useSettings(),
    leaves = useStore((s) => s.leaves),
    long = useAllDay(),
    openId = useUI((s) => s.open);
  let days = monthGrid(date, ws);
  if (days[35].slice(0, 7) !== date.slice(0, 7)) days = days.slice(0, 35);
  const max = innerWidth < 760 ? 2 : innerHeight > 940 ? 4 : innerHeight > 840 ? 3 : 2;
  return (
    <div className="month">
      <div className="month-wd">
        {days.slice(0, 7).map((d) => (
          <span key={d}>{WD[weekday(d)].slice(0, 3)}</span>
        ))}
      </div>
      <div
        className={`month-grid slide-${dir}`}
        key={date.slice(0, 7)}
        style={{ gridTemplateRows: `repeat(${days.length / 7}, minmax(0, 1fr))` }}
      >
        {days.map((d) => {
          const es = by.get(d) ?? [],
            h = holidayOn(d),
            l = leaves.find((x) => isLive(x) && d >= x.from && d <= x.to),
            all = long.get(d) ?? [],
            n = Math.max(1, max - (h || l ? 1 : 0) - Math.min(all.length, 1)),
            rest = es.length - n + Math.max(0, all.length - 1);
          return (
            <div
              key={d}
              data-drop-date={d}
              className={`cell${d.slice(0, 7) !== date.slice(0, 7) ? " out" : ""}${d === today ? " today" : ""}${weekday(d) % 6 === 0 ? " wknd" : ""}${drag?.target?.type === "date" && drag.target.date === d ? " over" : ""}`}
              onContextMenu={(e) => {
                if (e.target !== e.currentTarget) return;
                e.preventDefault();
                ui({ menu: { x: e.clientX, y: e.clientY, date: d }, open: null });
              }}
              onClick={(e) => {
                if (e.target === e.currentTarget && !justClosed()) draft(d, 540, 540 + len);
              }}
            >
              <button
                className="cell-n"
                onClick={() => {
                  go(d);
                  ui({ view: "day" });
                }}
                aria-label={`Open ${fromKey(d).getDate()} ${MO[fromKey(d).getMonth()]}`}
              >
                {fromKey(d).getDate()}
              </button>
              {(h || l) && <div className={`allday ${h ? "hol" : l!.status}`}>{h?.name ?? l!.title}</div>}
              {all.slice(0, 1).map((e) => (
                <button
                  key={e.id}
                  data-ev={e.id}
                  className={`allday ev-day c-${e.cat}${e.free ? " open" : ""}${openId === e.id ? " on" : ""}`}
                  onClick={() => ui({ open: e.id })}
                >
                  {e.title}
                </button>
              ))}
              {es.slice(0, n).map((e) => (
                <button
                  key={e.id}
                  data-ev={e.id}
                  className={`chip c-${e.cat}${d < today || (d === today && e.end <= min) ? " past" : ""}${drag?.id === e.id ? " lifted" : ""}${isolate && isolate !== e.cat ? " dim" : ""}${e.done ? " done" : ""}${openId === e.id ? " on" : ""}`}
                  onDoubleClick={() => editEvent(e.id)}
                  onContextMenu={(p) => {
                    p.preventDefault();
                    ui({ menu: { x: p.clientX, y: p.clientY, id: e.id }, open: null });
                  }}
                  onPointerDown={(p) =>
                    beginDrag(p, { kind: "event", id: e.id, title: e.title, cat: e.cat, dur: e.end - e.start, start: e.start }, () =>
                      ui({ open: e.id }),
                    )
                  }
                  onClick={(p) => {
                    if (p.detail === 0 || (p.nativeEvent as PointerEvent).pointerType === "touch") ui({ open: e.id });
                  }}
                >
                  <b>{e.title || "New event"}</b>
                  <span>{fmt(e.start, h24)}</span>
                </button>
              ))}
              {rest > 0 && (
                <button
                  className="more"
                  onClick={() => {
                    go(d);
                    ui({ view: "day" });
                  }}
                >
                  {rest} more
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Twelve small months. Used for the year view and the time off planner. */
export function Months({ from, day, onHead }: { from: Key; day: (d: Key) => ReactNode; onHead?: (d: Key) => void }) {
  const { ws } = useSettings();
  return (
    <div className="months">
      {Array.from({ length: 12 }, (_, i) => addMonths(startOfMonth(from), i)).map((m) => {
        const first = startOfWeek(m, ws),
          n = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(),
          pad = (weekday(m) - ws + 7) % 7;
        const name = (
          <>
            {MO[+m.slice(5, 7) - 1]}
            {m.slice(5, 7) === "01" && <small>{m.slice(0, 4)}</small>}
          </>
        );
        return (
          <section key={m} className="mini12">
            {onHead ? (
              <button className="m-name" onClick={() => onHead(m)}>
                {name}
              </button>
            ) : (
              <h3 className="m-name">{name}</h3>
            )}
            <div className="m-days">
              {Array.from({ length: 7 }, (_, k) => (
                <span key={k} className="m-wd">
                  {WD[weekday(addDays(first, k))][0]}
                </span>
              ))}
              {Array.from({ length: pad }, (_, k) => (
                <span key={"p" + k} />
              ))}
              {Array.from({ length: n }, (_, k) => day(addDays(m, k)))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
export function YearView() {
  const { date } = useUI(),
    by = useByDate(),
    { today } = useNow();
  const box = useRef<HTMLDivElement>(null),
    y = date.slice(0, 4);
  useLayoutEffect(() => {
    // open on the current month, not always January
    const el = box.current!,
      m = y === today.slice(0, 4) ? el.querySelectorAll<HTMLElement>(".mini12")[+today.slice(5, 7) - 1] : null;
    el.scrollTop = m ? m.offsetTop - el.offsetTop - 20 : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- scrolls when the year changes
  }, [y]);
  return (
    <div className="scroll pad" ref={box}>
      <Months
        from={date.slice(0, 5) + "01-01"}
        onHead={(m) => {
          go(m);
          ui({ view: "month" });
        }}
        day={(d) => {
          const h = mins(by.get(d)) / 60,
            lv = h === 0 ? 0 : h < 2 ? 1 : h < 4 ? 2 : h < 6 ? 3 : 4;
          return (
            <button
              key={d}
              data-drop-date={d}
              className={`heat h${lv}${d === today ? " today" : ""}`}
              title={h ? `${h % 1 ? h.toFixed(1) : h}h booked` : "Free"}
              onClick={() => {
                go(d);
                ui({ view: "day" });
              }}
            >
              {fromKey(d).getDate()}
            </button>
          );
        }}
      />
      <div className="heat-key">
        Free{" "}
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} className={`heat h${n}`} />
        ))}{" "}
        Full
      </div>
    </div>
  );
}
