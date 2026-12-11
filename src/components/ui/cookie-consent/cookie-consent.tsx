"use client";

import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, type Transition } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./cookie-consent.module.css";

export type CookieCategory = {
  id: string;
  label: string;
  description?: string;
  /** Always on and can't be switched off. */
  required?: boolean;
  defaultOn?: boolean;
};

export type CookieChoices = Record<string, boolean>;
export type CookieDecision = "accept" | "reject" | "save";

export type CookieConsentProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  categories?: CookieCategory[];
  title?: ReactNode;
  description?: ReactNode;
  policyHref?: string;
  /** Called once the reader decides. */
  onDecide?: (choices: CookieChoices, how: CookieDecision) => void;
  /** Start closed, showing only the small cookie button. */
  defaultOpen?: boolean;
};

const defaultCategories: CookieCategory[] = [
  { id: "necessary", label: "Necessary", description: "Sign-in, security and your cart. The site can't work without these.", required: true },
  { id: "analytics", label: "Analytics", description: "Anonymous counts of visits and clicks, so we know what to fix." },
  { id: "personal", label: "Personalisation", description: "Remembers your theme, language and recent searches." },
  { id: "marketing", label: "Marketing", description: "Lets partners show you more relevant ads elsewhere." },
];

const ease = [0.23, 1, 0.32, 1] as const;
const morph: Transition = { type: "spring", stiffness: 380, damping: 36, mass: 0.9 };
const thumb: Transition = { type: "spring", stiffness: 700, damping: 34 };

function initial(categories: CookieCategory[]): CookieChoices {
  return Object.fromEntries(categories.map((c) => [c.id, Boolean(c.required || c.defaultOn)]));
}

/** A cookie that loses a bite for every decision made. */
function CookieMark({ bitten }: { bitten: boolean }) {
  const maskId = useId();
  return (
    <svg viewBox="0 0 32 32" className={styles.cookie} aria-hidden="true">
      <defs>
        <mask id={maskId}>
          <rect width="32" height="32" fill="white" />
          <motion.circle cx="27" cy="6" fill="black" initial={false} animate={{ r: bitten ? 6.5 : 0 }} transition={{ type: "spring", stiffness: 520, damping: 22 }} />
          <motion.circle cx="30" cy="13" fill="black" initial={false} animate={{ r: bitten ? 4 : 0 }} transition={{ type: "spring", stiffness: 520, damping: 22, delay: 0.06 }} />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <circle cx="16" cy="16" r="13" className={styles.dough} />
        <circle cx="11" cy="12" r="1.9" className={styles.chip} />
        <circle cx="19" cy="20" r="2.1" className={styles.chip} />
        <circle cx="11.5" cy="21" r="1.4" className={styles.chip} />
        <circle cx="20" cy="11" r="1.3" className={styles.chip} />
        <circle cx="15.5" cy="16" r="1" className={styles.chip} />
      </g>
    </svg>
  );
}

function Toggle({
  on,
  locked,
  onChange,
  labelledBy,
  delay,
}: {
  on: boolean;
  locked?: boolean;
  onChange: () => void;
  labelledBy: string;
  delay: number;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelledBy}
      aria-disabled={locked || undefined}
      className={styles.toggle}
      data-on={on || undefined}
      data-locked={locked || undefined}
      onClick={() => !locked && onChange()}
      style={{ transitionDelay: `${delay}ms` }}
    >
      <motion.span
        className={styles.thumb}
        initial={false}
        animate={{ x: on ? 14 : 0 }}
        transition={{ ...thumb, delay: delay / 1000 }}
      >
        {locked ? (
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <rect x="2.5" y="5.5" width="7" height="5" rx="1.2" />
            <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" />
          </svg>
        ) : null}
      </motion.span>
    </button>
  );
}

/**
 * A cookie banner that grows into preferences in place. Accept and reject sweep the
 * switches in a wave, the cookie takes a bite, and the card folds into a small button
 * that reopens it.
 */
