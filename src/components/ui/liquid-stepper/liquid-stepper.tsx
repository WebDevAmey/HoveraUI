"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type RefObject,
} from "react";
import gsap from "gsap";
import { cn } from "@/lib/cn";
import styles from "./liquid-stepper.module.css";

export type LiquidStep = {
  title: string;
  /** Optional second line under the title. */
  caption?: string;
};

export type LiquidStepperProps = Omit<HTMLAttributes<HTMLElement>, "onChange"> & {
  steps: LiquidStep[];
  /**
   * Controlled step index. Pass steps.length to show the whole flow as finished.
   */
  current?: number;
  defaultCurrent?: number;
  onCurrentChange?: (index: number) => void;
  /** Let people click a finished step to go back to it. */
  allowBack?: boolean;
  /** Accessible name for the list. */
  label?: string;
};

const BLOB = 38;
const DONE = 22;
const TAIL = 22;
const DROP = 9;
const PAD = BLOB / 2 + 2;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A step indicator drawn in liquid. The current step is a blob that pours along a channel to
 * the next one, leaves a bead behind on every step it finishes, wobbles as it lands and flicks
 * a few droplets that are pulled straight back in. Going back drains it the other way.
 */
export function LiquidStepper({
  steps,
  current: currentProp,
  defaultCurrent = 0,
  onCurrentChange,
  allowBack = true,
  label = "Progress",
  className,
  style,
  ...props
}: LiquidStepperProps) {
  const id = useId();
  const gooId = `goo-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const n = steps.length;
  const [inner, setInner] = useState(defaultCurrent);
  const current = Math.max(0, Math.min(n, currentProp ?? inner));
  const finished = current >= n;

  const railRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(440);

  const blob = useRef<HTMLSpanElement>(null);
  const core = useRef<HTMLSpanElement>(null);
  const tail = useRef<HTMLSpanElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const beads = useRef<(HTMLSpanElement | null)[]>([]);
  const dots = useRef<(HTMLSpanElement | null)[]>([]);
  const ticks = useRef<(SVGSVGElement | null)[]>([]);
  const drops = useRef<(HTMLSpanElement | null)[]>([]);
  const faces = useRef<(HTMLSpanElement | null)[]>([]);
  const shown = useRef<number | null>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const breath = useRef<gsap.core.Tween | null>(null);

  // The rail follows its container, so the steps always spread edge to edge.
  useIsoLayoutEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const read = () => setWidth(Math.round(el.getBoundingClientRect().width));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const xs = steps.map((_, i) => (n === 1 ? width / 2 : PAD + (i * (width - PAD * 2)) / (n - 1)));
  const span = Math.max(1, xs[n - 1] - xs[0]);
  const at = (c: number) => xs[Math.min(c, n - 1)];
  const fillFor = (c: number) => (Math.min(c, n - 1) === 0 ? 0 : (at(c) - xs[0]) / span);

  const go = (index: number) => {
    if (currentProp === undefined) setInner(index);
    onCurrentChange?.(index);
  };

  /** Puts every piece where it rests for step c, with no motion. */
  const place = (c: number) => {
    const x = at(c);
    gsap.set([blob.current, tail.current], { x, scaleX: 1, scaleY: 1 });
    gsap.set(fill.current, { scaleX: fillFor(c) });
    placeMarks(c);
  };

  /** The beads, dots, ticks and faces only, so an interrupted pour can carry on from mid-flight. */
  const placeMarks = (c: number) => {
    gsap.set(drops.current, { x: at(c), y: 0, scale: 0 });
    beads.current.forEach((el, i) => gsap.set(el, { x: xs[i], scale: i < c ? 1 : 0 }));
    dots.current.forEach((el, i) => gsap.set(el, { x: xs[i], scale: i > c ? 1 : 0 }));
    ticks.current.forEach((el, i) => {
      gsap.set(el, { x: xs[i], scale: i < c && i < n - 1 ? 1 : i < c && c < n ? 1 : 0, opacity: 1 });
      if (el) gsap.set(el.querySelector("path"), { strokeDashoffset: 0 });
    });
    faces.current.forEach((el, i) => gsap.set(el, { opacity: i === Math.min(c, n) ? 1 : 0, y: 0, scale: 1, filter: "blur(0px)" }));
    gsap.set(faces.current[n]?.querySelector("path") ?? null, { strokeDashoffset: c >= n ? 0 : 1 });
  };

  const startBreath = () => {
    breath.current?.kill();
    if (!core.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.set(core.current, { scale: 1 });
    breath.current = gsap.to(core.current, {
      scale: 1.045,
      duration: 1.6,
      ease: "sine.inOut",
      yoyo: true,
      repeat: -1,
      delay: 0.4,
    });
  };

  // ── The pour ────────────────────────────────────────────────────────────────
  useIsoLayoutEffect(() => {
    const from = shown.current;
    shown.current = current;

    // First paint, or a resize: settle in place.
    if (from === null || from === current) {
      timeline.current?.kill();
      place(current);
      startBreath();
      return;
    }

    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // A new step while the last pour is still running: don't snap it to the end. The marks settle
    // for the step it was heading to, and the liquid itself carries on from where it is.
    // (isActive() is false before a timeline's first tick, so check its progress instead.)
    const interrupted = !!timeline.current && timeline.current.progress() < 1;
    timeline.current?.kill();
    if (interrupted) placeMarks(from);
    breath.current?.kill();
    gsap.set(core.current, { scale: 1 });

    const forward = current > from;
    const dir = forward ? 1 : -1;
    const x0 = at(from);
    const x1 = at(current);
    const steps_ = Math.max(1, Math.abs(Math.min(current, n - 1) - Math.min(from, n - 1)));
    const travel = x1 !== x0;
    const D = 0.62 + (steps_ - 1) * 0.1;
    const fromFace = Math.min(from, n);
    const toFace = Math.min(current, n);

    if (reduce) {
      place(current);
      gsap.fromTo(faces.current[toFace], { opacity: 0 }, { opacity: 1, duration: 0.2 });
      return;
    }

    const tl = gsap.timeline({ defaults: { overwrite: "auto" }, onComplete: startBreath });
    timeline.current = tl;

    // 1. Wind up: the blob leans back before it goes (not when it is already moving).
    if (travel && !interrupted) {
      tl.to(blob.current, { x: x0 - dir * 4, scaleX: 0.86, scaleY: 1.1, duration: 0.16, ease: "power2.out" });
    }
    tl.addLabel("go");

    // 2. The face swaps: the old number lifts away as the blob sets off.
    tl.to(faces.current[fromFace], { opacity: 0, y: -10, scale: 0.7, filter: "blur(3px)", duration: 0.2, ease: "power2.in" }, "go");

    if (travel) {
      // 3. Pour: stretch along the channel, then gather back to round on arrival.
      tl.to(blob.current, { x: x1, duration: D, ease: "power3.inOut" }, "go");
      tl.to(blob.current, { scaleX: 1.55, scaleY: 0.76, duration: D * 0.45, ease: "power2.in" }, "go");
      tl.to(blob.current, { scaleX: 1, scaleY: 1, duration: D * 0.55, ease: "power2.out" }, `go+=${D * 0.45}`);
      // A smaller drop trails behind, so goo draws a neck of liquid between them.
      tl.to(tail.current, { x: x1, duration: D * 1.18, ease: "power3.inOut" }, "go+=0.05");
      // The channel fills (or drains) behind the blob.
      tl.to(fill.current, { scaleX: fillFor(current), duration: D * 1.05, ease: "power2.inOut" }, "go+=0.04");
    }

    if (forward) {
      // Each finished step keeps a bead of the blob, dropped as it passes.
      for (let i = from; i < Math.min(current, n); i++) {
        const t = travel ? ((xs[i] - x0) / Math.max(1, x1 - x0)) * D * 0.8 : 0;
        const leaving = i === from;
        tl.fromTo(
          beads.current[i],
          { scale: leaving ? 0.85 : 0 },
          { scale: 1, duration: 0.55, ease: "back.out(2.4)" },
          `go+=${t}`,
        );
        if (i < n - 1 || current < n) {
          const tick = ticks.current[i];
          tl.fromTo(tick, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(2)" }, `go+=${t + 0.16}`);
          tl.fromTo(tick?.querySelector("path") ?? null, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.34, ease: "power2.out" }, `go+=${t + 0.2}`);
        }
      }
      // The waiting dots are swallowed as the blob reaches them.
      for (let i = from + 1; i <= Math.min(current, n - 1); i++) {
        const t = ((xs[i] - x0) / Math.max(1, x1 - x0)) * D;
        tl.to(dots.current[i], { scale: 0, duration: 0.22, ease: "power2.in" }, `go+=${Math.max(0, t - 0.16)}`);
      }
    } else {
      // Draining back: beads are pulled up into the passing blob and the waiting dots return.
      for (let i = Math.min(from, n) - 1; i >= current; i--) {
        const t = travel ? ((x0 - xs[i]) / Math.max(1, x0 - x1)) * D : 0;
        tl.to(beads.current[i], { scale: 0, duration: 0.3, ease: "power2.in" }, `go+=${Math.max(0, t - 0.2)}`);
        tl.to(ticks.current[i], { scale: 0.5, opacity: 0, duration: 0.16, ease: "power2.in" }, `go+=${Math.max(0, t - 0.28)}`);
      }
      for (let i = Math.min(from, n - 1); i > current; i--) {
        const t = ((x0 - xs[i]) / Math.max(1, x0 - x1)) * D;
        tl.fromTo(dots.current[i], { scale: 0 }, { scale: 1, duration: 0.5, ease: "back.out(3)" }, `go+=${t + 0.08}`);
      }
    }

    tl.addLabel("land", travel ? `go+=${D * 0.92}` : "go+=0.1");

    // 4. Land: a jelly settle, and a few droplets flicked forward that snap back in.
    tl.fromTo(
      blob.current,
      { scaleX: travel ? 0.84 : 1.12, scaleY: travel ? 1.16 : 0.9 },
      { scaleX: 1, scaleY: 1, duration: 1, ease: "elastic.out(1, 0.38)" },
      "land",
    );
    const flicks = [
      { dx: 17, dy: -13 },
      { dx: 23, dy: 0 },
      { dx: 15, dy: 14 },
    ];
    drops.current.forEach((el, k) => {
      const f = flicks[k];
      tl.fromTo(
        el,
        { x: x1, y: 0, scale: 1 },
        { x: x1 + dir * f.dx, y: f.dy, scale: 0.75, duration: 0.2, ease: "power2.out" },
        `land+=${k * 0.025}`,
      );
      tl.to(el, { x: x1, y: 0, scale: 0, duration: 0.34, ease: "power2.in" }, `land+=${0.2 + k * 0.025}`);
    });

    // 5. The new face settles in.
    tl.fromTo(
      faces.current[toFace],
      { opacity: 0, y: 10, scale: 0.6, filter: "blur(3px)" },
      { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 0.5, ease: "back.out(2)" },
      "land+=0.04",
    );
    if (current >= n) {
      tl.fromTo(
        faces.current[n]?.querySelector("path") ?? null,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 0.42, ease: "power2.out" },
        "land+=0.12",
      );
      // All done: one ripple runs down the finished line, left to right.
      tl.to(
        beads.current.slice(0, n - 1),
        {
          keyframes: [
            { scale: 1.28, duration: 0.18, ease: "power2.out" },
            { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.45)" },
          ],
          stagger: 0.06,
        },
        "land+=0.15",
      );
    }

  }, [current, n]);

  // A resize re-seats everything without replaying the pour.
  useIsoLayoutEffect(() => {
    if (shown.current === null) return;
    timeline.current?.progress(1).kill();
    place(current);
  }, [width]);

  useEffect(
    () => () => {
      timeline.current?.kill();
      breath.current?.kill();
    },
    [],
  );

  // ── Hover and press on finished steps: the bead swells into the channel ──
  const bead = (i: number, scale: number, ease = "back.out(3)", duration = 0.36) => {
    if (i >= current) return;
    gsap.to(beads.current[i], { scale, duration, ease, overwrite: "auto" });
    gsap.to(ticks.current[i], { scale: scale > 1 ? 1.12 : scale < 1 ? 0.9 : 1, duration, ease, overwrite: "auto" });
  };

  return (
    <nav {...props} className={cn(styles.root, className)} style={style} aria-label={label} data-finished={finished || undefined}>
      <div ref={railRef} className={styles.rail} style={{ "--blob": `${BLOB}px` } as CSSProperties}>
        <span className={styles.track} style={{ left: xs[0], width: span }} aria-hidden="true" />

        {/* ── Liquid: plain accent shapes under one goo filter ──────────────── */}
        <div className={styles.goo} style={{ filter: `url(#${gooId})` }} aria-hidden="true">
          <span ref={fill} className={styles.fill} style={{ left: xs[0], width: span }} />
          {steps.map((_, i) => (
            <span
              key={i}
              ref={(el) => {
                beads.current[i] = el;
              }}
              className={styles.shape}
              style={{ "--s": `${DONE}px` } as CSSProperties}
            />
          ))}
          <span ref={tail} className={styles.shape} style={{ "--s": `${TAIL}px` } as CSSProperties} />
          {[0, 1, 2].map((k) => (
            <span
              key={k}
              ref={(el) => {
                drops.current[k] = el;
              }}
              className={styles.shape}
              style={{ "--s": `${DROP}px` } as CSSProperties}
            />
          ))}
          <span ref={blob} className={styles.blob} style={{ "--s": `${BLOB}px` } as CSSProperties}>
            <span ref={core} className={styles.core} />
          </span>
        </div>

        {/* ── Crisp: waiting dots, ticks and the blob's face ────────────────── */}
        {steps.map((_, i) => (
          <span
            key={i}
            ref={(el) => {
              dots.current[i] = el;
            }}
            className={styles.dot}
            aria-hidden="true"
          />
        ))}
        {steps.map((_, i) => (
          <svg
            key={i}
            ref={(el) => {
              ticks.current[i] = el;
            }}
            className={styles.tick}
            width="12"
            height="12"
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
          </svg>
        ))}
        <FaceLayer blobX={at(current)} steps={n} faces={faces} />

        {/* ── Hit targets and labels ────────────────────────────────────────── */}
        <ol className={styles.list}>
          {steps.map((step, i) => {
            const state = i < current ? "done" : i === current ? "current" : "todo";
            const clickable = allowBack && state === "done";
            return (
              <li key={i} className={styles.item} style={{ left: xs[i] }} data-state={state}>
                <button
                  type="button"
                  className={styles.hit}
                  aria-current={state === "current" ? "step" : undefined}
                  aria-disabled={!clickable || undefined}
                  tabIndex={clickable || state === "current" ? 0 : -1}
                  onClick={() => clickable && go(i)}
                  onPointerEnter={() => clickable && bead(i, 1.2)}
                  onPointerLeave={() => clickable && bead(i, 1, "elastic.out(1, 0.4)", 0.8)}
                  onPointerDown={() => clickable && bead(i, 0.88, "power2.out", 0.12)}
                  onPointerUp={() => clickable && bead(i, 1.2)}
                  onFocus={() => clickable && bead(i, 1.2)}
                  onBlur={() => clickable && bead(i, 1, "elastic.out(1, 0.4)", 0.8)}
                >
                  <span className={styles.srOnly}>
                    {`Step ${i + 1}: ${step.title}${state === "done" ? ", done" : state === "todo" ? ", not started" : ""}`}
                  </span>
                </button>
                <span className={styles.label} aria-hidden="true">
                  <span className={styles.title}>{step.title}</span>
                  {step.caption && <span className={styles.caption}>{step.caption}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <span className={styles.srOnly} aria-live="polite">
        {finished ? "All steps done" : `Step ${current + 1} of ${n}: ${steps[current]?.title}`}
      </span>

      <svg className={styles.defs} aria-hidden="true" focusable="false">
        <defs>
          <filter id={gooId} x="-10%" y="-60%" width="120%" height="220%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4.2" result="smear" />
            <feColorMatrix in="smear" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
          </filter>
        </defs>
      </svg>
    </nav>
  );
}

/**
 * The number (or final tick) shown inside the blob. One face per step plus the finished one,
 * stacked, so GSAP can lift the old one out and settle the new one in.
 */
function FaceLayer({
  blobX,
  steps,
  faces,
}: {
  blobX: number;
  steps: number;
  faces: RefObject<(HTMLSpanElement | null)[]>;
}) {
  const wrap = useRef<HTMLSpanElement>(null);

  // The face rides with the blob. It follows the same curve a beat later, so it feels carried.
  useIsoLayoutEffect(() => {
    if (!wrap.current) return;
    const first = wrap.current.dataset.placed !== "1";
    wrap.current.dataset.placed = "1";
    if (first || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(wrap.current, { x: blobX });
      return;
    }
    gsap.to(wrap.current, { x: blobX, duration: 0.78, ease: "power3.inOut", delay: 0.18, overwrite: "auto" });
  }, [blobX]);

  return (
    <span ref={wrap} className={styles.face} aria-hidden="true">
      {Array.from({ length: steps + 1 }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            faces.current[i] = el;
          }}
          className={styles.faceItem}
        >
          {i < steps ? (
            i + 1
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16">
              <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
            </svg>
          )}
        </span>
      ))}
    </span>
  );
}
