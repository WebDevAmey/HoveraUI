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
  type PointerEvent,
  type ReactNode,
} from "react";
import gsap from "gsap";
import { cn } from "@/lib/cn";
import styles from "./droplet-menu.module.css";

export type DropletAction = {
  id: string;
  label: string;
  icon: ReactNode;
  /** Shown in the tooltip, and announced, after the action is picked, such as "Copied". */
  feedback?: string;
};

export type DropletMenuProps = Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> & {
  actions: DropletAction[];
  /** Which way the droplets bead off the button. */
  direction?: "right" | "up";
  /** Ink suits most pages; accent uses the theme's accent colour. */
  tone?: "ink" | "accent";
  /** Accessible name of the button, such as "Share". */
  label?: string;
  /** The button's icon while closed. A share glyph by default. */
  icon?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (id: string) => void;
  /** Close after an action is picked, once its feedback has shown. */
  closeOnSelect?: boolean;
};

const BUTTON = 52;
const DROP = 44;
const GAP = 10;
const TAIL = 24;
const PEEK = 22;
const PAD = 18;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A round button whose actions bead off it as liquid. Opening pulls each droplet out on a
 * neck of liquid that snaps and wobbles; hovering one swells it toward the pointer; closing
 * drinks them back in, last first, and the button gulps.
 */
