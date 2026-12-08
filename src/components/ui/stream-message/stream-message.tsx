"use client";

import { useEffect, useId, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, type Transition } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./stream-message.module.css";

export type StreamSource = { title: string; url: string; site?: string };

export type StreamMessageProps = Omit<HTMLAttributes<HTMLDivElement>, "onCopy"> & {
  /** The reply so far. Grow it as tokens arrive. Supports paragraphs, "- " lists, **bold**, `code` and [1] citations. */
  text: string;
  /** True while tokens are still arriving. */
  streaming?: boolean;
  /** Name and mark above the reply. */
  author?: { name: string; mark?: ReactNode };
  /** A reasoning fold above the reply. While `active`, it shimmers as "Thinking". */
  reasoning?: { content: ReactNode; active?: boolean; duration?: number };
  /** Numbered sources; [n] in the text links to source n. */
  sources?: StreamSource[];
  onRetry?: () => void;
  onRate?: (rating: "up" | "down" | null) => void;
};

const settle: Transition = { type: "spring", stiffness: 420, damping: 32, mass: 0.7 };
const grow: Transition = { type: "spring", stiffness: 280, damping: 34, mass: 0.9 };

type Inline =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "code"; value: string }
  | { type: "cite"; n: number };
type Block = { type: "p"; inline: Inline[] } | { type: "ul"; items: Inline[][] };

function parseInline(line: string): Inline[] {
  const out: Inline[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[\d+\])/g;
  let last = 0;
  for (const m of line.matchAll(re)) {
    if (m.index > last) out.push({ type: "text", value: line.slice(last, m.index) });
    const token = m[0];
    if (token.startsWith("**")) out.push({ type: "bold", value: token.slice(2, -2) });
    else if (token.startsWith("`")) out.push({ type: "code", value: token.slice(1, -1) });
    else out.push({ type: "cite", n: Number(token.slice(1, -1)) });
    last = m.index + token.length;
  }
  // An opener whose closer has not streamed in yet is held back rather than shown raw.
  if (last < line.length) out.push({ type: "text", value: line.slice(last).replace(/\*\*|`|\[\d*$/g, "") });
  return out;
}

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of text.split(/\n{2,}/)) {
    const lines = chunk.split("\n").filter((l) => l.length);
    if (!lines.length) continue;
    if (lines.every((l) => /^[-•]\s/.test(l))) {
      blocks.push({ type: "ul", items: lines.map((l) => parseInline(l.replace(/^[-•]\s/, ""))) });
    } else {
      blocks.push({ type: "p", inline: parseInline(lines.join(" ")) });
    }
  }
  return blocks;
}

const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const siteOf = (src: StreamSource) => src.site ?? src.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];

/**
 * An AI reply as it streams: each word fades up out of a soft blur as it arrives, a caret rides the
 * end of the text, sources slide in once it settles, and a quiet action bar offers copy, retry and rating.
 */
export function StreamMessage({
  text,
  streaming = false,
  author,
  reasoning,
  sources = [],
  onRetry,
  onRate,
  className,
  ...props
}: StreamMessageProps) {
  const id = useId();
  const blocks = parse(text);
  let word = 0;

  // Words are keyed by their position, so a word already shown is never animated again.
  const words = (value: string) =>
    value.split(/(\s+)/).map((part) => {
      if (!part) return null;
      if (/^\s+$/.test(part)) return part;
      const i = word++;
      return (
        <span key={`w${i}`} className={styles.word}>
          {part}
        </span>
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

  const done = !streaming && text.length > 0;

  return (
    <MotionConfig reducedMotion="user">
      <div {...props} className={cn(styles.root, className)} data-streaming={streaming || undefined}>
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

        <div className={styles.body} aria-busy={streaming || undefined}>
          {blocks.map((block, b) => {
            const lastBlock = b === blocks.length - 1;
            const caret = streaming && lastBlock ? <span className={styles.caret} aria-hidden="true" /> : null;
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
          {streaming && blocks.length === 0 && !reasoning?.active && (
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
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ ...settle, delay: 0.08 + i * 0.06 }}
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
            initial={{ scale: 0.4, opacity: 0, filter: "blur(2px)" }}
            animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
            exit={{ scale: 0.4, opacity: 0, filter: "blur(2px)" }}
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
