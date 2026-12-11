"use client";

import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./feature-spotlight.module.css";

export type SpotlightFeature = {
  id: string;
  title: string;
  description: ReactNode;
  icon?: ReactNode;
  /** What the preview pane shows while this feature is on. */
  visual: ReactNode;
};

export type FeatureSpotlightProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onChange" | "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  features: SpotlightFeature[];
  /** Milliseconds each feature stays before the next. 0 turns autoplay off. */
  interval?: number;
  defaultValue?: string;
  onChange?: (id: string) => void;
};

const ease = [0.23, 1, 0.32, 1] as const;

/**
 * A feature list beside a live preview. It walks through the features on its own,
 * a bar filling under the current one; hovering holds it, and clicking jumps.
 */
export function FeatureSpotlight({
  features,
  interval = 5200,
  defaultValue,
  onChange,
  className,
  ...props
}: FeatureSpotlightProps) {
  const id = useId();
  const reduce = useReducedMotion();
  const [active, setActive] = useState(defaultValue ?? features[0]?.id);
  const [paused, setPaused] = useState(false);
  const [direction, setDirection] = useState(1);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(
    0,
    features.findIndex((f) => f.id === active),
  );
  const current = features[index];
  const auto = interval > 0 && !reduce;

  function go(next: number, focus = false) {
    const wrapped = (next + features.length) % features.length;
    setDirection(next >= index ? 1 : -1);
    setActive(features[wrapped].id);
    onChange?.(features[wrapped].id);
    if (focus) tabs.current[wrapped]?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    const keys: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowRight: index + 1,
      ArrowUp: index - 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: features.length - 1,
    };
    if (event.key in keys) {
      event.preventDefault();
      go(keys[event.key], true);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(styles.root, className)}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null))
            setPaused(false);
        }}
        {...props}
      >
        <div className={styles.grid}>
          <div
            className={styles.list}
            role="tablist"
            aria-orientation="vertical"
            onKeyDown={onKeyDown}
          >
            {features.map((feature, i) => {
              const on = feature.id === active;
              return (
                <button
                  key={feature.id}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`${id}-tab-${feature.id}`}
                  aria-selected={on}
                  aria-controls={`${id}-panel`}
                  tabIndex={on ? 0 : -1}
                  className={styles.tab}
                  data-on={on || undefined}
                  onClick={() => !on && go(i)}
                >
                  {on ? (
                    <motion.span
                      layoutId={`${id}-plate`}
                      className={styles.plate}
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 38,
                      }}
                    />
                  ) : null}
                  <span className={styles.tabHead}>
                    {feature.icon ? (
                      <span className={styles.icon}>{feature.icon}</span>
                    ) : null}
                    <span className={styles.tabTitle}>{feature.title}</span>
                    <span className={styles.num}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </span>
                  <AnimatePresence initial={false}>
                    {on ? (
                      <motion.span
                        key="body"
                        className={styles.body}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{
                          height: { duration: 0.32, ease },
                          opacity: { duration: 0.2, ease },
                        }}
                      >
                        <span className={styles.bodyInner}>
                          {feature.description}
                        </span>
                      </motion.span>
                    ) : null}
                  </AnimatePresence>
                  {on && auto ? (
                    <span className={styles.track} aria-hidden="true">
                      <span
                        key={feature.id}
                        className={styles.fill}
                        data-paused={paused || undefined}
                        style={{ "--fs-ms": `${interval}ms` } as CSSProperties}
                        onAnimationEnd={() => go(i + 1)}
                      />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div
            className={styles.stage}
            id={`${id}-panel`}
            role="tabpanel"
            aria-labelledby={current ? `${id}-tab-${current.id}` : undefined}
          >
            <div className={styles.glow} aria-hidden="true" />
            <AnimatePresence
              mode="popLayout"
              initial={false}
              custom={direction}
            >
              {current ? (
                <motion.div
                  key={current.id}
                  className={styles.visual}
                  custom={direction}
                  variants={{
                    enter: (d: number) => ({
                      opacity: 0,
                      y: d * 24,
                      scale: 0.97,
                      filter: "blur(6px)",
                    }),
                    center: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
                    exit: (d: number) => ({
                      opacity: 0,
                      y: d * -24,
                      scale: 0.98,
                      filter: "blur(6px)",
                    }),
                  }}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.42, ease }}
                >
                  {current.visual}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
