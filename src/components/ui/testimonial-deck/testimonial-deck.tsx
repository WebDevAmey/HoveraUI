"use client";

import { useId, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./testimonial-deck.module.css";

export type Testimonial = {
  id: string;
  quote: string;
  name: string;
  role?: string;
  /** Initials or an image element. */
  avatar?: ReactNode;
  rating?: number;
};

export type TestimonialDeckProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  items: Testimonial[];
  /** How many cards show behind the top one. */
  depth?: number;
};

const ease = [0.23, 1, 0.32, 1] as const;
const settle = { type: "spring", stiffness: 380, damping: 32, mass: 0.9 } as const;

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
}

function Stars({ value }: { value: number }) {
  return (
    <span className={styles.stars} aria-label={`${value} out of 5`}>
      {Array.from({ length: 5 }, (_, n) => (
        <svg key={n} viewBox="0 0 16 16" aria-hidden="true" data-on={n < value || undefined} style={{ animationDelay: `${180 + n * 50}ms` }}>
          <path d="M8 1.6l1.9 4 4.4.5-3.3 3 .9 4.3L8 11.2l-3.9 2.2.9-4.3-3.3-3 4.4-.5z" />
        </svg>
      ))}
    </span>
  );
}

function Card({
  item,
  depth,
  top,
  onThrow,
}: {
  item: Testimonial;
  depth: number;
  top: boolean;
  onThrow: (dir: 1 | -1) => void;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-12, 12]);
  const lift = useTransform(x, [-160, 0, 160], [1, 0, 1]);

  function onDragEnd(_: unknown, info: PanInfo) {
    const far = Math.abs(info.offset.x) > 110;
    const fast = Math.abs(info.velocity.x) > 520;
    if (far || fast) onThrow(info.offset.x > 0 ? 1 : -1);
  }

  return (
    <motion.figure
      className={styles.card}
      data-top={top || undefined}
      style={{ x, rotate, zIndex: 10 - depth }}
      initial={{ opacity: 0, y: depth * 14 + 18, scale: 1 - depth * 0.05 - 0.04 }}
      animate={{
        opacity: depth > 2 ? 0 : 1 - depth * 0.18,
        y: depth * 14,
        scale: 1 - depth * 0.05,
        filter: depth ? `blur(${depth * 0.6}px)` : "blur(0px)",
      }}
      variants={{
        out: (dir: number) =>
          dir
            ? { x: dir * 380, rotate: dir * 16, opacity: 0, transition: { duration: 0.45, ease } }
            : { opacity: 0, y: depth * 14 + 18, transition: { duration: 0.2, ease } },
      }}
      exit="out"
      transition={settle}
      drag={top ? "x" : false}
      dragSnapToOrigin
      dragElastic={0.7}
      onDragEnd={onDragEnd}
      whileDrag={{ cursor: "grabbing", scale: 1.02 }}
      aria-hidden={!top || undefined}
    >
      <motion.span className={styles.sheen} style={{ opacity: lift }} aria-hidden="true" />
      <svg viewBox="0 0 32 24" className={styles.mark} aria-hidden="true">
        <path d="M0 24V14C0 6 4 1 12 0l1 4c-4 1-6 4-6 8h6v12zm19 0V14c0-8 4-13 12-14l1 4c-4 1-6 4-6 8h6v12z" />
      </svg>
      {item.rating ? <Stars value={item.rating} /> : null}
      <blockquote className={styles.quote}>{item.quote}</blockquote>
      <figcaption className={styles.who}>
        <span className={styles.avatar}>{item.avatar ?? initials(item.name)}</span>
        <span className={styles.whoText}>
          <span className={styles.name}>{item.name}</span>
          {item.role ? <span className={styles.role}>{item.role}</span> : null}
        </span>
      </figcaption>
    </motion.figure>
  );
}

/**
 * A stack of testimonial cards. Fling the top one either way and it slips to the back;
 * the rest step forward and come into focus.
 */
export function TestimonialDeck({ items, depth = 3, className, ...props }: TestimonialDeckProps) {
  const id = useId();
  const [order, setOrder] = useState(() => items.map((_, n) => n));
  const [dir, setDir] = useState<1 | -1 | 0>(1);
  const top = order[0];

  function next(to: 1 | -1 = 1) {
    setDir(to);
    setOrder((p) => [...p.slice(1), p[0]]);
  }

  function prev() {
    setDir(0);
    setOrder((p) => [p[p.length - 1], ...p.slice(0, -1)]);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      next(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      prev();
    }
  }

  const visible = order.slice(0, Math.min(depth, order.length));

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(styles.root, className)}
        role="region"
        aria-roledescription="carousel"
        aria-label="Testimonials"
        {...props}
      >
        <div className={styles.stack} tabIndex={0} onKeyDown={onKeyDown} aria-live="polite">
          <AnimatePresence initial={false} custom={dir}>
            {visible
              .map((n, d) => ({ n, d }))
              .reverse()
              .map(({ n, d }) => (
                <Card key={n} item={items[n]} depth={d} top={d === 0} onThrow={next} />
              ))}
          </AnimatePresence>
        </div>

        <div className={styles.controls}>
          <motion.button type="button" className={styles.arrow} onClick={prev} aria-label="Previous testimonial" whileTap={{ scale: 0.9, x: -2 }}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M10 3L5 8l5 5" />
            </svg>
          </motion.button>
          <div className={styles.dots} aria-hidden="true">
            {items.map((_, n) => (
              <span key={n} className={styles.dot}>
                {n === top ? <motion.span layoutId={`${id}-dot`} className={styles.dotOn} transition={{ type: "spring", stiffness: 500, damping: 36 }} /> : null}
              </span>
            ))}
          </div>
          <span className={styles.counter} aria-hidden="true">
            <span className={styles.counterNum}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={top}
                  initial={{ y: "100%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "-100%", opacity: 0 }}
                  transition={{ duration: 0.24, ease }}
                >
                  {String(top + 1).padStart(2, "0")}
                </motion.span>
              </AnimatePresence>
            </span>
            /{String(items.length).padStart(2, "0")}
          </span>
          <motion.button type="button" className={styles.arrow} onClick={() => next(1)} aria-label="Next testimonial" whileTap={{ scale: 0.9, x: 2 }}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M6 3l5 5-5 5" />
            </svg>
          </motion.button>
        </div>
      </div>
    </MotionConfig>
  );
}
