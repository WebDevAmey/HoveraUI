import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IslandIcon, XIcon } from "../parts/icons";
import { Months } from "../parts/month-year";
import { findBridges, workDays } from "../lib/gaps";
import { addMonths, fromKey, isWeekend, MO, startOfMonth, type Key } from "../lib/time";
import { edit, holidays, uid, useNow, useStore } from "../store";

const ALLOW = 24;
const short = (k: Key) => `${fromKey(k).getDate()} ${MO[fromKey(k).getMonth()].slice(0, 3)}`;
const span = (a: Key, b: Key) => (a === b ? short(a) : `${short(a)} – ${short(b)}`);
export function TimeOff() {
  const { today } = useNow(),
    leaves = useStore((s) => s.leaves);
  const [hov, setHov] = useState<{ from: Key; to: Key; start: Key; end: Key } | null>(null),
    [a, setA] = useState<Key | null>(null),
    [b, setB] = useState<Key | null>(null),
    [over, setOver] = useState<Key | null>(null),
    [name, setName] = useState("");
  const y = +today.slice(0, 4),
    until = addMonths(startOfMonth(today), 12);
  // eslint-disable-next-line react-hooks/preserve-manual-memoization -- feeds the two memos below
  const hols = useMemo(() => [...holidays(y), ...holidays(y + 1)].filter((h) => h.date < until), [y, until]),
    H = useMemo(() => new Map(hols.map((h) => [h.date, h.name])), [hols]);
  const bridges = useMemo(() => findBridges(hols, leaves, today), [hols, leaves, today]);
  const cost = (l: { from: Key; to: Key }) => workDays(l.from, l.to, hols),
    used = leaves.reduce((n, l) => n + cost(l), 0),
    left = ALLOW - used;
  const end = b ?? over,
    lo = a && end ? (a < end ? a : end) : a,
    hi = a && end ? (a < end ? end : a) : a;
  const need = lo && hi ? cost({ from: lo, to: hi }) : 0,
    clash = !!(lo && hi && leaves.some((l) => l.from <= hi && l.to >= lo));
  const take = (from: Key, to: Key, title: string) => {
    edit(
      (d) => ({
        leaves: [...d.leaves, { id: uid(), from, to, title: title || "Time off", status: "pending" as const }].sort((x, z) =>
          x.from.localeCompare(z.from),
        ),
      }),
      `Requested ${span(from, to)}`,
    );
    setA(null);
    setB(null);
    setName("");
    setHov(null);
  };
  const press = (d: Key) => {
    if (!a || b) {
      setA(d);
      setB(null);
    } else setB(d);
  };
  return (
    <div className="page">
      <header className="head">
        <div className="head-t">
          <h1>Time off</h1>
          <p>Pick a first and last day, or take one of the ideas</p>
        </div>
        <div className="allow" role="img" aria-label={`${left} of ${ALLOW} days left`}>
          <div className="pips">
            {Array.from({ length: ALLOW }, (_, i) => (
              <i key={i} className={i < used ? "used" : i < used + need && !clash ? "need" : ""} />
            ))}
          </div>
          <p>
            <b>{left}</b> of {ALLOW} days left
          </p>
        </div>
      </header>
      <div className="offp">
        <div className="scroll pad">
          <Months
            from={startOfMonth(today)}
            day={(d) => {
              const l = leaves.find((x) => d >= x.from && d <= x.to),
                h = H.get(d),
                inSel = lo && hi && d >= lo && d <= hi;
              const cls = `od${isWeekend(d) ? " we" : ""}${h ? " hol" : ""}${l ? " " + l.status : ""}${d < today ? " gone" : ""}${d === today ? " today" : ""}${inSel ? " in" : ""}${inSel && d === lo ? " a" : ""}${inSel && d === hi ? " z" : ""}${hov && d >= hov.start && d <= hov.end ? (d >= hov.from && d <= hov.to && !isWeekend(d) && !h ? " br" : " brf") : ""}`;
              return (
                <button
                  key={d}
                  disabled={d < today}
                  className={cls}
                  title={h ?? l?.title}
                  aria-label={`${short(d)}${h ? ", " + h : ""}`}
                  onClick={() => press(d)}
                  onPointerEnter={() => a && !b && setOver(d)}
                >
                  {fromKey(d).getDate()}
                </button>
              );
            }}
          />
          <div className="heat-key">
            <i className="od hol" />
            Public holiday <i className="od approved" />
            Approved <i className="od pending" />
            Pending
          </div>
        </div>
        <aside className="off-side">
          <h2>Longer breaks, fewer days</h2>
          <div className="brs">
            {bridges.map((x) => (
              <article key={x.from + x.to} className="bri" onPointerEnter={() => setHov(x)} onPointerLeave={() => setHov(null)}>
                <b>{x.off}</b>
                <div>
                  <h3>days off for {x.spend}</h3>
                  <p>
                    {span(x.start, x.end)}, {x.name}
                  </p>
                </div>
                <button
                  className="btn"
                  disabled={x.spend > left}
                  onFocus={() => setHov(x)}
                  onBlur={() => setHov(null)}
                  onClick={() => take(x.from, x.to, x.name + " break")}
                >
                  Take it
                </button>
              </article>
            ))}
            {!bridges.length && <p className="empty">You’ve bridged every holiday this year.</p>}
          </div>
          <h2>Your requests</h2>
          <div className="reqs">
            <AnimatePresence initial={false}>
              {leaves.map((l) => (
                <motion.div
                  key={l.id}
                  layout="position"
                  className="req"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <i className={`od ${l.status}`}>
                    <IslandIcon weight="fill" />
                  </i>
                  <div>
                    <b>{l.title}</b>
                    <span>
                      {span(l.from, l.to)}, {cost(l)} {cost(l) === 1 ? "day" : "days"}, {l.status}
                    </span>
                  </div>
                  <button
                    className="icon"
                    aria-label={`Cancel ${l.title}`}
                    title="Cancel request"
                    onClick={() => edit((d) => ({ leaves: d.leaves.filter((z) => z.id !== l.id) }), "Request cancelled")}
                  >
                    <XIcon />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
            {!leaves.length && <p className="empty">No requests yet.</p>}
          </div>
        </aside>
        <AnimatePresence>
          {a && (
            <motion.form
              className="askbar"
              initial={{ opacity: 0, y: 40, x: "-50%" }}
              animate={{ opacity: 1, y: 0, x: "-50%" }}
              exit={{ opacity: 0, y: 30, x: "-50%", transition: { duration: 0.15 } }}
              transition={{ type: "spring", duration: 0.45, bounce: 0.2 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (lo && hi && b && !clash && need && need <= left) take(lo, hi, name.trim());
              }}
            >
              <div>
                <b>{lo && hi ? span(lo, hi) : ""}</b>
                <span>
                  {!b
                    ? "Now pick the last day"
                    : clash
                      ? "Overlaps another request"
                      : !need
                        ? "Already days off"
                        : need > left
                          ? `${need - left} more than you have left`
                          : `Uses ${need} ${need === 1 ? "day" : "days"}, leaves ${left - need}`}
                </span>
              </div>
              {b && (
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name it, like Kyoto"
                  aria-label="Name"
                />
              )}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setA(null);
                  setB(null);
                }}
              >
                Clear
              </button>
              <button className="btn primary" disabled={!b || clash || !need || need > left}>
                Request
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