export function CookieConsent({
  categories = defaultCategories,
  title = "We use cookies",
  description = "Some keep the site running, others help us improve it. You choose which.",
  policyHref = "#",
  onDecide,
  defaultOpen = true,
  className,
  ...props
}: CookieConsentProps) {
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [prefs, setPrefs] = useState(false);
  const [choices, setChoices] = useState<CookieChoices>(() => initial(categories));
  const [deciding, setDeciding] = useState<CookieDecision | null>(null);
  const [decided, setDecided] = useState(false);
  const [wave, setWave] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reopenRef = useRef<HTMLButtonElement>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const optional = categories.filter((c) => !c.required);
  const onCount = optional.filter((c) => choices[c.id]).length;

  function decide(how: CookieDecision) {
    if (deciding) return;
    const next =
      how === "save"
        ? choices
        : Object.fromEntries(categories.map((c) => [c.id, c.required ? true : how === "accept"]));
    // Sweep the switches only when they're on screen to see it.
    const sweep = prefs && how !== "save";
    setWave(sweep);
    setChoices(next);
    setDeciding(how);
    onDecide?.(next, how);
    const hold = sweep ? 260 + optional.length * 70 : 380;
    timer.current = setTimeout(() => {
      setDecided(true);
      setOpen(false);
      setPrefs(false);
      setDeciding(null);
      setWave(false);
    }, hold);
  }

  function reopen() {
    setOpen(true);
    setPrefs(true);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} {...props}>
        <AnimatePresence mode="popLayout" initial={false}>
          {open ? (
            <motion.section
              key="card"
              layoutId={`${id}-shell`}
              className={styles.card}
              role="region"
              aria-labelledby={`${id}-title`}
              transition={morph}
              style={{ borderRadius: 18 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              <motion.div layout="position" className={styles.head}>
                <span className={styles.mark} data-deciding={deciding || undefined}>
                  <CookieMark bitten={deciding === "accept" || deciding === "save"} />
                </span>
                <div className={styles.copy}>
                  <h2 id={`${id}-title`} className={styles.title}>
                    {title}
                  </h2>
                  <p className={styles.text}>
                    {description}{" "}
                    <a href={policyHref} className={styles.link}>
                      Policy
                    </a>
                  </p>
                </div>
              </motion.div>

              <AnimatePresence initial={false}>
                {prefs ? (
                  <motion.div
                    key="prefs"
                    className={styles.fold}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ height: morph, opacity: { duration: 0.2, ease } }}
                  >
                    <ul className={styles.list}>
                      {categories.map((c) => {
                        const optionalIndex = optional.indexOf(c);
                        return (
                          <li key={c.id} className={styles.item} data-on={choices[c.id] || undefined}>
                            <div className={styles.itemCopy}>
                              <span id={`${id}-${c.id}`} className={styles.itemLabel}>
                                {c.label}
                                {c.required ? <span className={styles.always}>Always on</span> : null}
                              </span>
                              {c.description ? <span className={styles.itemText}>{c.description}</span> : null}
                            </div>
                            <Toggle
                              on={choices[c.id]}
                              locked={c.required}
                              labelledBy={`${id}-${c.id}`}
                              delay={wave && optionalIndex >= 0 ? optionalIndex * 70 : 0}
                              onChange={() => setChoices((prev) => ({ ...prev, [c.id]: !prev[c.id] }))}
                            />
                          </li>
                        );
                      })}
                    </ul>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <motion.div layout="position" className={styles.actions}>
                <button
                  type="button"
                  className={styles.ghost}
                  onClick={() => (prefs ? decide("reject") : setPrefs(true))}
                  disabled={Boolean(deciding)}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={prefs ? "reject" : "custom"}
                      initial={{ opacity: 0, y: 8, filter: "blur(2px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: -8, filter: "blur(2px)" }}
                      transition={{ duration: 0.2, ease }}
                    >
                      {prefs ? "Reject all" : "Customise"}
                    </motion.span>
                  </AnimatePresence>
                </button>
                <span className={styles.spacer} />
                <button
                  type="button"
                  className={styles.ghost}
                  onClick={() => decide(prefs ? "save" : "reject")}
                  disabled={Boolean(deciding)}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={prefs ? "save" : "reject"}
                      className={styles.saveLabel}
                      initial={{ opacity: 0, y: 8, filter: "blur(2px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: -8, filter: "blur(2px)" }}
                      transition={{ duration: 0.2, ease }}
                    >
                      {prefs ? (
                        <>
                          Save
                          <span className={styles.count}>
                            <AnimatePresence mode="popLayout" initial={false}>
                              <motion.span
                                key={onCount}
                                initial={{ y: "-100%", opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: "100%", opacity: 0 }}
                                transition={{ duration: 0.22, ease }}
                              >
                                {onCount}
                              </motion.span>
                            </AnimatePresence>
                            /{optional.length}
                          </span>
                        </>
                      ) : (
                        "Reject"
                      )}
                    </motion.span>
                  </AnimatePresence>
                </button>
                <motion.button
                  type="button"
                  className={styles.primary}
                  onClick={() => decide("accept")}
                  disabled={Boolean(deciding)}
                  data-done={deciding === "accept" || undefined}
                  whileTap={{ scale: 0.97 }}
                >
                  <span className={styles.primaryLabel}>Accept all</span>
                  <svg viewBox="0 0 16 16" className={styles.tick} aria-hidden="true">
                    <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
                  </svg>
                </motion.button>
              </motion.div>
            </motion.section>
          ) : (
            <motion.button
              key="pill"
              ref={reopenRef}
              type="button"
              layoutId={`${id}-shell`}
              className={styles.pill}
              onClick={reopen}
              transition={morph}
              style={{ borderRadius: 999 }}
              aria-label="Cookie settings"
              whileTap={{ scale: 0.94 }}
            >
              <motion.span
                className={styles.pillInner}
                initial={{ opacity: 0, scale: 0.8, rotate: -40 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 20, delay: 0.08 }}
              >
                <CookieMark bitten={decided} />
              </motion.span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
