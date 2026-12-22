"use client";

import { useRef, useState, type CSSProperties, type FormEvent, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./fair-share.module.css";

export type SharePerson = {
  id: string;
  name: string;
  /** A light to mid tone; dark text sits on it. */
  color?: string;
  paid?: boolean;
};

export type Share = SharePerson & { color: string; paid: boolean; cents: number };

export type FairShareProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  /** The bill, in cents. */
  total: number;
  people: SharePerson[];
  currency?: string;
  locale?: string;
  /** Most people the bill can be split between. */
  max?: number;
  /** Cents a join moves in while dragged. */
  step?: number;
  onChange?: (shares: Share[]) => void;
  /** Called when the last person is marked paid. */
  onSettled?: (shares: Share[]) => void;
};

const ease = [0.23, 1, 0.32, 1] as const;
const flow = { type: "spring", stiffness: 380, damping: 32, mass: 0.9 } as const;
const now = { duration: 0 } as const;
const tones = ["#ff9a76", "#f4c64f", "#74cba8", "#9db0ff", "#e2a3e0", "#8fd0e8", "#c9cf6a"];

/** Splits a pool by weight without losing a cent. */
function allocate(pool: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const exact = weights.map((w) => (pool * w) / sum);
  const floor = exact.map(Math.floor);
  const spare = pool - floor.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => [v - floor[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const extra = new Set(order.slice(0, spare).map(([, i]) => i));
  return floor.map((v, i) => v + (extra.has(i) ? 1 : 0));
}

/** Gives the unpaid people new amounts that use up whatever the paid ones left. */
function rebalance(shares: Share[], total: number, weigh: (s: Share) => number) {
  const open = shares.filter((s) => !s.paid);
  const pool = total - shares.filter((s) => s.paid).reduce((n, s) => n + s.cents, 0);
  const amounts = allocate(pool, open.map(weigh));
  return shares.map((s) => (s.paid ? s : { ...s, cents: amounts[open.indexOf(s)] }));
}

/** Digits that roll like an odometer, retargeting mid-roll. */
function Roll({ text }: { text: string }) {
  return (
    <span className={styles.roll}>
      <span className={styles.srOnly}>{text}</span>
      {[...text].map((c, i) =>
        /\d/.test(c) ? (
          <span key={text.length - i} className={styles.digit} aria-hidden="true">
            <span style={{ transform: `translateY(${-Number(c) * 10}%)` }}>
              {Array.from({ length: 10 }, (_, n) => (
                <i key={n}>{n}</i>
              ))}
            </span>
          </span>
        ) : (
          <span key={`s${text.length - i}`} aria-hidden="true">
            {c}
          </span>
        ),
      )}
    </span>
  );
}

function Join({
  at,
  held,
  even,
  locked,
  nudge,
  label,
  value,
  most,
  text,
  onGrab,
  onDrag,
  onDrop,
  onStep,
}: {
  at: number;
  held: boolean;
  even: boolean;
  locked: boolean;
  nudge: number;
  label: string;
  value: number;
  most: number;
  text: string;
  onGrab: () => boolean;
  onDrag: (clientX: number) => void;
  onDrop: () => void;
  onStep: (by: number | "even") => void;
}) {
  // The grip leans the way it is being pulled, then rights itself.
  const lean = useSpring(0, { stiffness: 420, damping: 18, mass: 0.5 });
  const skewX = useTransform(lean, (v) => -v * 1.1);
  const scaleY = useTransform(lean, (v) => 1 - Math.min(0.16, Math.abs(v) / 110));

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !onGrab()) return;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    if (!held) return;
    lean.set(Math.max(-20, Math.min(20, e.movementX * 2)));
    requestAnimationFrame(() => lean.set(0));
    onDrag(e.clientX);
  }

  function key(e: KeyboardEvent<HTMLDivElement>) {
    const by = e.shiftKey ? 10 : 1;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") onStep(-by);
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") onStep(by);
    else if (e.key === "Enter" || e.key === "=") onStep("even");
    else return;
    e.preventDefault();
  }

  return (
    <motion.div
      className={styles.join}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={most}
      aria-valuenow={value}
      aria-valuetext={text}
      aria-disabled={locked || undefined}
      data-held={held || undefined}
      data-even={even || undefined}
      data-locked={locked || undefined}
      initial={{ left: `${at * 100}%`, opacity: 0 }}
      animate={{ left: `${at * 100}%`, opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={held ? now : flow}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={onDrop}
      onPointerCancel={onDrop}
      onDoubleClick={() => onStep("even")}
      onKeyDown={key}
    >
      <motion.span className={styles.grip} style={{ skewX, scaleY }}>
        <span key={nudge} className={styles.marks} data-nudge={nudge > 0 || undefined}>
          <i />
          <i />
        </span>
      </motion.span>
    </motion.div>
  );
}

/**
 * Split a bill by pulling on it. Everyone has a length of one bar; drag a join and
 * money moves between the two people beside it, to the cent. Even splits click into
 * place, paid shares lock, and once everyone has paid the bar closes up.
 */
export function FairShare({
  total,
  people,
  currency = "USD",
  locale = "en-US",
  max = 6,
  step = 25,
  onChange,
  onSettled,
  className,
  ...props
}: FairShareProps) {
  const reduce = useReducedMotion();
  const bar = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [shares, setShares] = useState<Share[]>(() =>
    rebalance(
      people.map((p, n) => ({ ...p, color: p.color ?? tones[n % tones.length], paid: p.paid ?? false, cents: 0 })),
      total,
      () => 1,
    ).map((s, _, all) => (s.paid ? { ...s, cents: Math.floor(total / all.length) } : s)),
  );
  const [held, setHeld] = useState<number | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [nudge, setNudge] = useState({ at: -1, n: 0 });
  const made = useRef(0);

  const fmt = new Intl.NumberFormat(locale, { style: "currency", currency });
  const money = (cents: number) => fmt.format(cents / 100);
  const open = shares.filter((s) => !s.paid);
  const settled = open.length === 0;
  const starts = shares.map((_, n) => shares.slice(0, n).reduce((sum, s) => sum + s.cents, 0));
  const isEven = open.length > 0 && Math.max(...open.map((s) => s.cents)) - Math.min(...open.map((s) => s.cents)) <= 1;
  const least = Math.round(total * 0.05);

  function commit(next: Share[]) {
    setShares(next);
    onChange?.(next);
  }

  function refuse(at: number) {
    const who = shares[at].paid ? shares[at] : shares[at + 1];
    setNudge((n) => ({ at, n: n.n + 1 }));
    setNote(`${who.name} has paid, so that share is locked`);
  }

  /** Moves the join after person `at` so that person owes `cents`. */
  function pull(at: number, cents: number, snap: boolean) {
    const pair = shares[at].cents + shares[at + 1].cents;
    const floor = Math.min(least, Math.floor(pair / 2));
    const half = Math.floor(pair / 2);
    const stepped = Math.min(pair - floor, Math.max(floor, Math.round(cents / step) * step));
    const next = snap && Math.abs(cents - half) < total * 0.014 ? half : stepped;
    if (next === shares[at].cents) return;
    if (next === half && !reduce && "vibrate" in navigator) navigator.vibrate(8);
    commit(shares.map((s, n) => (n === at ? { ...s, cents: next } : n === at + 1 ? { ...s, cents: pair - next } : s)));
  }

  function drag(at: number, clientX: number) {
    const box = bar.current?.getBoundingClientRect();
    if (box) pull(at, ((clientX - box.left) / box.width) * total - starts[at], true);
  }

  function togglePaid(id: string) {
    const next = shares.map((s) => (s.id === id ? { ...s, paid: !s.paid } : s));
    setNote(null);
    commit(next);
    if (next.every((s) => s.paid)) onSettled?.(next);
  }

  function remove(id: string) {
    setHover(null);
    setNote(null);
    commit(rebalance(shares.filter((s) => s.id !== id), total, (s) => s.cents));
  }

  function add(e: FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      field.current?.focus();
      return;
    }
    made.current += 1;
    const used = new Set(shares.map((s) => s.color));
    const fresh: Share = {
      id: `added-${made.current}`,
      name: clean,
      color: tones.find((t) => !used.has(t)) ?? tones[shares.length % tones.length],
      paid: false,
      cents: 0,
    };
    const mean = open.reduce((n, s) => n + s.cents, 0) / Math.max(1, open.length);
    commit(rebalance([...shares, fresh], total, (s) => (s.id === fresh.id ? mean : s.cents)));
    setName("");
    setNote(null);
    setAdding(false);
  }

  const status = settled
    ? "Everyone has paid"
    : (note ?? (open.length < shares.length ? `${money(open.reduce((n, s) => n + s.cents, 0))} left to pay` : `Split ${shares.length} ways`));

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} data-settled={settled || undefined} {...props}>
        <div className={styles.head}>
          <span className={styles.total}>{money(total)}</span>
          <span className={styles.status} aria-live="polite">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={status.replace(/[\d.,]+/g, "")}
                initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -8, filter: "blur(4px)", transition: { duration: 0.12 } }}
                transition={{ duration: 0.24, ease }}
              >
                {status}
              </motion.span>
            </AnimatePresence>
          </span>
        </div>

        <div ref={bar} className={styles.bar} data-held={held !== null || undefined}>
          <AnimatePresence initial={false}>
            {shares.map((s, n) => (
              <motion.div
                key={s.id}
                className={styles.part}
                initial={{ left: `${(starts[n] / total) * 100}%`, width: "0%", opacity: 0 }}
                animate={{ left: `${(starts[n] / total) * 100}%`, width: `${(s.cents / total) * 100}%`, opacity: 1 }}
                exit={{ width: "0%", opacity: 0 }}
                transition={held !== null ? now : flow}
                onPointerEnter={() => setHover(s.id)}
                onPointerLeave={() => setHover(null)}
                aria-hidden="true"
              >
                <div
                  className={styles.fill}
                  style={{ "--fs-tone": s.color } as CSSProperties}
                  data-paid={s.paid || undefined}
                  data-dim={(hover !== null && hover !== s.id && held === null) || undefined}
                  data-live={held === n || held === n - 1 || undefined}
                >
                  <span className={styles.who}>{s.name}</span>
                  <span className={styles.initial}>{s.name[0]}</span>
                </div>
              </motion.div>
            ))}
            {!settled &&
              shares.slice(0, -1).map((s, n) => (
                <Join
                  key={`join-${s.id}`}
                  at={starts[n + 1] / total}
                  held={held === n}
                  even={Math.abs(s.cents - shares[n + 1].cents) <= 1}
                  locked={s.paid || shares[n + 1].paid}
                  nudge={nudge.at === n ? nudge.n : 0}
                  label={`Move money between ${s.name} and ${shares[n + 1].name}`}
                  value={s.cents}
                  most={s.cents + shares[n + 1].cents}
                  text={`${s.name} ${money(s.cents)}, ${shares[n + 1].name} ${money(shares[n + 1].cents)}`}
                  onGrab={() => {
                    if (s.paid || shares[n + 1].paid) {
                      refuse(n);
                      return false;
                    }
                    setNote(null);
                    setHeld(n);
                    return true;
                  }}
                  onDrag={(x) => drag(n, x)}
                  onDrop={() => setHeld(null)}
                  onStep={(by) => {
                    if (s.paid || shares[n + 1].paid) refuse(n);
                    else pull(n, by === "even" ? (s.cents + shares[n + 1].cents) / 2 : s.cents + by * 100, by === "even");
                  }}
                />
              ))}
          </AnimatePresence>
          <div className={styles.close} aria-hidden="true">
            <svg viewBox="0 0 20 20">
              <path pathLength="1" d="M5 10.4 8.6 14 15 6.6" />
            </svg>
            Settled
          </div>
        </div>

        <ul className={styles.list}>
          <AnimatePresence initial={false} mode="popLayout">
            {shares.map((s) => (
              <motion.li
                key={s.id}
                layout="position"
                className={styles.person}
                initial={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: -20, filter: "blur(4px)", transition: { duration: 0.18, ease } }}
                transition={flow}
                onPointerEnter={() => setHover(s.id)}
                onPointerLeave={() => setHover(null)}
                data-paid={s.paid || undefined}
              >
                <span className={styles.dot} style={{ background: s.color }} data-up={hover === s.id || undefined} />
                <span className={styles.name}>{s.name}</span>
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => remove(s.id)}
                  disabled={s.paid || open.length < 2}
                  aria-label={`Remove ${s.name}`}
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="m5 5 6 6m0-6-6 6" />
                  </svg>
                </button>
                <span className={styles.amount}>
                  <Roll text={money(s.cents)} />
                </span>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={s.paid}
                  aria-label={`${s.name} has paid`}
                  className={styles.paid}
                  onClick={() => togglePaid(s.id)}
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path pathLength="1" d="M4.4 8.3 7 10.9l4.8-5.6" />
                  </svg>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>

        <div className={styles.foot}>
          <AnimatePresence initial={false} mode="popLayout">
            {adding ? (
              <motion.form
                key="field"
                className={styles.field}
                onSubmit={add}
                initial={{ opacity: 0, x: -8, filter: "blur(4px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: -8, filter: "blur(4px)", transition: { duration: 0.12 } }}
                transition={{ duration: 0.24, ease }}
              >
                <input
                  ref={field}
                  autoFocus
                  value={name}
                  maxLength={18}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Escape") return;
                    setName("");
                    setAdding(false);
                  }}
                  onBlur={() => !name.trim() && setAdding(false)}
                  placeholder="Their name"
                  aria-label="Name of the person to add"
                />
                <button type="submit" data-ready={name.trim() ? "" : undefined}>
                  Add
                </button>
              </motion.form>
            ) : (
              <motion.button
                key="add"
                type="button"
                className={styles.quiet}
                onClick={() => setAdding(true)}
                disabled={shares.length >= max || settled}
                initial={{ opacity: 0, x: 8, filter: "blur(4px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: 8, filter: "blur(4px)", transition: { duration: 0.12 } }}
                transition={{ duration: 0.24, ease }}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M8 3.5v9M3.5 8h9" />
                </svg>
                Add someone
              </motion.button>
            )}
          </AnimatePresence>
          <button
            type="button"
            className={styles.quiet}
            onClick={() => {
              setNote(null);
              commit(rebalance(shares, total, () => 1));
            }}
            disabled={isEven || settled}
          >
            Split evenly
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
