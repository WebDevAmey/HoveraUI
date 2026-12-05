import type { CSSProperties, HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import styles from "./thinking-orb.module.css";

export const thinkingOrbVariants = ["matrix", "wave", "sparkle", "infinity", "orbit", "pulse", "bars"] as const;

export type ThinkingOrbVariant = (typeof thinkingOrbVariants)[number];

export type ThinkingOrbProps = HTMLAttributes<HTMLSpanElement> & {
  /** Which pattern to draw. */
  variant?: ThinkingOrbVariant;
  /** Width and height in pixels. */
  size?: number;
  /** Any CSS colour; defaults to the surrounding text colour. */
  color?: string;
  /** Multiplies the animation speed. 2 is twice as fast. */
  speed?: number;
  /** Announced to screen readers. */
  label?: string;
};

/** A 3×3 grid, positions for each cell. */
const grid = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => ({ row, col, x: 1 + col * 8, y: 1 + row * 8 })));

/** Fixed, uneven timings so the matrix flickers without looking like a loop. */
const flicker = [
  [1.3, -0.2],
  [1.7, -0.9],
  [1.1, -0.5],
  [1.9, -1.3],
  [1.4, -0.1],
  [1.6, -0.7],
  [1.2, -1.0],
  [1.8, -0.4],
  [1.5, -1.2],
];

const orbit = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
  return { cx: 12 + Math.cos(angle) * 8, cy: 12 + Math.sin(angle) * 8, i };
});

function Pattern({ variant }: { variant: ThinkingOrbVariant }) {
  switch (variant) {
    case "matrix":
      return grid.map(({ x, y }, i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width={6}
          height={6}
          rx={1.4}
          className={styles.flicker}
          style={{ "--d": `${flicker[i][0]}s`, "--o": `${flicker[i][1]}s` } as CSSProperties}
        />
      ));
    case "wave":
      return grid.map(({ x, y, row, col }, i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width={6}
          height={6}
          rx={1.4}
          className={styles.wave}
          style={{ "--i": row + col } as CSSProperties}
        />
      ));
    case "sparkle":
      return (
        <>
          <path className={styles.star} d="M14.5 3.5Q15.4 11.1 22.5 12Q15.4 12.9 14.5 20.5Q13.6 12.9 6.5 12Q13.6 11.1 14.5 3.5Z" />
          <circle className={styles.spark} cx={4} cy={4.5} r={1.3} style={{ "--i": 0 } as CSSProperties} />
          <circle className={styles.spark} cx={2.5} cy={13} r={0.9} style={{ "--i": 1 } as CSSProperties} />
          <circle className={styles.spark} cx={5} cy={20} r={1.1} style={{ "--i": 2 } as CSSProperties} />
        </>
      );
    case "infinity": {
      const d = "M12 12C9.6 8.8 3 8 3 12S9.6 15.2 12 12 21 8 21 12 14.4 15.2 12 12Z";
      return (
        <>
          <path d={d} pathLength={100} className={styles.track} />
          <path d={d} pathLength={100} className={styles.runner} />
        </>
      );
    }
    case "orbit":
      return orbit.map(({ cx, cy, i }) => (
        <circle key={i} cx={cx} cy={cy} r={2} className={styles.orbit} style={{ "--i": i } as CSSProperties} />
      ));
    case "pulse":
      return (
        <>
          <circle cx={12} cy={12} r={3.5} className={styles.ring} style={{ "--i": 0 } as CSSProperties} />
          <circle cx={12} cy={12} r={3.5} className={styles.ring} style={{ "--i": 1 } as CSSProperties} />
          <circle cx={12} cy={12} r={3} className={styles.core} />
        </>
      );
    case "bars":
      return [0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={2.5 + i * 5.25}
          y={4}
          width={3.5}
          height={16}
          rx={1.75}
          className={styles.bar}
          style={{ "--i": i } as CSSProperties}
        />
      ));
  }
}

/**
 * A small looping glyph that says "working on it" without words: a flickering dot matrix,
 * a diagonal wave, a twinkling sparkle, a light tracing an infinity loop, and a few more.
 */
export function ThinkingOrb({
  variant = "matrix",
  size = 20,
  color,
  speed = 1,
  label = "Thinking",
  className,
  style,
  ...props
}: ThinkingOrbProps) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn(styles.root, className)}
      style={{ "--size": `${size}px`, "--speed": speed, color, ...style } as CSSProperties}
      {...props}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={styles.svg}>
        <Pattern variant={variant} />
      </svg>
    </span>
  );
}
