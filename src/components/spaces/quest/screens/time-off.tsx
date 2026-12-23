import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IslandIcon, XIcon } from "../parts/icons";
import { Months } from "../parts/month-year";
import { Seg } from "../parts/bits";
import { Requests, TYPES, typeName } from "../parts/requests";
import { findBridges, isLive, workDays } from "../lib/gaps";
import type { Leave, LeaveType } from "../lib/types";
import { addMonths, fromKey, isWeekend, MO, startOfMonth, type Key } from "../lib/time";
import { edit, holidays, uid, useNow, useStore } from "../store";

const ALLOW = 24;
const short = (k: Key) => `${fromKey(k).getDate()} ${MO[fromKey(k).getMonth()].slice(0, 3)}`;
const span = (a: Key, b: Key) => (a === b ? short(a) : `${short(a)} – ${short(b)}`);
export function TimeOff() {
  const { today } = useNow(),
    every = useStore((s) => s.leaves),
    leaves = useMemo(() => every.filter(isLive), [every]);
  const [hov, setHov] = useState<{ from: Key; to: Key; start: Key; end: Key } | null>(null),
    [a, setA] = useState<Key | null>(null),
    [b, setB] = useState<Key | null>(null),
    [over, setOver] = useState<Key | null>(null),
    [name, setName] = useState(""),
    [type, setType] = useState<LeaveType>("holiday"),
    [half, setHalf] = useState(false),
    [tab, setTab] = useState<"plan" | "requests">("plan");
  const y = +today.slice(0, 4),
    until = addMonths(startOfMonth(today), 12);
  // eslint-disable-next-line react-hooks/preserve-manual-memoization -- feeds the two memos below
  const hols = useMemo(() => [...holidays(y), ...holidays(y + 1)].filter((h) => h.date < until), [y, until]),
    H = useMemo(() => new Map(hols.map((h) => [h.date, h.name])), [hols]);
  const bridges = useMemo(() => findBridges(hols, leaves, today), [hols, leaves, today]);
  const cost = (l: { from: Key; to: Key; half?: boolean }) => workDays(l.from, l.to, hols) * (l.half ? 0.5 : 1),
    used = leaves.filter((l) => (l.type ?? "holiday") === "holiday").reduce((n, l) => n + cost(l), 0),
    left = ALLOW - used;
  const end = b ?? over,
    lo = a && end ? (a < end ? a : end) : a,
    hi = a && end ? (a < end ? end : a) : a;
  const need = lo && hi ? cost({ from: lo, to: hi, half: half && lo === hi }) : 0,
    takes = type === "holiday" ? need : 0,
    clash = !!(lo && hi && leaves.some((l) => l.from <= hi && l.to >= lo));
  const take = (from: Key, to: Key, title: string, extra: Partial<Leave> = {}) => {
    edit(
      (d) => ({
        leaves: [
          ...d.leaves,
          { id: uid(), from, to, title: title || "Time off", status: "pending" as const, type: "holiday" as const, ...extra },
        ].sort((x, z) => x.from.localeCompare(z.from)),
      }),
      `Requested ${span(from, to)}`,
    );
    setA(null);
    setB(null);
    setName("");
    setType("holiday");
    setHalf(false);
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
          <p>
            {tab === "plan" ? "Pick a first and last day, or take one of the ideas" : "Everything you’ve asked for, and where it stands"}
          </p>
        </div>
        <Seg
          id="off"
          label="Time off"
          value={tab}
          options={[
            { id: "plan", name: "Plan" },
            { id: "requests", name: "Requests" },
          ]}
          onChange={setTab}
        />
        <div className="allow" role="img" aria-label={`${left} of ${ALLOW} days left`}>
          <div className="pips">
            {Array.from({ length: ALLOW }, (_, i) => (
              <i key={i} className={i < used ? "used" : i < used + takes && !clash ? "need" : ""} />
            ))}
          </div>
          <p>
            <b>{left}</b> of {ALLOW} days left
          </p>
        </div>
      </header>
      {tab === "requests" ? (
        <Requests cost={cost} />
      ) : (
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
                {leaves
                  .filter((l) => l.to >= today)
                  .map((l) => (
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
                          {span(l.from, l.to)}, {cost(l)} {cost(l) === 1 ? "day" : "days"},{" "}
                          {l.type && l.type !== "holiday" ? `${typeName(l).toLowerCase()}, ` : ""}
                          {l.status}
                        </span>
                      </div>
                      <button
                        className="icon"
                        aria-label={`Cancel ${l.title}`}
                        title="Cancel request"
                        onClick={() =>
                          edit(
                            (d) => ({ leaves: d.leaves.map((z) => (z.id === l.id ? { ...z, status: "cancelled" as const } : z)) }),
                            "Request cancelled",
                          )
                        }
                      >
                        <XIcon />
                      </button>
                    </motion.div>
                  ))}
              </AnimatePresence>
              {!leaves.some((l) => l.to >= today) && <p className="empty">No requests yet.</p>}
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
                  if (lo && hi && b && !clash && need && takes <= left)
                    take(lo, hi, name.trim() || (type === "sick" ? "Sick leave" : ""), { type, half: (half && lo === hi) || undefined });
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
                          : takes > left
                            ? `${takes - left} more than you have left`
                            : !takes
                              ? `${need} ${need === 1 ? "day" : "days"}, not taken from your ${ALLOW}`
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
                {b && (
                  <div className="ask-t">
                    <div className="seg plain" role="group" aria-label="Kind">
                      {TYPES.map((t) => (
                        <button type="button" key={t.id} aria-pressed={type === t.id} onClick={() => setType(t.id)}>
                          <span>{t.name}</span>
                        </button>
                      ))}
                    </div>
                    {lo === hi && (
                      <button type="button" className="tag" aria-pressed={half} onClick={() => setHalf(!half)}>
                        Half day
                      </button>
                    )}
                  </div>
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
                <button className="btn primary" disabled={!b || clash || !need || takes > left}>
                  Request
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
