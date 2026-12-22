"use client";

import { memo, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./house-seats.module.css";

export type SeatTier = {
  id: string;
  name: string;
  /** Price of one seat, in whole currency units. */
  price: number;
  /** Colour of these seats on the plan. */
  color: string;
  /** How many rows this tier has, counted back from the stage. */
  rows: number;
};

export type HouseSeat = { id: string; row: string; number: number; tier: SeatTier };

export type HouseSeatsProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  /** Tiers from the stage back. Their rows make the plan. */
  tiers: SeatTier[];
  /** Seats already sold, as row and number: "B4". */
  taken?: string[];
  defaultSelected?: string[];
  /** Most seats one person can pick. */
  max?: number;
  /** A straight-on photo of the stage. It turns to show the view from each seat. */
  view: { src: string; alt: string };
  currency?: string;
  locale?: string;
  onChange?: (seats: HouseSeat[]) => void;
  /** Called by the main button. Resolve to false if the seats went to someone else. */
  onReserve?: (seats: HouseSeat[]) => Promise<boolean | void> | boolean | void;
};

type Placed = HouseSeat & { x: number; y: number; angle: number; depth: number; index: number; rowIndex: number };

const ease = [0.23, 1, 0.32, 1] as const;
const flow = { type: "spring", stiffness: 380, damping: 32, mass: 0.9 } as const;
const turn = { stiffness: 120, damping: 22, mass: 0.9 };

const W = 520;
const CX = W / 2;
const CY = 0;
const FIRST = 104;
const PITCH = 29;
const SPREAD = 1.1;

