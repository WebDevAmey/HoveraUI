"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import styles from "./ring-chart-card.module.css";

export type RingSegment = { label: string; value: number; color?: string };

export type RingChartCardProps = HTMLAttributes<HTMLDivElement> & {
  title: string;
  /** Parts of the whole, in a fixed order; colour follows the part, never its size. */
  segments: RingSegment[];
  /** The whole the parts are measured against, such as total storage. Leftover shows as free track. */
  capacity?: number;
  /** Name for the leftover, shown in the legend. */
  remainderLabel?: string;
  format?: (value: number) => string;
};

// Validated categorical order: blue, orange, teal, pink (light and dark surfaces).
const PALETTE = ["#0a84ff", "#e8600c", "#0fa293", "#ff2d55"];
const R = 40;
const C = 2 * Math.PI * R;
const GAP = 1.3;
const share = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 });
/** How far, in viewBox units, the part in focus slides out from the centre. */
const LIFT = 2.4;

/** Eases a number toward its target so the centre figure rolls instead of snapping. */
function useRolling(target: number, duration = 420) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  const live = useRef(target);

  useEffect(() => {
    // With reduced motion the figure lands on the first frame.
    const length = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : duration;
    from.current = live.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / length);
      const eased = 1 - (1 - t) ** 4;
      const next = from.current + (target - from.current) * eased;
      live.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return Number.isInteger(target) ? Math.round(value) : Math.round(value * 10) / 10;
}

/**
 * Parts of a whole on a glossy ring, separated by thin surface gaps. The ring sweeps in once;
 * hovering a part or its legend row lifts it and brings its figure to the centre, and a click
 * on the row pins it.
 */
export function RingChartCard({
  title,
  segments,
  capacity,
  remainderLabel = "Free",
  format = (v) => String(v),
  className,
  ...props
}: RingChartCardProps) {
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const id = useId();

  const used = segments.reduce((sum, s) => sum + s.value, 0);
  const whole = Math.max(capacity ?? used, used) || 1;
  const active = hover ?? pinned;

  const lengths = segments.map((segment) => (segment.value / whole) * C);
  const arcs = segments.map((segment, i) => ({
    ...segment,
    color: segment.color ?? PALETTE[i % PALETTE.length],
    length: lengths[i],
    start: lengths.slice(0, i).reduce((sum, l) => sum + l, 0),
  })).map((arc) => {
    // Direction from the centre through the middle of the arc, measured clockwise from 12 o'clock.
    const angle = ((arc.start + arc.length / 2) / C) * 2 * Math.PI;
    return { ...arc, dx: Math.sin(angle) * LIFT, dy: -Math.cos(angle) * LIFT };
  });

  const focus = active != null ? arcs[active] : null;
  const figure = useRolling(focus ? focus.value : used);

  return (
    <div className={cn(styles.card, className)} {...props}>
      <h3 className={styles.title}>{title}</h3>

      <div className={styles.body}>
        <div className={styles.ring}>
          <svg viewBox="0 0 100 100" className={styles.svg} role="img" aria-labelledby={`${id}-center`} aria-describedby={`${id}-table`}>
            <defs>
              <linearGradient id={`${id}-gloss`} x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
                <stop offset="0.45" stopColor="#fff" stopOpacity="0.04" />
                <stop offset="0.55" stopColor="#000" stopOpacity="0" />
                <stop offset="1" stopColor="#000" stopOpacity="0.16" />
              </linearGradient>
              <mask id={`${id}-sweep`}>
                <circle className={styles.sweep} cx="50" cy="50" r={R} strokeDasharray={C} strokeDashoffset={0} transform="rotate(-90 50 50)" />
              </mask>
            </defs>

            <circle className={styles.track} cx="50" cy="50" r={R} />

            <g mask={`url(#${id}-sweep)`} onPointerLeave={() => setHover(null)}>
              {arcs.map((arc, i) => (
                <g
                  key={arc.label}
                  className={styles.part}
                  data-dim={(active != null && active !== i) || undefined}
                  data-active={active === i || undefined}
                  style={{ "--dx": `${arc.dx}px`, "--dy": `${arc.dy}px` } as CSSProperties}
                >
                  <circle
                    className={styles.arc}
                    cx="50"
                    cy="50"
                    r={R}
                    stroke={arc.color}
                    strokeDasharray={`${Math.max(0, arc.length - GAP)} ${C}`}
                    strokeDashoffset={-arc.start}
                    transform="rotate(-90 50 50)"
                    onPointerEnter={() => setHover(i)}
                  />
                  <circle
                    className={styles.gloss}
                    cx="50"
                    cy="50"
                    r={R}
                    stroke={`url(#${id}-gloss)`}
                    strokeDasharray={`${Math.max(0, arc.length - GAP)} ${C}`}
                    strokeDashoffset={-arc.start}
                    transform="rotate(-90 50 50)"
                  />
                </g>
              ))}
            </g>
          </svg>

          <div id={`${id}-center`} className={styles.center} aria-live="polite">
            <span className={styles.centerValue} aria-hidden="true">
              {format(figure)}
            </span>
            <span className={styles.sr}>{format(focus ? focus.value : used)}</span>
            <span className={styles.centerLabel} key={focus ? `l${active}` : "label"}>
              {focus ? `${focus.label} · ${share.format(focus.value / whole)}` : capacity ? `of ${format(capacity)} used` : "in total"}
            </span>
          </div>
        </div>

        <ul className={styles.legend} onPointerLeave={() => setHover(null)}>
          {arcs.map((arc, i) => (
            <li key={arc.label}>
              <button
                type="button"
                className={styles.row}
                aria-pressed={pinned === i}
                data-dim={(active != null && active !== i) || undefined}
                onPointerEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => setPinned((p) => (p === i ? null : i))}
              >
                <span className={styles.swatch} data-active={active === i || undefined} style={{ "--c": arc.color } as CSSProperties} aria-hidden="true" />
                <span className={styles.name}>{arc.label}</span>
                <span className={styles.value}>{format(arc.value)}</span>
              </button>
            </li>
          ))}
          {capacity != null && capacity > used && (
            <li className={styles.free}>
              <span className={styles.swatch} data-free aria-hidden="true" />
              <span className={styles.name}>{remainderLabel}</span>
              <span className={styles.value}>{format(capacity - used)}</span>
            </li>
          )}
        </ul>
      </div>

      <table id={`${id}-table`} className={styles.sr}>
        <caption>{title}</caption>
        <tbody>
          {arcs.map((arc) => (
            <tr key={arc.label}>
              <th scope="row">{arc.label}</th>
              <td>{format(arc.value)}</td>
              <td>{share.format(arc.value / whole)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
