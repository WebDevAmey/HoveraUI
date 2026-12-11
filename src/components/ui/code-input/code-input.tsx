"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useSpring,
  useTransform,
  useReducedMotion,
  useVelocity,
  type Transition,
} from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./code-input.module.css";

export type CodeInputStatus = "idle" | "verifying" | "success" | "error";

export type CodeInputProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  /** How many characters the code has. */
  length?: number;
  /** Leaves a wider gap after every this-many slots. 0 for none. */
  groupSize?: number;
  /** Digits only, or letters and digits. */
  mode?: "numeric" | "alphanumeric";
  /** Controlled value. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /**
   * Called once every slot is filled. Return (or resolve to) false to reject the code:
   * the slots wobble and drain. While a promise is pending the slots gel into one bar.
   */
  onComplete?: (code: string) => Promise<boolean | void> | boolean | void;
  /** Accessible name for the field. */
  label?: string;
  /** Short line under the slots. Replaced by the error message when there is one. */
  hint?: string;
  errorMessage?: string;
  successMessage?: string;
  disabled?: boolean;
  autoFocus?: boolean;
};

/** How long the wobble plays before a rejected code drains away. */
const SHAKE_MS = 520;
const GAP = 8;
const GROUP_GAP = 22;

// One spring family, so every part of the field moves like the same liquid.
const flow: Transition = { type: "spring", stiffness: 380, damping: 30, mass: 0.9 };
const gel: Transition = { type: "spring", stiffness: 240, damping: 22, mass: 1 };
const rise: Transition = { type: "spring", stiffness: 520, damping: 28, mass: 0.6 };

type Size = { w: number; h: number };

/**
 * A one-time-code field drawn as liquid slots over a single real input, so paste, autofill,
 * selection and the SMS code suggestion all work like a normal text box. The slots sit under
 * a goo filter: the focus lens flows between them, they gel into one bar while the code is
 * checked, and they pour together into a single pill once it is accepted.
 */
