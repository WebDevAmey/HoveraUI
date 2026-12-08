"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, MotionConfig, motion, type Transition } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./command-menu.module.css";

export type CommandItem = {
  id: string;
  label: string;
  /** A small glyph on the left. */
  icon?: ReactNode;
  /** Extra words that should find this item. */
  keywords?: string[];
  /** Keys shown on the right, such as ["⌘", "N"]. */
  shortcut?: string[];
  /** Quiet text on the right when there is no shortcut, such as "Page" or "Team". */
  hint?: string;
  /** Opening this item shows another page of commands instead of running it. */
  page?: { placeholder?: string; groups: CommandGroup[] };
  onSelect?: () => void;
};

export type CommandGroup = { heading?: string; items: CommandItem[] };

export type CommandMenuProps = Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> & {
  groups: CommandGroup[];
  placeholder?: string;
  /** Shown when nothing matches. */
  empty?: ReactNode;
  /** Called with every item that runs, after its own onSelect. */
  onRun?: (item: CommandItem) => void;
  /** Called when Escape is pressed on the first page with an empty query. */
  onClose?: () => void;
  autoFocus?: boolean;
};

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
/** Page swaps and the breadcrumb: short, decelerating, no bounce. */
const swap: Transition = { duration: 0.18, ease: EASE_OUT };

/** Scores a subsequence match: consecutive letters and word starts count most. Returns the matched indexes. */
export function matchCommand(text: string, query: string): { score: number; hits: number[] } | null {
  if (!query) return { score: 0, hits: [] };
  const t = text.toLowerCase();
  const q = query.toLowerCase().replace(/\s+/g, "");
  if (!q) return { score: 0, hits: [] };
  // Try every place the first letter appears and keep the best run, so "pro" lands on "profile", not "Open".
  let best: { score: number; hits: number[] } | null = null;
  for (let start = t.indexOf(q[0]); start >= 0; start = t.indexOf(q[0], start + 1)) {
    const run = walk(t, q, start);
    if (run && (!best || run.score > best.score)) best = run;
  }
  return best && { score: best.score - t.length * 0.02, hits: best.hits };
}

function walk(t: string, q: string, start: number) {
  const hits: number[] = [];
  let score = 0;
  let at = start;
  for (let i = 0; i < q.length; i++) {
    if (i > 0) at = t.indexOf(q[i], at + 1);
    if (at < 0) return null;
    score += hits[hits.length - 1] === at - 1 ? 6 : 1;
    if (at === 0 || t[at - 1] === " " || t[at - 1] === "-") score += 4;
    hits.push(at);
  }
  return { score, hits };
}

function Highlight({ text, hits }: { text: string; hits: number[] }) {
  if (!hits.length) return <>{text}</>;
  const set = new Set(hits);
  const out: ReactNode[] = [];
  let run = "";
  let on = false;
  const flush = (key: number) => {
    if (!run) return;
    out.push(on ? <mark key={key}>{run}</mark> : <span key={key}>{run}</span>);
    run = "";
  };
  [...text].forEach((ch, i) => {
    const hit = set.has(i);
    if (hit !== on) {
      flush(i);
      on = hit;
    }
    run += ch;
  });
  flush(text.length);
  return <>{out}</>;
}

type Page = { label?: string; placeholder?: string; groups: CommandGroup[] };

/**
 * A command palette: type to filter, arrows to move, Enter to run. Matched letters light up,
 * the highlight glides between rows, items can open nested pages, and the list eases to its new height.
 */
