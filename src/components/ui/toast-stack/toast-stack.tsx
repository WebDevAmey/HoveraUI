"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import styles from "./toast-stack.module.css";

/* ── Store ───────────────────────────────────────────────────────────────── */

export type ToastTone = "neutral" | "success" | "error" | "info" | "loading";

export type ToastOptions = {
  description?: ReactNode;
  tone?: ToastTone;
  /** Milliseconds before it leaves on its own. Infinity keeps it until dismissed. */
  duration?: number;
  action?: { label: string; onClick: () => void };
  /** Pass an existing id to update that toast in place. */
  id?: number;
};

type ToastData = ToastOptions & { id: number; title: ReactNode; tone: ToastTone; removing?: boolean; updated: number };

let toasts: ToastData[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => toasts;
const empty: ToastData[] = [];

const EXIT_MS = 220;

function show(title: ReactNode, options: ToastOptions = {}): number {
  const existing = options.id !== undefined && toasts.find((t) => t.id === options.id);
  if (existing) {
    toasts = toasts.map((t) =>
      t.id === existing.id ? { ...t, ...options, title, tone: options.tone ?? t.tone, updated: Date.now() } : t,
    );
  } else {
    const id = options.id ?? nextId++;
    toasts = [{ ...options, id, title, tone: options.tone ?? "neutral", updated: Date.now() }, ...toasts];
  }
  emit();
  return options.id ?? toasts[0].id;
}

function dismiss(id?: number) {
  toasts = toasts.map((t) => (id === undefined || t.id === id ? { ...t, removing: true } : t));
  emit();
  setTimeout(() => {
    toasts = toasts.filter((t) => !t.removing);
    emit();
  }, EXIT_MS);
}

type PromiseMessages<T> = {
  loading: ReactNode;
  success: ReactNode | ((value: T) => ReactNode);
  error: ReactNode | ((error: unknown) => ReactNode);
  description?: ReactNode;
};

/** Shows a toast. Call it from anywhere once a Toaster is on the page. */
export const toast = Object.assign((title: ReactNode, options?: ToastOptions) => show(title, options), {
  success: (title: ReactNode, options?: ToastOptions) => show(title, { ...options, tone: "success" }),
  error: (title: ReactNode, options?: ToastOptions) => show(title, { ...options, tone: "error" }),
  info: (title: ReactNode, options?: ToastOptions) => show(title, { ...options, tone: "info" }),
  /** One toast that spins while the promise runs, then turns into its result. */
  promise<T>(promise: Promise<T>, messages: PromiseMessages<T>) {
    const id = show(messages.loading, { tone: "loading", duration: Infinity, description: messages.description });
    promise.then(
      (value) => {
        const title = typeof messages.success === "function" ? (messages.success as (v: T) => ReactNode)(value) : messages.success;
        show(title, { id, tone: "success", duration: 4000, description: undefined });
      },
      (error) => {
        const title = typeof messages.error === "function" ? (messages.error as (e: unknown) => ReactNode)(error) : messages.error;
        show(title, { id, tone: "error", duration: 5000, description: undefined });
      },
    );
    return promise;
  },
  dismiss,
});

/* ── Toaster ─────────────────────────────────────────────────────────────── */

export type ToasterProps = HTMLAttributes<HTMLElement> & {
  /** Where the stack sits. */
  position?: "bottom-right" | "bottom-center" | "bottom-left";
  /** Pin the stack inside the nearest positioned parent instead of the viewport. */
  contained?: boolean;
  /** How many toasts peek out of the collapsed stack. */
  visible?: number;
  /** Default lifetime in ms. */
  duration?: number;
};

const GAP = 10;
const PEEK = 12;

/**
 * The stack every toast() lands in. Collapsed, newer toasts sit in front of older ones like a
 * deck; hover or focus fans them into a list. Swipe one sideways to throw it away.
 */
export function Toaster({
  position = "bottom-right",
  contained,
  visible = 3,
  duration = 4000,
  className,
  ...props
}: ToasterProps) {
  const list = useSyncExternalStore(subscribe, snapshot, () => empty);
  const [expanded, setExpanded] = useState(false);
  const [heights, setHeights] = useState<Record<number, number>>({});
  const [hidden, setHidden] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // An empty stack is never open, so the next toast doesn't arrive into a fanned-out list.
  const open = expanded && list.length > 0;

  const live = list.filter((t) => !t.removing);
  const frontHeight = heights[live[0]?.id] ?? 0;

  // Offsets are measured, so toasts with two lines of text still stack cleanly when fanned out.
  let before = 0;
  const offsets = new Map<number, number>();
  for (const t of live) {
    offsets.set(t.id, before);
    before += (heights[t.id] ?? 0) + GAP;
  }

  return (
    <section
      ref={ref}
      {...props}
      aria-label="Notifications"
      tabIndex={-1}
      className={cn(styles.root, className)}
      data-position={position}
      data-contained={contained || undefined}
      data-expanded={open || undefined}
      onPointerEnter={() => setExpanded(true)}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setExpanded(false);
      }}
      onFocus={() => setExpanded(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && live[0]) dismiss(live[0].id);
      }}
      style={{ "--front-h": `${frontHeight}px`, ...props.style } as CSSProperties}
    >
      <ol className={styles.list}>
        {list.map((t) => {
          const index = live.indexOf(t);
          return (
            <ToastItem
              key={t.id}
              toast={t}
              index={Math.max(index, 0)}
              offset={offsets.get(t.id) ?? 0}
              expanded={open}
              visible={visible}
              paused={open || hidden}
              duration={t.duration ?? duration}
              onHeight={(h) => setHeights((prev) => (prev[t.id] === h ? prev : { ...prev, [t.id]: h }))}
            />
          );
        })}
      </ol>
    </section>
  );
}

