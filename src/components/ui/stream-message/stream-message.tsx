"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, type Transition } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./stream-message.module.css";

export type StreamSource = { title: string; url: string; site?: string };

export type StreamMessageProps = Omit<HTMLAttributes<HTMLDivElement>, "onCopy"> & {
  /** The reply so far. Grow it as tokens arrive. Supports paragraphs, "- " lists, **bold**, `code` and [1] citations. */
  text: string;
  /** True while tokens are still arriving. */
  streaming?: boolean;
  /** Buffers bursty tokens and reveals them at an even, catch-up pace. Turn off to show text as it lands. */
  smooth?: boolean;
  /** Name and mark above the reply. */
  author?: { name: string; mark?: ReactNode };
  /** A reasoning fold above the reply. While `active`, it shimmers as "Thinking". */
  reasoning?: { content: ReactNode; active?: boolean; duration?: number };
  /** Numbered sources; [n] in the text links to source n. */
  sources?: StreamSource[];
  onRetry?: () => void;
  onRate?: (rating: "up" | "down" | null) => void;
};

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const settle: Transition = { type: "spring", duration: 0.35, bounce: 0 };
const grow: Transition = { duration: 0.32, ease: EASE_OUT };

type Inline =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "code"; value: string }
  | { type: "cite"; n: number };
type Block = { type: "p"; inline: Inline[] } | { type: "ul"; items: Inline[][] };

