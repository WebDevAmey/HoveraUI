"use client";

import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, animate, motion, useAnimate, useMotionValue, useTransform } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./variant-picker.module.css";

export type VariantColor = { id: string; name: string; hex: string };
export type VariantSize = {
  id: string;
  label: string;
  price: number;
  soldOut?: boolean;
  /** Shown as "Only N left" when low. */
  left?: number;
};
export type CartLine = { key: string; color: VariantColor; size: VariantSize; quantity: number };

export type VariantPickerProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  name: string;
  colors: VariantColor[];
  sizes: VariantSize[];
  /** Draws the product in the chosen colour. Also used for the thumbnails in the bag. */
  renderPreview?: (color: VariantColor) => ReactNode;
  currency?: string;
  /** Delivery line under the sizes. */
  shipping?: string;
  onAdd?: (choice: { color: VariantColor; size: VariantSize; quantity: number }) => Promise<void> | void;
  onCartChange?: (lines: CartLine[]) => void;
  onCheckout?: (lines: CartLine[]) => Promise<void> | void;
};

const ease = [0.23, 1, 0.32, 1] as const;
const snap = { type: "spring", stiffness: 520, damping: 38 } as const;
const sheet = { type: "spring", stiffness: 380, damping: 38, mass: 0.9 } as const;
const MAX = 9;

function Money({ value, currency, className }: { value: number; currency: string; className?: string }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (n) => `${currency}${Math.round(n)}`);
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.5, ease });
    return () => controls.stop();
  }, [mv, value]);
  return <motion.span className={className}>{text}</motion.span>;
}

