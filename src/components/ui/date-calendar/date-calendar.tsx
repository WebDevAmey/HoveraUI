"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
} from "react";
import { cn } from "@/lib/cn";
import styles from "./date-calendar.module.css";

export type DateRange = { from: Date | null; to: Date | null };

type BaseProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange" | "defaultValue"> & {
  /** Earliest selectable day. */
  min?: Date;
  /** Latest selectable day. */
  max?: Date;
  /** Return true to disable a day, for weekends or booked dates. */
  isDateDisabled?: (date: Date) => boolean;
  /** Return true to mark a day with a small dot, for notes, reminders or saved days. */
  isDateMarked?: (date: Date) => boolean;
  /** 0 starts weeks on Sunday, 1 on Monday. */
  weekStartsOn?: 0 | 1;
  /** BCP 47 locale for month and weekday names. */
  locale?: string;
  /** The month shown first. Defaults to the selection, then to today. */
  defaultMonth?: Date;
};

export type DateCalendarProps = BaseProps &
  (
    | { mode?: "single"; value?: Date | null; defaultValue?: Date | null; onChange?: (date: Date | null) => void }
    | { mode: "range"; value?: DateRange; defaultValue?: DateRange; onChange?: (range: DateRange) => void }
  );

type Month = { y: number; m: number };
type Panel = "days" | "months" | "years";
type Dir = 1 | -1;

const pad = (n: number) => String(n).padStart(2, "0");
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const addMonths = (d: Date, n: number) => {
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), daysIn(t.getFullYear(), t.getMonth())));
};
const monthOf = (d: Date): Month => ({ y: d.getFullYear(), m: d.getMonth() });
const shift = ({ y, m }: Month, n: number): Month => monthOf(new Date(y, m + n, 1));
const ordinal = ({ y, m }: Month) => y * 12 + m;

// Today as a stable string: null while rendering on the server so a prerendered page
// never disagrees with the visitor's clock or time zone during hydration.
const noop = () => () => {};
const useTodayKey = () =>
  useSyncExternalStore(
    noop,
    () => toKey(new Date()),
    () => null,
  );

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const GLIDE = "cubic-bezier(0.3, 0.15, 0.12, 1)";

/**
 * The single-mode selection. Its resting place comes from CSS; when the index changes it
 * travels there with the Web Animations API. Position and shape run as two separate
 * animations: the pill eases across the grid on `translate` while `transform` leans it
 * along its path and lets it settle with a small give on landing, and a faint ring spreads
 * where it stops. A new click mid-flight starts from wherever the pill is, so fast picking
 * never snaps.
 */
function SelectionPill({ index }: { index: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const last = useRef<number | null>(null);
  const flight = useRef<Animation[]>([]);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    const prev = last.current;
    last.current = index;
    if (!el || prev === index || reducedMotion()) return;

    const ring = (delay: number) =>
      ringRef.current?.animate(
        [
          { opacity: 0.5, transform: "scale(1)" },
          { opacity: 0, transform: "scale(1.45)" },
        ],
        { duration: 560, delay, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "backwards" },
      );

    if (prev == null) {
      el.animate(
        [
          { opacity: 0, scale: 0.55, filter: "blur(3px)" },
          { opacity: 1, scale: 1.05, filter: "blur(0)", offset: 0.55 },
          { opacity: 1, scale: 1, filter: "blur(0)" },
        ],
        { duration: 440, easing: "cubic-bezier(0.25, 0.8, 0.3, 1)" },
      );
      ring(150);
      return;
    }

    // Start from the live position and shape when a previous glide is still running.
    const live = flight.current.some((a) => a.playState === "running" || a.playState === "paused");
    const css = getComputedStyle(el);
    const fromTranslate = live ? css.translate : null;
    const fromShape = live ? css.transform : null;
    flight.current.forEach((a) => a.cancel());

    const { w, h } = metrics(el);
    const dx = ((index % 7) - (prev % 7)) * w;
    const dy = (Math.floor(index / 7) - Math.floor(prev / 7)) * h;
    const cells = Math.min(Math.hypot(dx, dy) / w, 5);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const lean = (sx: number, sy: number) => `rotate(${angle}deg) scale(${sx}, ${sy}) rotate(${-angle}deg)`;
    const stretch = 1 + cells * 0.07;
    const squash = 1 - cells * 0.03;
    const duration = 340 + cells * 36;
    const at = (i: number) => `${(i % 7) * w}px ${Math.floor(i / 7) * h}px`;

    flight.current = [
      el.animate([{ translate: fromTranslate ?? at(prev) }, { translate: at(index) }], { duration, easing: GLIDE }),
      el.animate(
        [
          { transform: fromShape ?? lean(1, 1), easing: "cubic-bezier(0.3, 0, 0.4, 1)" },
          { transform: lean(stretch, squash), offset: 0.4, easing: "cubic-bezier(0.4, 0, 0.3, 1)" },
          { transform: lean(0.97, 1.025), offset: 0.74, easing: "ease-out" },
          { transform: lean(1, 1) },
        ],
        { duration },
      ),
    ];
    ring(duration * 0.6);
  }, [index]);

  return (
    <span
      ref={ref}
      className={styles.indicator}
      aria-hidden="true"
      style={{ "--col": index % 7, "--row": Math.floor(index / 7) } as CSSProperties}
    >
      <span ref={ringRef} className={styles.ring} />
    </span>
  );
}

