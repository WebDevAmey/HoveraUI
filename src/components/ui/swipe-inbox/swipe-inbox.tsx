"use client";

import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent } from "react";
import { AnimatePresence, MotionConfig, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./swipe-inbox.module.css";

export type InboxMessage = { id: string; from: string; subject: string; preview: string; time: string; unread?: boolean; color?: string };
export type InboxAction = "done" | "delete" | "snooze";

export type SwipeInboxProps = HTMLAttributes<HTMLDivElement> & {
  messages: InboxMessage[];
  onAction?: (action: InboxAction, ids: string[], until?: string) => void;
  onUndo?: (ids: string[]) => void;
};

/** How far a row travels to arm the near action, and the far one. */
const NEAR = 72;
const FAR = 188;
const spring = { type: "spring", stiffness: 520, damping: 42 } as const;

const ICONS = {
  done: "M4 11.5 8.5 16 18 6.5",
  delete: "M5 7h12M9 7V5h4v2M7 7l.8 11h6.4L15 7",
  snooze: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm0 3.500V11l2.500 2",
  read: "M4 7h14v10H4zM4 8l7 5 7-5",
};
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 22 22" width="20" height="20" aria-hidden="true">
    <path d={ICONS[name]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

type Side = "done" | "delete" | "snooze" | "read" | null;

function Row({
  message,
  selected,
  selecting,
  snoozing,
  onCommit,
  onRead,
  onSnooze,
  onPaint,
  onToggle,
  onKey,
}: {
  message: InboxMessage;
  selected: boolean;
  selecting: boolean;
  snoozing: boolean;
  onCommit: (action: InboxAction, until?: string) => void;
  onRead: () => void;
  onSnooze: (open: boolean) => void;
  onPaint: (on: boolean) => void;
  onToggle: () => void;
  onKey: (e: KeyboardEvent<HTMLDivElement>) => void;
}) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const [armed, setArmed] = useState<Side>(null);
  const moved = useRef(false);
  const painting = useRef<boolean | null>(null);
  const right = useTransform(x, (v) => (v > 0 ? 1 : 0));
  const left = useTransform(x, (v) => (v < 0 ? 1 : 0));

  const sideAt = (v: number): Side => (v >= FAR ? "read" : v >= NEAR ? "done" : v <= -FAR ? "delete" : v <= -NEAR ? "snooze" : null);
  useMotionValueEvent(x, "change", (v) => {
    const next = sideAt(v);
    if (next === armed) return;
    setArmed(next);
    if (next && !reduce && "vibrate" in navigator && navigator.userActivation?.hasBeenActive) navigator.vibrate(8);
  });

  function settle(v: number, velocity: number) {
    // A quick flick counts as reaching the near action.
    const side = sideAt(v) ?? (Math.abs(velocity) > 600 && Math.abs(v) > 24 ? (v > 0 ? "done" : "snooze") : null);
    if (side === "done" || side === "delete") {
      animate(x, v > 0 ? 480 : -480, { duration: reduce ? 0 : 0.18, ease: [0.23, 1, 0.32, 1] }).then(() => onCommit(side));
      return;
    }
    if (side === "read") onRead();
    if (side === "snooze") onSnooze(true);
    animate(x, 0, reduce ? { duration: 0 } : { ...spring, velocity });
  }

  return (
    <motion.li
      layout="position"
      className={styles.item}
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={spring}
    >
      <motion.div className={styles.under} data-side="right" data-armed={armed === "done" || armed === "read" ? armed : undefined} style={{ opacity: right }} aria-hidden="true">
        <span className={styles.badge}>
          <Icon name={armed === "read" ? "read" : "done"} />
          {armed === "read" ? (message.unread ? "Mark read" : "Mark unread") : "Done"}
        </span>
      </motion.div>
      <motion.div className={styles.under} data-side="left" data-armed={armed === "snooze" || armed === "delete" ? armed : undefined} style={{ opacity: left }} aria-hidden="true">
        <span className={styles.badge}>
          {armed === "delete" ? "Delete" : "Snooze"}
          <Icon name={armed === "delete" ? "delete" : "snooze"} />
        </span>
      </motion.div>
      <motion.div
        className={styles.row}
        style={{ x }}
        data-selected={selected || undefined}
        data-row={message.id}
        tabIndex={0}
        role="group"
        aria-label={`${message.unread ? "Unread. " : ""}${message.from}: ${message.subject}. ${message.time}`}
        onKeyDown={onKey}
        drag={selecting ? false : "x"}
        dragDirectionLock
        dragMomentum={false}
        onDragStart={() => {
          moved.current = true;
          onSnooze(false);
        }}
        onDragEnd={(_, info) => settle(x.get(), info.velocity.x)}
        onPointerDown={() => (moved.current = false)}
        onClick={() => {
          if (!moved.current && selecting) onToggle();
        }}
      >
        <button
          type="button"
          className={styles.avatar}
          style={{ "--tone": message.color ?? "var(--hv-accent)" } as CSSProperties}
          aria-pressed={selected}
          aria-label={`Select message from ${message.from}`}
          data-avatar={message.id}
          onPointerDownCapture={(e) => {
            e.stopPropagation();
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            painting.current = !selected;
            onPaint(!selected);
          }}
          onPointerUp={() => (painting.current = null)}
          onPointerCancel={() => (painting.current = null)}
          onClick={(e) => {
            e.stopPropagation();
            // Pointer presses are handled above; this is the keyboard.
            if (e.detail === 0) onToggle();
          }}
          onPointerMove={(e) => {
            if (painting.current === null) return;
            const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-row]");
            if (over?.dataset.row) over.dispatchEvent(new CustomEvent("paint", { bubbles: true, detail: { id: over.dataset.row, on: painting.current } }));
          }}
        >
          <span>{message.from.slice(0, 1)}</span>
          <svg viewBox="0 0 22 22" aria-hidden="true">
            <path d={ICONS.done} />
          </svg>
        </button>
        <span className={styles.text}>
          <span className={styles.line}>
            <b data-unread={message.unread || undefined}>{message.from}</b>
            <time>{message.time}</time>
          </span>
          <span className={styles.subject}>{message.subject}</span>
          <span className={styles.preview}>{message.preview}</span>
        </span>
      </motion.div>
      <AnimatePresence initial={false}>
        {snoozing && (
          <motion.div
            className={styles.when}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={spring}
          >
            <div>
              {["Tonight", "Tomorrow", "Next week"].map((w, i) => (
                <motion.button
                  key={w}
                  type="button"
                  autoFocus={i === 0}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...spring, delay: i * 0.035 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onCommit("snooze", w)}
                  onKeyDown={(e) => e.key === "Escape" && onSnooze(false)}
                >
                  {w}
                </motion.button>
              ))}
              <button type="button" className={styles.never} onClick={() => onSnooze(false)}>
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

type Undo = { key: number; label: string; before: InboxMessage[]; ids: string[] };

/**
 * A mail list you clear with your thumb. Each direction has a near and a far action,
 * dragging down the avatars paints a selection, and anything can be taken back.
 */
export function SwipeInbox({ messages, onAction, onUndo, className, ...props }: SwipeInboxProps) {
  const [list, setList] = useState(messages);
  const [picked, setPicked] = useState<string[]>([]);
  const [snoozing, setSnoozing] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const count = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hover = useRef(false);

  const paint = (id: string, on: boolean) => setPicked((p) => (p.includes(id) === on ? p : on ? [...p, id] : p.filter((x) => x !== id)));

  useEffect(() => {
    const el = root.current!;
    const listen = (e: Event) => {
      const { id, on } = (e as CustomEvent<{ id: string; on: boolean }>).detail;
      paint(id, on);
    };
    el.addEventListener("paint", listen);
    return () => {
      el.removeEventListener("paint", listen);
      clearTimeout(timer.current);
    };
  }, []);

  function expire() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => (hover.current ? expire() : setUndo(null)), 5000);
  }

  function act(action: InboxAction, ids: string[], until?: string) {
    const names = { done: "Marked done", delete: "Deleted", snooze: `Snoozed until ${until?.toLowerCase()}` };
    setUndo({ key: ++count.current, label: ids.length > 1 ? `${names[action]} · ${ids.length}` : names[action], before: list, ids });
    setList((l) => l.filter((m) => !ids.includes(m.id)));
    setPicked([]);
    setSnoozing(null);
    expire();
    onAction?.(action, ids, until);
  }

  function takeBack() {
    if (!undo) return;
    setList(undo.before);
    onUndo?.(undo.ids);
    setUndo(null);
    clearTimeout(timer.current);
  }

  const toggleRead = (id: string) => setList((l) => l.map((m) => (m.id === id ? { ...m, unread: !m.unread } : m)));

  function keys(e: KeyboardEvent<HTMLDivElement>, id: string) {
    if (e.target !== e.currentTarget) return;
    const rows = [...root.current!.querySelectorAll<HTMLElement>("[data-row]")];
    const at = rows.indexOf(e.currentTarget);
    const ids = picked.length ? picked : [id];
    const next = () => (rows[at + 1] ?? rows[at - 1])?.focus();
    const map: Record<string, () => void> = {
      ArrowDown: () => rows[at + 1]?.focus(),
      ArrowUp: () => rows[at - 1]?.focus(),
      e: () => (next(), act("done", ids)),
      "#": () => (next(), act("delete", ids)),
      Delete: () => (next(), act("delete", ids)),
      s: () => setSnoozing(id),
      x: () => paint(id, !picked.includes(id)),
      u: () => toggleRead(id),
      z: takeBack,
      Escape: () => (setPicked([]), setSnoozing(null)),
    };
    const run = map[e.key];
    if (!run || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    run();
  }

  const unread = list.filter((m) => m.unread).length;

  return (
    <MotionConfig reducedMotion="user">
      <div ref={root} className={cn(styles.root, className)} {...props}>
        <div className={styles.head}>
          <h3>Inbox</h3>
          <span role="status">{picked.length ? `${picked.length} selected` : unread ? `${unread} unread` : `${list.length} left`}</span>
        </div>

        <div className={styles.body}>
          <ul className={styles.list}>
            <AnimatePresence initial={false}>
              {list.map((m) => (
                <Row
                  key={m.id}
                  message={m}
                  selected={picked.includes(m.id)}
                  selecting={picked.length > 0}
                  snoozing={snoozing === m.id}
                  onCommit={(a, until) => act(a, [m.id], until)}
                  onRead={() => toggleRead(m.id)}
                  onSnooze={(o) => setSnoozing((s) => (o ? m.id : s === m.id ? null : s))}
                  onPaint={(on) => paint(m.id, on)}
                  onToggle={() => paint(m.id, !picked.includes(m.id))}
                  onKey={(e) => keys(e, m.id)}
                />
              ))}
            </AnimatePresence>
          </ul>
          <AnimatePresence>
            {!list.length && (
              <motion.div className={styles.empty} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={spring}>
                <motion.svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
                  <motion.path d="M13 25l8 8 15-17" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.15 }} />
                </motion.svg>
                <strong>All clear</strong>
                <button type="button" onClick={() => setList(messages)}>
                  Bring them back
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className={styles.dock} onPointerEnter={() => (hover.current = true)} onPointerLeave={() => (hover.current = false)}>
          <AnimatePresence mode="popLayout" initial={false}>
            {picked.length ? (
              <motion.div key="batch" className={styles.bar} initial={{ y: 20, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 12, opacity: 0, transition: { duration: 0.12 } }} transition={spring}>
                <button type="button" onClick={() => act("done", picked)}>
                  <Icon name="done" /> Done
                </button>
                <button type="button" onClick={() => act("snooze", picked, "Tomorrow")}>
                  <Icon name="snooze" /> Tomorrow
                </button>
                <button type="button" onClick={() => act("delete", picked)}>
                  <Icon name="delete" /> Delete
                </button>
                <button type="button" aria-label="Clear selection" onClick={() => setPicked([])}>
                  ✕
                </button>
              </motion.div>
            ) : undo ? (
              <motion.div key={undo.key} className={styles.bar} data-undo="" initial={{ y: 20, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 12, opacity: 0, transition: { duration: 0.12 } }} transition={spring}>
                <span role="status">{undo.label}</span>
                <button type="button" onClick={takeBack}>
                  Undo
                </button>
                <i aria-hidden="true" />
              </motion.div>
            ) : (
              <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
                Swipe a row. Drag down the avatars to select.
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
