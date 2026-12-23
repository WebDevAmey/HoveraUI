import { useMemo, useState } from "react";
import { addDays, fmt, fmtDur, fromKey, MO, range, startOfWeek, WD, weekday } from "../lib/time";
import { CATS, type Cat } from "../lib/types";
import { mins, useByDate, useNow, useSettings } from "../store";
import { Dot, Seg } from "../parts/bits";

const H0 = 7,
  H1 = 22;
export function Insights() {
  const by = useByDate(),
    { today } = useNow(),
    { ws, h24 } = useSettings();
  const [hot, setHot] = useState<Cat | null>(null),
    [mode, setMode] = useState<"chart" | "table">("chart"),
    [tip, setTip] = useState<{ x: number; y: number; a: string; b: string } | null>(null);
  const w0 = startOfWeek(today, ws);
  const weeks = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => {
        const k = addDays(w0, (i - 9) * 7),
          es = range(k, 7).flatMap((d) => by.get(d) ?? []);
        return {
          k,
          total: mins(es),
          by: Object.fromEntries(CATS.map((c) => [c.id, mins(es.filter((e) => e.cat === c.id))])) as Record<Cat, number>,
        };
      }),
    [by, w0],
  );
  const heat = useMemo(
    () =>
      range(w0, 7).map((d) =>
        Array.from({ length: H1 - H0 }, (_, j) => {
          let m = 0;
          for (let w = 0; w < 10; w++)
            for (const e of by.get(addDays(d, -7 * w)) ?? [])
              m += Math.max(0, Math.min(e.end, (H0 + j + 1) * 60) - Math.max(e.start, (H0 + j) * 60));
          return m / 600;
        }),
      ),
    [by, w0],
  );
  const top = Math.ceil(Math.max(...weeks.map((w) => w.total), 60) / 600) * 10,
    cur = weeks[9],
    avg = weeks.slice(0, 9).reduce((n, w) => n + w.total, 0) / 9;
  const share = (w: typeof cur) => (w.total ? Math.round((w.by.focus / w.total) * 100) : 0),
    hm = Math.max(...heat.flat(), 0.01);
  const quiet = heat
    .slice()
    .map((r, i) => ({ i, n: r.reduce((a, b) => a + b, 0) }))
    .filter((r) => weekday(addDays(w0, r.i)) % 6 !== 0)
    .sort((a, b) => a.n - b.n)[0];
  const lab = (k: string) => `${fromKey(k).getDate()} ${MO[fromKey(k).getMonth()].slice(0, 3)}`;
  const point = (e: React.PointerEvent, a: string, b: string) => setTip({ x: Math.min(e.clientX, innerWidth - 190), y: e.clientY, a, b });
  return (
    <div className="page">
      <header className="head">
        <div className="head-t">
          <h1>Insights</h1>
          <p>The last ten weeks</p>
        </div>
        <Seg
          id="ins"
          label="Display"
          value={mode}
          options={[
            { id: "chart", name: "Charts" },
            { id: "table", name: "Table" },
          ]}
          onChange={setMode}
        />
      </header>
      <div className="scroll pad ins">
        <p className="lede">
          You have <b>{fmtDur(cur.total)}</b> booked this week,{" "}
          {Math.abs(cur.total - avg) < 60
            ? "about the same as usual"
            : `${fmtDur(Math.abs(cur.total - avg))} ${cur.total > avg ? "more" : "less"} than usual`}
          . Focus takes <b>{share(cur)}%</b> of it, and <b>{WD[weekday(addDays(w0, quiet.i))]}</b> tends to be your quietest workday.
        </p>
        {mode === "table" ? (
          <div className="tbl">
            <table>
              <thead>
                <tr>
                  <th>Week of</th>
                  {CATS.map((c) => (
                    <th key={c.id}>{c.name}</th>
                  ))}
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {weeks.map((w) => (
                  <tr key={w.k}>
                    <th>{lab(w.k)}</th>
                    {CATS.map((c) => (
                      <td key={c.id}>{w.by[c.id] ? fmtDur(w.by[c.id]) : "–"}</td>
                    ))}
                    <td>
                      <b>{fmtDur(w.total)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <section className="fig">
              <h2>Hours booked each week</h2>
              <div className="legend">
                {CATS.map((c) => (
                  <button
                    key={c.id}
                    className={hot && hot !== c.id ? "dim" : ""}
                    onPointerEnter={() => setHot(c.id)}
                    onPointerLeave={() => setHot(null)}
                    onFocus={() => setHot(c.id)}
                    onBlur={() => setHot(null)}
                  >
                    <Dot cat={c.id} />
                    {c.name}
                  </button>
                ))}
              </div>
              <div className="bars">
                {[0, 0.5, 1].map((t) => (
                  <span key={t} className="gl" style={{ bottom: `calc(24px + (100% - 24px) * ${t})` }}>
                    <em>{top * t}h</em>
                  </span>
                ))}
                {weeks.map((w, i) => (
                  <div key={w.k} className="bar">
                    <div className="bar-s" style={{ height: `${(w.total / 60 / top) * 100}%`, animationDelay: `${i * 28}ms` }}>
                      {[...CATS]
                        .reverse()
                        .filter((c) => w.by[c.id])
                        .map((c) => (
                          <i
                            key={c.id}
                            className={`c-${c.id}${hot && hot !== c.id ? " dim" : ""}`}
                            style={{ flexGrow: w.by[c.id] }}
                            onPointerMove={(e) => {
                              point(e, `${c.name}, ${fmtDur(w.by[c.id])}`, `Week of ${lab(w.k)}, ${fmtDur(w.total)} in all`);
                              setHot(c.id);
                            }}
                            onPointerLeave={() => {
                              setTip(null);
                              setHot(null);
                            }}
                          />
                        ))}
                    </div>
                    <span>{i === 9 ? "This week" : lab(w.k)}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="fig">
              <h2>When your time goes</h2>
              <div className="hmap" style={{ gridTemplateColumns: `44px repeat(${H1 - H0}, minmax(0, 1fr))` }}>
                <span />
                {Array.from({ length: H1 - H0 }, (_, j) => (
                  <span key={j} className="hx">
                    {(H0 + j) % 3 === 0 ? fmt((H0 + j) * 60, h24) : ""}
                  </span>
                ))}
                {heat.map((r, i) => [
                  <span key={"l" + i} className="hy">
                    {WD[weekday(addDays(w0, i))].slice(0, 3)}
                  </span>,
                  ...r.map((v, j) => (
                    <i
                      key={i + "-" + j}
                      style={{ "--v": `${Math.round((v / hm) * 100)}%` } as React.CSSProperties}
                      onPointerMove={(e) =>
                        point(e, `${Math.round(v * 100)}% booked`, `${WD[weekday(addDays(w0, i))]}s, ${fmt((H0 + j) * 60, h24)}`)
                      }
                      onPointerLeave={() => setTip(null)}
                    />
                  )),
                ])}
              </div>
            </section>
          </>
        )}
      </div>
      {tip && (
        <div className="tip" style={{ left: tip.x + 14, top: tip.y - 14 }}>
          <b>{tip.a}</b>
          <span>{tip.b}</span>
        </div>
      )}
    </div>
  );
}