/** One column and one row step, read from the layout so the glide lands exactly where CSS rests. */
function metrics(el: HTMLElement) {
  const css = getComputedStyle(el);
  const inset = parseFloat(css.getPropertyValue("--inset")) || 0;
  const gap = parseFloat(css.getPropertyValue("--gap")) || 0;
  return { w: (el.parentElement?.clientWidth ?? 0) / 7, h: el.offsetHeight + inset * 2 + gap };
}

/**
 * A month calendar for picking one day or a range. The selection is a single pill that
 * glides between days, months slide in the direction you travel, and the caption zooms
 * out to months and years for long jumps.
 */
export function DateCalendar(props: DateCalendarProps) {
  const {
    mode = "single",
    value,
    defaultValue,
    onChange,
    min,
    max,
    isDateDisabled,
    isDateMarked,
    weekStartsOn = 1,
    locale = "en-US",
    defaultMonth,
    className,
    ...rest
  } = props;

  const isRange = mode === "range";
  const [inner, setInner] = useState<Date | DateRange | null | undefined>(defaultValue);
  const current = value !== undefined ? value : inner;
  const single = !isRange ? ((current as Date | null | undefined) ?? null) : null;
  const range = isRange ? ((current as DateRange | undefined) ?? { from: null, to: null }) : null;

  const todayKey = useTodayKey();
  const today = todayKey ? fromKey(todayKey) : null;

  const [viewState, setViewState] = useState<Month | null>(() => {
    const anchor = defaultMonth ?? single ?? range?.from ?? null;
    return anchor ? monthOf(anchor) : null;
  });
  const view = viewState ?? (today ? monthOf(today) : null);

  const [enterDir, setEnterDir] = useState<Dir | null>(null);
  const [exiting, setExiting] = useState<{ month: Month; dir: Dir } | null>(null);
  const [panel, setPanel] = useState<Panel>("days");
  const [captionDir, setCaptionDir] = useState<number | null>(null);
  const [pickYear, setPickYear] = useState<number | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [ghost, setGhost] = useState<{ key: string; fresh: boolean } | null>(null);
  const [announce, setAnnounce] = useState(false);

  const layerRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<"day" | "month" | "year" | null>(null);

  const fmt = useMemo(
    () => ({
      caption: new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }),
      monthShort: new Intl.DateTimeFormat(locale, { month: "short" }),
      monthLong: new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }),
      weekdayShort: new Intl.DateTimeFormat(locale, { weekday: "short" }),
      weekdayLong: new Intl.DateTimeFormat(locale, { weekday: "long" }),
      full: new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
    }),
    [locale],
  );

  const minDay = min ? day(min) : null;
  const maxDay = max ? day(max) : null;
  const disabled = (d: Date) => (minDay != null && d < minDay) || (maxDay != null && d > maxDay) || !!isDateDisabled?.(d);
  const monthOut = (mo: Month) =>
    (minDay != null && new Date(mo.y, mo.m + 1, 0) < minDay) || (maxDay != null && new Date(mo.y, mo.m, 1) > maxDay);
  const yearOut = (y: number) => (minDay != null && y < minDay.getFullYear()) || (maxDay != null && y > maxDay.getFullYear());

  const weekdays = useMemo(() => {
    // 2024-01-07 was a Sunday.
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(2024, 0, 7 + ((i + weekStartsOn) % 7));
      return { short: fmt.weekdayShort.format(d).slice(0, 2), long: fmt.weekdayLong.format(d) };
    });
  }, [fmt, weekStartsOn]);

  // ── Navigation ────────────────────────────────────────────────────────────
  const goTo = (target: Month) => {
    if (!view) return;
    const delta = ordinal(target) - ordinal(view);
    if (delta === 0) return;
    const dir: Dir = delta > 0 ? 1 : -1;
    setExiting({ month: view, dir });
    setEnterDir(dir);
    setCaptionDir(dir);
    setViewState(target);
    setAnnounce(true);
  };

  // ── Selection ─────────────────────────────────────────────────────────────
  const commit = (next: Date | DateRange | null) => {
    if (value === undefined) setInner(next);
    (onChange as ((v: Date | DateRange | null) => void) | undefined)?.(next);
  };

  const select = (d: Date) => {
    if (disabled(d)) return;
    if (!isRange) return commit(d);
    const { from, to } = range!;
    if (!from || to || d < from) commit({ from: d, to: null });
    else commit({ from, to: d });
  };

  const onDayClick = (d: Date) => {
    select(d);
    setFocusKey(toKey(d));
    if (view && (d.getMonth() !== view.m || d.getFullYear() !== view.y)) goTo(monthOf(d));
  };

  // ── Keyboard ──────────────────────────────────────────────────────────────
  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const k = (e.target as HTMLElement).dataset.date;
    if (!k) return;
    const base = fromKey(k);
    const col = (base.getDay() - weekStartsOn + 7) % 7;
    let next: Date | null = null;
    switch (e.key) {
      case "ArrowLeft": next = addDays(base, -1); break;
      case "ArrowRight": next = addDays(base, 1); break;
      case "ArrowUp": next = addDays(base, -7); break;
      case "ArrowDown": next = addDays(base, 7); break;
      case "Home": next = addDays(base, -col); break;
      case "End": next = addDays(base, 6 - col); break;
      case "PageUp": next = addMonths(base, e.shiftKey ? -12 : -1); break;
      case "PageDown": next = addMonths(base, e.shiftKey ? 12 : 1); break;
      default: return;
    }
    e.preventDefault();
    setFocusKey(toKey(next));
    pendingFocus.current = "day";
    if (view && (next.getMonth() !== view.m || next.getFullYear() !== view.y)) goTo(monthOf(next));
  };

  const onPanelKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key];
    if (!step) return;
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    buttons[Math.max(0, Math.min(buttons.length - 1, i + step))]?.focus();
  };

  const onRootKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape" || panel === "days") return;
    e.preventDefault();
    setCaptionDir(0);
    setPanel(panel === "years" ? "months" : "days");
  };

  // Move DOM focus once the target cell or button exists and is no longer inert.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const scope =
      target === "day" ? layerRef.current : rootRef.current?.querySelector<HTMLElement>(`[data-panel="${target}s"]`);
    const el =
      target === "day"
        ? scope?.querySelector<HTMLElement>(focusKey ? `[data-date="${focusKey}"]` : '[tabindex="0"]')
        : (scope?.querySelector<HTMLElement>("[data-current]:not(:disabled)") ??
          scope?.querySelector<HTMLElement>("button:not(:disabled)"));
    el?.focus({ preventScroll: true });
  });

  // ── Panels ────────────────────────────────────────────────────────────────
  const openCaption = () => {
    if (!view) return;
    setCaptionDir(0);
    if (panel === "days") {
      setPickYear(view.y);
      setPanel("months");
    } else if (panel === "months") setPanel("years");
    else setPanel("days");
  };

  const browseYear = pickYear ?? view?.y ?? 2000;
  const yearsStart = Math.floor(browseYear / 12) * 12;

  const stepPrev = () => {
    if (!view) return;
    if (panel === "days") goTo(shift(view, -1));
    else {
      setCaptionDir(-1);
      setPickYear(browseYear - (panel === "years" ? 12 : 1));
    }
  };
  const stepNext = () => {
    if (!view) return;
    if (panel === "days") goTo(shift(view, 1));
    else {
      setCaptionDir(1);
      setPickYear(browseYear + (panel === "years" ? 12 : 1));
    }
  };

  const prevDisabled =
    !view ||
    (panel === "days"
      ? monthOut(shift(view, -1))
      : panel === "months"
        ? yearOut(browseYear - 1)
        : minDay != null && yearsStart - 1 < minDay.getFullYear());
  const nextDisabled =
    !view ||
    (panel === "days"
      ? monthOut(shift(view, 1))
      : panel === "months"
        ? yearOut(browseYear + 1)
        : maxDay != null && yearsStart + 12 > maxDay.getFullYear());

  const caption = !view
    ? " "
    : panel === "days"
      ? fmt.caption.format(new Date(view.y, view.m, 1))
      : panel === "months"
        ? String(browseYear)
        : `${yearsStart} – ${yearsStart + 11}`;

  const showToday =
    panel === "days" && today != null && view != null && (today.getMonth() !== view.m || today.getFullYear() !== view.y);

  // ── Day grid ──────────────────────────────────────────────────────────────
  const selectedKey = single ? toKey(single) : null;
  const fromK = range?.from ? toKey(range.from) : null;
  const toK = range?.to ? toKey(range.to) : null;
  const previewEnd =
    isRange && range?.from && !range.to && hoverKey && hoverKey >= fromK! ? hoverKey : null;
  const bandEnd = toK ?? previewEnd;

  // The hover highlight glides between days, but appears in place when the pointer
  // first enters the grid instead of sliding in from where it last left.
  const point = (k: string) => {
    setGhost({ key: k, fresh: hoverKey == null });
    setHoverKey(k);
  };

  const renderLayer = (mo: Month, active: boolean) => {
    const first = new Date(mo.y, mo.m, 1);
    const start = addDays(first, -((first.getDay() - weekStartsOn + 7) % 7));
    const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
    const keys = cells.map(toKey);
    const inMonth = (d: Date) => d.getMonth() === mo.m;

    let tabKey: string | null = null;
    if (active) {
      const candidates = [focusKey, selectedKey, fromK, todayKey];
      tabKey =
        candidates.find((c) => c && keys.includes(c) && inMonth(fromKey(c))) ??
        keys.find((k, i) => inMonth(cells[i]) && !disabled(cells[i])) ??
        toKey(first);
    }

    const selIndex = selectedKey ? keys.indexOf(selectedKey) : -1;
    const fromIndex = fromK ? keys.indexOf(fromK) : -1;
    const ghostIndex = ghost ? keys.indexOf(ghost.key) : -1;

    return (
      <div
        key={`${mo.y}-${mo.m}`}
        ref={active ? layerRef : undefined}
        className={styles.layer}
        role={active ? "grid" : undefined}
        aria-label={active ? fmt.caption.format(first) : undefined}
        aria-multiselectable={active && isRange ? true : undefined}
        aria-hidden={active ? undefined : true}
        inert={!active}
        data-enter={active && enterDir ? (enterDir > 0 ? "next" : "prev") : undefined}
        data-exit={!active && exiting ? (exiting.dir > 0 ? "next" : "prev") : undefined}
        onAnimationEnd={!active ? (e) => e.target === e.currentTarget && setExiting(null) : undefined}
        onKeyDown={active ? onGridKey : undefined}
        onPointerLeave={active ? () => setHoverKey(null) : undefined}
        onBlur={
          active
            ? (e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHoverKey(null);
              }
            : undefined
        }
      >
        {active && ghostIndex >= 0 && (
          <span
            className={styles.ghost}
            aria-hidden="true"
            data-visible={(hoverKey != null && !disabled(cells[ghostIndex])) || undefined}
            data-fresh={ghost?.fresh || undefined}
            style={{ "--col": ghostIndex % 7, "--row": Math.floor(ghostIndex / 7) } as CSSProperties}
          />
        )}
        {!isRange && selIndex >= 0 && <SelectionPill index={selIndex} />}
        {Array.from({ length: 6 }, (_, r) => (
          <div key={r} role="row" className={styles.row}>
            {cells.slice(r * 7, r * 7 + 7).map((d, c) => {
              const k = keys[r * 7 + c];
              const outside = !inMonth(d);
              const isDisabled = disabled(d);
              const isToday = k === todayKey;
              const isMarked = !!isDateMarked?.(d);

              let band: "start" | "end" | "middle" | "single" | undefined;
              if (isRange && fromK) {
                if (k === fromK && (!bandEnd || bandEnd === fromK)) band = toK ? "single" : undefined;
                else if (k === fromK) band = "start";
                else if (bandEnd && k === bandEnd) band = "end";
                else if (bandEnd && k > fromK && k < bandEnd) band = "middle";
              }
              const preview = band != null && band !== "single" && !toK;
              const cap = isRange && (k === fromK || k === toK);
              const selected = !isRange ? k === selectedKey : cap || band === "middle";
              const distance = fromIndex >= 0 ? r * 7 + c - fromIndex : 0;

              const label = [
                fmt.full.format(d),
                isToday && "today",
                k === fromK && toK && "range start",
                k === toK && "range end",
                isMarked && "has a note",
                isDisabled && "unavailable",
              ]
                .filter(Boolean)
                .join(", ");

              return (
                <div
                  key={k}
                  role="gridcell"
                  className={styles.cell}
                  aria-selected={active ? selected : undefined}
                  data-band={band}
                  data-preview={preview || undefined}
                  data-edge={c === 0 ? "start" : c === 6 ? "end" : undefined}
                  style={!preview && band === "middle" ? ({ "--d": `${Math.min(distance, 14) * 14}ms` } as CSSProperties) : undefined}
                >
                  <button
                    type="button"
                    className={styles.day}
                    tabIndex={active && k === tabKey ? 0 : -1}
                    data-date={k}
                    data-outside={outside || undefined}
                    data-today={isToday || undefined}
                    data-marked={isMarked || undefined}
                    data-selected={(!isRange && k === selectedKey) || undefined}
                    data-cap={cap || undefined}
                    data-preview-cap={(isRange && previewEnd === k && k !== fromK) || undefined}
                    aria-disabled={isDisabled || undefined}
                    aria-current={isToday ? "date" : undefined}
                    aria-label={label}
                    onClick={() => onDayClick(d)}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "touch") return;
                      point(k);
                    }}
                    onFocus={(e) => {
                      setFocusKey(k);
                      if (e.currentTarget.matches(":focus-visible")) point(k);
                    }}
                  >
                    <span className={styles.num}>{d.getDate()}</span>
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  const months = Array.from({ length: 12 }, (_, i) => i);
  const years = Array.from({ length: 12 }, (_, i) => yearsStart + i);
  const pos = (p: Panel) => {
    const order = { days: 0, months: 1, years: 2 };
    return order[p] === order[panel] ? "active" : order[p] < order[panel] ? "below" : "above";
  };

  return (
    <div
      ref={rootRef}
      className={cn(styles.root, className)}
      data-mode={mode}
      onKeyDown={onRootKey}
      {...rest}
    >
      <div className={styles.header}>
        <button
          type="button"
          className={styles.caption}
          aria-expanded={panel !== "days"}
          aria-label={
            panel === "days" ? `${caption}, choose month` : panel === "months" ? `${caption}, choose year` : "Back to days"
          }
          onClick={openCaption}
          disabled={!view}
        >
          <span className={styles.captionText}>
            <span key={`${panel}-${caption}`} data-dir={captionDir == null ? undefined : captionDir > 0 ? "next" : captionDir < 0 ? "prev" : "fade"}>
              {caption}
            </span>
          </span>
          <svg className={styles.chevron} viewBox="0 0 12 12" aria-hidden="true">
            <path d="m3 4.75 3 3 3-3" />
          </svg>
        </button>

        <button
          type="button"
          className={styles.today}
          data-visible={showToday || undefined}
          tabIndex={showToday ? 0 : -1}
          aria-hidden={!showToday || undefined}
          onClick={() => {
            if (!today) return;
            setFocusKey(todayKey);
            goTo(monthOf(today));
          }}
        >
          Today
        </button>

        <div className={styles.nav}>
          <button
            type="button"
            className={styles.navButton}
            data-dir="prev"
            aria-label={panel === "days" ? "Previous month" : panel === "months" ? "Previous year" : "Previous years"}
            onClick={stepPrev}
            disabled={prevDisabled}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M10 3.5 5.5 8l4.5 4.5" />
            </svg>
          </button>
          <button
            type="button"
            className={styles.navButton}
            data-dir="next"
            aria-label={panel === "days" ? "Next month" : panel === "months" ? "Next year" : "Next years"}
            onClick={stepNext}
            disabled={nextDisabled}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M6 3.5 10.5 8 6 12.5" />
            </svg>
          </button>
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.panel} data-pos={pos("days")} inert={panel !== "days"}>
          <div className={styles.weekdays} aria-hidden="true">
            {weekdays.map((w) => (
              <span key={w.long} title={w.long}>
                {w.short}
              </span>
            ))}
          </div>
          <div className={styles.stage}>
            {exiting && renderLayer(exiting.month, false)}
            {view ? renderLayer(view, true) : <div className={styles.layer} />}
          </div>
        </div>

        <div
          className={cn(styles.panel, styles.pickGrid)}
          data-panel="months"
          data-pos={pos("months")}
          inert={panel !== "months"}
          role="group"
          aria-label={`Months of ${browseYear}`}
          onKeyDown={onPanelKey}
        >
          {view &&
            months.map((m) => {
              const isCurrent = view.y === browseYear && view.m === m;
              return (
                <button
                  key={m}
                  type="button"
                  className={styles.pick}
                  data-current={isCurrent || undefined}
                  data-today={(today && today.getFullYear() === browseYear && today.getMonth() === m) || undefined}
                  aria-pressed={isCurrent}
                  aria-label={fmt.monthLong.format(new Date(browseYear, m, 1))}
                  disabled={monthOut({ y: browseYear, m })}
                  style={{ "--i": m } as CSSProperties}
                  onClick={() => {
                    goTo({ y: browseYear, m });
                    setCaptionDir(0);
                    setPanel("days");
                    pendingFocus.current = "day";
                    setFocusKey(null);
                  }}
                >
                  {fmt.monthShort.format(new Date(browseYear, m, 1))}
                </button>
              );
            })}
        </div>

        <div
          className={cn(styles.panel, styles.pickGrid)}
          data-panel="years"
          data-pos={pos("years")}
          inert={panel !== "years"}
          role="group"
          aria-label={`Years ${yearsStart} to ${yearsStart + 11}`}
          onKeyDown={onPanelKey}
        >
          {years.map((y, i) => (
            <button
              key={y}
              type="button"
              className={styles.pick}
              data-current={y === browseYear || undefined}
              data-today={today?.getFullYear() === y || undefined}
              aria-pressed={y === browseYear}
              disabled={yearOut(y)}
              style={{ "--i": i } as CSSProperties}
              onClick={() => {
                setPickYear(y);
                setCaptionDir(0);
                setPanel("months");
                pendingFocus.current = "month";
              }}
            >
              {y}
            </button>
          ))}
        </div>
      </div>

      <span role="status" className={styles.sr}>
        {announce && view ? fmt.caption.format(new Date(view.y, view.m, 1)) : ""}
      </span>
    </div>
  );
}