function Roll({ value, className }: { value: number; className?: string }) {
  const [last, setLast] = useState(value);
  const [dir, setDir] = useState(1);
  if (value !== last) {
    setDir(value > last ? 1 : -1);
    setLast(value);
  }
  return (
    <span className={cn(styles.roll, className)}>
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.span
          key={value}
          custom={dir}
          variants={{
            in: (d: number) => ({ y: d * 12, opacity: 0, filter: "blur(2px)" }),
            on: { y: 0, opacity: 1, filter: "blur(0px)" },
            out: (d: number) => ({ y: d * -12, opacity: 0, filter: "blur(2px)" }),
          }}
          initial="in"
          animate="on"
          exit="out"
          transition={{ duration: 0.22, ease }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 8h12l-1 12H7L6 8Z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </svg>
  );
}

/**
 * Product options with a working bag. Swatches swing the product round to the new
 * colour, a plate slides between sizes, Add to bag throws the colour into the bag,
 * and the bag opens as a sheet where lines can be changed or removed.
 */
export function VariantPicker({
  name,
  colors,
  sizes,
  renderPreview,
  currency = "$",
  shipping = "Free delivery, arrives in 2–3 days",
  onAdd,
  onCartChange,
  onCheckout,
  className,
  style,
  ...props
}: VariantPickerProps) {
  const root = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [bagRef, animateBag] = useAnimate<HTMLButtonElement>();

  const [color, setColor] = useState(colors[0]);
  const [size, setSize] = useState(sizes.find((s) => !s.soldOut) ?? sizes[0]);
  const [qty, setQty] = useState(1);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "added">("idle");
  const [paid, setPaid] = useState<"idle" | "busy" | "done">("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const [flights, setFlights] = useState<{ id: number; hex: string; dx: number; dy: number; x: number; y: number }[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const seq = useRef(0);

  // Which way the product swings depends on which side the new swatch is on.
  const at = colors.findIndex((c) => c.id === color.id);
  const [lastAt, setLastAt] = useState(at);
  const [dir, setDir] = useState(1);
  if (at !== lastAt) {
    setDir(at > lastAt ? 1 : -1);
    setLastAt(at);
  }

  const count = cart.reduce((n, l) => n + l.quantity, 0);
  const subtotal = cart.reduce((n, l) => n + l.quantity * l.size.price, 0);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      bagRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, bagRef]);

  function later(fn: () => void, ms: number) {
    timers.current.push(setTimeout(fn, ms));
  }

  function commit(next: CartLine[]) {
    setCart(next);
    onCartChange?.(next);
  }

  function close() {
    setOpen(false);
    bagRef.current?.focus();
  }

  function pickSize(s: VariantSize) {
    if (s.soldOut) {
      setShake(s.id);
      setNotice(`${s.label} is sold out right now`);
      later(() => setShake(null), 420);
      later(() => setNotice(null), 2200);
      return;
    }
    setNotice(null);
    setSize(s);
  }

  async function add() {
    if (state === "busy") return;
    setState("busy");
    const choice = { color, size, quantity: qty };
    await onAdd?.(choice);

    const box = root.current?.getBoundingClientRect();
    const from = addRef.current?.getBoundingClientRect();
    const to = bagRef.current?.getBoundingClientRect();
    const land = () => {
      const key = `${choice.color.id}-${choice.size.id}`;
      setCart((prev) => {
        const hit = prev.find((l) => l.key === key);
        const next = hit
          ? prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(MAX, l.quantity + choice.quantity) } : l))
          : [{ key, ...choice }, ...prev];
        onCartChange?.(next);
        return next;
      });
      if (bagRef.current) animateBag(bagRef.current, { scale: [1, 1.18, 0.96, 1] }, { duration: 0.45, ease });
    };

    if (box && from && to) {
      const id = ++seq.current;
      const x = from.left + from.width / 2 - box.left;
      const y = from.top + from.height / 2 - box.top;
      const dx = to.left + to.width / 2 - box.left - x;
      const dy = to.top + to.height / 2 - box.top - y;
      setFlights((f) => [...f, { id, hex: choice.color.hex, dx, dy, x, y }]);
      later(() => {
        setFlights((f) => f.filter((fl) => fl.id !== id));
        land();
      }, 620);
    } else {
      land();
    }

    setState("added");
    setQty(1);
    later(() => setState("idle"), 1600);
  }

  function change(key: string, by: number) {
    const line = cart.find((l) => l.key === key);
    if (!line) return;
    const quantity = line.quantity + by;
    commit(
      quantity <= 0
        ? cart.filter((l) => l.key !== key)
        : cart.map((l) => (l.key === key ? { ...l, quantity: Math.min(MAX, quantity) } : l)),
    );
  }

  async function checkout() {
    if (paid !== "idle" || cart.length === 0) return;
    setPaid("busy");
    await onCheckout?.(cart);
    setPaid("done");
    later(() => commit([]), 900);
    later(() => {
      setOpen(false);
      setPaid("idle");
    }, 2200);
  }

  const status = notice
    ? { tone: "out", text: notice }
    : size.left
      ? { tone: "low", text: `Only ${size.left} left in this size` }
      : { tone: "ok", text: shipping };

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={root}
        className={cn(styles.root, className)}
        style={{ ["--vp-tint" as string]: color.hex, ...style }}
        {...props}
      >
        <div className={styles.stage}>
          <div className={styles.glow} />

          <button
            ref={bagRef}
            type="button"
            className={styles.bag}
            onClick={() => setOpen(true)}
            aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}
            aria-expanded={open}
          >
            <BagIcon />
            <AnimatePresence>
              {count > 0 && (
                <motion.span
                  className={styles.badge}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.14 } }}
                  transition={snap}
                >
                  <Roll value={count} />
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div
              key={color.id}
              className={styles.preview}
              custom={dir}
              variants={{
                in: (d: number) => ({ opacity: 0, x: d * 70, rotate: d * 10, scale: 0.86, filter: "blur(6px)" }),
                on: { opacity: 1, x: 0, rotate: 0, scale: 1, filter: "blur(0px)" },
                out: (d: number) => ({ opacity: 0, x: d * -70, rotate: d * -10, scale: 0.86, filter: "blur(6px)" }),
              }}
              initial="in"
              animate="on"
              exit="out"
              transition={{
                type: "spring",
                stiffness: 260,
                damping: 28,
                mass: 0.9,
                opacity: { duration: 0.3 },
                filter: { duration: 0.3 },
              }}
            >
              <div className={styles.float}>{renderPreview?.(color)}</div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className={styles.body}>
          <div className={styles.head}>
            <div>
              <h3 className={styles.name}>{name}</h3>
              <div className={styles.colorName} aria-live="polite">
                <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                  <motion.span
                    key={color.id}
                    custom={dir}
                    variants={{
                      in: (d: number) => ({ opacity: 0, x: d * 10, filter: "blur(3px)" }),
                      on: { opacity: 1, x: 0, filter: "blur(0px)" },
                      out: (d: number) => ({ opacity: 0, x: d * -10, filter: "blur(3px)" }),
                    }}
                    initial="in"
                    animate="on"
                    exit="out"
                    transition={{ duration: 0.26, ease }}
                  >
                    {color.name}
                  </motion.span>
                </AnimatePresence>
              </div>
            </div>
            <Money className={styles.price} value={size.price} currency={currency} />
          </div>

          <div className={styles.group} role="radiogroup" aria-label="Colour">
            {colors.map((c) => {
              const on = c.id === color.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={c.name}
                  className={styles.swatch}
                  data-on={on || undefined}
                  onClick={() => setColor(c)}
                >
                  {on && <motion.span layoutId={`vp-ring-${name}`} className={styles.ring} transition={snap} />}
                  <span className={styles.dot} style={{ background: c.hex }} />
                </button>
              );
            })}
          </div>

          <div className={styles.sizes} role="radiogroup" aria-label="Size">
            {sizes.map((s) => {
              const on = s.id === size.id;
              return (
                <motion.button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-disabled={s.soldOut || undefined}
                  aria-label={s.soldOut ? `${s.label}, sold out` : `${s.label}, ${currency}${s.price}`}
                  className={styles.size}
                  data-on={on || undefined}
                  data-out={s.soldOut || undefined}
                  onClick={() => pickSize(s)}
                  animate={shake === s.id ? { x: [0, -4, 4, -3, 2, 0] } : { x: 0 }}
                  transition={{ duration: 0.38 }}
                >
                  {on && <motion.span layoutId={`vp-plate-${name}`} className={styles.plate} transition={snap} />}
                  <span className={styles.sizeLabel}>{s.label}</span>
                </motion.button>
              );
            })}
          </div>

          <div className={styles.status} aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={status.text}
                className={styles.statusLine}
                data-tone={status.tone}
                initial={{ opacity: 0, y: 6, filter: "blur(2px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
                transition={{ duration: 0.22, ease }}
              >
                <i aria-hidden="true" />
                {status.text}
              </motion.span>
            </AnimatePresence>
          </div>

          <div className={styles.actions}>
            <div className={styles.stepper}>
              <button
                type="button"
                aria-label="One fewer"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={qty <= 1}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 8h8" />
                </svg>
              </button>
              <Roll value={qty} className={styles.qty} />
              <span className={styles.srOnly} aria-live="polite">
                Quantity {qty}
              </span>
              <button
                type="button"
                aria-label="One more"
                onClick={() => setQty((q) => Math.min(MAX, q + 1))}
                disabled={qty >= MAX}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 8h8M8 4v8" />
                </svg>
              </button>
            </div>

            <button ref={addRef} type="button" className={styles.add} data-state={state} onClick={add}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={state === "added" ? "added" : "add"}
                  className={styles.addLabel}
                  initial={{ opacity: 0, y: 10, filter: "blur(3px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -10, filter: "blur(3px)" }}
                  transition={{ duration: 0.24, ease }}
                >
                  {state === "added" ? (
                    <>
                      <svg viewBox="0 0 16 16" aria-hidden="true">
                        <motion.path
                          d="M3.5 8.5l3 3 6-7"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.3, delay: 0.1, ease }}
                        />
                      </svg>
                      Added to bag
                    </>
                  ) : (
                    <>
                      Add to bag
                      <span className={styles.addSep} aria-hidden="true" />
                      <Money value={size.price * qty} currency={currency} />
                    </>
                  )}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>

        {flights.map((f) => (
          <motion.span
            key={f.id}
            className={styles.flight}
            style={{ left: f.x, top: f.y, background: f.hex }}
            initial={{ x: 0, y: 0, scale: 0.6, opacity: 0 }}
            animate={{
              x: [0, f.dx * 0.35, f.dx],
              y: [0, f.dy * 0.55 - 50, f.dy],
              scale: [0.6, 1.15, 0.5],
              opacity: [0, 1, 0.9],
            }}
            transition={{ duration: 0.62, ease: [0.45, 0, 0.25, 1], times: [0, 0.45, 1] }}
            aria-hidden="true"
          />
        ))}

        <AnimatePresence>
          {open && (
            <motion.div
              key="scrim"
              className={styles.scrim}
              onClick={close}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              transition={{ duration: 0.25 }}
            />
          )}
          {open && (
            <motion.div
              key="sheet"
              className={styles.sheet}
              role="dialog"
              aria-label="Your bag"
              initial={{ y: "105%" }}
              animate={{ y: 0 }}
              exit={{ y: "105%", transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] } }}
              transition={sheet}
            >
              <div className={styles.sheetHead}>
                <div>
                  <h4>Your bag</h4>
                  <span>
                    <Roll value={count} /> {count === 1 ? "item" : "items"}
                  </span>
                </div>
                <button ref={closeRef} type="button" className={styles.close} onClick={close} aria-label="Close bag">
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="m4.5 4.5 7 7m0-7-7 7" />
                  </svg>
                </button>
              </div>

              <div className={styles.lines}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {cart.length === 0 ? (
                    <motion.div
                      key="empty"
                      className={styles.empty}
                      initial={{ opacity: 0, scale: 0.96, filter: "blur(3px)" }}
                      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                      exit={{ opacity: 0, transition: { duration: 0.12 } }}
                      transition={{ duration: 0.3, ease, delay: 0.12 }}
                    >
                      <span className={styles.emptyIcon} data-done={paid === "done" || undefined}>
                        {paid === "done" ? (
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <motion.path
                              d="M6 12.5l4 4 8-9"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: 0.35, delay: 0.2, ease }}
                            />
                          </svg>
                        ) : (
                          <BagIcon />
                        )}
                      </span>
                      <strong>{paid === "done" ? "Order placed" : "Your bag is empty"}</strong>
                      <span>{paid === "done" ? "We'll email you when it ships." : "Pick a colour and size to add one."}</span>
                    </motion.div>
                  ) : (
                    cart.map((l) => (
                      <motion.div
                        key={l.key}
                        layout
                        className={styles.line}
                        initial={{ opacity: 0, y: -10, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, x: -28, transition: { duration: 0.18, ease } }}
                        transition={snap}
                      >
                        <span className={styles.thumb} style={{ ["--vp-line" as string]: l.color.hex }}>
                          <span className={styles.thumbArt}>{renderPreview?.(l.color)}</span>
                        </span>
                        <span className={styles.lineText}>
                          <strong>{name}</strong>
                          <span>
                            {l.color.name} · {l.size.label}
                          </span>
                        </span>
                        <span className={styles.lineEnd}>
                          <Money className={styles.linePrice} value={l.size.price * l.quantity} currency={currency} />
                          <span className={styles.mini}>
                            <button
                              type="button"
                              onClick={() => change(l.key, -1)}
                              aria-label={l.quantity === 1 ? `Remove ${l.color.name}, ${l.size.label}` : "One fewer"}
                              data-bin={l.quantity === 1 || undefined}
                            >
                              <AnimatePresence mode="popLayout" initial={false}>
                                {l.quantity === 1 ? (
                                  <motion.svg
                                    key="bin"
                                    viewBox="0 0 16 16"
                                    aria-hidden="true"
                                    initial={{ opacity: 0, rotate: -30, scale: 0.6 }}
                                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.6 }}
                                    transition={{ duration: 0.2, ease }}
                                  >
                                    <path d="M3.5 5h9M6.5 5V3.8h3V5M5 5l.6 7.2h4.8L11 5" />
                                  </motion.svg>
                                ) : (
                                  <motion.svg
                                    key="minus"
                                    viewBox="0 0 16 16"
                                    aria-hidden="true"
                                    initial={{ opacity: 0, scale: 0.6 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.6 }}
                                    transition={{ duration: 0.2, ease }}
                                  >
                                    <path d="M4.5 8h7" />
                                  </motion.svg>
                                )}
                              </AnimatePresence>
                            </button>
                            <Roll value={l.quantity} className={styles.miniQty} />
                            <button
                              type="button"
                              onClick={() => change(l.key, 1)}
                              disabled={l.quantity >= MAX}
                              aria-label="One more"
                            >
                              <svg viewBox="0 0 16 16" aria-hidden="true">
                                <path d="M4.5 8h7M8 4.5v7" />
                              </svg>
                            </button>
                          </span>
                        </span>
                      </motion.div>
                    ))
                  )}
                </AnimatePresence>
              </div>

              <div className={styles.sheetFoot}>
                <div className={styles.total}>
                  <span>Subtotal</span>
                  <Money value={subtotal} currency={currency} />
                </div>
                <button
                  type="button"
                  className={styles.checkout}
                  data-state={paid}
                  onClick={checkout}
                  disabled={cart.length === 0 && paid === "idle"}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={paid}
                      className={styles.addLabel}
                      initial={{ opacity: 0, y: 10, filter: "blur(3px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: -10, filter: "blur(3px)" }}
                      transition={{ duration: 0.22, ease }}
                    >
                      {paid === "done" ? (
                        <>
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <motion.path
                              d="M3.5 8.5l3 3 6-7"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: 0.3, delay: 0.1, ease }}
                            />
                          </svg>
                          Order placed
                        </>
                      ) : paid === "busy" ? (
                        <span className={styles.spin} role="status" aria-label="Placing order" />
                      ) : (
                        "Checkout"
                      )}
                    </motion.span>
                  </AnimatePresence>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
