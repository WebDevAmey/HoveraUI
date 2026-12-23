import { useEffect, useState, type CSSProperties } from "react";
import { CaretLeftIcon, CaretRightIcon, MagicWandIcon, PlayIcon, PlusIcon, StopIcon, XIcon } from "../parts/icons";
import { addDays, clamp, dayLabel, fmt, fmtDur, range, shortDay, startOfWeek, WD, weekday, type Key } from "../lib/time";
import { CATS, type Cat, type Ev, type Log } from "../lib/types";
import { edit, mins, startTimer, stopTimer, uid, useByDate, useNow, useSettings, useStore } from "../store";
import { Dot } from "../parts/bits";
import { Pick, TimeField } from "../parts/fields";

const H0 = 6,
  H1 = 22;
const place = (a: number, b: number): CSSProperties => {
  const p = (m: number) => ((clamp(m, H0 * 60, H1 * 60) - H0 * 60) / ((H1 - H0) * 60)) * 100;
  return { left: `${p(a)}%`, width: `${p(b) - p(a)}%` };
};
const total = (ls: Log[]) => ls.reduce((n, l) => n + l.end - l.start, 0);
const WORK: Cat[] = ["focus", "meeting", "learning"];
/** Minutes and seconds since the timer started. */
export function Clock({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - since) / 1000)),
    p2 = (n: number) => String(n).padStart(2, "0"),
    h = Math.floor(s / 3600);
  return (
    <>
      {h > 0 && `${h}:`}
      {h > 0 ? p2(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:{p2(s % 60)}
    </>
  );
}
export function Timesheet() {
  const { today, min } = useNow(),
    { ws, h24 } = useSettings(),
    by = useByDate(),
    logs = useStore((s) => s.logs),
    timer = useStore((s) => s.timer);
  const [day, setDay] = useState(today),
    [name, setName] = useState(""),
    [cat, setCat] = useState<Cat>("focus");
  const w0 = startOfWeek(day, ws),
    days = range(w0, 7);
  const on = (d: Key) => logs.filter((l) => l.date === d).sort((a, b) => a.start - b.start),
    plan = (d: Key) => (by.get(d) ?? []).filter((e) => WORK.includes(e.cat));
  const wk = days.flatMap(on),
    planned = mins(days.flatMap(plan)),
    list = on(day);
  /** Planned work that has finished and has nothing logged over it. */
  const missing = (d: Key): Ev[] =>
    plan(d).filter(
      (e) => (d < today || (d === today && e.end <= min)) && !e.tentative && !on(d).some((l) => l.start < e.end && l.end > e.start),
    );
  const todo = missing(day);
  const fill = () =>
    edit(
      (d) => ({
        logs: [...d.logs, ...todo.map((e) => ({ id: uid(), date: day, start: e.start, end: e.end, title: e.title, cat: e.cat }))],
      }),
      `Logged ${todo.length} from your calendar`,
    );
  const set = (id: string, p: Partial<Log>) => edit((d) => ({ logs: d.logs.map((l) => (l.id === id ? { ...l, ...p } : l)) }));
  const next = plan(today)
    .filter((e) => e.end > min)
    .slice(0, 3);
  const addRow = () => {
    const start = Math.min(list.at(-1)?.end ?? 540, 1380);
    edit((d) => ({ logs: [...d.logs, { id: uid(), date: day, start, end: start + 60, title: "", cat: "focus" }] }));
  };
  return (
    <div className="page">
      <header className="head">
        <div className="head-t">
          <h1>Timesheet</h1>
          <p>
            {shortDay(w0)} – {shortDay(days[6])}, {fmtDur(total(wk))} worked of {fmtDur(planned)} planned
          </p>
        </div>
        <div className="stepper">
          <button className="icon" aria-label="Previous week" onClick={() => setDay(addDays(day, -7))}>
            <CaretLeftIcon weight="bold" />
          </button>
          <button className="today-b" disabled={day === today} onClick={() => setDay(today)}>
            Today
          </button>
          <button
            className="icon"
            aria-label="Next week"
            disabled={addDays(w0, 7) > today}
            onClick={() => setDay(addDays(day, 7) > today ? today : addDays(day, 7))}
          >
            <CaretRightIcon weight="bold" />
          </button>
        </div>
      </header>
      <div className="scroll pad ts">
        <section className={`ts-now${timer ? ` run c-${timer.cat}` : ""}`}>
          {timer ? (
            <>
              <strong role="timer">
                <Clock since={timer.since} />
              </strong>
              <div className="ts-what">
                <input
                  aria-label="What are you working on?"
                  value={timer.title}
                  placeholder="What are you working on?"
                  onChange={(e) => useStore.setState({ timer: { ...timer, title: e.target.value } })}
                />
                <span>Since {fmt(new Date(timer.since).getHours() * 60 + new Date(timer.since).getMinutes(), h24)}</span>
              </div>
              <button className="btn big" onClick={() => stopTimer()}>
                <StopIcon weight="fill" />
                Stop and log
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTimer(name.trim(), cat);
                setName("");
              }}
            >
              <input
                className="field big"
                aria-label="What are you working on?"
                placeholder="What are you working on?"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Pick
                label="Calendar"
                value={cat}
                options={CATS.map((c) => ({ id: c.id, name: c.name }))}
                icon={<Dot cat={cat} />}
                onChange={setCat}
              />
              <button className="btn primary big">
                <PlayIcon weight="fill" />
                Start
              </button>
            </form>
          )}
          {!timer && next.length > 0 && (
            <div className="ts-next">
              <span>On your calendar</span>
              {next.map((e) => (
                <button key={e.id} className={`c-${e.cat}`} onClick={() => startTimer(e.title, e.cat)}>
                  <Dot cat={e.cat} />
                  {e.title}
                  <em>{fmt(e.start, h24)}</em>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="ts-week">
          <div className="ts-row axis" aria-hidden>
            <span />
            <div>
              {[6, 9, 12, 15, 18, 21].map((h) => (
                <span key={h} style={{ left: `${((h - H0) / (H1 - H0)) * 100}%` }}>
                  {fmt(h * 60, h24)}
                </span>
              ))}
            </div>
            <span />
          </div>
          {days.map((d) => {
            const ls = on(d),
              t = total(ls),
              p = mins(plan(d));
            return (
              <button
                key={d}
                className={`ts-row${d === day ? " sel" : ""}`}
                aria-pressed={d === day}
                disabled={d > today}
                onClick={() => setDay(d)}
              >
                <span className="ts-d">
                  <b>{WD[weekday(d)].slice(0, 3)}</b>
                  {shortDay(d)}
                </span>
                <div className="rails">
                  <span className="plan">
                    {plan(d).map((e) => (
                      <i key={e.id} className={`c-${e.cat}`} style={place(e.start, e.end)} title={`Planned: ${e.title}`} />
                    ))}
                  </span>
                  <span className="real">
                    {ls.map((l) => (
                      <i key={l.id} className={`c-${l.cat}`} style={place(l.start, l.end)} title={`Worked: ${l.title}`} />
                    ))}
                  </span>
                </div>
                <span className="ts-t">
                  <b>{t ? fmtDur(t) : "–"}</b>
                  {p > 0 && `of ${fmtDur(p)}`}
                </span>
              </button>
            );
          })}
          <p className="ts-key">The thin line is the plan. The bar under it is what you worked.</p>
        </section>

        <section className="ts-list">
          <h2>
            {dayLabel(day, today)}
            <span className="grow" />
            {todo.length > 0 && (
              <button className="mini-btn" onClick={fill}>
                <MagicWandIcon weight="fill" />
                Log {todo.length} from calendar
              </button>
            )}
            <button className="btn" onClick={addRow}>
              <PlusIcon weight="bold" />
              Add time
            </button>
          </h2>
          {list.map((l) => (
            <div key={l.id} className="ts-e">
              <Pick
                label="Calendar"
                value={l.cat}
                options={CATS.map((c) => ({ id: c.id, name: c.name }))}
                icon={<Dot cat={l.cat} />}
                onChange={(c) => set(l.id, { cat: c })}
              />
              <input
                className="field"
                aria-label="What it was"
                placeholder="What was it?"
                defaultValue={l.title}
                key={l.title}
                onBlur={(e) => e.target.value !== l.title && set(l.id, { title: e.target.value })}
              />
              <TimeField
                label="From"
                value={l.start}
                onChange={(m) =>
                  m !== l.start && set(l.id, { start: Math.min(m, 1425), end: Math.min(1440, Math.min(m, 1425) + l.end - l.start) })
                }
              />
              <TimeField label="To" value={l.end} from={l.start} onChange={(m) => m > l.start && m !== l.end && set(l.id, { end: m })} />
              <b>{fmtDur(l.end - l.start)}</b>
              <button
                className="icon"
                aria-label={`Remove ${l.title || "entry"}`}
                onClick={() => edit((d) => ({ logs: d.logs.filter((x) => x.id !== l.id) }), "Time removed")}
              >
                <XIcon />
              </button>
            </div>
          ))}
          {!list.length && <p className="empty">Nothing logged. Start the timer, or add time you’ve already worked.</p>}
        </section>
      </div>
    </div>
  );
}
