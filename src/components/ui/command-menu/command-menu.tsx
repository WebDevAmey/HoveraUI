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

const glide: Transition = { type: "spring", stiffness: 520, damping: 40, mass: 0.7 };
const grow: Transition = { type: "spring", stiffness: 340, damping: 36, mass: 0.9 };

/** Scores a subsequence match: consecutive letters and word starts count most. Returns the matched indexes. */
function match(text: string, query: string): { score: number; hits: number[] } | null {
  if (!query) return { score: 0, hits: [] };
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  const hits: number[] = [];
  let score = 0;
  let from = 0;
  for (const ch of q) {
    if (ch === " ") continue;
    const at = t.indexOf(ch, from);
    if (at < 0) return null;
    const prev = hits[hits.length - 1];
    score += prev === at - 1 ? 6 : 1;
    if (at === 0 || t[at - 1] === " " || t[at - 1] === "-") score += 4;
    hits.push(at);
    from = at + 1;
  }
  return { score: score - t.length * 0.02, hits };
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
  const [stack, setStack] = useState<Page[]>([{ placeholder, groups }]);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [height, setHeight] = useState<number | "auto">("auto");
  const [direction, setDirection] = useState(1);
  const [ran, setRan] = useState<string | null>(null);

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
          const own = match(item.label, query);
          if (own) return { item, hits: own.hits, score: own.score };
          const extra = (item.keywords ?? []).map((k) => match(k, query)).find(Boolean);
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

  // Ease the list to the height of what it now shows.
  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const measure = () => setHeight(Math.min(inner.offsetHeight, 340));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  // Keep the active row in view.
  useEffect(() => {
    // Scroll only the list, never the page around it.
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!list || !row) return;
    const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    if (top < list.scrollTop + 8) list.scrollTop = top - 8;
    else if (top + row.offsetHeight > list.scrollTop + list.clientHeight - 8)
      list.scrollTop = top + row.offsetHeight - list.clientHeight + 8;
  }, [active]);

  useEffect(() => {
    if (!ran) return;
    const timer = setTimeout(() => setRan(null), 700);
    return () => clearTimeout(timer);
  }, [ran]);

  const run = (item: CommandItem) => {
    if (item.page) {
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
    setDirection(-1);
    setStack((s) => s.slice(0, -1));
    setQuery("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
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
                initial={{ opacity: 0, scale: 0.85, x: -6 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.85, x: -6 }}
                transition={glide}
              >
                {page.label}
              </motion.button>
            )}
          </AnimatePresence>
          <input
            ref={inputRef}
            className={styles.input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={page.placeholder ?? placeholder}
            autoFocus={autoFocus}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-list`}
            aria-activedescendant={current ? optionId(Math.min(active, flat.length - 1)) : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className={styles.esc}>esc</kbd>
        </div>

        <motion.div
          ref={listRef}
          className={styles.list}
          animate={{ height }}
          transition={grow}
          initial={false}
        >
          <div ref={innerRef}>
            <AnimatePresence initial={false} mode="popLayout" custom={direction}>
              <motion.div
                key={stack.length}
                custom={direction}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: 24 * d, filter: "blur(4px)" }),
                  center: { opacity: 1, x: 0, filter: "blur(0px)" },
                  exit: (d: number) => ({ opacity: 0, x: -24 * d, filter: "blur(4px)" }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={glide}
                id={`${id}-list`}
                role="listbox"
                aria-label={page.label ?? "Commands"}
                className={styles.page}
              >
                {flat.length === 0 ? (
                  <motion.p
                    className={styles.empty}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={glide}
                  >
                    {empty}
                  </motion.p>
                ) : (
                  results.map((group, g) => (
                    <div key={group.heading ?? g} role="group" aria-label={group.heading} className={styles.group}>
                      {group.heading && (
                        <div className={styles.heading} aria-hidden="true">
                          {group.heading}
                        </div>
                      )}
                      {group.items.map(({ item, hits, index: i }) => {
                        const isActive = i === Math.min(active, flat.length - 1);
                        return (
                          <div
                            key={item.id}
                            id={optionId(i)}
                            role="option"
                            aria-selected={isActive}
                            data-index={i}
                            className={styles.item}
                            data-active={isActive || undefined}
                            data-ran={ran === item.id || undefined}
                            onPointerMove={() => {
                              if (!isActive) setActive(i);
                            }}
                            onClick={() => run(item)}
                          >
                            {isActive && (
                              <motion.span
                                layoutId={`${id}-glide`}
                                className={styles.highlight}
                                transition={glide}
                                aria-hidden="true"
                              />
                            )}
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
        </motion.div>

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
