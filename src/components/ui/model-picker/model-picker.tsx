"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./model-picker.module.css";

export type PickerModel = {
  id: string;
  name: string;
  tagline?: string;
  /** 1 to 5. */
  speed?: number;
  /** 1 to 5. */
  smarts?: number;
  badge?: string;
  /** A colour for the model's glyph. */
  tint?: string;
  icon?: ReactNode;
};

export type ReasoningEffort = "low" | "medium" | "high";

export type ModelPickerProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  models: PickerModel[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  effort?: ReasoningEffort;
  defaultEffort?: ReasoningEffort;
  /** Pass to show the reasoning control. */
  onEffortChange?: (effort: ReasoningEffort) => void;
  /** Open the menu upward, as in a composer at the bottom of the screen. */
  side?: "top" | "bottom";
};

const ease = [0.23, 1, 0.32, 1] as const;
const efforts: ReasoningEffort[] = ["low", "medium", "high"];

function Glyph({ model }: { model: PickerModel }) {
  return (
    <span className={styles.glyph} style={{ "--mp-tint": model.tint ?? "var(--hv-ink)" } as CSSProperties} aria-hidden="true">
      {model.icon ?? (
        <svg viewBox="0 0 16 16">
          <path d="M8 1.5l1.6 4.9 4.9 1.6-4.9 1.6L8 14.5l-1.6-4.9L1.5 8l4.9-1.6z" />
        </svg>
      )}
    </span>
  );
}

function Pips({ value, label }: { value: number; label: string }) {
  return (
    <span className={styles.meter} aria-label={`${label} ${value} of 5`}>
      <span className={styles.meterLabel}>{label}</span>
      <span className={styles.pips}>
        {Array.from({ length: 5 }, (_, n) => (
          <span key={n} data-on={n < value || undefined} style={{ "--n": n } as CSSProperties} />
        ))}
      </span>
    </span>
  );
}

/**
 * A model switcher for AI tools. A highlight glides through the menu, each model shows
 * its speed and smarts as pips, the name rolls in the trigger when it changes, and an
 * optional reasoning control slides a thumb between low, medium and high.
 */
