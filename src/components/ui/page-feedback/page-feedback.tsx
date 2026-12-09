"use client";

import { useId, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, type Transition } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./page-feedback.module.css";

export type FeedbackVote = "up" | "down";

export type FeedbackResult = {
  vote: FeedbackVote;
  reasons: string[];
  comment: string;
};

export type PageFeedbackProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onSubmit" | "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  question?: ReactNode;
  /** Quick reasons offered after each vote. */
  reasons?: { up: string[]; down: string[] };
  /** Called when the reader sends. Reject or return false to let them try again. */
  onSubmit?: (result: FeedbackResult) => Promise<boolean | void> | boolean | void;
  /** Called the moment a thumb is pressed, before any comment. */
  onVote?: (vote: FeedbackVote) => void;
  maxLength?: number;
  thanks?: ReactNode;
};

const ease = [0.23, 1, 0.32, 1] as const;
const grow: Transition = { type: "spring", stiffness: 320, damping: 34, mass: 0.8 };
const pop: Transition = { type: "spring", stiffness: 600, damping: 15, mass: 0.6 };

const defaultReasons = {
  up: ["Clear writing", "Good examples", "Solved my problem"],
  down: ["Hard to follow", "Missing example", "Out of date", "Something broke"],
};

/**
 * "Was this helpful?" for docs and help pages: thumbs that lean toward the pointer, a burst when one
 * is picked, a fold that opens with quick reasons and a note, a fill ring that counts characters,
 * and a thank-you that settles in once it's sent.
 */