/** Rows are arcs around the stage, so every seat faces it. */
function place(tiers: SeatTier[]): Placed[] {
  const rows = tiers.flatMap((tier) => Array.from({ length: tier.rows }, () => tier));
  const out: Placed[] = [];
  rows.forEach((tier, r) => {
    const radius = FIRST + r * PITCH;
    const row = String.fromCharCode(65 + r);
    // Two aisles split each row in three; the middle block is the widest.
    const aisle = 15 / radius;
    const blocks = [
      [-SPREAD, -0.42 - aisle],
      [-0.42 + aisle, 0.42 - aisle],
      [0.42 + aisle, SPREAD],
    ];
    let number = 1;
    for (const [from, to] of blocks) {
      const count = Math.max(1, Math.floor(((to - from) * radius) / 22) + 1);
      for (let n = 0; n < count; n++) {
        const angle = count === 1 ? (from + to) / 2 : from + ((to - from) * n) / (count - 1);
        out.push({
          id: `${row}${number}`,
          row,
          number,
          tier,
          angle,
          depth: rows.length < 2 ? 0 : r / (rows.length - 1),
          x: Math.round((CX + Math.sin(angle) * radius) * 10) / 10,
          y: Math.round((CY + Math.cos(angle) * radius) * 10) / 10,
          index: out.length,
          rowIndex: r,
        });
        number++;
      }
    }
  });
  return out;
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

const Seat = memo(function Seat({
  seat,
  uid,
  taken,
  picked,
  active,
  faded,
  label,
}: {
  seat: Placed;
  uid: string;
  taken: boolean;
  picked: boolean;
  active: boolean;
  faded: boolean;
  label: string;
}) {
  return (
    <g
      id={uid}
      role="option"
      aria-selected={picked}
      aria-disabled={taken || undefined}
      aria-label={label}
      transform={`translate(${seat.x} ${seat.y})`}
      className={styles.seat}
      data-taken={taken || undefined}
      data-picked={picked || undefined}
      data-active={active || undefined}
      data-faded={faded || undefined}
      style={{ "--hs-tone": seat.tier.color } as CSSProperties}
    >
      {/* The plan moves this group directly as the pointer passes. */}
      <g className={styles.lean} data-seat={seat.index}>
        <circle className={styles.halo} r="8" />
        <g className={styles.body}>
          <circle className={styles.disc} r="8" />
          <path className={styles.tick} pathLength="1" d="M-3.6.3-1.1 2.8 3.7-2.6" />
        </g>
      </g>
    </g>
  );
});

/**
 * Choose seats on a curved plan. Seats swell toward the pointer, a sight line runs
 * from the one under it to the stage, and the photo turns to show the view from there.
 * Picks drop into a row of tickets with a running total.
 */
export function HouseSeats({
  tiers,
  taken = [],
  defaultSelected = [],
  max = 6,
  view,
  currency = "USD",
  locale = "en-US",
  onChange,
  onReserve,
  className,
  id = "house",
  ...props
}: HouseSeatsProps) {
  const reduce = useReducedMotion();
  const plan = useRef<SVGSVGElement>(null);
  const seats = useMemo(() => place(tiers), [tiers]);
  const byId = useMemo(() => new Map(seats.map((s) => [s.id, s])), [seats]);
  const sold = useMemo(() => new Set(taken), [taken]);
  const [picked, setPicked] = useState<string[]>(defaultSelected);
  const [hover, setHover] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [tier, setTier] = useState<string | null>(null);
  const [status, setStatus] = useState<"choosing" | "reserving" | "reserved">("choosing");
  const [note, setNote] = useState<string | null>(null);
  const [nudge, setNudge] = useState(0);

  const rows = Math.max(...seats.map((s) => s.rowIndex)) + 1;
  const height = CY + FIRST + (rows - 1) * PITCH + 16;
  const first = seats.find((s) => s.rowIndex === Math.floor(rows / 2) && s.angle > -0.05) ?? seats[0];
  const shownId = hover ?? (focused ? cursor : null) ?? picked[picked.length - 1] ?? first.id;
  const shown = byId.get(shownId) ?? first;
  const locked = status !== "choosing";

  // One viewer, moving between seats: angle, distance and the sight line share a spring.
  const angle = useSpring(shown.angle, turn);
  const depth = useSpring(shown.depth, turn);
  const sx = useSpring(shown.x, { stiffness: 420, damping: 36, mass: 0.7 });
  const sy = useSpring(shown.y, { stiffness: 420, damping: 36, mass: 0.7 });
  const rotateY = useTransform(angle, (a) => a * -24);
  const x = useTransform(angle, (a) => `${a * -7}%`);
  const scale = useTransform(depth, [0, 1], [1.62, 1.16]);
  const y = useTransform(depth, [0, 1], ["5%", "-2%"]);

  const fmt = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 });
  const chosen = picked.map((p) => byId.get(p)).filter((s): s is Placed => !!s);
  const total = chosen.reduce((sum, s) => sum + s.tier.price, 0);

  const look = (s: Placed) => {
    const move = reduce ? "jump" : "set";
    angle[move](s.angle);
    depth[move](s.depth);
    sx[move](s.x);
    sy[move](s.y);
  };

  /** Finds the seat nearest the pointer, so small seats stay easy to hit on a phone. */
  const nearest = (e: PointerEvent<SVGSVGElement>, reach: number) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const py = ((e.clientY - box.top) / box.height) * height;
    let best: Placed | null = null;
    let near = reach;
    for (const s of seats) {
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < near) {
        near = d;
        best = s;
      }
    }
    return { best, px, py };
  };

  /** Seats around the pointer swell and shuffle out of its way, like a hand through beads. */
  const stir = (px: number, py: number) => {
    if (reduce) return;
    plan.current?.querySelectorAll<SVGGElement>("[data-seat]").forEach((el) => {
      const s = seats[Number(el.dataset.seat)];
      const dx = s.x - px;
      const dy = s.y - py;
      const d = Math.hypot(dx, dy);
      const force = Math.max(0, 1 - d / 62) ** 2;
      const push = d > 12 ? force * 7 : 0;
      el.style.transform = force ? `translate(${(dx / d) * push || 0}px, ${(dy / d) * push || 0}px) scale(${1 + force * 0.34})` : "";
    });
  };

  const calm = () => {
    plan.current?.querySelectorAll<SVGGElement>("[data-seat]").forEach((el) => {
      el.style.transform = "";
    });
    setHover(null);
    const last = byId.get(picked[picked.length - 1] ?? "");
    look(last ?? first);
  };

  function onMove(e: PointerEvent<SVGSVGElement>) {
    if (e.pointerType !== "mouse" || locked) return;
    const { best, px, py } = nearest(e, 20);
    stir(px, py);
    if (best && best.id !== hover) {
      setHover(best.id);
      look(best);
    } else if (!best && hover) setHover(null);
  }

  function commit(next: string[]) {
    setPicked(next);
    onChange?.(next.map((p) => byId.get(p)).filter((s): s is Placed => !!s));
  }

  function toggle(s: Placed) {
    if (locked) return;
    look(s);
    setCursor(s.id);
    if (picked.includes(s.id)) {
      setNote(null);
      commit(picked.filter((p) => p !== s.id));
    } else if (sold.has(s.id)) {
      setNote(`Row ${s.row}, seat ${s.number} is taken`);
      setNudge((n) => n + 1);
    } else if (picked.length >= max) {
      setNote(`${max} seats is the most in one go`);
      setNudge((n) => n + 1);
    } else {
      setNote(null);
      if (!reduce && "vibrate" in navigator) navigator.vibrate(8);
      commit([...picked, s.id]);
    }
  }

  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (locked) return;
    const at = byId.get(cursor ?? "") ?? shown;
    let next: Placed | undefined;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const n = seats[at.index + (e.key === "ArrowLeft" ? -1 : 1)];
      next = n?.rowIndex === at.rowIndex ? n : at;
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      const row = seats.filter((s) => s.rowIndex === at.rowIndex + (e.key === "ArrowUp" ? -1 : 1));
      next = row.length ? row.reduce((a, b) => (Math.abs(b.angle - at.angle) < Math.abs(a.angle - at.angle) ? b : a)) : at;
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle(at);
      return;
    } else return;
    e.preventDefault();
    setFocused(true);
    setHover(null);
    setCursor(next.id);
    look(next);
  }

  async function reserve() {
    if (status === "reserved") {
      setStatus("choosing");
      return;
    }
    if (!chosen.length || status === "reserving") return;
    setStatus("reserving");
    setNote(null);
    let ok: boolean | void = true;
    try {
      ok = await onReserve?.(chosen);
    } catch {
      ok = false;
    }
    if (ok === false) {
      setStatus("choosing");
      setNote("Those seats just went. Pick others and try again");
      setNudge((n) => n + 1);
    } else setStatus("reserved");
  }

  const action = status === "reserving" ? "Reserving" : status === "reserved" ? "Change seats" : "Reserve";
  const message =
    note ??
    (status === "reserved"
      ? `${chosen.length === 1 ? "Your seat is" : `Your ${chosen.length} seats are`} reserved`
      : sold.has(shown.id)
        ? `Row ${shown.row}, seat ${shown.number}, taken`
        : `Row ${shown.row}, seat ${shown.number}, ${fmt.format(shown.tier.price)}`);

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} data-status={status} id={id} {...props}>
        <div className={styles.view}>
          <motion.div className={styles.scene} style={{ rotateY, x, y, scale }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={view.src} alt={view.alt} draggable={false} />
          </motion.div>
        </div>
        <div className={styles.caption}>
          <span key={nudge} aria-live="polite" data-nudge={nudge > 0 || undefined}>
            {message}
          </span>
          <div className={styles.tiers} role="group" aria-label="Highlight a price">
            {tiers.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={tier === t.id}
                aria-label={`${t.name}, ${fmt.format(t.price)}`}
                onClick={() => setTier(tier === t.id ? null : t.id)}
              >
                <i style={{ background: t.color }} />
                {fmt.format(t.price)}
              </button>
            ))}
          </div>
        </div>

        <svg
          ref={plan}
          className={styles.plan}
          viewBox={`0 0 ${W} ${height}`}
          role="listbox"
          aria-multiselectable="true"
          aria-label="Seating plan"
          aria-activedescendant={focused ? `${id}-${(byId.get(cursor ?? "") ?? shown).id}` : undefined}
          aria-disabled={locked || undefined}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={calm}
          onClick={(e) => {
            const { best } = nearest(e as unknown as PointerEvent<SVGSVGElement>, 24);
            if (best) toggle(best);
          }}
          onKeyDown={onKey}
          onFocus={(e) => {
            setFocused(e.currentTarget.matches(":focus-visible"));
            if (!cursor) setCursor(shown.id);
          }}
          onBlur={() => setFocused(false)}
        >
          <path className={styles.stage} d={`M${CX - 82} 14Q${CX} 62 ${CX + 82} 14`} />
          <text className={styles.stageLabel} x={CX} y="16">
            Stage
          </text>
          <motion.line className={styles.sight} x1={CX} y1="44" x2={sx} y2={sy} data-on={(hover !== null || focused) && !locked ? "" : undefined} />
          {seats.map((s) => (
            <Seat
              key={s.id}
              seat={s}
              uid={`${id}-${s.id}`}
              taken={sold.has(s.id)}
              picked={picked.includes(s.id)}
              active={focused && !hover && cursor === s.id}
              faded={(tier !== null && tier !== s.tier.id) || (status === "reserved" && !picked.includes(s.id))}
              label={`Row ${s.row}, seat ${s.number}, ${fmt.format(s.tier.price)}${sold.has(s.id) ? ", taken" : ""}`}
            />
          ))}
        </svg>

        <div className={styles.foot}>
          <div className={styles.tickets}>
            <AnimatePresence initial={false} mode="popLayout">
              {chosen.length === 0 && (
                <motion.span
                  key="empty"
                  className={styles.empty}
                  initial={{ opacity: 0, filter: "blur(4px)" }}
                  animate={{ opacity: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, filter: "blur(4px)", transition: { duration: 0.12 } }}
                  transition={{ duration: 0.24, ease }}
                >
                  Pick up to {max} seats
                </motion.span>
              )}
              {chosen.map((s) => (
                <motion.button
                  key={s.id}
                  layout
                  type="button"
                  className={styles.ticket}
                  style={{ "--hs-tone": s.tier.color } as CSSProperties}
                  onClick={() => toggle(s)}
                  disabled={locked}
                  aria-label={`Remove row ${s.row}, seat ${s.number}`}
                  initial={{ opacity: 0, y: -18, scale: 0.9, rotate: -4 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, y: 14, scale: 0.94, transition: { duration: 0.16, ease } }}
                  transition={flow}
                >
                  <span>{s.id}</span>
                  <svg viewBox="0 0 12 12" aria-hidden="true">
                    <path d="m3.5 3.5 5 5m0-5-5 5" />
                  </svg>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
          <span className={styles.total} data-empty={!chosen.length || undefined}>
            <Roll text={fmt.format(total)} />
          </span>
          <button
            type="button"
            className={styles.reserve}
            onClick={reserve}
            disabled={!chosen.length}
            aria-busy={status === "reserving" || undefined}
            data-status={status}
          >
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={action}
                initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -12, filter: "blur(4px)", transition: { duration: 0.14 } }}
                transition={{ duration: 0.26, ease }}
              >
                {action}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
