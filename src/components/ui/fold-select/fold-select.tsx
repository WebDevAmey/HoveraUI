"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import styles from "./fold-select.module.css";

const HUES = {
  ink: ["#a1a1aa", "#71717a", "#3f3f46"],
  sky: ["#7dd3fc", "#38bdf8", "#0284c7"],
  indigo: ["#a5b4fc", "#6366f1", "#4338ca"],
  violet: ["#c4b5fd", "#8b5cf6", "#6d28d9"],
  pink: ["#f9a8d4", "#ec4899", "#be185d"],
  amber: ["#fcd34d", "#f59e0b", "#b45309"],
  orange: ["#fdba74", "#f97316", "#c2410c"],
  green: ["#86efac", "#22c55e", "#15803d"],
  red: ["#fca5a5", "#ef4444", "#b91c1c"],
} as const;

export type FoldSelectHue = keyof typeof HUES;

export type FoldSelectOption = {
  value: string;
  label: string;
  /** Muted text on the right, such as a count or shortcut. */
  hint?: ReactNode;
  /** Colour of the glossy dot before the label. */
  hue?: FoldSelectHue;
  disabled?: boolean;
};

export type FoldSelectProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue"> & {
  options: FoldSelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Visible label above the trigger. */
  label?: ReactNode;
  placeholder?: string;
  disabled?: boolean;
};

// Row metrics shared with the CSS: menu padding and row height.
const PAD = 6;
const ROW = 36;
const EDGE = 8;
const OPEN_EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
const FOLD_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function Dot({ hue = "ink" }: { hue?: FoldSelectHue }) {
  const [hi, mid, lo] = HUES[hue];
  return <span className={styles.dot} aria-hidden="true" style={{ "--d-hi": hi, "--d-mid": mid, "--d-lo": lo } as CSSProperties} />;
}

/**
 * A select whose menu unfolds out of the trigger, starting from the row that is already
 * chosen, the way a native menu sits over its button. Picking an option folds the menu back
 * onto that row and slides it into the trigger's place, so the new value lands exactly where
 * you are looking.
 */
