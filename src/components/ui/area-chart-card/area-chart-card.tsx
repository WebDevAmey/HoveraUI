"use client";

import { useId, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import styles from "./area-chart-card.module.css";
import { RollingNumber } from "./rolling-number";

export type AreaPoint = { label: string; value: number };
export type AreaRange = {
  id: string;
  /** Short name on the range switch, such as 7D. */
  label: string;
  points: AreaPoint[];
  /** Change against the previous period, as a fraction: 0.124 is +12.4%. */
  change?: number;
  /** Words after the change, such as "vs last week". */
  period?: string;
};

export type AreaChartCardProps = HTMLAttributes<HTMLDivElement> & {
  title: string;
  ranges: AreaRange[];
  defaultRange?: string;
  /** Formats values for the headline, ticks and tooltip. */
  format?: (value: number) => string;
  /** Formats axis ticks; defaults to a compact form of format. */
  formatTick?: (value: number) => string;
  /** Line colour. Defaults to a vivid blue. */
  color?: string;
  /** Roll every figure (headline, change, ticks, tooltip) digit by digit instead of swapping it. */
  rolling?: boolean;
};

const W = 100;
const H = 100;
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const plain = new Intl.NumberFormat("en-US");
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });

function niceMax(value: number) {
  if (value <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * exp >= value) ?? 10;
  return step * exp;
}

/** Monotone cubic through the points: smooth, and never overshoots past the data. */
function monotonePath(xs: number[], ys: number[]) {
  const n = xs.length;
  if (n === 0) return "";
  if (n === 1) return `M${xs[0]},${ys[0]}`;
  const dx = xs.slice(1).map((x, i) => x - xs[i]);
  const slope = ys.slice(1).map((y, i) => (y - ys[i]) / dx[i]);
  const tangent = ys.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const a = slope[i - 1];
    const b = slope[i];
    return a * b <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / a + (dx[i] + 2 * dx[i - 1]) / b);
  });
  let d = `M${xs[0]},${ys[0]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${xs[i] + h},${ys[i] + tangent[i] * h} ${xs[i + 1] - h},${ys[i + 1] - tangent[i + 1] * h} ${xs[i + 1]},${ys[i + 1]}`;
  }
  return d;
}

/**
 * One series over time on a soft wash of its own colour. The headline carries the period's
 * total and change; switching range redraws the line from the left, and a crosshair with a
 * tooltip follows the pointer or the arrow keys. Every figure rolls digit by digit as it changes.
 */