export function ModelPicker({
  models,
  value,
  defaultValue,
  onChange,
  effort: effortProp,
  defaultEffort = "medium",
  onEffortChange,
  side = "bottom",
  className,
  ...props
}: ModelPickerProps) {
  const id = useId();
  const [inner, setInner] = useState(defaultValue ?? models[0]?.id);
  const [innerEffort, setInnerEffort] = useState<ReasoningEffort>(defaultEffort);
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(0);
  const [dir, setDir] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const selected = value ?? inner;
  const effort = effortProp ?? innerEffort;
  const index = Math.max(0, models.findIndex((m) => m.id === selected));
  const current = models[index];

  useEffect(() => {
    if (!open) return;
    function onDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function show() {
    setHover(index);
    setOpen(true);
    requestAnimationFrame(() => list.current?.focus());
  }

  function close(refocus = true) {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  }

  function pick(n: number) {
    const model = models[n];
    if (!model) return;
    if (model.id !== selected) {
      setDir(n > index ? 1 : -1);
      setInner(model.id);
      onChange?.(model.id);
    }
    close();
  }

  function setEffort(next: ReasoningEffort) {
    setInnerEffort(next);
    onEffortChange?.(next);
  }

  function onListKey(event: KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHover((h) => (h + 1) % models.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHover((h) => (h - 1 + models.length) % models.length);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pick(hover);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  const effortIndex = efforts.indexOf(effort);

  return (
    <MotionConfig reducedMotion="user">
      <div ref={root} className={cn(styles.root, className)} data-side={side} {...props}>
        <motion.button
          ref={trigger}
          type="button"
          className={styles.trigger}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          data-open={open || undefined}
          onClick={() => (open ? close() : show())}
          onKeyDown={(e) => {
            if (open) {
              onListKey(e);
            } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              show();
            }
          }}
          whileTap={{ scale: 0.97 }}
        >
          {current ? <Glyph model={current} /> : null}
          <span className={styles.triggerName}>
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.span
                key={current?.id}
                custom={dir}
                variants={{
                  in: (d: number) => ({ y: d * 14, opacity: 0, filter: "blur(3px)" }),
                  rest: { y: 0, opacity: 1, filter: "blur(0px)" },
                  out: (d: number) => ({ y: d * -14, opacity: 0, filter: "blur(3px)" }),
                }}
                initial="in"
                animate="rest"
                exit="out"
                transition={{ duration: 0.26, ease }}
              >
                {current?.name}
              </motion.span>
            </AnimatePresence>
          </span>
          {onEffortChange ? (
            <span className={styles.effortBars} aria-hidden="true">
              {efforts.map((e, n) => (
                <span key={e} data-on={n <= effortIndex || undefined} />
              ))}
            </span>
          ) : null}
          <svg viewBox="0 0 16 16" className={styles.chev} aria-hidden="true">
            <path d="M4.5 6.5L8 10l3.5-3.5" />
          </svg>
        </motion.button>

        <AnimatePresence>
          {open ? (
            <motion.div
              className={styles.menu}
              initial={{ opacity: 0, scale: 0.96, y: side === "top" ? 6 : -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12, ease } }}
              transition={{ duration: 0.18, ease }}
            >
              <div
                ref={list}
                id={`${id}-list`}
                role="listbox"
                tabIndex={-1}
                aria-label="Model"
                aria-activedescendant={`${id}-opt-${hover}`}
                className={styles.list}
                onKeyDown={onListKey}
              >
                {models.map((model, n) => {
                  const on = model.id === selected;
                  return (
                    <div
                      key={model.id}
                      id={`${id}-opt-${n}`}
                      role="option"
                      aria-selected={on}
                      className={styles.option}
                      data-hover={hover === n || undefined}
                      onPointerMove={() => hover !== n && setHover(n)}
                      onClick={() => pick(n)}
                    >
                      {hover === n ? (
                        <motion.span
                          layoutId={`${id}-hl`}
                          className={styles.highlight}
                          transition={{ type: "spring", stiffness: 600, damping: 44 }}
                        />
                      ) : null}
                      <Glyph model={model} />
                      <span className={styles.optText}>
                        <span className={styles.optName}>
                          {model.name}
                          {model.badge ? <span className={styles.badge}>{model.badge}</span> : null}
                        </span>
                        {model.tagline ? <span className={styles.optTag}>{model.tagline}</span> : null}
                      </span>
                      <span className={styles.meters}>
                        {model.speed ? <Pips value={model.speed} label="Speed" /> : null}
                        {model.smarts ? <Pips value={model.smarts} label="Smarts" /> : null}
                      </span>
                      <svg viewBox="0 0 16 16" className={styles.check} data-on={on || undefined} aria-hidden="true">
                        <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
                      </svg>
                    </div>
                  );
                })}
              </div>

              {onEffortChange ? (
                <div className={styles.effort}>
                  <span className={styles.effortLabel} id={`${id}-effort`}>
                    Reasoning
                  </span>
                  <div className={styles.segments} role="radiogroup" aria-labelledby={`${id}-effort`}>
                    {efforts.map((e) => (
                      <button
                        key={e}
                        type="button"
                        role="radio"
                        aria-checked={e === effort}
                        className={styles.segment}
                        data-on={e === effort || undefined}
                        onClick={() => setEffort(e)}
                      >
                        {e === effort ? (
                          <motion.span
                            layoutId={`${id}-thumb`}
                            className={styles.thumb}
                            transition={{ type: "spring", stiffness: 520, damping: 38 }}
                          />
                        ) : null}
                        <span className={styles.segLabel}>{e[0].toUpperCase() + e.slice(1)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