export function FoldSelect({
  options,
  value,
  defaultValue,
  onChange,
  label,
  placeholder = "Select…",
  disabled = false,
  className,
  ...props
}: FoldSelectProps) {
  const [inner, setInner] = useState(defaultValue);
  const current = value !== undefined ? value : inner;
  const selectedIndex = options.findIndex((o) => o.value === current);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [instant, setInstant] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const anchor = useRef(0); // the row that sits over the trigger while open
  const closing = useRef(false);
  const typed = useRef({ text: "", at: 0 });
  const id = useId();

  const firstEnabled = () => Math.max(0, options.findIndex((o) => !o.disabled));

  const openMenu = (from: "pointer" | "keyboard") => {
    if (disabled || open) return;
    const start = selectedIndex >= 0 ? selectedIndex : firstEnabled();
    anchor.current = start;
    setActive(start);
    setInstant(from === "keyboard");
    setOpen(true);
  };

  // Place the menu so the anchor row covers the trigger, nudge it back on screen, then unfold.
  useIsoLayoutEffect(() => {
    if (!open) return;
    const shell = shellRef.current;
    const menu = menuRef.current;
    const trigger = triggerRef.current;
    if (!shell || !menu || !trigger) return;

    const rowTop = PAD + anchor.current * ROW;
    let top = -rowTop + (trigger.offsetHeight - ROW) / 2;
    shell.style.top = `${top}px`;
    const rect = shell.getBoundingClientRect();
    if (rect.top < EDGE) top += EDGE - rect.top;
    else if (rect.bottom > window.innerHeight - EDGE) top -= rect.bottom - (window.innerHeight - EDGE);
    shell.style.top = `${top}px`;
    menu.focus({ preventScroll: true });

    if (reducedMotion()) {
      menu.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: "ease" });
      return;
    }
    const height = menu.offsetHeight;
    const from = `inset(${rowTop}px 2px ${height - rowTop - ROW}px 2px round 10px)`;
    menu.animate(
      [{ clipPath: from }, { clipPath: "inset(0px 0px 0px 0px round 14px)" }],
      { duration: 260, easing: OPEN_EASE },
    );
    // Rows away from the anchor arrive a beat later, so the fold reads outward.
    menu.querySelectorAll<HTMLElement>("[role=option]").forEach((row, i) => {
      const distance = Math.abs(i - anchor.current);
      if (distance === 0) return;
      row.animate([{ opacity: 0, transform: `translateY(${i < anchor.current ? 4 : -4}px)` }, { opacity: 1, transform: "none" }], {
        duration: 220,
        delay: Math.min(distance, 5) * 18,
        easing: OPEN_EASE,
        fill: "backwards",
      });
    });
  }, [open]);

  // Fold back onto a row; when it is a new choice, slide that row into the trigger's place.
  const close = (choice?: number) => {
    const menu = menuRef.current;
    if (!menu || closing.current) return;
    closing.current = true;
    const target = choice ?? anchor.current;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      closing.current = false;
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    };

    if (choice != null) {
      const option = options[choice];
      if (value === undefined) setInner(option.value);
      onChange?.(option.value);
    }

    if (reducedMotion()) {
      menu.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: "ease", fill: "forwards" }).onfinish = finish;
      window.setTimeout(finish, 180);
      return;
    }
    const height = menu.offsetHeight;
    const rowTop = PAD + target * ROW;
    const shift = (anchor.current - target) * ROW;
    const fold = menu.animate(
      [
        { clipPath: "inset(0px 0px 0px 0px round 14px)", transform: "none" },
        { clipPath: `inset(${rowTop}px 2px ${height - rowTop - ROW}px 2px round 10px)`, transform: `translateY(${shift}px)` },
      ],
      { duration: choice != null ? 240 : 180, easing: FOLD_EASE, fill: "forwards" },
    );
    fold.onfinish = finish;
    // Backstop for tabs that pause animations and never fire finish.
    window.setTimeout(finish, (choice != null ? 240 : 180) + 80);
  };

  // Close on outside press.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  });

  const move = (from: number, step: number) => {
    let i = from;
    for (let n = 0; n < options.length; n++) {
      i = (i + step + options.length) % options.length;
      if (!options[i].disabled) return i;
    }
    return from;
  };

  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const key = event.key;
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      setInstant(true);
      setActive((a) => move(a, key === "ArrowDown" ? 1 : -1));
    } else if (key === "Home" || key === "End") {
      event.preventDefault();
      setInstant(true);
      setActive(key === "Home" ? move(options.length - 1, 1) : move(0, -1));
    } else if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (!options[active]?.disabled) close(active);
    } else if (key === "Escape") {
      event.preventDefault();
      close();
    } else if (key === "Tab") {
      close();
    } else if (key.length === 1 && /\S/.test(key)) {
      const now = Date.now();
      const text = (now - typed.current.at < 600 ? typed.current.text : "") + key.toLowerCase();
      typed.current = { text, at: now };
      const hit = options.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(text));
      if (hit >= 0) {
        setInstant(true);
        setActive(hit);
      }
    }
  };

  const onTriggerKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      openMenu("keyboard");
    }
  };

  const optionId = (i: number) => `${id}-opt-${i}`;

  return (
    <div ref={rootRef} className={cn(styles.root, className)} data-open={open || undefined} {...props}>
      {label && (
        <span id={`${id}-label`} className={styles.label}>
          {label}
        </span>
      )}

      <div className={styles.anchor}>
        <button
          ref={triggerRef}
          type="button"
          className={styles.trigger}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? `${id}-menu` : undefined}
          aria-labelledby={label ? `${id}-label ${id}-value` : undefined}
          disabled={disabled}
          onClick={() => (open ? close() : openMenu("pointer"))}
          onKeyDown={onTriggerKey}
        >
          <span id={`${id}-value`} className={styles.value} data-placeholder={!selected || undefined}>
            {selected && <Dot hue={selected.hue} />}
            <span className={styles.text}>{selected ? selected.label : placeholder}</span>
          </span>
          <svg className={styles.chevron} viewBox="0 0 16 16" aria-hidden="true">
            <path d="m5 6.5 3-3 3 3M5 9.5l3 3 3-3" />
          </svg>
        </button>

        {open && (
          <div ref={shellRef} className={styles.shell}>
            <div
              ref={menuRef}
              id={`${id}-menu`}
              className={styles.menu}
              role="listbox"
              tabIndex={-1}
              aria-labelledby={label ? `${id}-label` : undefined}
              aria-activedescendant={optionId(active)}
              onKeyDown={onMenuKey}
              onPointerMove={() => instant && setInstant(false)}
            >
              <span
                className={styles.highlight}
                aria-hidden="true"
                data-instant={instant || undefined}
                style={{ transform: `translateY(${active * ROW}px)` }}
              />
              {options.map((option, i) => (
                <div
                  key={option.value}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === selectedIndex}
                  aria-disabled={option.disabled || undefined}
                  className={styles.option}
                  data-active={i === active || undefined}
                  onPointerEnter={() => !option.disabled && setActive(i)}
                  onClick={() => !option.disabled && close(i)}
                >
                  <Dot hue={option.hue} />
                  <span className={styles.text}>{option.label}</span>
                  {option.hint != null && <span className={styles.hint}>{option.hint}</span>}
                  <svg className={styles.check} viewBox="0 0 16 16" aria-hidden="true">
                    <path d="m3.5 8.5 3 3 6-7" />
                  </svg>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
