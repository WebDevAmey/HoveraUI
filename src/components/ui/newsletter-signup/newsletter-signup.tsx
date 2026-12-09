"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, useAnimate, useSpring, useTransform, type Transition } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./newsletter-signup.module.css";

type Status = "idle" | "sending" | "done" | "error";

export type NewsletterSignupProps = Omit<HTMLAttributes<HTMLDivElement>, "onSubmit"> & {
  /** Called with a valid email. Throw, reject or return false to show the error. */
  onSubscribe: (email: string) => Promise<boolean | void> | boolean | void;
  placeholder?: string;
  buttonLabel?: ReactNode;
  /** Shown under the field while idle, such as "No spam. Unsubscribe anytime." */
  hint?: ReactNode;
  /** Line under the field once subscribed. Receives the email. */
  successMessage?: (email: string) => ReactNode;
  errorMessage?: ReactNode;
  /** How many people have already subscribed. Counts up by one when the reader joins. */
  count?: number;
  /** A few subscribers, as initials or small images, stacked beside the count. */
  avatars?: ReactNode[];
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ease = [0.23, 1, 0.32, 1] as const;
const morph: Transition = { type: "spring", stiffness: 420, damping: 34, mass: 0.7 };

/**
 * An email signup that reacts as you type: the envelope opens on focus, the button wakes once the
 * address looks right, shrinks into a spinner while sending, and sends a paper plane off when it lands.
 */
export function NewsletterSignup({
  onSubscribe,
  placeholder = "you@example.com",
  buttonLabel = "Subscribe",
  hint = "One email a month. Unsubscribe anytime.",
  successMessage = (email) => (
    <>
      Check <strong>{email}</strong> to confirm.
    </>
  ),
  errorMessage = "That didn't go through. Try again?",
  count,
  avatars = [],
  className,
  ...props
}: NewsletterSignupProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [invalid, setInvalid] = useState(false);
  const [scope, animate] = useAnimate<HTMLFormElement>();
  const shake = () => {
    if (scope.current) animate(scope.current, { x: [0, -7, 6, -4, 3, 0] }, { duration: 0.38, ease: "easeOut" });
  };
  const run = useRef(0);

  const valid = EMAIL.test(email.trim());
  const done = status === "done";
  const sending = status === "sending";

  const total = useSpring(count ?? 0, { stiffness: 120, damping: 22 });
  const shown = useTransform(total, (v) => Math.round(v).toLocaleString("en-US"));
  useEffect(() => {
    if (count === undefined) return;
    total.set(count + (done ? 1 : 0));
  }, [count, done, total]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending || done) return;
    const value = email.trim();
    if (!EMAIL.test(value)) {
      setInvalid(true);
      shake();
      input.current?.focus();
      return;
    }
    const token = ++run.current;
    setInvalid(false);
    setStatus("sending");
    let ok = true;
    try {
      ok = (await onSubscribe(value)) !== false;
    } catch {
      ok = false;
    }
    if (token !== run.current) return;
    setStatus(ok ? "done" : "error");
    if (!ok) shake();
  };

  const reset = () => {
    run.current++;
    setStatus("idle");
    setEmail("");
    window.requestAnimationFrame(() => input.current?.focus());
  };

  const message =
    status === "error" ? { key: "error", tone: "error", body: errorMessage }
    : invalid ? { key: "invalid", tone: "error", body: "That email looks incomplete." }
    : done ? { key: "done", tone: "done", body: successMessage(email.trim()) }
    : { key: "hint", tone: "hint", body: hint };

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} data-status={status} {...props}>
        <form ref={scope} className={styles.form} noValidate onSubmit={submit}>
          <div className={styles.field} data-valid={valid || undefined} data-invalid={invalid || status === "error" || undefined}>
            <AnimatePresence mode="popLayout" initial={false}>
              {done ? (
                <motion.div
                  key="done"
                  className={styles.success}
                  initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.34, ease, delay: 0.12 }}
                >
                  <span className={styles.badge} aria-hidden>
                    <svg viewBox="0 0 16 16">
                      <path d="M4 8.4 6.8 11 12 5.2" pathLength={1} />
                    </svg>
                  </span>
                  <span className={styles.successText}>You&apos;re on the list</span>
                  <button type="button" className={styles.undo} onClick={reset}>
                    Use another email
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="entry"
                  className={styles.entry}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10, filter: "blur(3px)", transition: { duration: 0.2, ease } }}
                  transition={{ duration: 0.28, ease }}
                >
                  <label htmlFor={`${id}-email`} className={styles.icon} aria-hidden>
                    <svg viewBox="0 0 20 20">
                      <rect x="2.75" y="4.75" width="14.5" height="10.5" rx="2.25" className={styles.envelope} />
                      <path d="m3.5 6 6.5 4.75L16.5 6" className={styles.flap} />
                    </svg>
                  </label>
                  <input
                    ref={input}
                    id={`${id}-email`}
                    className={styles.input}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    spellCheck={false}
                    placeholder={placeholder}
                    value={email}
                    disabled={sending}
                    aria-invalid={invalid || status === "error" || undefined}
                    aria-describedby={`${id}-message`}
                    aria-label="Email address"
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (invalid) setInvalid(false);
                      if (status === "error") setStatus("idle");
                    }}
                  />
                  <motion.button
                    layout
                    type="submit"
                    className={styles.button}
                    data-ready={valid || undefined}
                    data-sending={sending || undefined}
                    transition={morph}
                    whileTap={sending ? undefined : { scale: 0.96 }}
                    aria-label={sending ? "Subscribing" : undefined}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      {sending ? (
                        <motion.span
                          key="spin"
                          className={styles.spinner}
                          initial={{ opacity: 0, scale: 0.6 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.6 }}
                          transition={{ duration: 0.18, ease }}
                          aria-hidden
                        />
                      ) : (
                        <motion.span
                          key="label"
                          className={styles.buttonLabel}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2, ease }}
                        >
                          {buttonLabel}
                          <svg className={styles.arrow} viewBox="0 0 12 12" aria-hidden>
                            <path d="M2.5 6h6.5M6.5 3.25 9.25 6 6.5 8.75" />
                          </svg>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {done ? (
                <motion.svg
                  key="plane"
                  className={styles.plane}
                  viewBox="0 0 20 20"
                  initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.9 }}
                  animate={{ x: [0, 18, 120], y: [0, -6, -46], rotate: [0, -8, -18], opacity: [1, 1, 0], scale: [0.9, 1, 0.8] }}
                  transition={{ duration: 0.8, times: [0, 0.3, 1], ease: [0.5, 0, 0.75, 0] }}
                  aria-hidden
                >
                  <path d="M17.5 2.5 2.5 9l5.75 2.25L10.5 17z" />
                  <path d="m8.25 11.25 9.25-8.75" />
                </motion.svg>
              ) : null}
            </AnimatePresence>
          </div>
        </form>

        <div className={styles.footer}>
          <div className={styles.messageSlot} id={`${id}-message`} aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={message.key}
                className={styles.message}
                data-tone={message.tone}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.22, ease }}
              >
                {message.body}
              </motion.p>
            </AnimatePresence>
          </div>

          {count !== undefined ? (
            <div className={styles.social}>
              {avatars.length ? (
                <span className={styles.avatars} aria-hidden>
                  {avatars.slice(0, 4).map((avatar, i) => (
                    <span key={i} className={styles.avatar} style={{ zIndex: 4 - i }}>
                      {avatar}
                    </span>
                  ))}
                  <AnimatePresence>
                    {done ? (
                      <motion.span
                        key="you"
                        className={cn(styles.avatar, styles.you)}
                        initial={{ scale: 0.4, opacity: 0, x: -8 }}
                        animate={{ scale: 1, opacity: 1, x: 0 }}
                        exit={{ scale: 0.6, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 520, damping: 18, delay: 0.35 }}
                      >
                        You
                      </motion.span>
                    ) : null}
                  </AnimatePresence>
                </span>
              ) : null}
              <span className={styles.count}>
                <motion.span>{shown}</motion.span> readers
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </MotionConfig>
  );
}
