"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./rolling-number.module.css";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/* A snappy spring (about 350ms, a touch of bounce) written as stiffness and damping so a wheel can be retargeted mid spin. */
const ROOT = (2 * Math.PI) / (0.35 * 1.2);
const STIFFNESS = ROOT * ROOT;
const DAMPING = 2 * (1 - 0.12) * ROOT;
/** How long a leaving column takes to close before it is dropped. */
const LEAVE_MS = 240;

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isDigit = (char: string) => char >= "0" && char <= "9";

type Part = { key: string; digit: number } | { key: string; text: string };
type Item = { part: Part; enter?: boolean; leave?: boolean };

/** Digits are keyed by place value and the text around them by side, so $950 → $1,000 opens a column and a comma while the rest roll. */
function partsOf(text: string): Part[] {
  const chars = [...text];
  const first = chars.findIndex(isDigit);
  const last = chars.length - 1 - [...chars].reverse().findIndex(isDigit);
  let place = chars.filter(isDigit).length;
  return chars.map((char, index): Part => {
    if (first < 0 || index < first) return { key: `p${index}${char}`, text: char };
    if (index > last) return { key: `s${chars.length - index}${char}`, text: char };
    if (isDigit(char)) return { key: `d${--place}`, digit: Number(char) };
    return { key: `g${place}${char}`, text: char };
  });
}

/** Lays the new parts out and keeps the ones that left in their old places, marked to close. */
function merge(previous: Item[], next: Part[]): Item[] {
  const nextKeys = new Set(next.map((p) => p.key));
  const oldKeys = new Set(previous.filter((i) => !i.leave).map((i) => i.part.key));
  const result: Item[] = next.map((part) => ({ part, enter: !oldKeys.has(part.key) }));
  let anchor = -1;
  for (const item of previous) {
    if (item.leave) continue;
    if (nextKeys.has(item.part.key)) {
      anchor = result.findIndex((r) => r.part.key === item.part.key);
    } else {
      result.splice(anchor + 1, 0, { part: item.part, leave: true });
      anchor += 1;
    }
  }
  return result;
}

/** Where each digit on the wheel sits for a wheel position: its distance sets its offset, how clear it is, and whether it shows. */
function glyphStyle(digit: number, position: number): CSSProperties {
  const offset = ((((digit - position) % 10) + 15) % 10) - 5;
  const distance = Math.abs(offset);
  return {
    transform: `translateY(${(offset * 1.05).toFixed(3)}em)`,
    opacity: Math.max(0, 1 - distance ** 1.5 * 1.1),
    filter: distance < 0.02 || distance >= 1 ? "none" : `blur(${(distance * 1.5).toFixed(2)}px)`,
    visibility: distance >= 1 ? "hidden" : "visible",
  };
}

/** An odometer wheel. It turns the way the value moved, wraps 9 → 0, and retargets mid spin when the value keeps changing. */
function Wheel({ digit, direction }: { digit: number; direction: number }) {
  const glyphs = useRef<(HTMLSpanElement | null)[]>([]);
  const wheel = useRef({ digit, target: digit, position: digit, velocity: 0, frame: 0 });
  // Glyphs render at the mount digit; after that the spring paints them directly, so React never fights it.
  const [initial] = useState(digit);

  useIsoLayoutEffect(() => {
    const state = wheel.current;
    if (state.digit === digit) return;
    state.target += direction > 0 ? (digit - state.digit + 10) % 10 : -((state.digit - digit + 10) % 10);
    state.digit = digit;

    const paint = () => {
      glyphs.current.forEach((node, d) => {
        if (node) Object.assign(node.style, glyphStyle(d, state.position));
      });
    };

    if (reducedMotion()) {
      cancelAnimationFrame(state.frame);
      state.frame = 0;
      state.position = state.target;
      state.velocity = 0;
      paint();
      return;
    }
    if (state.frame) return; // Already spinning: the loop picks up the new target.

    let last = performance.now();
    const step = (now: number) => {
      // Integrate in small fixed steps over the real elapsed time, so dropped frames keep the timing instead of slowing the roll.
      let elapsed = Math.min(0.25, (now - last) / 1000);
      last = now;
      while (elapsed > 0) {
        const dt = Math.min(elapsed, 1 / 240);
        const force = -STIFFNESS * (state.position - state.target) - DAMPING * state.velocity;
        state.velocity += force * dt;
        state.position += state.velocity * dt;
        elapsed -= dt;
      }
      if (Math.abs(state.velocity) < 0.02 && Math.abs(state.position - state.target) < 0.002) {
        state.position = state.target;
        state.velocity = 0;
        state.frame = 0;
        paint();
        return;
      }
      paint();
      state.frame = requestAnimationFrame(step);
    };
    state.frame = requestAnimationFrame(step);
  }, [digit, direction]);

  useEffect(() => {
    const state = wheel.current;
    return () => cancelAnimationFrame(state.frame);
  }, []);

  return (
    <>
      <span className={styles.sizer}>0</span>
      {DIGITS.map((d) => (
        <span
          key={d}
          ref={(node) => {
            glyphs.current[d] = node;
          }}
          className={styles.glyph}
          style={glyphStyle(d, initial)}
        >
          {d}
        </span>
      ))}
    </>
  );
}

export type RollingNumberProps = {
  /** The number shown; its direction of change sets which way the digits turn. */
  value: number;
  /** The formatted text. Digits in it roll; everything else slides in and out. */
  text: string;
  className?: string;
};

/**
 * A formatted number whose digits roll like an odometer in the direction the value moved.
 * New columns open and old ones close on their own, so 950 → 1,000 grows a digit and a comma.
 */
export function RollingNumber({ value, text, className }: RollingNumberProps) {
  const [trail, setTrail] = useState({ value, text, direction: 1, items: partsOf(text).map((part): Item => ({ part })) });

  if (trail.text !== text || trail.value !== value) {
    const direction = value === trail.value ? trail.direction : value > trail.value ? 1 : -1;
    setTrail({ value, text, direction, items: trail.text === text ? trail.items : merge(trail.items, partsOf(text)) });
  }

  const leaving = trail.items.some((i) => i.leave);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setTrail((t) => ({ ...t, items: t.items.filter((i) => !i.leave) })), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving, trail.items]);

  return (
    <span className={className ? `${styles.root} ${className}` : styles.root}>
      <span className={styles.sr}>{text}</span>
      <span className={styles.number} style={{ "--dir": trail.direction } as CSSProperties} aria-hidden="true">
        {trail.items.map(({ part, enter, leave }) => (
          <span
            key={leave ? `${part.key}-out` : part.key}
            className={"digit" in part ? styles.column : styles.symbol}
            data-enter={enter || undefined}
            data-leave={leave || undefined}
          >
            {"digit" in part ? <Wheel digit={part.digit} direction={trail.direction} /> : part.text}
          </span>
        ))}
      </span>
    </span>
  );
}