export function CommandMenu({
  groups,
  placeholder = "Type a command or search…",
  empty = "No results",
  onRun,
  onClose,
  autoFocus = true,
  className,
  ...props
}: CommandMenuProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);
  const [stack, setStack] = useState<Page[]>([{ placeholder, groups }]);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState(1);
  const [ran, setRan] = useState<string | null>(null);
  // Only pointer moves glide the highlight; keys and typing move it at once.
  const via = useRef<"key" | "pointer">("key");
  // True for a moment after a page change, while the list eases to its new height.
  const [paging, setPaging] = useState(false);

  const page = stack[stack.length - 1];

  // Keep the root page in step with new props.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStack((s) => [{ ...s[0], placeholder, groups }, ...s.slice(1)]);
  }, [groups, placeholder]);

  const results = useMemo(() => {
    const out: { heading?: string; items: { item: CommandItem; hits: number[] }[] }[] = [];
    for (const group of page.groups) {
      const items = group.items
        .map((item) => {
          const own = matchCommand(item.label, query);
          if (own) return { item, hits: own.hits, score: own.score };
          const extra = (item.keywords ?? []).map((k) => matchCommand(k, query)).find(Boolean);
          return extra ? { item, hits: [], score: extra.score - 2 } : null;
        })
        .filter((r): r is { item: CommandItem; hits: number[]; score: number } => r !== null);
      if (query) items.sort((a, b) => b.score - a.score);
      if (items.length) out.push({ heading: group.heading, items });
    }
    let n = 0;
    return out.map((group) => ({ ...group, items: group.items.map((r) => ({ ...r, index: n++ })) }));
  }, [page, query]);

  const flat = useMemo(() => results.flatMap((g) => g.items.map((r) => r.item)), [results]);
  const current = flat[Math.min(active, flat.length - 1)];

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActive(0);
  }, [query, stack.length]);

  // Moving between pages keeps the field focused, even when the breadcrumb or a row was clicked.
  const depth = useRef(stack.length);
  useEffect(() => {
    if (depth.current !== stack.length) inputRef.current?.focus();
    depth.current = stack.length;
  }, [stack.length]);

  // The list takes the height of what it shows. Typing changes it at once; a page change eases it.
  useLayoutEffect(() => {
    const inner = innerRef.current;
    const list = listRef.current;
    if (!inner || !list) return;
    const measure = () => {
      list.style.height = `${Math.min(inner.offsetHeight, 340)}px`;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!paging) return;
    const timer = setTimeout(() => setPaging(false), 240);
    return () => clearTimeout(timer);
  }, [paging]);

  const activeIndex = Math.min(active, flat.length - 1);

  // One highlight for the whole list, moved with a transform so it never triggers layout.
  useLayoutEffect(() => {
    const list = listRef.current;
    const highlight = highlightRef.current;
    if (!list || !highlight) return;
    const row = list.querySelector<HTMLElement>(`[data-page="${stack.length}"] [data-index="${activeIndex}"]`);
    if (via.current === "key" || paging) highlight.setAttribute("data-instant", "");
    else highlight.removeAttribute("data-instant");
    if (!row) {
      highlight.style.opacity = "0";
      return;
    }
    // While a page slides in, the highlight moves to its new row hidden, then fades in already in place.
    highlight.style.transform = `translateY(${row.offsetTop}px)`;
    highlight.style.height = `${row.offsetHeight}px`;
    highlight.style.opacity = paging ? "0" : "1";
    if (paging) {
      list.scrollTop = 0;
      return;
    }

    // Keep the row in view by scrolling the list only, never the page around it.
    if (via.current !== "key") return;
    const top = row.offsetTop;
    if (top < list.scrollTop + 8) list.scrollTop = top - 8;
    else if (top + row.offsetHeight > list.scrollTop + list.clientHeight - 8)
      list.scrollTop = top + row.offsetHeight - list.clientHeight + 8;
  }, [activeIndex, results, stack.length, paging]);

  useEffect(() => {
    if (!ran) return;
    const timer = setTimeout(() => setRan(null), 700);
    return () => clearTimeout(timer);
  }, [ran]);

  const run = (item: CommandItem) => {
    if (item.page) {
      setPaging(true);
      setDirection(1);
      setStack((s) => [...s, { label: item.label, ...item.page! }]);
      setQuery("");
      return;
    }
    setRan(item.id);
    item.onSelect?.();
    onRun?.(item);
  };

  const back = () => {
    if (stack.length < 2) return;
    setPaging(true);
    setDirection(-1);
    setStack((s) => s.slice(0, -1));
    setQuery("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    via.current = "key";
    const n = flat.length;
    if (event.key === "ArrowDown" || (event.ctrlKey && event.key === "n")) {
      event.preventDefault();
      if (n) setActive((a) => (a + 1) % n);
    } else if (event.key === "ArrowUp" || (event.ctrlKey && event.key === "p")) {
      event.preventDefault();
      if (n) setActive((a) => (a - 1 + n) % n);
    } else if (event.key === "Home" && event.ctrlKey) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End" && event.ctrlKey) {
      event.preventDefault();
      setActive(Math.max(0, n - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (current) run(current);
    } else if (event.key === "Backspace" && !query && stack.length > 1) {
      event.preventDefault();
      back();
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (query) setQuery("");
      else if (stack.length > 1) back();
      else onClose?.();
    }
  };

  const optionId = (i: number) => `${id}-opt-${i}`;

  return (
    <MotionConfig reducedMotion="user">
      <div {...props} className={cn(styles.root, className)}>
        <div className={styles.search}>
          <svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM10.5 10.5 13.5 13.5" />
          </svg>
          <AnimatePresence initial={false} mode="popLayout">
            {stack.length > 1 && (
              <motion.button
                key={page.label}
                type="button"
                className={styles.crumb}
                onClick={back}
                aria-label={`Back from ${page.label}`}
                initial={{ opacity: 0, scale: 0.92, x: -4 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.92, x: -4 }}
                transition={swap}
              >
                {page.label}
              </motion.button>
            )}
          </AnimatePresence>
          <input
            ref={inputRef}
            className={styles.input}
            value={query}
            onChange={(event) => {
              via.current = "key";
              setQuery(event.target.value);
            }}
            onKeyDown={onKeyDown}
            placeholder={page.placeholder ?? placeholder}
            autoFocus={autoFocus}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-list`}
            aria-activedescendant={current ? optionId(activeIndex) : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className={styles.esc}>esc</kbd>
        </div>

        <div ref={listRef} className={styles.list} data-paging={paging || undefined}>
          <div ref={innerRef} className={styles.inner}>
            <span ref={highlightRef} className={styles.highlight} data-ran={ran ? "" : undefined} aria-hidden="true" />
            <AnimatePresence initial={false} mode="popLayout" custom={direction}>
              <motion.div
                key={stack.length}
                data-page={stack.length}
                custom={direction}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: 12 * d }),
                  center: { opacity: 1, x: 0 },
                  exit: (d: number) => ({ opacity: 0, x: -12 * d }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={swap}
                id={`${id}-list`}
                role="listbox"
                aria-label={page.label ?? "Commands"}
                className={styles.page}
              >
                {flat.length === 0 ? (
                  <p className={styles.empty}>{empty}</p>
                ) : (
                  results.map((group, g) => (
                    <div key={group.heading ?? g} role="group" aria-label={group.heading} className={styles.group}>
                      {group.heading && (
                        <div className={styles.heading} aria-hidden="true">
                          {group.heading}
                        </div>
                      )}
                      {group.items.map(({ item, hits, index: i }) => {
                        const isActive = i === activeIndex;
                        return (
                          <div
                            key={item.id}
                            id={optionId(i)}
                            role="option"
                            aria-selected={isActive}
                            data-index={i}
                            className={styles.item}
                            data-active={isActive || undefined}
                            onPointerMove={() => {
                              via.current = "pointer";
                              if (!isActive) setActive(i);
                            }}
                            onClick={() => run(item)}
                          >
                            {item.icon && (
                              <span className={styles.icon} aria-hidden="true">
                                {item.icon}
                              </span>
                            )}
                            <span className={styles.label}>
                              <Highlight text={item.label} hits={hits} />
                            </span>
                            {item.shortcut ? (
                              <span className={styles.keys} aria-label={`Shortcut ${item.shortcut.join(" ")}`}>
                                {item.shortcut.map((k) => (
                                  <kbd key={k}>{k}</kbd>
                                ))}
                              </span>
                            ) : item.page ? (
                              <svg className={styles.chevron} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                                <path d="M4.5 3l3 3-3 3" />
                              </svg>
                            ) : item.hint ? (
                              <span className={styles.hint}>{item.hint}</span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className={styles.footer} aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>↵</kbd> {current?.page ? "to open" : "to run"}
          </span>
          {stack.length > 1 && (
            <span>
              <kbd>⌫</kbd> back
            </span>
          )}
        </div>
      </div>
    </MotionConfig>
  );
}