export function CodeInput({
  length = 6,
  groupSize = 3,
  mode = "numeric",
  value: valueProp,
  defaultValue = "",
  onChange,
  onComplete,
  label = "Verification code",
  hint,
  errorMessage = "That code didn’t work. Try again.",
  successMessage = "Verified",
  disabled,
  autoFocus,
  className,
  style,
  ...props
}: CodeInputProps) {
  const id = useId();
  const gooId = `goo-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const [inner, setInner] = useState(defaultValue.slice(0, length));
  const value = valueProp ?? inner;
  const [focused, setFocused] = useState(false);
  const [status, setStatus] = useState<CodeInputStatus>("idle");
  const [draining, setDraining] = useState(false);
  const [from, setFrom] = useState(value.length);
  const [size, setSize] = useState<Size>({ w: 46, h: 56 });
  const [pillW, setPillW] = useState(132);
  const run = useRef(0);
  const completeRef = useRef(onComplete);
  const prevLen = useRef(value.length);
  const [pulse, setPulse] = useState<{ i: number; kind: "fill" | "drain"; single: boolean; n: number }>({
    i: -1,
    kind: "fill",
    single: false,
    n: 0,
  });
  const [nope, setNope] = useState(0);
  const [nopeVisible, setNopeVisible] = useState(false);
  const [sheen, setSheen] = useState(0);
  const [hover, setHover] = useState<{ i: number; lean: number } | null>(null);
  const [pressed, setPressed] = useState(-1);
  const fieldRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  // A light tap on phones that support it. Never under reduced motion.
  const buzz = useCallback(
    (pattern: number | number[]) => {
      if (reduce || typeof navigator === "undefined" || !("vibrate" in navigator)) return;
      navigator.vibrate(pattern);
    },
    [reduce],
  );

  useEffect(() => {
    completeRef.current = onComplete;
  });

  // Slot size comes from CSS so it can change at a breakpoint; the geometry below follows it.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const read = () => {
      const css = getComputedStyle(root);
      const w = parseFloat(css.getPropertyValue("--slot-w")) || 46;
      const h = parseFloat(css.getPropertyValue("--slot-h")) || 56;
      setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
      if (pillRef.current) setPillW(Math.ceil(pillRef.current.scrollWidth));
    };
    read();
    void document.fonts?.ready.then(read);
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, [successMessage]);

  // A small squeeze on the slot that just took or lost a character.
  useEffect(() => {
    const before = prevLen.current;
    prevLen.current = value.length;
    if (value.length === before) return;
    const grew = value.length > before;
    setPulse((p) => ({
      i: grew ? value.length - 1 : value.length,
      kind: grew ? "fill" : "drain",
      single: Math.abs(value.length - before) === 1,
      n: p.n + 1,
    }));
  }, [value.length]);

  // The "Digits only" nudge clears itself after a moment.
  useEffect(() => {
    if (!nope) return;
    const t = window.setTimeout(() => setNopeVisible(false), 1400);
    return () => window.clearTimeout(t);
  }, [nope]);

  const clean = (raw: string) => {
    const pattern = mode === "numeric" ? /[^0-9]/g : /[^a-zA-Z0-9]/g;
    return raw.replace(pattern, "").toUpperCase().slice(0, length);
  };

  const set = (next: string) => {
    if (valueProp === undefined) setInner(next);
    onChange?.(next);
  };

  const submit = async (code: string) => {
    const token = ++run.current;
    setStatus("verifying");
    let ok: boolean | void = true;
    try {
      ok = await completeRef.current?.(code);
    } catch {
      ok = false;
    }
    if (token !== run.current) return;
    if (ok === false) {
      setStatus("error");
      buzz([14, 60, 14]);
      window.setTimeout(() => {
        if (token !== run.current) return;
        setDraining(true);
        set("");
        inputRef.current?.focus();
      }, SHAKE_MS);
    } else {
      setStatus("success");
      buzz(18);
      inputRef.current?.blur();
    }
  };

  const update = (raw: string) => {
    const next = clean(raw);
    if (next === value) return;
    run.current++;
    setNopeVisible(false);
    // More than one character at once is a paste or an autofill: let a sheen run across the row.
    if (next.length - value.length > 1) setSheen((n) => n + 1);
    setDraining(false);
    setStatus("idle");
    setFrom(value.length);
    set(next);
    if (next.length === length) void submit(next);
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    // A typed key the field can't take (a letter in numeric mode) gets a small shudder, not silence.
    const invalid = mode === "numeric" ? /[^0-9]/ : /[^a-zA-Z0-9]/;
    if (invalid.test(raw) && raw.length === value.length + 1) {
      setNope((n) => n + 1);
      buzz(8);
    }
    update(raw);
    if (invalid.test(raw) && raw.length === value.length + 1) setNopeVisible(true);
  };

  // A paste can carry spaces or dashes ("123 456", "AB-12CD"); keep only what fits.
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    update(event.clipboardData.getData("text"));
  };

  // ── Geometry ────────────────────────────────────────────────────────────────
  const { w, h } = size;
  const slots = Array.from({ length }, (_, i) => i);
  const place = (gap: number, groupGap: number) =>
    slots.map((i) => i * (w + gap) + (groupSize > 0 ? Math.floor(i / groupSize) * (groupGap - gap) : 0));
  const rest = place(GAP, GROUP_GAP);
  const total = rest[length - 1] + w;
  const center = total / 2;
  // Surface tension: each character pulls the slots a little closer, so the final merge feels
  // like the row was already leaning into it. The row stays centred and the field keeps its width.
  const progress = status === "idle" || status === "verifying" || (status === "error" && !draining) ? value.length / length : 0;
  const tight = place(GAP - progress * 3, GROUP_GAP - progress * 8);
  const shift = (total - (tight[length - 1] + w)) / 2;
  const xs = tight.map((x) => x + shift);
  const radius = Math.min(15, h * 0.27);

  const locked = disabled || status === "verifying" || status === "success";
  const activeIndex = Math.min(value.length, length - 1);
  // The lens steps aside while a rejected code wobbles, then returns as the slots drain.
  const lensOn = focused && !locked && (status !== "error" || draining);
  const done = status === "success";

  // The focus lens is its own blob. It springs between slots and stretches with its speed,
  // so moving from one slot to the next pulls a bridge of liquid across the gap.
  const lensX = useSpring(xs[activeIndex], { stiffness: 560, damping: 36, mass: 0.7 });
  const speed = useVelocity(lensX);
  const stretchX = useTransform(speed, [-2400, 0, 2400], [1.32, 1, 1.32]);
  const stretchY = useTransform(speed, [-2400, 0, 2400], [0.88, 1, 0.88]);
  const caretStretch = useTransform(speed, [-2400, 0, 2400], [3, 1, 3]);

  useEffect(() => {
    lensX.set(xs[activeIndex]);
    // xs is derived from w, h, length and groupSize.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, value.length, status, draining, w, h, length, groupSize, lensX]);

  // ── Pointer: the slot under the mouse leans toward it, and the one pressed squishes ──
  const slotAt = (event: PointerEvent<HTMLElement>) => {
    const rect = fieldRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const px = event.clientX - rect.left;
    const i = xs.findIndex((x) => px >= x - GAP / 2 && px <= x + w + GAP / 2);
    if (i < 0) return null;
    const lean = Math.max(-1, Math.min(1, (px - (xs[i] + w / 2)) / (w / 2)));
    return { i, lean: Math.round(lean * 4) / 4 };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    const hit = slotAt(event);
    setHover((h0) => (h0?.i === hit?.i && h0?.lean === hit?.lean ? h0 : hit));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const hit = slotAt(event);
    if (hit) setPressed(hit.i);
  };

  const release = () => setPressed(-1);

  /** Where slot i sits, and how wide, for the current status. */
  const blobFor = (i: number) => {
    if (done) return { x: center - w / 2, width: w, scale: 0.55, borderRadius: h / 2 };
    if (status === "verifying") {
      // Each slot reaches halfway into the gaps beside it, so the row touches and gels into one bar.
      const left = i === 0 ? xs[i] : (xs[i - 1] + w + xs[i]) / 2;
      const right = i === length - 1 ? xs[i] + w : (xs[i] + w + xs[i + 1]) / 2;
      return { x: left, width: right - left, scale: 1, borderRadius: radius };
    }
    const interactive = !locked && status !== "error";
    const hovered = interactive && hover?.i === i;
    const lean = hovered ? hover.lean * 1.5 : 0;
    const scale = interactive && pressed === i ? 0.93 : hovered && i !== activeIndex ? 1.02 : 1;
    return { x: xs[i] + lean, width: w, scale, borderRadius: radius };
  };

  const wobble = (x: number, i: number) => ({
    x: [x, x - 9, x + 8, x - 5, x + 3, x],
    transition: { duration: 0.5, delay: i * 0.022, ease: [0.36, 0, 0.2, 1] as const },
  });

  const message =
    status === "error"
      ? errorMessage
      : status === "verifying"
        ? "Checking…"
        : done
          ? ""
          : nopeVisible
            ? mode === "numeric"
              ? "Digits only"
              : "Letters and digits only"
            : hint;

  return (
    <MotionConfig reducedMotion="user">
      <div
        {...props}
        ref={rootRef}
        className={cn(styles.root, className)}
        style={style}
        data-status={status}
        data-focused={lensOn || undefined}
        data-draining={draining || undefined}
        data-disabled={disabled || undefined}
      >
        <div
          ref={fieldRef}
          className={styles.field}
          style={{ width: total, height: h }}
          data-nope={nopeVisible || undefined}
          onPointerMove={onPointerMove}
          onPointerLeave={() => {
            setHover(null);
            release();
          }}
          onPointerDown={onPointerDown}
          onPointerUp={release}
          onPointerCancel={release}
        >
          {/* ── Liquid layer: plain shapes under the goo filter ─────────────── */}
          <div className={styles.goo} style={{ filter: `url(#${gooId})` }} aria-hidden="true">
            {slots.map((i) => {
              const b = blobFor(i);
              return (
                <motion.span
                  key={i}
                  className={styles.blob}
                  style={{ height: h, "--i": i } as CSSProperties}
                  initial={{ x: center - w / 2, width: w, scale: 0.4, borderRadius: h / 2 }}
                  animate={status === "error" ? { ...b, ...wobble(b.x, i) } : b}
                  transition={done ? { ...gel, delay: Math.abs(i - (length - 1) / 2) * 0.02 } : { ...flow, delay: 0 }}
                >
                  <span
                    key={`fill-${pulse.i === i ? pulse.n : 0}`}
                    className={styles.blobFill}
                    data-filled={value[i] ? "" : undefined}
                    data-pulse={pulse.i === i ? pulse.kind : undefined}
                    data-hover={hover?.i === i || undefined}
                  />
                  {sheen > 0 && <span key={`sheen-${sheen}`} className={styles.sheen} />}
                </motion.span>
              );
            })}

            {/* A droplet falls into the slot that just took a character and is absorbed by it. */}
            {pulse.kind === "fill" && pulse.single && (status === "idle" || status === "verifying") && (
              <motion.span
                key={`bead-${pulse.n}`}
                className={styles.bead}
                initial={{ x: xs[pulse.i] + w / 2 - 4, y: -11, scale: 1 }}
                animate={{ y: h * 0.32, scale: 0 }}
                transition={{ duration: 0.34, ease: [0.55, 0, 0.9, 0.5] }}
              />
            )}

            <motion.span
              key={`lens-${nope}`}
              className={styles.lens}
              data-nope={nope > 0 || undefined}
              style={{ x: lensX, width: w, height: h, scaleX: stretchX, scaleY: stretchY }}
            >
              <motion.span
                className={styles.lensFill}
                style={{ borderRadius: radius }}
                initial={false}
                animate={{ scale: lensOn ? 1 : 0 }}
                transition={lensOn ? rise : { duration: 0.18, ease: [0.4, 0, 1, 1] }}
              />
            </motion.span>

            <motion.span
              className={styles.pill}
              style={{ height: h, borderRadius: h / 2 }}
              initial={false}
              animate={
                done
                  ? { x: center - pillW / 2, width: pillW, scale: 1 }
                  : { x: center - w / 2, width: w, scale: 0 }
              }
              transition={done ? { ...gel, delay: 0.14 } : { duration: 0.2 }}
            />
          </div>

          {/* ── Crisp layer: ring, caret and characters drawn over the liquid ── */}
          <motion.span
            key={`ring-${nope}`}
            className={styles.ring}
            data-nope={nope > 0 || undefined}
            style={{ x: lensX, width: w, height: h, borderRadius: radius }}
            aria-hidden="true"
          >
            <AnimatePresence>
              {lensOn && !value[activeIndex] && (
                <motion.span
                  key={value.length}
                  className={styles.caret}
                  style={{ scaleX: caretStretch }}
                  initial={{ opacity: 0, scaleY: 0.4 }}
                  animate={{ opacity: 1, scaleY: 1 }}
                  exit={{ opacity: 0, scaleY: 0.4, transition: { duration: 0.12 } }}
                  // After a drain, wait for the lens to arrive instead of sliding over the falling characters.
                  transition={{ ...rise, delay: draining ? 0.42 : 0 }}
                />
              )}
            </AnimatePresence>
          </motion.span>

          {slots.map((i) => {
            const char = value[i];
            // Characters that arrive together (a paste, an autofill) land one after another.
            const typedAt = Math.max(0, i - from);
            return (
              <motion.span
                key={i}
                className={styles.glyphSlot}
                style={{ width: w, height: h, "--i": i } as CSSProperties}
                aria-hidden="true"
                initial={false}
                animate={
                  done
                    ? { x: center - w / 2, opacity: 0, scale: 0.6, filter: "blur(6px)" }
                    : status === "error"
                      ? { ...wobble(xs[i], i), opacity: 1, scale: 1, filter: "blur(0px)" }
                      : {
                          // The character trails its slot's lean a little, for a touch of depth.
                          x: xs[i] + (hover?.i === i && !locked ? hover.lean * 1 : 0),
                          opacity: 1,
                          scale: pressed === i && !locked ? 0.94 : 1,
                          filter: "blur(0px)",
                        }
                }
                transition={done ? { ...gel, opacity: { duration: 0.18 }, filter: { duration: 0.2 } } : flow}
              >
                <AnimatePresence initial={false} custom={{ delay: draining ? (length - 1 - i) * 0.035 : 0, i }}>
                  {char && (
                    <motion.span
                      key={char + i}
                      className={styles.char}
                      custom={{ delay: draining ? (length - 1 - i) * 0.035 : 0, i }}
                      variants={{
                        hidden: { opacity: 0, y: 12, scale: 0.6, filter: "blur(4px)" },
                        shown: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
                        // A rejected code tumbles out under gravity, each character tipping its own way.
                        gone: ({ delay, i: at }: { delay: number; i: number }) =>
                          draining
                            ? {
                                opacity: 0,
                                y: 20,
                                rotate: at % 2 ? 14 : -11,
                                scale: 0.8,
                                filter: "blur(3px)",
                                transition: { duration: 0.34, delay, ease: [0.5, 0, 0.9, 0.45] },
                              }
                            : {
                                opacity: 0,
                                y: 8,
                                scale: 0.7,
                                filter: "blur(4px)",
                                transition: { duration: 0.18, ease: [0.4, 0, 1, 1] },
                              },
                      }}
                      initial="hidden"
                      animate="shown"
                      exit="gone"
                      transition={{ ...rise, delay: Math.min(typedAt, 6) * 0.035 }}
                    >
                      {char}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.span>
            );
          })}

          {/* Once the pill has formed, one faint ring ripples out from it. */}
          {done && (
            <motion.span
              className={styles.ripple}
              style={{ width: pillW, height: h, borderRadius: h / 2, left: center - pillW / 2 }}
              initial={{ opacity: 0, scale: 1 }}
              animate={{ opacity: [0, 0.5, 0], scale: [1, 1, 1.16] }}
              transition={{ duration: 0.75, delay: 0.5, times: [0, 0.15, 1], ease: [0.16, 1, 0.3, 1] }}
              aria-hidden="true"
            />
          )}

          {/* What the pill says once it has formed. Always rendered so its width can be measured. */}
          <span
            ref={pillRef}
            className={styles.pillLabel}
            data-on={done || undefined}
            style={{ height: h, left: center }}
            aria-hidden="true"
          >
            <svg className={styles.tick} width="16" height="16" viewBox="0 0 16 16">
              <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
            </svg>
            {successMessage}
          </span>

          <input
            ref={inputRef}
            id={id}
            className={styles.input}
            value={value}
            onChange={onInput}
            onPaste={onPaste}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            // Keep the caret at the end: the slots are filled left to right.
            onSelect={(event) => {
              const el = event.currentTarget;
              if (el.selectionStart !== el.value.length) el.setSelectionRange(el.value.length, el.value.length);
            }}
            inputMode={mode === "numeric" ? "numeric" : "text"}
            autoComplete="one-time-code"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            maxLength={length}
            pattern={mode === "numeric" ? "[0-9]*" : "[A-Za-z0-9]*"}
            disabled={disabled}
            readOnly={status === "verifying" || done}
            autoFocus={autoFocus}
            aria-label={label}
            aria-invalid={status === "error" || undefined}
            aria-describedby={`${id}-msg`}
          />
        </div>

        <p id={`${id}-msg`} className={styles.message} aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {message ? (
              <motion.span
                key={status + message}
                className={styles.messageText}
                initial={{ opacity: 0, y: 4, filter: "blur(2px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -4, filter: "blur(2px)", transition: { duration: 0.14 } }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                {message}
              </motion.span>
            ) : null}
          </AnimatePresence>
          {done && <span className={styles.srOnly}>{successMessage}</span>}
        </p>

        <svg className={styles.defs} aria-hidden="true" focusable="false">
          <defs>
            <filter id={gooId} x="-20%" y="-50%" width="140%" height="200%" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceGraphic" stdDeviation="3.6" result="smear" />
              <feColorMatrix in="smear" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9" />
            </filter>
          </defs>
        </svg>
      </div>
    </MotionConfig>
  );
}
