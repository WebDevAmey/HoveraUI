"use client";

import { useId, useState, type CSSProperties, type HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import styles from "./bar-chart-card.module.css";

export type BarDatum = {
  /** Short label under the bar, such as Mon. */
  label: string;
  value: number;
  /** Longer name for the readout and screen readers, such as Monday 2 Dec. */
  name?: string;
};

export type BarChartCardProps = HTMLAttributes<HTMLDivElement> & {
  title: string;
  data: BarDatum[];
  /** The bar in focus when nothing is hovered or pinned. Defaults to the last. */
  highlight?: number;
  /** A target drawn as a quiet dashed line across the plot. */
  goal?: number;
  /** Top of the scale. Defaults to a round number just above the data. */
  max?: number;
  /** Formats values in the headline, the value pill and the goal label. */
  format?: (value: number) => string;
  /** Text under the headline, for example the daily average. Receives the total and mean. */
  caption?: (total: number, mean: number) => string;
  /** Bar colour. Defaults to a vivid orange. */
  color?: string;
};

function niceMax(value: number) {
  if (value <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * exp >= value) ?? 10;
  return step * exp;
}

/**
 * A run of glossy columns in one vivid hue. A glass lane glides behind whichever bar is in
 * focus, the bar swells and catches a sweep of light, and a pill above it reads its value.
 * Click a bar to pin it; the headline follows the bar in focus.
 */
export function BarChartCard({
  title,
  data,
  highlight,
  goal,
  max: maxProp,
  format = (v) => String(v),
  caption,
  color = "#ff6a1a",
  className,
  style,
  ...props
}: BarChartCardProps) {
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const id = useId();
  const current = highlight ?? data.length - 1;
  const active = hover ?? pinned ?? current;
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const mean = data.length ? total / data.length : 0;
  const max = maxProp ?? niceMax(Math.max(...data.map((d) => d.value), goal ?? 0) * 1.08);

  const focused = hover ?? pinned;
  const focus = focused != null ? data[focused] : null;
  const delta = focus && goal != null ? focus.value - goal : null;

  return (
    <div className={cn(styles.card, className)} style={{ "--series": color, "--n": data.length, ...style } as CSSProperties} {...props}>
      <div className={styles.head}>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.hero} key={focus ? `v${focused}` : "total"}>
          {format(focus ? focus.value : total)}
        </p>
        <p className={styles.caption} key={focus ? `c${focused}` : "caption"}>
          {focus ? (
            <>
              {focus.name ?? focus.label}
              {delta != null && (
                <span className={styles.delta} data-dir={delta >= 0 ? "up" : "down"}>
                  {delta >= 0 ? "+" : "−"}
                  {format(Math.abs(delta))} {delta >= 0 ? "over" : "under"} goal
                </span>
              )}
            </>
          ) : (
            (caption?.(total, mean) ?? " ")
          )}
        </p>
      </div>

      <div className={styles.chart}>
        <div className={styles.plot} data-hovering={hover != null || undefined} onPointerLeave={() => setHover(null)}>
          {/* One glass lane for the whole plot: it glides to the bar in focus instead of each bar lighting its own. */}
          <span className={styles.lane} style={{ "--at": active } as CSSProperties} aria-hidden="true" />

          {goal != null && (
            <div className={styles.goal} style={{ bottom: `${(goal / max) * 100}%` }} aria-hidden="true">
              <span className={styles.goalLabel}>Goal {format(goal)}</span>
            </div>
          )}

          <div className={styles.bars} role="list" aria-label={`${title}, ${data.length} bars`}>
            {data.map((d, i) => {
              const met = goal != null && d.value >= goal;
              const height = Math.max((d.value / max) * 100, 2);
              return (
                <div key={d.label} className={styles.slot} role="listitem">
                  <button
                    type="button"
                    className={styles.hit}
                    aria-label={`${d.name ?? d.label}: ${format(d.value)}${met ? ", goal met" : ""}`}
                    aria-pressed={pinned === i}
                    data-active={i === active || undefined}
                    onPointerEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    onClick={() => setPinned((p) => (p === i ? null : i))}
                  >
                    <span className={styles.bar} data-met={met || undefined} style={{ height: `${height}%`, "--i": i } as CSSProperties}>
                      <span className={styles.shine} />
                    </span>
                  </button>
                  <span className={styles.pill} style={{ bottom: `calc(${height}% + 8px)` }} aria-hidden="true">
                    {format(d.value)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className={styles.xAxis} aria-hidden="true">
          {data.map((d, i) => (
            <span key={d.label} data-active={i === active || undefined} data-pinned={pinned === i || undefined}>
              {d.label}
            </span>
          ))}
        </div>
      </div>

      <table id={`${id}-table`} className={styles.sr}>
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.name ?? d.label}</th>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
