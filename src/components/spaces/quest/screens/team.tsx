import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CaretLeftIcon, CaretRightIcon, CheckIcon, UsersThreeIcon } from "../parts/icons";
import { tick } from "../lib/fx";
import { PEOPLE } from "../lib/seed";
import { cells, shiftFor, verdict, type Cell } from "../lib/zones";
import { addDays, clamp, dayLabel, fmt, fmtRange, isWeekend } from "../lib/time";
import { add, go, ui, useByDate, useNow, useSettings, useUI } from "../store";

const Row = ({ c }: { c: Cell[] }) => (
  <div className="tm-c">
    {c.map((x, i) => (
      <i key={i} className={`${x}${x !== c[i - 1] ? " a" : ""}${x !== c[i + 1] ? " z" : ""}`} />
    ))}
  </div>
);
export function Team() {
  const { date } = useUI(),
    { today, min } = useNow(),
    { h24 } = useSettings(),
    by = useByDate();
  const [who, setWho] = useState(PEOPLE.slice(0, 3).map((p) => p.id)),
    [at, setAt] = useState(20),
    [len, setLen] = useState(2);
  const track = useRef<HTMLDivElement>(null),
    grip = useRef(0),
    [pull, setPull] = useState<number | null>(null);
  const rows = useMemo(
    () =>
      PEOPLE.map((p) => {
        const shift = shiftFor(p, date);
        return { p, shift, cells: cells(p, date, shift) };
      }),
    [date],
  );
  const mine = useMemo<Cell[]>(
    () =>
      Array.from({ length: 48 }, (_, i) =>
        by.get(date)?.some((e) => e.start < i * 30 + 30 && e.end > i * 30)
          ? "busy"
          : i >= 16 && i < 38
            ? "ok"
            : i >= 13 && i < 43
              ? "edge"
              : "off",
      ),
    [by, date],
  );
  const best = useMemo(() => {
    const on = [mine, ...rows.filter((r) => who.includes(r.p.id)).map((r) => r.cells)],
      W = { ok: 3, edge: 1, off: -5, busy: -4 };
    const all = Array.from({ length: 49 - len }, (_, i) => ({
      i,
      bad: on.filter((c) => c.slice(i, i + len).some((x) => x === "off" || x === "busy")).length,
      late: on.filter((c) => c.slice(i, i + len).includes("edge")).length,
      s: on.reduce((n, c) => n + c.slice(i, i + len).reduce((m, x) => m + W[x], 0), 0),
    }))
      .filter((x) => date > today || x.i * 30 >= min)
      .sort((a, b) => a.bad - b.bad || b.s - a.s);
    const out: typeof all = [];
    for (const x of all) {
      if (out.every((o) => Math.abs(o.i - x.i) >= len)) out.push(x);
      if (out.length === 3) break;
    }
    return out;
  }, [rows, mine, who, len, date, today, min]);
  const cur = clamp(at, 0, 48 - len);
  // Late in the day or at the weekend, start from the next working day.
  useEffect(() => {
    let d = date < today ? today : date;
    if (d === today && min >= 1020) d = addDays(d, 1);
    while (isWeekend(d)) d = addDays(d, 1);
    go(d);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- picks a sensible day once
  }, []);
  // Rest on the best suggestion whenever the day, people or length change.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- rests on the new best time
    if (best[0]) setAt(best[0].i);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- best is derived from these
  }, [date, who, len]);
  // While held the window follows the pointer exactly; on release it settles on the half hour.
  const spot = (x: number) => {
    const r = track.current!.getBoundingClientRect();
    return ((x - r.left) / r.width) * 48;
  };
  const move = (x: number) => {
    const p = clamp(spot(x) - grip.current, 0, 48 - len),
      n = Math.round(p);
    setPull(p);
    if (n !== at) {
      setAt(n);
      tick();
    }
  };
  const pos = pull ?? cur;
  const names = PEOPLE.filter((p) => who.includes(p.id)).map((p) => p.name);
  const book = () => {
    const id = add(
      {
        title: names.length ? `Catch up with ${names.length > 2 ? "the team" : names.join(" and ")}` : "Hold",
        date,
        start: cur * 30,
        end: (cur + len) * 30,
        cat: "meeting",
        people: names,
      },
      `Booked ${dayLabel(date, today)}, ${fmtRange(cur * 30, (cur + len) * 30, h24)}`,
    );
    ui({ page: "calendar", view: "week" });
    setTimeout(() => {
      document.querySelector(`[data-ev="${id}"]`)?.scrollIntoView({ block: "center" });
      ui({ open: id });
    }, 80);
  };
  return (
    <div className="page">
      <header className="head">
        <div className="head-t">
          <h1>Find a time</h1>
          <p>{dayLabel(date, today)}, shown in your local time</p>
        </div>
        <div className="stepper">
          <button className="icon" aria-label="Previous day" onClick={() => go(addDays(date, -1))}>
            <CaretLeftIcon weight="bold" />
          </button>
          <button className="today-b" disabled={date === today} onClick={() => go(today)}>
            Today
          </button>
          <button className="icon" aria-label="Next day" onClick={() => go(addDays(date, 1))}>
            <CaretRightIcon weight="bold" />
          </button>
        </div>
      </header>
      <div className="scroll pad">
        <div className="tm">
          <div className="tm-row axis">
            <div />
            <div className="tm-ax">
              {[0, 3, 6, 9, 12, 15, 18, 21].map((x) => (
                <span key={x} className={Math.abs(x + 0.6 - (pos + len / 2) / 2) < 2.8 ? "under" : undefined}>
                  {fmt(x * 60, h24)}
                </span>
              ))}
            </div>
          </div>
          <div className="tm-rows">
            <div className="tm-row">
              <div className="tm-p">
                <i className="avatar me">You</i>
                <div>
                  <b>You</b>
                  <span>{fmt(cur * 30, h24)}</span>
                </div>
              </div>
              <Row c={mine} />
            </div>
            {rows.map(({ p, shift, cells }) => {
              const on = who.includes(p.id),
                l = cur * 30 + shift,
                st = cells.slice(cur, cur + len),
                bad = verdict(st);
              return (
                <div key={p.id} className={`tm-row${on ? "" : " no"}`}>
                  <button className="tm-p" aria-pressed={on} onClick={() => setWho(on ? who.filter((x) => x !== p.id) : [...who, p.id])}>
                    <i className={`avatar c-${p.cat}`}>{on ? <CheckIcon weight="bold" /> : p.name[0]}</i>
                    <div>
                      <b>{p.name}</b>
                      <span>
                        {fmt(((l % 1440) + 1440) % 1440, h24)} in {p.city}
                      </span>
                    </div>
                    <em data-s={bad}>{bad}</em>
                  </button>
                  <Row c={cells} />
                </div>
              );
            })}
            <div
              className={`tm-track${pull === null ? "" : " held"}`}
              ref={track}
              onPointerDown={(e) => {
                if (e.button) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                // Picked up from inside it stays under the finger; pressed elsewhere it comes to you.
                const x = spot(e.clientX);
                grip.current = x >= cur && x <= cur + len ? x - cur : len / 2;
                move(e.clientX);
              }}
              onPointerMove={(e) => pull !== null && move(e.clientX)}
              onPointerUp={() => setPull(null)}
              onPointerCancel={() => setPull(null)}
              style={{ "--x": `${(pos / 48) * 100}%`, "--w": `${(len / 48) * 100}%` } as CSSProperties}
            >
              <div className="tm-dim">
                <i />
              </div>
              <div
                className="tm-head"
                role="slider"
                tabIndex={0}
                aria-label="Meeting time"
                aria-valuemin={0}
                aria-valuemax={48 - len}
                aria-valuenow={cur}
                aria-valuetext={fmtRange(cur * 30, (cur + len) * 30, h24)}
                onKeyDown={(e) => {
                  const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
                  if (d) {
                    e.preventDefault();
                    e.stopPropagation();
                    setAt(clamp(cur + d, 0, 48 - len));
                  }
                }}
              />
              <span className="tm-time" aria-hidden="true">
                {fmtRange(cur * 30, (cur + len) * 30, h24)}
              </span>
            </div>
          </div>
          <div className="tm-key">
            <span>
              <i className="ok" />
              Working
            </span>
            <span>
              <i className="edge" />
              Early or late
            </span>
            <span>
              <i className="busy" />
              Busy
            </span>
          </div>
        </div>
        <div className="tm-foot">
          <section>
            <h2>Best times</h2>
            <div className="tm-best">
              {best.map((b) => (
                <button key={b.i} aria-pressed={b.i === cur} onClick={() => setAt(b.i)}>
                  <b>{fmtRange(b.i * 30, (b.i + len) * 30, h24)}</b>
                  <span>{b.bad ? `${b.bad} can’t make it` : b.late ? `Everyone, ${b.late} early or late` : "Everyone is free"}</span>
                </button>
              ))}
              {!best.length && <p className="empty">Nothing left today. Try tomorrow.</p>}
            </div>
          </section>
          <section>
            <h2>Length</h2>
            <div className="seg plain">
              {[1, 2, 3, 4].map((n) => (
                <button key={n} aria-pressed={n === len} onClick={() => setLen(n)}>
                  <span>{["30m", "1h", "1h 30m", "2h"][n - 1]}</span>
                </button>
              ))}
            </div>
          </section>
          <button className="btn primary big" onClick={book}>
            <UsersThreeIcon weight="fill" />
            Book {fmtRange(cur * 30, (cur + len) * 30, h24)}
          </button>
        </div>
      </div>
    </div>
  );
}
