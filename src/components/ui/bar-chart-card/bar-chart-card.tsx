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
  /** The bar drawn in colour when nothing is hovered. Defaults to the last. */
  highlight?: number;
  /** A target drawn as a quiet dashed line across the plot. */
  goal?: number;
  /** Top of the scale. Defaults to a round number just above the data. */
  max?: number;
  /** Formats values in the headline and goal label. */
  format?: (value: number) => string;
  /** Text under the headline, for example the daily average. Receives the total and mean. */
  caption?: (total: number, mean: number) => string;
  /** Colour of the highlighted bar. */
  color?: string;
};

function niceMax(value: number) {
  if (value <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * exp >= value) ?? 10;
  return step * exp;
}

/**
 * A short run of flat columns: one in colour, the rest a quiet neutral. Pointing at or
 * focusing a bar moves the colour to it and puts its value in the headline, so the plot
 * itself carries no axis, tooltip or chrome.
 */
export function BarChartCard({
  title,
  data,
  highlight,
  goal,
  max: maxProp,
  format = (v) => String(v),
  caption,
  color = "#e8600c",
  className,
  style,
  ...props
}: BarChartCardProps) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const current = highlight ?? data.length - 1;
  const active = hover ?? current;
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const mean = data.length ? total / data.length : 0;
  const max = maxProp ?? niceMax(Math.max(...data.map((d) => d.value), goal ?? 0) * 1.08);

  const focus = hover != null ? data[hover] : null;
  const delta = focus && goal != null ? focus.value - goal : null;

  return (
    <div className={cn(styles.card, className)} style={{ "--series": color, ...style } as CSSProperties} {...props}>
      <div className={styles.head}>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.hero} key={focus ? `v${hover}` : "total"}>
          {format(focus ? focus.value : total)}
        </p>
        <p className={styles.caption} key={focus ? `c${hover}` : "caption"}>
          {focus
            ? `${focus.name ?? focus.label}${delta != null ? ` · ${format(Math.abs(delta))} ${delta >= 0 ? "over" : "under"} goal` : ""}`
            : caption?.(total, mean) ?? " "}
        </p>
      </div>

      <div className={styles.chart}>
        <div className={styles.plot} onPointerLeave={() => setHover(null)}>
          {goal != null && (
            <div className={styles.goal} style={{ bottom: `${(goal / max) * 100}%` }} aria-hidden="true">
              <span className={styles.goalLabel}>Goal {format(goal)}</span>
            </div>
          )}

          <div className={styles.bars} role="list" aria-label={`${title}, ${data.length} bars`}>
            {data.map((d, i) => {
              const met = goal != null && d.value >= goal;
              return (
                <div key={d.label} className={styles.slot} role="listitem">
                  <button
                    type="button"
                    className={styles.hit}
                    aria-label={`${d.name ?? d.label}: ${format(d.value)}${met ? ", goal met" : ""}`}
                    onPointerEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                  >
                    <span
                      className={styles.bar}
                      data-active={i === active || undefined}
                      style={{ height: `${Math.max((d.value / max) * 100, 1.5)}%`, "--i": i } as CSSProperties}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className={styles.xAxis} aria-hidden="true">
          {data.map((d, i) => (
            <span key={d.label} data-active={i === active || undefined}>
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