export function PageFeedback({
  question = "Was this page helpful?",
  reasons = defaultReasons,
  onSubmit,
  onVote,
  maxLength = 280,
  thanks = "Thanks, that helps us make this page better.",
  className,
  ...props
}: PageFeedbackProps) {
  const id = useId();
  const [vote, setVote] = useState<FeedbackVote | null>(null);
  const [burst, setBurst] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const choose = (next: FeedbackVote) => {
    if (status === "sending" || status === "sent") return;
    if (vote === next) {
      setVote(null);
      setPicked([]);
      return;
    }
    setVote(next);
    setPicked([]);
    setBurst((n) => n + 1);
    onVote?.(next);
  };

  const toggle = (reason: string) =>
    setPicked((list) => (list.includes(reason) ? list.filter((r) => r !== reason) : [...list, reason]));

  const send = async () => {
    if (!vote || status === "sending") return;
    setStatus("sending");
    let ok = true;
    try {
      ok = (await onSubmit?.({ vote, reasons: picked, comment: comment.trim() })) !== false;
    } catch {
      ok = false;
    }
    setStatus(ok ? "sent" : "error");
  };

  const used = comment.length / maxLength;
  const near = used > 0.85;
  const sent = status === "sent";

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        layout
        transition={grow}
        className={cn(styles.root, className)}
        data-vote={vote ?? undefined}
        data-status={status}
        style={{ borderRadius: 18 }}
        {...props}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {sent ? (
            <motion.div
              key="thanks"
              layout="position"
              className={styles.thanks}
              initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.36, ease, delay: 0.08 }}
              role="status"
            >
              <span className={styles.heart} aria-hidden>
                <svg viewBox="0 0 20 20">
                  <path d="M10 16.5S3 12.4 3 7.6A3.6 3.6 0 0 1 10 6a3.6 3.6 0 0 1 7 1.6c0 4.8-7 8.9-7 8.9Z" />
                </svg>
              </span>
              <span>{thanks}</span>
            </motion.div>
          ) : (
            <motion.div
              key="ask"
              layout="position"
              className={styles.ask}
              exit={{ opacity: 0, y: -6, filter: "blur(3px)", transition: { duration: 0.18, ease } }}
            >
              <div className={styles.row}>
                <p className={styles.question} id={`${id}-q`}>
                  {question}
                </p>
                <div className={styles.thumbs} role="group" aria-labelledby={`${id}-q`}>
                  {(["up", "down"] as const).map((kind) => {
                    const on = vote === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        className={styles.thumb}
                        data-kind={kind}
                        data-on={on || undefined}
                        data-dim={(vote !== null && !on) || undefined}
                        aria-pressed={on}
                        aria-label={kind === "up" ? "Yes" : "No"}
                        onClick={() => choose(kind)}
                      >
                        <motion.span
                          key={on ? `${kind}-${burst}` : kind}
                          className={styles.thumbIcon}
                          initial={on ? { scale: 0.6, rotate: kind === "up" ? -18 : 18 } : false}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={pop}
                          aria-hidden
                        >
                          <ThumbIcon />
                        </motion.span>
                        <span className={styles.thumbLabel}>{kind === "up" ? "Yes" : "No"}</span>
                        {on ? <Burst key={burst} /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <AnimatePresence initial={false}>
                {vote ? (
                  <motion.div
                    key="fold"
                    className={styles.fold}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0, transition: { duration: 0.22, ease } }}
                    transition={{ height: grow, opacity: { duration: 0.24, ease, delay: 0.06 } }}
                  >
                    <div className={styles.foldInner}>
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.div
                          key={vote}
                          className={styles.reasons}
                          role="group"
                          aria-label={vote === "up" ? "What worked" : "What went wrong"}
                          initial={{ opacity: 0, x: vote === "up" ? -12 : 12 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: vote === "up" ? 12 : -12 }}
                          transition={{ duration: 0.24, ease }}
                        >
                          {reasons[vote].map((reason) => {
                            const on = picked.includes(reason);
                            return (
                              <button
                                key={reason}
                                type="button"
                                className={styles.chip}
                                data-on={on || undefined}
                                aria-pressed={on}
                                onClick={() => toggle(reason)}
                              >
                                <span className={styles.chipTick} aria-hidden>
                                  <svg viewBox="0 0 12 12">
                                    <path d="M2.75 6.25 5 8.5l4.25-4.75" pathLength={1} />
                                  </svg>
                                </span>
                                {reason}
                              </button>
                            );
                          })}
                        </motion.div>
                      </AnimatePresence>

                      <div className={styles.noteWrap}>
                        <textarea
                          className={styles.note}
                          rows={2}
                          maxLength={maxLength}
                          value={comment}
                          placeholder={vote === "up" ? "Anything else you liked? (optional)" : "What were you looking for? (optional)"}
                          aria-label="Comment"
                          onChange={(event) => setComment(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                              event.preventDefault();
                              void send();
                            }
                          }}
                        />
                        <span
                          className={styles.meter}
                          data-near={near || undefined}
                          data-show={comment.length > 0 || undefined}
                          style={{ "--used": Math.min(used, 1) } as CSSProperties}
                          aria-hidden
                        >
                          <svg viewBox="0 0 20 20">
                            <circle cx="10" cy="10" r="8" className={styles.meterTrack} />
                            <circle cx="10" cy="10" r="8" className={styles.meterFill} pathLength={1} />
                          </svg>
                          {near ? <span className={styles.meterCount}>{maxLength - comment.length}</span> : null}
                        </span>
                      </div>

                      <div className={styles.actions}>
                        <AnimatePresence mode="popLayout" initial={false}>
                          {status === "error" ? (
                            <motion.span
                              key="err"
                              className={styles.error}
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              role="alert"
                            >
                              Couldn&apos;t send. Try again?
                            </motion.span>
                          ) : (
                            <motion.span key="hint" className={styles.hint} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                              <kbd>⌘</kbd>
                              <kbd>↵</kbd> to send
                            </motion.span>
                          )}
                        </AnimatePresence>
                        <motion.button
                          layout
                          type="button"
                          className={styles.send}
                          data-sending={status === "sending" || undefined}
                          onClick={send}
                          whileTap={{ scale: 0.96 }}
                          transition={{ layout: grow, scale: { duration: 0.12 } }}
                          aria-label={status === "sending" ? "Sending" : undefined}
                        >
                          <AnimatePresence mode="popLayout" initial={false}>
                            {status === "sending" ? (
                              <motion.span
                                key="spin"
                                className={styles.spinner}
                                initial={{ opacity: 0, scale: 0.6 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.6 }}
                                aria-hidden
                              />
                            ) : (
                              <motion.span key="label" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease }}>
                                Send
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </MotionConfig>
  );
}

function ThumbIcon() {
  return (
    <svg viewBox="0 0 20 20">
      <path d="M6.25 9 9.4 3.4a1.6 1.6 0 0 1 2.95 1.1L11.75 8h3.6a1.75 1.75 0 0 1 1.7 2.15l-1.1 4.9A2 2 0 0 1 14 16.6H6.25Z" />
      <rect x="3" y="9" width="3.25" height="7.6" rx="1" />
    </svg>
  );
}

/** Six sparks thrown out from the thumb, landing as the thumb settles. */
function Burst() {
  return (
    <span className={styles.burst} aria-hidden>
      {Array.from({ length: 6 }, (_, i) => {
        const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const distance = i % 2 ? 15 : 19;
        return (
          <motion.span
            key={i}
            className={styles.spark}
            initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
            animate={{ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, scale: [0.4, 1, 0.2], opacity: [1, 1, 0] }}
            transition={{ duration: 0.5, ease, delay: i % 2 ? 0.04 : 0 }}
          />
        );
      })}
    </span>
  );
}