/* ── One toast ───────────────────────────────────────────────────────────── */

type ItemProps = {
  toast: ToastData;
  index: number;
  offset: number;
  expanded: boolean;
  visible: number;
  paused: boolean;
  duration: number;
  onHeight: (height: number) => void;
};

const SWIPE_DISTANCE = 64;
const SWIPE_VELOCITY = 0.11;

function ToastItem({ toast: t, index: indexProp, offset: offsetProp, expanded, visible, paused, duration, onHeight }: ItemProps) {
  // A leaving toast keeps the place it had, so it exits from where the eye last saw it.
  const [place, setPlace] = useState({ index: indexProp, offset: offsetProp });
  if (!t.removing && (place.index !== indexProp || place.offset !== offsetProp)) {
    setPlace({ index: indexProp, offset: offsetProp });
  }
  const { index, offset } = t.removing ? place : { index: indexProp, offset: offsetProp };
  const ref = useRef<HTMLLIElement>(null);
  const [mounted, setMounted] = useState(false);
  const [swipe, setSwipe] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [thrown, setThrown] = useState(false);
  const drag = useRef<{ x: number; t: number; id: number } | null>(null);
  const heightRef = useRef(onHeight);

  useEffect(() => {
    heightRef.current = onHeight;
  });

  // Mount collapsed below the stack, then let the transition carry it into place.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // The body keeps its natural height even while the toast is clamped behind the front one.
    const inner = el.firstElementChild as HTMLElement | null;
    if (!inner) return;
    const measure = () => heightRef.current(inner.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  // Auto-dismiss, pausing while the stack is open or the tab is hidden.
  const remaining = useRef(duration);
  useEffect(() => {
    remaining.current = duration;
  }, [duration, t.updated]);

  useEffect(() => {
    if (paused || t.removing || !Number.isFinite(remaining.current)) return;
    const start = Date.now();
    const timer = setTimeout(() => dismiss(t.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - start;
    };
  }, [paused, t.removing, t.id, t.updated]);

  const onPointerDown = (event: ReactPointerEvent<HTMLLIElement>) => {
    if (drag.current || event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button")) return;
    drag.current = { x: event.clientX, t: performance.now(), id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLLIElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.x;
    // Free to the right; to the left it resists, so the throw direction is obvious.
    setSwipe(dx > 0 ? dx : -Math.sqrt(-dx) * 2.5);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLLIElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    const dx = event.clientX - d.x;
    const velocity = Math.abs(dx) / (performance.now() - d.t);
    if (dx > SWIPE_DISTANCE || (dx > 8 && velocity > SWIPE_VELOCITY)) {
      setThrown(true);
      dismiss(t.id);
    } else {
      setSwipe(0);
    }
  };

  const behind = !expanded && index > 0;
  const hiddenDeep = index >= visible;
  const y = !mounted ? 0 : expanded ? -offset : -index * PEEK;
  const scale = expanded || !mounted ? 1 : 1 - index * 0.05;
  const x = thrown ? "calc(100% + 40px)" : `${swipe}px`;

  let opacity = 1;
  if (!mounted || (t.removing && !thrown)) opacity = 0;
  else if (thrown) opacity = 0;
  else if (hiddenDeep) opacity = 0;

  const transform = !mounted
    ? "translate3d(0, 100%, 0) scale(0.98)"
    : t.removing && !thrown
      ? `translate3d(0, calc(${y}px + 30%), 0) scale(${scale * 0.97})`
      : `translate3d(${x}, ${y}px, 0) scale(${scale})`;

  return (
    <li
      ref={ref}
      className={styles.toast}
      data-tone={t.tone}
      data-behind={behind || undefined}
      data-front={index === 0 || undefined}
      data-dragging={dragging || undefined}
      data-removing={t.removing || undefined}
      aria-hidden={hiddenDeep || undefined}
      role={t.tone === "error" ? "alert" : "status"}
      aria-atomic="true"
      style={{
        transform,
        opacity,
        zIndex: 100 - index,
        height: behind ? "var(--front-h)" : undefined,
        pointerEvents: hiddenDeep || t.removing ? "none" : undefined,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className={styles.body}>
        <span className={styles.icon} aria-hidden="true">
          <ToneIcon key={t.tone} tone={t.tone} />
        </span>
        <div className={styles.text}>
          <p key={`t${t.updated}`} className={styles.title}>
            {t.title}
          </p>
          {t.description && <p className={styles.description}>{t.description}</p>}
        </div>
        {t.action && (
          <button
            type="button"
            className={styles.action}
            onClick={() => {
              t.action?.onClick();
              dismiss(t.id);
            }}
          >
            {t.action.label}
          </button>
        )}
        <button type="button" className={styles.close} aria-label="Dismiss notification" onClick={() => dismiss(t.id)}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M2 2l6 6M8 2l-6 6" />
          </svg>
        </button>
      </div>
    </li>
  );
}

function ToneIcon({ tone }: { tone: ToastTone }) {
  if (tone === "loading") return <span className={styles.spinner} />;
  if (tone === "neutral") return <span className={styles.dot} />;
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" className={styles.glyph}>
      <circle cx="9" cy="9" r="9" className={styles.glyphBg} />
      {tone === "success" && <path d="M5.5 9.2l2.3 2.3 4.7-5" pathLength={1} className={styles.glyphMark} />}
      {tone === "error" && <path d="M6.4 6.4l5.2 5.2M11.6 6.4l-5.2 5.2" pathLength={1} className={styles.glyphMark} />}
      {tone === "info" && <path d="M9 8.2v4.3M9 5.6v.1" pathLength={1} className={styles.glyphMark} />}
    </svg>
  );
}