function parseInline(line: string): Inline[] {
  const out: Inline[] = [];
  // A run whose closer has not streamed in yet is styled already, so nothing changes when it closes.
  const re = /(\*\*[^*]+(?:\*\*|$)|`[^`]+(?:`|$)|\[\d+\])/g;
  let last = 0;
  for (const m of line.matchAll(re)) {
    if (m.index > last) out.push({ type: "text", value: line.slice(last, m.index) });
    const token = m[0];
    if (token.startsWith("**")) out.push({ type: "bold", value: token.slice(2).replace(/\*\*$/, "") });
    else if (token.startsWith("`")) out.push({ type: "code", value: token.slice(1).replace(/`$/, "") });
    else out.push({ type: "cite", n: Number(token.slice(1, -1)) });
    last = m.index + token.length;
  }
  // A bare opener or half a citation at the very end is held back rather than shown raw.
  if (last < line.length) {
    const rest = line.slice(last).replace(/(\*{1,2}|`|\[\d*)$/, "");
    if (rest) out.push({ type: "text", value: rest });
  }
  return out;
}

export function parseStream(text: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of text.split(/\n{2,}/)) {
    const lines = chunk.split("\n").filter((l) => l.length);
    // A lone dash at the end is the start of the next list item; wait for its text.
    if (lines.length > 1 && /^[-•]\s?$/.test(lines[lines.length - 1])) lines.pop();
    if (!lines.length) continue;
    if (lines.every((l) => /^[-•]\s/.test(l))) {
      blocks.push({ type: "ul", items: lines.map((l) => parseInline(l.replace(/^[-•]\s/, ""))) });
    } else {
      blocks.push({ type: "p", inline: parseInline(lines.join(" ")) });
    }
  }
  return blocks;
}

/**
 * Paces the reveal of streamed text. `cursor` is a fractional character position carried between
 * frames; `visible` is where to cut the text this frame.
 */
export function nextReveal(text: string, cursor: number, dtMs: number): { cursor: number; visible: number } {
  // A calm reading pace that leans forward as text piles up, capped so it never turns into a blur.
  const backlog = text.length - cursor;
  const perSecond = Math.min(240, Math.max(40, backlog * 1.2));
  const next = Math.min(text.length, cursor + (perSecond * dtMs) / 1000);
  // Once a word has started, show all of it: half a word reads as a glitch.
  let visible = Math.ceil(next);
  while (visible > 0 && visible < text.length && !/\s/.test(text[visible])) visible++;
  return { cursor: next, visible };
}

const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const siteOf = (src: StreamSource) => src.site ?? src.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];

/** How many animated words a run of blocks renders; matches the renderer's own count. */
function countWords(blocks: Block[]) {
  const inline = (tokens: Inline[]) =>
    tokens.reduce((n, t) => n + (t.type === "cite" ? 1 : t.value.split(/\s+/).filter(Boolean).length), 0);
  return blocks.reduce((n, b) => n + (b.type === "p" ? inline(b.inline) : b.items.reduce((m, item) => m + inline(item), 0)), 0);
}

/**
 * Reveals `text` at an even pace however unevenly it arrives. Returns how many characters to show,
 * and how many were showing the frame before, so the words that just landed can cascade.
 */
function useSmoothLength(text: string, enabled: boolean) {
  const [state, setState] = useState({ shown: enabled ? 0 : text.length, from: 0 });
  const cursor = useRef(0);
  const latest = useRef(text);
  const frame = useRef(0);

  useEffect(() => {
    latest.current = text;
    if (!enabled) return;
    if (text.length < cursor.current) {
      // The text was replaced, such as on retry: start the reveal again.
      cursor.current = 0;
      setState({ shown: 0, from: 0 });
    }
    if (frame.current) return;
    let last = performance.now();
    const tick = (now: number) => {
      const current = latest.current;
      // Capped so a tab coming back from the background catches up briskly instead of all at once.
      const step = nextReveal(current, cursor.current, Math.min(250, now - last));
      last = now;
      cursor.current = step.cursor;
      setState((prev) => (prev.shown === step.visible ? prev : { shown: step.visible, from: prev.shown }));
      frame.current = step.cursor < current.length ? requestAnimationFrame(tick) : 0;
    };
    frame.current = requestAnimationFrame(tick);
  }, [text, enabled]);

  // Clear the id too: React may unmount and remount the effect, and a stale id would stop the loop restarting.
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [],
  );

  return enabled
    ? { length: Math.min(state.shown, text.length), from: Math.min(state.from, text.length) }
    : { length: text.length, from: text.length };
}

/**
 * An AI reply as it streams: tokens are paced into an even flow, each word fades in as it lands,
 * a small dot rides the end of the text, sources slide in once it settles, and a quiet action bar
 * offers copy, retry and rating.
 */
export function StreamMessage({
  text,
  streaming = false,
  smooth = true,
  author,
  reasoning,
  sources = [],
  onRetry,
  onRate,
  className,
  ...props
}: StreamMessageProps) {
  const id = useId();
  const { length, from } = useSmoothLength(text, smooth);
  const blocks = parseStream(text.slice(0, length));
  // Words that landed this frame cascade in one after another rather than all at once.
  const firstNew = countWords(parseStream(text.slice(0, from)));
  const revealing = streaming || length < text.length;
  let word = 0;

  // Words are keyed by their position, so a word already shown is never animated again.
  const words = (value: string) =>
    value.split(/(\s+)/).map((part) => {
      if (!part) return null;
      if (/^\s+$/.test(part)) return part;
      const i = word++;
      return (
        <motion.span
          key={`w${i}`}
          className={styles.word}
          initial={{ opacity: 0, filter: "blur(5px)" }}
          animate={{ opacity: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.7, ease: EASE_OUT, delay: Math.max(0, i - firstNew) * 0.04 }}
        >
          {part}
        </motion.span>
      );
    });

  const renderInline = (inline: Inline[]) =>
    inline.map((token, k) => {
      if (token.type === "text") return <span key={k}>{words(token.value)}</span>;
      if (token.type === "bold") return <strong key={k}>{words(token.value)}</strong>;
      if (token.type === "code")
        return (
          <code key={k} className={styles.code}>
            {words(token.value)}
          </code>
        );
      const source = sources[token.n - 1];
      word++;
      return source ? (
        <a
          key={k}
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className={cn(styles.cite, styles.word)}
          aria-label={`Source ${token.n}: ${source.title}`}
          title={source.title}
        >
          {token.n}
        </a>
      ) : null;
    });

  const done = !revealing && text.length > 0;

  return (
    <MotionConfig reducedMotion="user">
      <div {...props} className={cn(styles.root, className)} data-streaming={revealing || undefined}>
        {author && (
          <div className={styles.author}>
            <span className={styles.mark} aria-hidden="true">
              {author.mark ?? (
                <svg width="14" height="14" viewBox="0 0 16 16">
                  <path d="M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4z" />
                </svg>
              )}
            </span>
            <span className={styles.name}>{author.name}</span>
          </div>
        )}

        {reasoning && <Reasoning id={id} {...reasoning} />}

        <div className={styles.body} aria-busy={revealing || undefined}>
          {blocks.map((block, b) => {
            const lastBlock = b === blocks.length - 1;
            const caret = revealing && lastBlock ? <span className={styles.caret} aria-hidden="true" /> : null;
            if (block.type === "p")
              return (
                <p key={b}>
                  {renderInline(block.inline)}
                  {caret}
                </p>
              );
            return (
              <ul key={b}>
                {block.items.map((item, k) => (
                  <li key={k}>
                    {renderInline(item)}
                    {k === block.items.length - 1 && caret}
                  </li>
                ))}
              </ul>
            );
          })}
          {revealing && blocks.length === 0 && !reasoning?.active && (
            <p>
              <span className={styles.caret} aria-hidden="true" />
            </p>
          )}
        </div>

        <AnimatePresence initial={false}>
          {done && sources.length > 0 && (
            <motion.ol
              key="sources"
              className={styles.sources}
              aria-label="Sources"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={grow}
            >
              {sources.map((source, i) => {
                const site = siteOf(source);
                return (
                  <motion.li
                    key={source.url}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.32, ease: EASE_OUT, delay: 0.06 + i * 0.05 }}
                  >
                    <a href={source.url} target="_blank" rel="noreferrer" className={styles.source}>
                      <span className={styles.favicon} style={{ "--h": hue(site) } as CSSProperties} aria-hidden="true">
                        {site[0]?.toUpperCase()}
                      </span>
                      <span className={styles.sourceText}>
                        <span className={styles.sourceTitle}>{source.title}</span>
                        <span className={styles.sourceSite}>
                          <span className={styles.sourceN}>{i + 1}</span>
                          {site}
                        </span>
                      </span>
                    </a>
                  </motion.li>
                );
              })}
            </motion.ol>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {done && <Actions text={text} onRetry={onRetry} onRate={onRate} />}
        </AnimatePresence>

        <span className={styles.srOnly} aria-live="polite">
          {done ? "Reply finished" : ""}
        </span>
      </div>
    </MotionConfig>
  );
}

function Reasoning({
  id,
  content,
  active,
  duration,
}: {
  id: string;
  content: ReactNode;
  active?: boolean;
  duration?: number;
}) {
  const [open, setOpen] = useState(false);
  const label = active ? "Thinking" : duration !== undefined ? `Thought for ${Math.max(1, Math.round(duration / 1000))}s` : "Reasoning";
  return (
    <div className={styles.reasoning}>
      <button
        type="button"
        className={styles.reasoningToggle}
        aria-expanded={open}
        aria-controls={`${id}-reasoning`}
        onClick={() => setOpen((v) => !v)}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={label}
            className={cn(styles.reasoningLabel, active && styles.shimmer)}
            initial={{ opacity: 0, y: 8, filter: "blur(3px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, filter: "blur(3px)" }}
            transition={settle}
          >
            {label}
          </motion.span>
        </AnimatePresence>
        <motion.svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          className={styles.caretIcon}
          aria-hidden="true"
          animate={{ rotate: open ? 90 : 0 }}
          transition={settle}
        >
          <path d="M3.5 2l3 3-3 3" />
        </motion.svg>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="r"
            id={`${id}-reasoning`}
            className={styles.reasoningFold}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={grow}
          >
            <div className={styles.reasoningBody}>{content}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Actions({
  text,
  onRetry,
  onRate,
}: {
  text: string;
  onRetry?: () => void;
  onRate?: (rating: "up" | "down" | null) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useState<"up" | "down" | null>(null);
  const [spin, setSpin] = useState(0);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const rate = (value: "up" | "down") => {
    const next = rating === value ? null : value;
    setRating(next);
    onRate?.(next);
  };

  return (
    <motion.div
      className={styles.actions}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ ...settle, delay: 0.12 }}
    >
      <motion.button
        type="button"
        className={styles.action}
        aria-label={copied ? "Copied" : "Copy reply"}
        whileTap={{ scale: 0.88 }}
        onClick={() => {
          navigator.clipboard?.writeText(text.replace(/\[\d+\]/g, "")).catch(() => {});
          setCopied(true);
        }}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.svg
            key={copied ? "check" : "copy"}
            width="16"
            height="16"
            viewBox="0 0 16 16"
            initial={{ scale: 0.6, opacity: 0, filter: "blur(2px)" }}
            animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
            exit={{ scale: 0.6, opacity: 0, filter: "blur(2px)" }}
            transition={settle}
          >
            {copied ? <path d="M3.5 8.5l3 3 6-6.5" /> : <path d="M5.5 5.5V3.5h7v7h-2M3.5 5.5h7v7h-7z" />}
          </motion.svg>
        </AnimatePresence>
      </motion.button>

      {onRetry && (
        <motion.button
          type="button"
          className={styles.action}
          aria-label="Retry"
          whileTap={{ scale: 0.88 }}
          onClick={() => {
            setSpin((s) => s + 1);
            onRetry();
          }}
        >
          <motion.svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            animate={{ rotate: spin * -360 }}
            transition={{ type: "spring", stiffness: 180, damping: 18 }}
          >
            <path d="M3 8a5 5 0 1 0 1.5-3.5M3 3v3h3" />
          </motion.svg>
        </motion.button>
      )}

      <span className={styles.divider} aria-hidden="true" />

      {(["up", "down"] as const).map((value) => (
        <motion.button
          key={value}
          type="button"
          className={styles.action}
          aria-label={value === "up" ? "Good reply" : "Bad reply"}
          aria-pressed={rating === value}
          data-on={rating === value || undefined}
          whileTap={{ scale: 0.82 }}
          onClick={() => rate(value)}
        >
          <motion.svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            style={{ rotate: value === "down" ? 180 : 0 }}
            animate={rating === value ? { scale: [1, 1.28, 1], y: value === "up" ? [0, -2, 0] : [0, 2, 0] } : { scale: 1, y: 0 }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          >
            <path d="M5.5 7v6.5h-2V7zM5.5 7l2.4-4.5c.9 0 1.6.8 1.4 1.7L9 6.5h3.3c.8 0 1.4.8 1.2 1.6l-1.1 4.3c-.2.6-.7 1.1-1.4 1.1H5.5" />
          </motion.svg>
        </motion.button>
      ))}
    </motion.div>
  );
}