export function DropletMenu({
  actions,
  direction = "right",
  tone = "ink",
  label = "Share",
  icon,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onSelect,
  closeOnSelect = true,
  className,
  style,
  ...props
}: DropletMenuProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const gooId = `droplet-goo-${id}`;
  const menuId = `droplet-menu-${id}`;
  const n = actions.length;

  const [inner, setInner] = useState(defaultOpen);
  const open = openProp ?? inner;
  const [done, setDone] = useState<string | null>(null);
  const [said, setSaid] = useState("");

  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const coreSlot = useRef<HTMLSpanElement>(null);
  const core = useRef<HTMLSpanElement>(null);
  const peek = useRef<HTMLSpanElement>(null);
  const openGlyph = useRef<HTMLSpanElement>(null);
  const closeGlyph = useRef<HTMLSpanElement>(null);
  const slots = useRef<(HTMLSpanElement | null)[]>([]);
  const bodies = useRef<(HTMLSpanElement | null)[]>([]);
  const pulls = useRef<(HTMLSpanElement | null)[]>([]);
  const tails = useRef<(HTMLSpanElement | null)[]>([]);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const lifts = useRef<(HTMLSpanElement | null)[]>([]);
  const glyphs = useRef<(HTMLSpanElement | null)[]>([]);
  const ripples = useRef<(HTMLSpanElement | null)[]>([]);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const mounted = useRef(false);
  const focusFirst = useRef(false);
  const closing = useRef<number | null>(null);

  // ── Geometry: everything is measured from the button's centre ─────────────
  const right = direction === "right";
  const ax = right ? 1 : 0;
  const ay = right ? 0 : -1;
  const dist = (k: number) => BUTTON / 2 + GAP + 6 + DROP / 2 + k * (DROP + GAP);
  const reach = dist(n - 1) + DROP / 2 + 8;
  const box = right
    ? { left: -PAD, top: -PAD, width: BUTTON + reach - BUTTON / 2 + PAD * 2, height: BUTTON + PAD * 2 }
    : { left: -PAD, top: -(reach - BUTTON / 2 + PAD), width: BUTTON + PAD * 2, height: BUTTON + reach - BUTTON / 2 + PAD * 2 };
  const ox = PAD + BUTTON / 2;
  const oy = right ? PAD + BUTTON / 2 : reach - BUTTON / 2 + PAD + BUTTON / 2;
  /** Scale along the line of travel and across it. */
  const along = (a: number, c: number) => (right ? { scaleX: a, scaleY: c } : { scaleX: c, scaleY: a });

  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInner(next);
    onOpenChange?.(next);
  };

  /** The resting state, with no motion. */
  const place = (isOpen: boolean) => {
    gsap.set([coreSlot.current, core.current], { x: 0, y: 0, scaleX: 1, scaleY: 1 });
    gsap.set(peek.current, { x: 0, y: 0 });
    gsap.set(openGlyph.current, { autoAlpha: isOpen ? 0 : 1, rotate: isOpen ? 90 : 0, scale: isOpen ? 0.5 : 1 });
    gsap.set(closeGlyph.current, { autoAlpha: isOpen ? 1 : 0, rotate: isOpen ? 0 : -90, scale: isOpen ? 1 : 0.5 });
    for (let k = 0; k < n; k++) {
      const p = isOpen ? { x: ax * dist(k), y: ay * dist(k) } : { x: 0, y: 0 };
      gsap.set([slots.current[k], items.current[k]], p);
      gsap.set(bodies.current[k], isOpen ? along(1, 1) : along(0.5, 0.5));
      gsap.set(tails.current[k], { x: 0, y: 0, scale: 0 });
      gsap.set([pulls.current[k], lifts.current[k]], { x: 0, y: 0, scale: 1 });
      gsap.set(items.current[k], { autoAlpha: isOpen ? 1 : 0 });
      gsap.set(glyphs.current[k], { opacity: isOpen ? 1 : 0, scale: isOpen ? 1 : 0.4, rotate: 0 });
    }
  };

  /** Focuses the first action when the menu was opened from the keyboard. */
  const afterOpen = () => {
    if (!focusFirst.current) return;
    focusFirst.current = false;
    items.current[0]?.focus();
  };

  // ── Open and close ────────────────────────────────────────────────────────
  useIsoLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      place(open);
      return;
    }
    timeline.current?.kill();
    // A hover tween on the bud or a droplet would otherwise outlive the reset below.
    gsap.killTweensOf([peek.current, ...pulls.current, ...lifts.current]);

    if (reduced()) {
      place(open);
      const tl = gsap.timeline();
      if (open) {
        tl.fromTo(items.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.18 });
        tl.fromTo(bodies.current, { opacity: 0 }, { opacity: 1, duration: 0.18 }, 0);
      }
      tl.call(() => afterOpen(), [], 0.02);
      timeline.current = tl;
      return;
    }

    const tl = gsap.timeline();
    timeline.current = tl;

    // The button's glyph turns into a close mark either way.
    if (open) {
      tl.to(openGlyph.current, { autoAlpha: 0, rotate: 90, scale: 0.5, duration: 0.2, ease: "power2.in" }, 0);
      tl.to(closeGlyph.current, { autoAlpha: 1, rotate: 0, scale: 1, duration: 0.5, ease: "back.out(2.2)" }, 0.12);
    } else {
      tl.to(closeGlyph.current, { autoAlpha: 0, rotate: -90, scale: 0.5, duration: 0.2, ease: "power2.in" }, 0);
      tl.to(openGlyph.current, { autoAlpha: 1, rotate: 0, scale: 1, duration: 0.5, ease: "back.out(2.2)" }, 0.14);
    }
    tl.to(peek.current, { x: 0, y: 0, duration: 0.2, ease: "power2.out" }, 0);
    tl.to([...pulls.current, ...lifts.current], { x: 0, y: 0, scale: 1, duration: 0.2, ease: "power2.out" }, 0);

    if (open) {
      // Squeeze, then a small recoil as the droplets leave.
      tl.to(core.current, { ...along(0.86, 1.07), duration: 0.12, ease: "power2.in" }, 0);
      tl.to(core.current, { scaleX: 1, scaleY: 1, duration: 0.85, ease: "elastic.out(1,0.4)" }, 0.12);
      tl.to(coreSlot.current, { x: -ax * 5, y: -ay * 5, duration: 0.14, ease: "power2.out" }, 0.1);
      tl.to(coreSlot.current, { x: 0, y: 0, duration: 0.8, ease: "elastic.out(1,0.45)" }, 0.24);

      for (let k = 0; k < n; k++) {
        const t = 0.08 + k * 0.06;
        const p = { x: ax * dist(k), y: ay * dist(k) };
        tl.set(items.current[k], { autoAlpha: 1 }, t);
        tl.to([slots.current[k], items.current[k]], { ...p, duration: 0.72, ease: "expo.out" }, t);
        // Stretched into a teardrop on the way out, then a wobble as it settles.
        tl.to(bodies.current[k], { ...along(1.34, 0.78), duration: 0.2, ease: "power2.out" }, t);
        tl.to(bodies.current[k], { ...along(1, 1), duration: 0.9, ease: "elastic.out(1,0.42)" }, t + 0.2);
        // A tail lags behind, so a neck of liquid stretches out before it snaps.
        tl.fromTo(
          tails.current[k],
          { x: 0, y: 0, scale: 1 },
          { x: p.x * 0.6, y: p.y * 0.6, scale: 0, duration: 0.62, ease: "power2.out" },
          t + 0.02,
        );
        tl.to(glyphs.current[k], { opacity: 1, scale: 1, rotate: 0, duration: 0.55, ease: "back.out(2.4)" }, t + 0.14);
      }
      tl.call(() => afterOpen(), [], 0.14);
    } else {
      tl.to(glyphs.current, { opacity: 0, scale: 0.4, duration: 0.16, ease: "power2.in", stagger: { each: 0.03, from: "end" } }, 0);
      let end = 0;
      for (let j = 0; j < n; j++) {
        const k = n - 1 - j;
        const t = 0.05 + j * 0.05;
        tl.to([slots.current[k], items.current[k]], { x: 0, y: 0, duration: 0.42, ease: "power3.in" }, t);
        tl.to(bodies.current[k], { ...along(1.26, 0.82), duration: 0.24, ease: "power2.in" }, t);
        tl.to(bodies.current[k], { ...along(0.5, 0.5), duration: 0.18, ease: "power2.in" }, t + 0.24);
        tl.set(items.current[k], { autoAlpha: 0 }, t + 0.42);
        end = t + 0.42;
      }
      // The button gulps once the last droplet is back in.
      tl.to(core.current, { ...along(1.14, 0.9), duration: 0.1, ease: "power2.out" }, Math.max(0, end - 0.06));
      tl.to(core.current, { scaleX: 1, scaleY: 1, duration: 0.9, ease: "elastic.out(1,0.35)" });
      tl.call(() => setDone(null), [], end);
    }
  }, [open, n, direction]);

  useEffect(() => () => {
    timeline.current?.kill();
    if (closing.current) window.clearTimeout(closing.current);
  }, []);

  // Clicking anywhere else closes it.
  useEffect(() => {
    if (!open) return;
    const away = (e: globalThis.PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // ── Micro-interactions ────────────────────────────────────────────────────
  /** Closed and hovered, a small bud of liquid peeks out the way the droplets will go. */
  const peekOut = (on: boolean) => {
    if (open || reduced()) return;
    gsap.to(peek.current, on
      ? { x: ax * (BUTTON / 2 + 3), y: ay * (BUTTON / 2 + 3), duration: 0.7, ease: "elastic.out(1,0.5)", overwrite: "auto" }
      : { x: 0, y: 0, duration: 0.3, ease: "power3.out", overwrite: "auto" });
  };

  const hot = (k: number, on: boolean) => {
    if (reduced()) return;
    gsap.to(pulls.current[k], on
      ? { scale: 1.12, duration: 0.6, ease: "elastic.out(1,0.45)", overwrite: "auto" }
      : { x: 0, y: 0, scale: 1, duration: 0.7, ease: "elastic.out(1,0.4)", overwrite: "auto" });
    if (!on) gsap.to(lifts.current[k], { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1,0.4)", overwrite: "auto" });
  };

  /** The droplet leans toward the pointer, and the goo lets it pull at its neighbours. */
  const lean = (k: number, e: PointerEvent<HTMLButtonElement>) => {
    if (reduced() || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    gsap.to(pulls.current[k], { x: dx * 0.22, y: dy * 0.22, duration: 0.4, ease: "power3.out", overwrite: "auto" });
    gsap.to(lifts.current[k], { x: dx * 0.12, y: dy * 0.12, duration: 0.4, ease: "power3.out", overwrite: "auto" });
  };

  const squish = (k: number) => {
    if (reduced()) return;
    gsap.to(pulls.current[k], { scale: 0.86, duration: 0.12, ease: "power2.out", overwrite: "auto" });
  };

  const pick = (k: number) => {
    const action = actions[k];
    onSelect?.(action.id);
    setDone(action.id);
    setSaid(action.feedback ?? `${action.label}`);
    if (!reduced()) {
      gsap.to(pulls.current[k], { scale: 1.12, duration: 0.8, ease: "elastic.out(1,0.38)", overwrite: "auto" });
      gsap.fromTo(ripples.current[k], { scale: 0.7, opacity: 0.55 }, { scale: 1.9, opacity: 0, duration: 0.7, ease: "power2.out" });
      gsap.fromTo(glyphs.current[k], { scale: 0.5, rotate: -25 }, { scale: 1, rotate: 0, duration: 0.55, ease: "back.out(3)" });
    }
    if (closing.current) window.clearTimeout(closing.current);
    if (closeOnSelect) {
      closing.current = window.setTimeout(() => {
        closing.current = null;
        if (root.current?.contains(document.activeElement)) trigger.current?.focus();
        setOpen(false);
      }, action.feedback ? 900 : 380);
    }
  };

  // ── Keyboard ──────────────────────────────────────────────────────────────
  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (open) return;
    const toward = right ? "ArrowRight" : "ArrowUp";
    if (e.key === toward || e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      focusFirst.current = true;
      setOpen(true);
    }
  };

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = items.current.findIndex((el) => el === document.activeElement);
    const next = right ? ["ArrowRight", "ArrowDown"] : ["ArrowUp", "ArrowRight"];
    const prev = right ? ["ArrowLeft", "ArrowUp"] : ["ArrowDown", "ArrowLeft"];
    let to: number | null = null;
    if (next.includes(e.key)) to = at + 1 >= n ? 0 : at + 1;
    else if (prev.includes(e.key)) to = at <= 0 ? n - 1 : at - 1;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = n - 1;
    else if (e.key === "Escape") {
      e.preventDefault();
      trigger.current?.focus();
      setOpen(false);
      return;
    } else if (e.key === "Tab") {
      setOpen(false);
      return;
    }
    if (to !== null) {
      e.preventDefault();
      items.current[to]?.focus();
    }
  };

  return (
    <div
      {...props}
      ref={root}
      className={cn(styles.root, className)}
      style={{ "--button": `${BUTTON}px`, "--drop": `${DROP}px`, ...style } as CSSProperties}
      data-tone={tone}
      data-direction={direction}
      data-open={open || undefined}
    >
      {/* ── Liquid: opaque shapes under one goo filter ─────────────────────── */}
      <div className={styles.goo} style={{ ...box, filter: `url(#${gooId})` }} aria-hidden="true">
        {actions.map((a, k) => (
          <span
            key={`tail-${a.id}`}
            ref={(el) => {
              tails.current[k] = el;
            }}
            className={styles.shape}
            style={{ left: ox, top: oy, "--s": `${TAIL}px` } as CSSProperties}
          />
        ))}
        {actions.map((a, k) => (
          <span
            key={`drop-${a.id}`}
            ref={(el) => {
              slots.current[k] = el;
            }}
            className={styles.slot}
            style={{ left: ox, top: oy }}
          >
            <span
              ref={(el) => {
                pulls.current[k] = el;
              }}
              className={styles.pull}
            >
              <span
                ref={(el) => {
                  bodies.current[k] = el;
                }}
                className={styles.shape}
                style={{ "--s": `${DROP}px` } as CSSProperties}
              />
            </span>
          </span>
        ))}
        <span ref={peek} className={styles.shape} style={{ left: ox, top: oy, "--s": `${PEEK}px` } as CSSProperties} />
        <span ref={coreSlot} className={styles.slot} style={{ left: ox, top: oy }}>
          <span ref={core} className={styles.shape} style={{ "--s": `${BUTTON}px` } as CSSProperties} />
        </span>
      </div>

      {/* ── Crisp layer: glyphs and the real buttons ──────────────────────── */}
      <div
        id={menuId}
        role="menu"
        aria-label={label}
        aria-orientation={right ? "horizontal" : "vertical"}
        className={styles.menu}
        style={box}
        onKeyDown={onMenuKey}
      >
        {actions.map((a, k) => {
          const isDone = done === a.id;
          return (
            <button
              key={a.id}
              ref={(el) => {
                items.current[k] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={styles.item}
              style={{ left: ox, top: oy }}
              data-done={isDone || undefined}
              onPointerEnter={() => hot(k, true)}
              onPointerLeave={() => hot(k, false)}
              onPointerMove={(e) => lean(k, e)}
              onPointerDown={() => squish(k)}
              onFocus={() => hot(k, true)}
              onBlur={() => hot(k, false)}
              onClick={() => pick(k)}
            >
              <span
                ref={(el) => {
                  ripples.current[k] = el;
                }}
                className={styles.ripple}
                aria-hidden="true"
              />
              <span
                ref={(el) => {
                  lifts.current[k] = el;
                }}
                className={styles.lift}
              >
                <span
                  ref={(el) => {
                    glyphs.current[k] = el;
                  }}
                  className={styles.glyph}
                  aria-hidden="true"
                >
                  {isDone && a.feedback ? <Tick /> : a.icon}
                </span>
              </span>
              <span className={styles.tip} aria-hidden="true">
                <span key={isDone ? "done" : "label"} className={styles.tipText}>
                  {isDone && a.feedback ? a.feedback : a.label}
                </span>
              </span>
              <span className={styles.srOnly}>{a.label}</span>
            </button>
          );
        })}
      </div>

      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen(!open)}
        onKeyDown={onTriggerKey}
        onPointerEnter={() => peekOut(true)}
        onPointerLeave={() => peekOut(false)}
      >
        <span ref={openGlyph} className={styles.triggerGlyph} aria-hidden="true">
          {icon ?? <ShareGlyph />}
        </span>
        <span ref={closeGlyph} className={styles.triggerGlyph} aria-hidden="true">
          <CloseGlyph />
        </span>
      </button>

      <span className={styles.srOnly} aria-live="polite">
        {said}
      </span>

      <svg className={styles.defs} aria-hidden="true" focusable="false">
        <defs>
          <filter id={gooId} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="smear" />
            <feColorMatrix in="smear" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
          </filter>
        </defs>
      </svg>
    </div>
  );
}

function ShareGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 12.5V3.2M6.6 6.4 10 3l3.4 3.4" />
      <path d="M6.5 9H5.4A1.4 1.4 0 0 0 4 10.4v5.2A1.4 1.4 0 0 0 5.4 17h9.2a1.4 1.4 0 0 0 1.4-1.4v-5.2A1.4 1.4 0 0 0 14.6 9h-1.1" />
    </svg>
  );
}

function CloseGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
    </svg>
  );
}

function Tick() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path className={styles.tickPath} d="M4 9.5l3.2 3.2L14 5.5" pathLength={1} />
    </svg>
  );
}
