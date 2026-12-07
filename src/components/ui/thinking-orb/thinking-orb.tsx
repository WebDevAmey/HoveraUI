"use client";

import { useId, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "./thinking-orb.module.css";

export const thinkingOrbVariants = [
  "matrix",
  "wave",
  "sparkle",
  "infinity",
  "helix",
  "atom",
  "signal",
  "scribe",
  "bloom",
  "hourglass",
  "cube",
  "divide",
  "tri",
  "constellation",
  "glance",
  "radar",
  "layers",
  "clock",
  "halftone",
  "tiles",
] as const;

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

const vars = (values: Record<string, string | number>) => values as CSSProperties;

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

const helix = [3, 6.6, 10.2, 13.8, 17.4, 21];

const halftone = [0, 1, 2, 3, 4].flatMap((row) =>
  [0, 1, 2, 3, 4].map((col) => ({ x: 3.2 + col * 4.4, y: 3.2 + row * 4.4, d: Math.hypot(row - 2, col - 2).toFixed(2) })),
);

const stars = [
  [4, 15.5],
  [9, 6.5],
  [15, 9.5],
  [20, 4.5],
  [17.5, 19],
];

const patterns: Record<ThinkingOrbVariant, (id: string) => ReactNode> = {
  matrix: () =>
    grid.map(({ x, y }, i) => (
      <rect
        key={i}
        x={x}
        y={y}
        width={6}
        height={6}
        rx={1.4}
        className={styles.flicker}
        style={vars({ "--d": `${flicker[i][0]}s`, "--o": `${flicker[i][1]}s` })}
      />
    )),

  wave: () =>
    grid.map(({ x, y, row, col }, i) => (
      <rect key={i} x={x} y={y} width={6} height={6} rx={1.4} className={styles.wave} style={vars({ "--i": row + col })} />
    )),

  sparkle: () => (
    <>
      <path className={styles.star} d="M14.5 3.5Q15.4 11.1 22.5 12Q15.4 12.9 14.5 20.5Q13.6 12.9 6.5 12Q13.6 11.1 14.5 3.5Z" />
      <circle className={styles.spark} cx={4} cy={4.5} r={1.3} style={vars({ "--i": 0 })} />
      <circle className={styles.spark} cx={2.5} cy={13} r={0.9} style={vars({ "--i": 1 })} />
      <circle className={styles.spark} cx={5} cy={20} r={1.1} style={vars({ "--i": 2 })} />
    </>
  ),

  infinity: () => {
    const d = "M12 12C9.6 8.8 3 8 3 12S9.6 15.2 12 12 21 8 21 12 14.4 15.2 12 12Z";
    return (
      <>
        <path d={d} pathLength={100} className={styles.track} />
        <path d={d} pathLength={100} className={styles.runner} />
      </>
    );
  },

  /* Two strands of beads turning around each other; size and opacity fake the depth. */
  helix: () =>
    helix.flatMap((x, i) => [
      <circle key={`a${i}`} cx={x} cy={12} r={1.7} className={styles.bead} style={vars({ "--i": i })} />,
      <circle key={`b${i}`} cx={x} cy={12} r={1.7} className={cn(styles.bead, styles.beadB)} style={vars({ "--i": i })} />,
    ]),

  /* Three orbits; each electron is a zero-length round-capped dash riding its ellipse. */
  atom: () => (
    <>
      {[0, 60, 120].map((angle, i) => (
        <g key={angle} transform={`rotate(${angle} 12 12)`}>
          <ellipse cx={12} cy={12} rx={10} ry={3.6} className={styles.shell} />
          <ellipse
            cx={12}
            cy={12}
            rx={10}
            ry={3.6}
            pathLength={100}
            className={styles.electron}
            style={vars({ "--d": `${[1.4, 1.9, 1.15][i]}s` })}
          />
        </g>
      ))}
      <circle cx={12} cy={12} r={2} className={styles.nucleus} />
    </>
  ),

  /* A trace running across a heartbeat line. */
  signal: () => {
    const d = "M1.5 12H6.5L8.5 8.5L11 17L13.5 5L16 14.5L17.5 12H22.5";
    return (
      <>
        <path d={d} pathLength={100} className={styles.trace} />
        <path d={d} pathLength={100} className={cn(styles.trace, styles.pulse)} />
      </>
    );
  },

  /* Three lines of text written one after another, then lifted away. */
  scribe: () => (
    <>
      <path d="M3.5 7H20.5" pathLength={1} className={cn(styles.ink, styles.ink1)} />
      <path d="M3.5 12H17.5" pathLength={1} className={cn(styles.ink, styles.ink2)} />
      <path d="M3.5 17H11" pathLength={1} className={cn(styles.ink, styles.ink3)} />
    </>
  ),

  /* Six petals swelling in turn while the flower slowly turns. */
  bloom: () => (
    <g className={styles.turn}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} transform={`rotate(${i * 60} 12 12)`}>
          <ellipse cx={12} cy={6.2} rx={2.3} ry={3.9} className={styles.petal} style={vars({ "--i": i })} />
        </g>
      ))}
    </g>
  ),

  /* Sand runs through, then the glass flips. */
  hourglass: () => (
    <g className={styles.glass}>
      <path
        className={styles.frame}
        d="M6.5 3.5H17.5M6.5 20.5H17.5M8 3.5C8 8 11 10 11 12S8 16 8 20.5M16 3.5C16 8 13 10 13 12S16 16 16 20.5"
      />
      <path className={styles.sandTop} d="M9.3 6H14.7L12 10.6Z" />
      <path className={styles.sandBottom} d="M9.3 19H14.7L12 14.4Z" />
      <path className={styles.stream} d="M12 11.2V18.6" />
    </g>
  ),

  /* An isometric cube with light walking around its faces. */
  cube: () => (
    <>
      <path className={styles.face} style={vars({ "--i": 0 })} d="M12 3.5L19.5 7.75L12 12L4.5 7.75Z" />
      <path className={styles.face} style={vars({ "--i": 1 })} d="M19.5 9.25L12.75 13.1V20.75L19.5 16.9Z" />
      <path className={styles.face} style={vars({ "--i": 2 })} d="M4.5 9.25L11.25 13.1V20.75L4.5 16.9Z" />
    </>
  ),

  /* A cell splitting and fusing; a goo filter melts the blobs together. */
  divide: (id) => (
    <>
      <defs>
        <filter id={id} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.3" />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" />
        </filter>
      </defs>
      <g filter={`url(#${id})`}>
        <g className={styles.turnFast}>
          <circle cx={12} cy={12} r={3.4} />
          <circle cx={12} cy={12} r={2.5} className={styles.blob} />
          <g transform="rotate(180 12 12)">
            <circle cx={12} cy={12} r={2.5} className={styles.blob} />
          </g>
        </g>
      </g>
    </>
  ),

  /* Three dots stepping a third of a turn, shrinking as they travel. */
  tri: () => (
    <g className={styles.tri}>
      {[
        [12, 5.5],
        [17.6, 15.25],
        [6.4, 15.25],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={2.4} className={styles.triDot} />
      ))}
    </g>
  ),

  /* Lines join the stars, hold, then slip away. */
  constellation: () => (
    <>
      <path pathLength={1} className={styles.join} d="M4 15.5L9 6.5L15 9.5L20 4.5M15 9.5L17.5 19" />
      {stars.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={1.5} className={styles.starDot} style={vars({ "--i": i })} />
      ))}
    </>
  ),

  /* An eye glancing left and right, with a blink. */
  glance: () => (
    <g className={styles.lid}>
      <path
        className={styles.eye}
        d="M2.5 12C5.2 7.3 8.4 5.5 12 5.5S18.8 7.3 21.5 12C18.8 16.7 15.6 18.5 12 18.5S5.2 16.7 2.5 12Z"
      />
      <circle cx={12} cy={12} r={3.2} className={styles.pupil} />
    </g>
  ),

  /* A sweep with a fading wake; contacts flare as it passes them. */
  radar: () => (
    <>
      <circle cx={12} cy={12} r={9.5} className={styles.scope} />
      <circle cx={12} cy={12} r={5} className={cn(styles.scope, styles.scopeInner)} />
      <g className={styles.sweep}>
        <path className={styles.wake} d="M12 12L12 2.5A9.5 9.5 0 0 0 5.28 5.28Z" />
        <path className={styles.beam} d="M12 12V2.5" />
      </g>
      <circle cx={16.4} cy={8.1} r={1.4} className={styles.blip} style={vars({ "--t": 0.134 })} />
      <circle cx={8.2} cy={15.4} r={1.4} className={styles.blip} style={vars({ "--t": 0.634 })} />
    </>
  ),

  /* Three planes breathing apart and settling back into a stack. */
  layers: () => (
    <>
      <path className={cn(styles.plane, styles.planeLine)} style={vars({ "--y": 5, "--i": 2 })} d="M12 8L20 12L12 16L4 12Z" />
      <path className={cn(styles.plane, styles.planeLine)} style={vars({ "--y": 0, "--i": 1 })} d="M12 8L20 12L12 16L4 12Z" />
      <path className={styles.plane} style={vars({ "--y": -5, "--i": 0 })} d="M12 8L20 12L12 16L4 12Z" />
    </>
  ),

  /* Two hands, one fast and one slow. */
  clock: () => (
    <>
      <circle cx={12} cy={12} r={9.5} className={styles.dial} />
      <path className={styles.ticks} d="M12 3.6V5M20.4 12H19M12 20.4V19M3.6 12H5" />
      <path className={cn(styles.hand, styles.hourHand)} d="M12 12V7.5" />
      <path className={cn(styles.hand, styles.minuteHand)} d="M12 12V4.8" />
      <circle cx={12} cy={12} r={1.4} />
    </>
  ),

  /* A 5×5 dot screen with a ripple running out from the centre. */
  halftone: () =>
    halftone.map(({ x, y, d }, i) => <circle key={i} cx={x} cy={y} r={1.6} className={styles.dot} style={vars({ "--d": d })} />),

  /* Four tiles flipping over in turn, clockwise. */
  tiles: () =>
    [
      [3, 3],
      [13, 3],
      [13, 13],
      [3, 13],
    ].map(([x, y], i) => (
      <rect key={i} x={x} y={y} width={8} height={8} rx={2} className={styles.tile} style={vars({ "--i": i })} />
    )),
};

/**
 * A small looping glyph that says "working on it" without words. Twenty patterns, from a
 * flickering dot matrix and a light lapping an infinity loop to a dividing cell and a glancing eye.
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
  const id = `orb${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <span
      role="status"
      aria-label={label}
      className={cn(styles.root, className)}
      style={{ "--size": `${size}px`, "--speed": speed, color, ...style } as CSSProperties}
      {...props}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={styles.svg}>
        {patterns[variant](id)}
      </svg>
    </span>
  );
}