export function AreaChartCard({
  title,
  ranges,
  defaultRange,
  format = (v) => plain.format(v),
  formatTick,
  color = "#0a84ff",
  rolling = true,
  className,
  style,
  ...props
}: AreaChartCardProps) {
  const [rangeId, setRangeId] = useState(defaultRange ?? ranges[ranges.length - 1]?.id);
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const range = ranges.find((r) => r.id === rangeId) ?? ranges[0];
  const points = range?.points ?? [];
  const tick = formatTick ?? ((v: number) => compact.format(v));

  const total = points.reduce((sum, p) => sum + p.value, 0);
  const max = niceMax(Math.max(...points.map((p) => p.value), 0) * 1.08);
  const xs = points.map((_, i) => (points.length === 1 ? W / 2 : (i / (points.length - 1)) * W));
  const ys = points.map((p) => H - (p.value / max) * H);
  const line = monotonePath(xs, ys);
  const area = line ? `${line}L${W},${H}L0,${H}Z` : "";
  const ticks = [max, max / 2, 0];
  const labelEvery = Math.max(1, Math.ceil(points.length / 5));
  const active = hover ?? points.length - 1;
  const change = range?.change;
  const figure = (value: number, text: string) => (rolling ? <RollingNumber value={value} text={text} /> : text);

  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const t = (event.clientX - rect.left) / rect.width;
    setHover(Math.max(0, Math.min(points.length - 1, Math.round(t * (points.length - 1)))));
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step) {
      event.preventDefault();
      setHover((h) => Math.max(0, Math.min(points.length - 1, (h ?? points.length - 1) + step)));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setHover(event.key === "Home" ? 0 : points.length - 1);
    } else if (event.key === "Escape") setHover(null);
  };

  return (
    <div className={cn(styles.card, className)} style={{ "--series": color, ...style } as CSSProperties} {...props}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <h3 className={styles.title}>{title}</h3>
          <p className={styles.hero} key={rolling ? undefined : `v-${range?.id}`}>
            {figure(total, format(total))}
          </p>
          {change != null && (
            <p className={styles.change} key={rolling ? undefined : `c-${range?.id}`}>
              <span className={styles.delta} data-dir={change >= 0 ? "up" : "down"}>
                <svg viewBox="0 0 12 12" aria-hidden="true">
                  <path d={change >= 0 ? "M6 9.5v-7M3 5.5l3-3 3 3" : "M6 2.5v7M3 6.5l3 3 3-3"} />
                </svg>
                {figure(change, percent.format(change))}
              </span>
              {range?.period && <span className={styles.period}>{range.period}</span>}
            </p>
          )}
        </div>

        {ranges.length > 1 && (
          <div className={styles.switch} role="radiogroup" aria-label="Range" style={{ "--n": ranges.length, "--i": ranges.indexOf(range) } as CSSProperties}>
            <span className={styles.thumb} aria-hidden="true" />
            {ranges.map((r) => (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={r.id === range?.id}
                className={styles.option}
                onClick={() => {
                  setRangeId(r.id);
                  setHover(null);
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={styles.chart}>
        <div className={styles.yAxis} aria-hidden="true">
          {ticks.map((t, i) => (
            <span key={rolling ? i : t}>{figure(t, tick(t))}</span>
          ))}
        </div>

        <div
          className={styles.plot}
          role="img"
          tabIndex={0}
          aria-label={`${title}, ${range?.label}: ${points.length} points from ${points[0]?.label} to ${points.at(-1)?.label}, total ${format(total)}. Use left and right arrows to read each point.`}
          aria-describedby={`${id}-table`}
          onPointerMove={fromPointer}
          onPointerDown={fromPointer}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          {ticks.map((t) => (
            <span key={t} className={styles.grid} style={{ top: `${(1 - t / max) * 100}%` }} aria-hidden="true" />
          ))}

          <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" key={range?.id}>
            <defs>
              <linearGradient id={`${id}-wash`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={color} stopOpacity="0.26" />
                <stop offset="0.65" stopColor={color} stopOpacity="0.06" />
                <stop offset="1" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className={styles.area} d={area} fill={`url(#${id}-wash)`} />
          </svg>
          {/* The line sits in its own layer so its soft shadow is not stretched with the plot. */}
          <svg className={cn(styles.svg, styles.lineLayer)} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" key={`l-${range?.id}`}>
            <path className={styles.line} d={line} />
          </svg>

          {points.length > 0 && (
            <>
              <span
                className={styles.cross}
                data-on={hover != null || undefined}
                style={{ left: `${(xs[active] / W) * 100}%` }}
                aria-hidden="true"
              />
              <span
                className={styles.dot}
                style={{ left: `${(xs[active] / W) * 100}%`, top: `${(ys[active] / H) * 100}%` }}
                aria-hidden="true"
              />
              <div
                className={styles.tip}
                data-on={hover != null || undefined}
                data-side={xs[active] > W * 0.7 ? "left" : "right"}
                style={{ left: `${(xs[active] / W) * 100}%`, top: `${(ys[active] / H) * 100}%` }}
                aria-live="polite"
              >
                <span className={styles.tipLabel}>{points[active].label}</span>
                <span className={styles.tipValue}>{figure(points[active].value, format(points[active].value))}</span>
              </div>
            </>
          )}
        </div>

        <div className={styles.xAxis} aria-hidden="true">
          {points.map((p, i) =>
            i % labelEvery === 0 || i === points.length - 1 ? (
              <span key={p.label} style={{ left: `${(xs[i] / W) * 100}%` }} data-edge={i === 0 ? "start" : i === points.length - 1 ? "end" : undefined}>
                {p.label}
              </span>
            ) : null,
          )}
        </div>
      </div>

      <table id={`${id}-table`} className={styles.sr}>
        <caption>
          {title}, {range?.label}
        </caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.label}>
              <th scope="row">{p.label}</th>
              <td>{format(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
