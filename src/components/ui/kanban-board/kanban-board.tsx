"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import styles from "./kanban-board.module.css";

const HUES = {
  slate: "#8b8f97",
  blue: "#4f7cff",
  violet: "#8f6cf5",
  pink: "#e3559c",
  red: "#e5484d",
  orange: "#ef7a3c",
  amber: "#d99a0b",
  green: "#2f9e63",
  teal: "#13a092",
} as const;

export type KanbanHue = keyof typeof HUES;
export type KanbanPriority = "urgent" | "high" | "medium" | "low" | "none";
export type KanbanEffort = "s" | "m" | "l" | "xl";
export type KanbanStep = { id: string; text: string; done: boolean };
export type KanbanColumn = { id: string; title: string; hue?: KanbanHue };
export type KanbanPerson = { id: string; name: string; hue?: KanbanHue };
export type KanbanLabel = { id: string; name: string; hue?: KanbanHue };
export type KanbanCard = {
  id: string;
  title: string;
  /** Id of the stage (column) the card is in. */
  column: string;
  /** Short reference such as "HB-12". New cards get one from `prefix`. */
  ref?: string;
  priority?: KanbanPriority;
  labels?: string[];
  assignee?: string | null;
  notes?: string;
  /** Due day as YYYY-MM-DD. */
  due?: string | null;
  effort?: KanbanEffort | null;
  steps?: KanbanStep[];
};
export type KanbanGroupBy = "stage" | "owner" | "urgency";

export type KanbanBoardProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  title?: ReactNode;
  columns: KanbanColumn[];
  people?: KanbanPerson[];
  labels?: KanbanLabel[];
  /** Controlled cards. Their order in the array is their order on the board. */
  cards?: KanbanCard[];
  defaultCards?: KanbanCard[];
  /** Called with the whole list after every move, add, edit or delete. */
  onCardsChange?: (cards: KanbanCard[]) => void;
  /** Prefix for references on new cards. */
  prefix?: string;
  defaultGroupBy?: KanbanGroupBy;
};

const PRIORITY: Record<KanbanPriority, { label: string; color: string; key: string }> = {
  urgent: { label: "Critical", color: HUES.red, key: "1" },
  high: { label: "High", color: HUES.orange, key: "2" },
  medium: { label: "Normal", color: HUES.amber, key: "3" },
  low: { label: "Low", color: HUES.blue, key: "4" },
  none: { label: "Whenever", color: "var(--hv-ink-3)", key: "0" },
};
const PRIORITY_ORDER: KanbanPriority[] = ["urgent", "high", "medium", "low", "none"];
const PRIORITY_ALIASES: Record<string, KanbanPriority> = { crit: "urgent", critical: "urgent", urgent: "urgent", norm: "medium", normal: "medium", med: "medium", medium: "medium" };
const EFFORT: { value: KanbanEffort; label: string; hint: string }[] = [
  { value: "s", label: "S", hint: "An hour or two" },
  { value: "m", label: "M", hint: "About a day" },
  { value: "l", label: "L", hint: "A few days" },
  { value: "xl", label: "XL", hint: "A week or more" },
];
const HUE_CYCLE: KanbanHue[] = ["blue", "violet", "teal", "orange", "pink", "green", "amber"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Motion. Moves use the long soft deceleration; arrivals use the strong ease-out.
const EASE_SMOOTH = "cubic-bezier(0.32, 0.72, 0, 1)";
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const MOVE_MS = 260;
const ENTER_MS = 200;
const LAND_MS = 220;
const SHEET_IN_MS = 300;
const SHEET_OUT_MS = 180;
const DRAG_SLOP = 4;
const TOUCH_HOLD_MS = 220;
const EDGE = 56;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
let seq = 0;
/** Unique enough across reloads that saved boards never collide. */
const newId = (p = "k") => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

/* ── Dates ───────────────────────────────────────────────────────────────── */

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (iso: string, n: number) => {
  const d = dateOf(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
};
const daysBetween = (from: string, to: string) => Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / 86_400_000);
const shortDate = (iso: string) => {
  const d = dateOf(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
};
function relative(iso: string, today: string) {
  const n = daysBetween(today, iso);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  if (n < 0) return `${-n} days late`;
  if (n < 7) return `this ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dateOf(iso).getDay()]}`;
  return `in ${n} days`;
}
const dueTone = (iso: string, today: string) => {
  if (!today) return undefined;
  const n = daysBetween(today, iso);
  return n < 0 ? "late" : n <= 1 ? "soon" : undefined;
};

// The day only changes at midnight, so a minute's tick is plenty. Empty on the server.
const subscribeDay = (cb: () => void) => {
  const t = window.setInterval(cb, 60_000);
  return () => window.clearInterval(t);
};
const useToday = () => useSyncExternalStore(subscribeDay, () => isoOf(new Date()), () => "");

/* ── Helpers ─────────────────────────────────────────────────────────────── */

function hueOf(id: string, hue?: KanbanHue) {
  if (hue) return HUES[hue];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return HUES[HUE_CYCLE[Math.abs(h) % HUE_CYCLE.length]];
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const groupOf = (by: KanbanGroupBy, c: KanbanCard) => (by === "stage" ? c.column : by === "owner" ? (c.assignee ?? "") : (c.priority ?? "none"));
const patchFor = (by: KanbanGroupBy, id: string): Partial<KanbanCard> =>
  by === "stage" ? { column: id } : by === "owner" ? { assignee: id || null } : { priority: id as KanbanPriority };

/** Moves a card to `index` among the visible cards of a group. Hidden cards keep their places. */
function moveCard(cards: KanbanCard[], id: string, by: KanbanGroupBy, group: string, index: number, isVisible: (c: KanbanCard) => boolean) {
  const card = cards.find((c) => c.id === id);
  if (!card) return cards;
  const rest = cards.filter((c) => c.id !== id);
  const inGroup = (c: KanbanCard) => groupOf(by, c) === group;
  const target = rest.filter((c) => inGroup(c) && isVisible(c));
  let at: number;
  if (index < target.length) at = rest.indexOf(target[index]);
  else if (target.length) at = rest.indexOf(target[target.length - 1]) + 1;
  else {
    let last = -1;
    rest.forEach((c, i) => inGroup(c) && (last = i));
    at = last >= 0 ? last + 1 : rest.length;
  }
  rest.splice(at, 0, { ...card, ...patchFor(by, group) });
  return rest;
}

const sameBoard = (a: KanbanCard[], b: KanbanCard[]) => a.length === b.length && a.every((c, i) => c === b[i] || (c.id === b[i].id && c.column === b[i].column && c.assignee === b[i].assignee && c.priority === b[i].priority));

/** Reads `#tag`, `@person` and `!priority` out of a quick-add line. Partial words match: `@ai`, `!h`. */
function parseQuickAdd(text: string, people: KanbanPerson[], labels: KanbanLabel[]) {
  const words: string[] = [];
  const found: string[] = [];
  let priority: KanbanPriority | undefined;
  let assignee: string | undefined;
  for (const word of text.split(/\s+/)) {
    if (!word) continue;
    const head = word[0];
    const body = word.slice(1).toLowerCase();
    if (body) {
      if (head === "!") {
        const hit =
          PRIORITY_ALIASES[body] ??
          PRIORITY_ORDER.find((p) => p !== "none" && PRIORITY[p].key === body) ??
          PRIORITY_ORDER.find((p) => p !== "none" && PRIORITY[p].label.toLowerCase().startsWith(body));
        if (hit) {
          priority = hit;
          continue;
        }
      }
      if (head === "#") {
        const hit = labels.find((l) => l.id === body || l.name.toLowerCase().startsWith(body));
        if (hit) {
          if (!found.includes(hit.id)) found.push(hit.id);
          continue;
        }
      }
      if (head === "@") {
        const hit = people.find((p) => p.id === body || p.name.toLowerCase().split(/\s+/).some((part) => part.startsWith(body)));
        if (hit) {
          assignee = hit.id;
          continue;
        }
      }
    }
    words.push(word);
  }
  return { title: words.join(" "), priority, labels: found, assignee };
}

/* ── Glyphs ──────────────────────────────────────────────────────────────── */

function PriorityGlyph({ level }: { level: KanbanPriority }) {
  const d = {
    urgent: "M4.75 8.25 8 5l3.25 3.25M4.75 11.75 8 8.5l3.25 3.25",
    high: "M4.75 9.75 8 6.5l3.25 3.25",
    medium: "M4.75 6.5h6.5M4.75 9.5h6.5",
    low: "M4.75 6.25 8 9.5l3.25-3.25",
    none: "M5 8h6",
  }[level];
  return (
    <svg viewBox="0 0 16 16" className={styles.glyph} style={{ color: PRIORITY[level].color }} data-level={level} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** A ring that fills as work moves right: dashed at the start, a check at the end. */
function StageGlyph({ step, steps, hue }: { step: number; steps: number; hue?: KanbanHue }) {
  const t = steps > 1 ? step / (steps - 1) : 0;
  const color = hue ? HUES[hue] : t === 0 ? "var(--hv-ink-3)" : t === 1 ? HUES.green : t < 0.5 ? "var(--hv-ink-2)" : t < 0.75 ? HUES.amber : HUES.violet;
  const c = 2 * Math.PI * 2.5;
  return (
    <svg viewBox="0 0 16 16" className={styles.status} style={{ color }} aria-hidden="true">
      {t === 0 ? (
        <circle cx="8" cy="8" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2.3" />
      ) : t === 1 ? (
        <>
          <circle cx="8" cy="8" r="6.5" fill="currentColor" />
          <path d="M5.4 8.2 7.2 10l3.4-3.6" fill="none" stroke="var(--hv-surface)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="8" cy="8" r="2.5" fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray={`${c * t} ${c}`} transform="rotate(-90 8 8)" />
        </>
      )}
    </svg>
  );
}

function Avatar({ person, size = 20 }: { person?: KanbanPerson; size?: number }) {
  if (!person) {
    return (
      <span className={styles.avatar} data-empty="" style={{ "--size": `${size}px` } as CSSProperties} aria-hidden="true">
        <svg viewBox="0 0 16 16">
          <circle cx="8" cy="6.25" r="2.25" />
          <path d="M4 12.25c.7-1.7 2.2-2.5 4-2.5s3.3.8 4 2.5" />
        </svg>
      </span>
    );
  }
  return (
    <span className={styles.avatar} style={{ "--hue": hueOf(person.id, person.hue), "--size": `${size}px` } as CSSProperties} aria-hidden="true">
      {initials(person.name)}
    </span>
  );
}

const Icon = {
  check: <path d="M3.75 8.25 6.5 11l5.75-6" />,
  plus: <path d="M8 3.5v9M3.5 8h9" />,
  close: <path d="m4.75 4.75 6.5 6.5m0-6.5-6.5 6.5" />,
  up: <path d="m4.5 10 3.5-3.5 3.5 3.5" />,
  down: <path d="m4.5 6 3.5 3.5L11.5 6" />,
  tag: (
    <>
      <path d="M2.75 3.75v3.6c0 .4.16.78.44 1.06l4.4 4.4a1.5 1.5 0 0 0 2.12 0l2.73-2.73a1.5 1.5 0 0 0 0-2.12l-4.4-4.4a1.5 1.5 0 0 0-1.06-.44h-3.6a.62.62 0 0 0-.63.63Z" />
      <circle cx="5.75" cy="6" r=".6" fill="currentColor" />
    </>
  ),
  calendar: (
    <>
      <rect x="2.75" y="3.5" width="10.5" height="9.75" rx="2" />
      <path d="M2.75 6.75h10.5M5.5 2.25v2.5m5-2.5v2.5" />
    </>
  ),
  copy: (
    <>
      <rect x="5.25" y="5.25" width="8" height="8" rx="1.75" />
      <path d="M10.75 5.25v-1a1.5 1.5 0 0 0-1.5-1.5h-4.5a2 2 0 0 0-2 2v4.5a1.5 1.5 0 0 0 1.5 1.5h1" />
    </>
  ),
  trash: <path d="M3 4.75h10m-6.5-2h3m-5 2 .55 7.7a1.5 1.5 0 0 0 1.5 1.3h2.9a1.5 1.5 0 0 0 1.5-1.3l.55-7.7" />,
  person: (
    <>
      <circle cx="8" cy="5.75" r="2.5" />
      <path d="M3.5 13c.8-2 2.5-3 4.5-3s3.7 1 4.5 3" />
    </>
  ),
  urgency: <path d="M3.5 12.5V9.5M8 12.5V6M12.5 12.5v-9" />,
  search: (
    <>
      <circle cx="7.25" cy="7.25" r="4.5" />
      <path d="m10.5 10.5 3 3" />
    </>
  ),
  steps: (
    <>
      <path d="M2.75 4.25 4 5.5l2.25-2.5M2.75 10.25 4 11.5l2.25-2.5" />
      <path d="M8.75 4.5h4.5M8.75 10.5h4.5" />
    </>
  ),
};

function Svg({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn(styles.icon, className)} aria-hidden="true">
      {children}
    </svg>
  );
}

/** Small progress ring for checklists on cards. */
function StepRing({ done, total }: { done: number; total: number }) {
  const c = 2 * Math.PI * 5;
  const t = total ? done / total : 0;
  return (
    <svg viewBox="0 0 14 14" className={styles.ring} data-complete={done === total || undefined} aria-hidden="true">
      <circle cx="7" cy="7" r="5" className={styles.ringTrack} />
      <circle cx="7" cy="7" r="5" className={styles.ringFill} strokeDasharray={`${c * t} ${c}`} transform="rotate(-90 7 7)" />
    </svg>
  );
}

/* ── Menu ────────────────────────────────────────────────────────────────── */

type MenuItem = { id: string; label: string; icon?: ReactNode; hint?: string; count?: number };
type MenuKind = "priority" | "labels" | "assignee" | "filter-priority" | "filter-labels" | "filter-assignee";
type MenuSpec = {
  kind: MenuKind;
  anchor: HTMLElement;
  /** Where focus goes back to: the card when opened by shortcut, otherwise the button. */
  returnTo: HTMLElement;
  items: MenuItem[];
  selected: string[];
  multi?: boolean;
  label: string;
  onPick: (id: string) => void;
  x: number;
  y: number;
  above: boolean;
};

const MENU_W = 216;
const MENU_ROW = 32;
const MENU_PAD = 4;

function Menu({ spec, onClose }: { spec: MenuSpec; onClose: (restoreFocus: boolean) => void }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(spec.selected);
  const [active, setActive] = useState(() => Math.max(0, spec.items.findIndex((i) => spec.selected.includes(i.id))));

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || spec.anchor.contains(t)) return;
      onClose(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [spec.anchor, onClose]);

  const pick = (index: number) => {
    const item = spec.items[index];
    if (!item) return;
    spec.onPick(item.id);
    if (spec.multi) setSelected((s) => (s.includes(item.id) ? s.filter((x) => x !== item.id) : [...s, item.id]));
    else onClose(true);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = spec.items.length;
    if (e.key === "ArrowDown") setActive((a) => (a + 1) % n);
    else if (e.key === "ArrowUp") setActive((a) => (a - 1 + n) % n);
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(n - 1);
    else if (e.key === "Enter" || e.key === " ") pick(active);
    else if (e.key === "Escape") onClose(true);
    else if (e.key === "Tab") onClose(false);
    else {
      const byHint = spec.items.findIndex((i) => i.hint === e.key);
      if (byHint >= 0) {
        e.preventDefault();
        e.stopPropagation();
        return pick(byHint);
      }
      if (e.key.length !== 1) return;
      const k = e.key.toLowerCase();
      const from = spec.items.findIndex((i, idx) => idx > active && i.label.toLowerCase().startsWith(k));
      const hit = from >= 0 ? from : spec.items.findIndex((i) => i.label.toLowerCase().startsWith(k));
      if (hit < 0) return;
      setActive(hit);
    }
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      ref={ref}
      className={styles.menu}
      data-menu-root=""
      data-above={spec.above || undefined}
      role="listbox"
      aria-label={spec.label}
      aria-multiselectable={spec.multi || undefined}
      aria-activedescendant={`${id}-${active}`}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      style={{ left: spec.x, top: spec.y, width: MENU_W }}
    >
      {spec.items.map((item, i) => {
        const on = selected.includes(item.id);
        return (
          <div
            key={item.id || "none"}
            id={`${id}-${i}`}
            role="option"
            aria-selected={on}
            data-active={i === active || undefined}
            className={styles.option}
            onPointerMove={() => i !== active && setActive(i)}
            onClick={() => pick(i)}
          >
            {spec.multi && (
              <span className={styles.box} data-on={on || undefined} aria-hidden="true">
                <Svg>{Icon.check}</Svg>
              </span>
            )}
            {item.icon}
            <span className={styles.optionLabel}>{item.label}</span>
            {item.count !== undefined ? (
              <span className={styles.optionCount}>{item.count}</span>
            ) : !spec.multi && on ? (
              <Svg className={styles.check}>{Icon.check}</Svg>
            ) : item.hint ? (
              <kbd className={styles.optionHint}>{item.hint}</kbd>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

type OpenMenu = (anchor: HTMLElement, kind: MenuKind, selected: string[], onPick: (id: string) => void) => void;

/* ── Glide: a segmented control whose highlight slides ───────────────────── */

function Glide<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
  allowEmpty,
}: {
  options: { value: T; label: ReactNode; title?: string }[];
  value: T | null | undefined;
  onChange: (value: T | null) => void;
  label: string;
  className?: string;
  allowEmpty?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  useIsoLayoutEffect(() => {
    const p = pill.current;
    const btn = ref.current?.querySelector<HTMLElement>(`[data-value="${value ?? ""}"]`);
    if (!p) return;
    if (!btn || value == null) {
      p.style.opacity = "0";
      return;
    }
    const first = !placed.current;
    if (first) p.style.transition = "none";
    p.style.opacity = "1";
    p.style.width = `${btn.offsetWidth}px`;
    p.style.transform = `translateX(${btn.offsetLeft}px)`;
    if (first) {
      void p.offsetWidth;
      p.style.transition = "";
      placed.current = true;
    }
  }, [value]);

  const index = options.findIndex((o) => o.value === value);
  const move = (dir: number) => {
    const next = options[(Math.max(index, 0) + dir + options.length) % options.length];
    onChange(next.value);
    ref.current?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus();
  };

  return (
    <div ref={ref} role="radiogroup" aria-label={label} className={cn(styles.glide, className)}>
      <span ref={pill} className={styles.glidePill} aria-hidden="true" />
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value || (index < 0 && i === 0) ? 0 : -1}
          data-value={o.value}
          title={o.title}
          className={styles.glideOption}
          onClick={() => onChange(allowEmpty && o.value === value ? null : o.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") move(1);
            else if (e.key === "ArrowLeft" || e.key === "ArrowUp") move(-1);
            else return;
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ── Card face ───────────────────────────────────────────────────────────── */

type FaceProps = {
  card: KanbanCard;
  people: KanbanPerson[];
  labels: KanbanLabel[];
  today: string;
  openMenu?: OpenMenu;
  onChange?: (patch: Partial<KanbanCard>) => void;
  inert?: boolean;
};

function CardFace({ card, people, labels, today, openMenu, onChange, inert }: FaceProps) {
  const person = people.find((p) => p.id === card.assignee);
  const priority = card.priority ?? "none";
  const chosen = (card.labels ?? []).map((id) => labels.find((l) => l.id === id)).filter(Boolean) as KanbanLabel[];
  const shown = chosen.slice(0, 2);
  const tab = inert ? -1 : undefined;
  const steps = card.steps ?? [];
  const done = steps.filter((s) => s.done).length;

  const toggleLabel = (id: string) => {
    const current = card.labels ?? [];
    onChange?.({ labels: current.includes(id) ? current.filter((x) => x !== id) : [...current, id] });
  };

  return (
    <>
      <div className={styles.top}>
        <span className={styles.ref}>{card.ref}</span>
        <button
          type="button"
          tabIndex={tab}
          data-menu="assignee"
          className={styles.assign}
          aria-label={person ? `Owner: ${person.name}. Change owner` : "Set owner"}
          title={person?.name ?? "Set owner"}
          onClick={(e) => openMenu?.(e.currentTarget, "assignee", [card.assignee ?? ""], (id) => onChange?.({ assignee: id || null }))}
        >
          <Avatar person={person} />
        </button>
      </div>
      <p className={styles.title}>{card.title}</p>
      <div className={styles.meta}>
        <button
          type="button"
          tabIndex={tab}
          data-menu="priority"
          className={styles.chip}
          aria-label={`Urgency: ${PRIORITY[priority].label}. Change urgency`}
          title={PRIORITY[priority].label}
          onClick={(e) => openMenu?.(e.currentTarget, "priority", [priority], (id) => onChange?.({ priority: id as KanbanPriority }))}
        >
          <PriorityGlyph level={priority} />
        </button>
        <button
          type="button"
          tabIndex={tab}
          data-menu="labels"
          className={styles.labels}
          data-empty={chosen.length === 0 || undefined}
          aria-label={chosen.length ? `Tags: ${chosen.map((l) => l.name).join(", ")}. Edit tags` : "Add tag"}
          onClick={(e) => openMenu?.(e.currentTarget, "labels", card.labels ?? [], toggleLabel)}
        >
          {chosen.length === 0 ? (
            <span className={styles.addLabel}>
              <Svg>{Icon.plus}</Svg>
              Tag
            </span>
          ) : (
            <>
              {shown.map((l) => (
                <span key={l.id} className={styles.label}>
                  <i style={{ background: hueOf(l.id, l.hue) }} />
                  {l.name}
                </span>
              ))}
              {chosen.length > shown.length && <span className={styles.more}>+{chosen.length - shown.length}</span>}
            </>
          )}
        </button>
        {(steps.length > 0 || card.due) && (
          <span className={styles.extras}>
            {steps.length > 0 && (
              <span className={styles.extra} title={`${done} of ${steps.length} steps done`}>
                <StepRing done={done} total={steps.length} />
                {done}/{steps.length}
              </span>
            )}
            {card.due && (
              <span className={styles.extra} data-tone={dueTone(card.due, today)} title={today ? `Due ${relative(card.due, today)}` : undefined}>
                <Svg>{Icon.calendar}</Svg>
                {/* The server renders on another day than the reader's, so the date waits for theirs. */}
                {today && shortDate(card.due)}
              </span>
            )}
          </span>
        )}
      </div>
    </>
  );
}

/* ── Quick add ───────────────────────────────────────────────────────────── */

type Draft = { title: string; priority?: KanbanPriority; labels: string[]; assignee?: string | null };

function QuickAdd({
  group,
  people,
  labels,
  openMenu,
  onAdd,
  onClose,
}: {
  group: string;
  people: KanbanPerson[];
  labels: KanbanLabel[];
  openMenu: OpenMenu;
  onAdd: (draft: Draft) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [pick, setPick] = useState<{ priority?: KanbanPriority; labels: string[]; assignee?: string | null }>({ labels: [] });
  const [nudge, setNudge] = useState(0);
  const parsed = useMemo(() => parseQuickAdd(text, people, labels), [text, people, labels]);
  const priority = parsed.priority ?? pick.priority;
  const chosen = [...new Set([...pick.labels, ...parsed.labels])];
  const assignee = parsed.assignee ?? pick.assignee;
  const person = people.find((p) => p.id === assignee);
  const ready = parsed.title.trim().length > 0;

  useEffect(() => {
    field.current?.focus();
  }, []);

  // Clicking away closes an empty composer; one with text in it stays.
  const empty = text.trim() === "";
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!empty || ref.current?.contains(t) || t.closest?.("[data-menu-root], [data-composer-toggle]")) return;
      onClose();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [empty, onClose]);

  const submit = () => {
    if (!ready) {
      setNudge((n) => n + 1);
      field.current?.focus();
      return;
    }
    onAdd({ title: parsed.title.trim(), priority, labels: chosen, assignee });
    setText("");
    setPick({ labels: [] });
    field.current?.focus();
  };

  return (
    <form
      ref={ref}
      className={styles.composer}
      data-nudge={nudge % 2 === 1 ? "a" : nudge > 0 ? "b" : undefined}
      aria-label={`New task in ${group}`}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <textarea
        ref={field}
        rows={1}
        className={styles.composerField}
        value={text}
        placeholder="What needs doing?"
        aria-label="Task title. Add #tag, @person or !urgency inline"
        onChange={(e) => setText(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          }
        }}
      />
      <p className={styles.composerHint} data-hidden={!empty || undefined} aria-hidden="true">
        <span>#tag</span>
        <span>@name</span>
        <span>!high</span>
      </p>
      <div className={styles.composerBar}>
        <button
          type="button"
          className={styles.chip}
          aria-label={`Urgency: ${PRIORITY[priority ?? "none"].label}`}
          title={PRIORITY[priority ?? "none"].label}
          onClick={(e) => openMenu(e.currentTarget, "priority", [priority ?? "none"], (id) => setPick((p) => ({ ...p, priority: id as KanbanPriority })))}
        >
          <span key={priority ?? "none"} className={styles.pop}>
            <PriorityGlyph level={priority ?? "none"} />
          </span>
        </button>
        <button
          type="button"
          className={styles.chip}
          data-wide={chosen.length > 0 || undefined}
          aria-label={chosen.length ? `Tags: ${chosen.map((id) => labels.find((l) => l.id === id)?.name).join(", ")}` : "Add tag"}
          onClick={(e) =>
            openMenu(e.currentTarget, "labels", chosen, (id) =>
              setPick((p) => ({ ...p, labels: p.labels.includes(id) ? p.labels.filter((x) => x !== id) : [...p.labels, id] })),
            )
          }
        >
          {chosen.length ? (
            <span key={chosen.join()} className={cn(styles.pop, styles.dots)}>
              {chosen.slice(0, 4).map((id) => {
                const l = labels.find((x) => x.id === id);
                return <i key={id} style={{ background: hueOf(id, l?.hue) }} />;
              })}
            </span>
          ) : (
            <Svg className={styles.glyph}>{Icon.tag}</Svg>
          )}
        </button>
        <button
          type="button"
          className={styles.chip}
          aria-label={person ? `Owner: ${person.name}` : "Set owner"}
          title={person?.name ?? "Set owner"}
          onClick={(e) => openMenu(e.currentTarget, "assignee", [assignee ?? ""], (id) => setPick((p) => ({ ...p, assignee: id || null })))}
        >
          <span key={assignee ?? "none"} className={styles.pop}>
            <Avatar person={person} size={18} />
          </span>
        </button>
        <button type="submit" className={styles.add} data-ready={ready || undefined}>
          Add
          <kbd aria-hidden="true">↵</kbd>
        </button>
      </div>
    </form>
  );
}

/* ── Detail sheet ────────────────────────────────────────────────────────── */

/** Stops along a line, one per stage. The fill travels as the card moves on. */
function StageTrack({ columns, value, onChange }: { columns: KanbanColumn[]; value: string; onChange: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const index = Math.max(0, columns.findIndex((c) => c.id === value));
  const n = columns.length;
  const shown = hover ?? index;
  const select = (i: number) => {
    const next = columns[clamp(i, 0, n - 1)];
    onChange(next.id);
    ref.current?.querySelectorAll<HTMLElement>("[role=radio]")[clamp(i, 0, n - 1)]?.focus();
  };
  return (
    <div className={styles.stage}>
      <div ref={ref} className={styles.track} role="radiogroup" aria-label="Stage" onPointerLeave={() => setHover(null)}>
        <span className={styles.rail} aria-hidden="true">
          <span className={styles.railFill} style={{ transform: `scaleX(${n > 1 ? index / (n - 1) : 1})` }} />
        </span>
        {columns.map((c, i) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={i === index}
            aria-label={c.title}
            tabIndex={i === index ? 0 : -1}
            className={styles.stop}
            data-reached={i <= index || undefined}
            style={{ left: `${n > 1 ? (i / (n - 1)) * 100 : 50}%`, "--d": `${Math.abs(i - index) * 28}ms` } as CSSProperties}
            onPointerEnter={() => setHover(i)}
            onClick={() => onChange(c.id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") select(index + 1);
              else if (e.key === "ArrowLeft" || e.key === "ArrowUp") select(index - 1);
              else return;
              e.preventDefault();
              e.stopPropagation();
            }}
          />
        ))}
      </div>
      <span className={styles.stageName} data-preview={(hover !== null && hover !== index) || undefined} aria-hidden="true">
        <span key={shown} className={styles.swap}>
          {hover !== null && hover !== index ? `Move to ${columns[shown]?.title}` : columns[shown]?.title}
        </span>
      </span>
    </div>
  );
}

function Steps({ steps, onChange }: { steps: KanbanStep[]; onChange: (steps: KanbanStep[]) => void }) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLUListElement>(null);
  const done = steps.filter((s) => s.done).length;
  const complete = steps.length > 0 && done === steps.length;

  const focusStep = (i: number) => {
    const inputs = listRef.current?.querySelectorAll<HTMLInputElement>("input[type=text]");
    inputs?.[clamp(i, 0, inputs.length - 1)]?.focus();
  };

  return (
    <section className={styles.steps} aria-label="Steps">
      <div className={styles.stepsHead}>
        <h4 className={styles.sectionTitle}>Steps</h4>
        {steps.length > 0 && (
          <span className={styles.stepsCount} data-complete={complete || undefined}>
            {complete ? (
              <span key="done" className={styles.swap}>
                All done
              </span>
            ) : (
              <span key="count" className={styles.swap}>
                {done} of {steps.length}
              </span>
            )}
          </span>
        )}
      </div>
      {steps.length > 0 && (
        <span className={styles.progress} aria-hidden="true">
          <span className={styles.progressFill} data-complete={complete || undefined} style={{ transform: `scaleX(${done / steps.length})` }} />
        </span>
      )}
      <ul ref={listRef} className={styles.stepList}>
        {steps.map((step, i) => (
          <li key={step.id} className={styles.step} data-done={step.done || undefined}>
            <button
              type="button"
              role="checkbox"
              aria-checked={step.done}
              aria-label={step.text}
              className={styles.tick}
              onClick={() => onChange(steps.map((s) => (s.id === step.id ? { ...s, done: !s.done } : s)))}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 8.25 6.75 11 12 5.25" pathLength={1} />
              </svg>
            </button>
            <span className={styles.stepText}>
              <input
                type="text"
                defaultValue={step.text}
                aria-label={`Step ${i + 1}`}
                onBlur={(e) => {
                  const text = e.currentTarget.value.trim();
                  if (!text) onChange(steps.filter((s) => s.id !== step.id));
                  else if (text !== step.text) onChange(steps.map((s) => (s.id === step.id ? { ...s, text } : s)));
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") {
                    e.preventDefault();
                    (listRef.current?.parentElement?.querySelector("[data-step-add]") as HTMLInputElement | null)?.focus();
                  } else if (e.key === "Backspace" && e.currentTarget.value === "") {
                    e.preventDefault();
                    onChange(steps.filter((s) => s.id !== step.id));
                    focusStep(i - 1);
                  } else if (e.key === "ArrowUp") focusStep(i - 1);
                  else if (e.key === "ArrowDown") focusStep(i + 1);
                }}
              />
              <span className={styles.strike} aria-hidden="true">
                {step.text}
              </span>
            </span>
            <button type="button" className={styles.stepRemove} aria-label={`Remove ${step.text}`} onClick={() => onChange(steps.filter((s) => s.id !== step.id))}>
              <Svg>{Icon.close}</Svg>
            </button>
          </li>
        ))}
      </ul>
      <label className={styles.stepAdd}>
        <Svg>{Icon.plus}</Svg>
        <input
          type="text"
          data-step-add=""
          value={draft}
          placeholder="Add a step"
          aria-label="Add a step"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter" && draft.trim() && !e.nativeEvent.isComposing) {
              e.preventDefault();
              onChange([...steps, { id: newId("s"), text: draft.trim(), done: false }]);
              setDraft("");
            } else if (e.key === "Escape") {
              e.currentTarget.blur();
            }
          }}
        />
      </label>
    </section>
  );
}

function EditableText({
  value,
  onCommit,
  className,
  placeholder,
  label,
  singleLine,
}: {
  value: string;
  onCommit: (value: string) => void;
  className: string;
  placeholder: string;
  label: string;
  singleLine?: boolean;
}) {
  const [text, setText] = useState(value);
  const latest = useRef({ text, value, onCommit });
  useIsoLayoutEffect(() => {
    latest.current = { text, value, onCommit };
  });
  // Commit when the sheet moves on to another card while this is still being typed in.
  useEffect(
    () => () => {
      const { text: t, value: v, onCommit: commit } = latest.current;
      if (t.trim() !== v && (t.trim() || !singleLine)) commit(t.trim());
    },
    [singleLine],
  );
  return (
    <textarea
      rows={1}
      className={className}
      value={text}
      placeholder={placeholder}
      aria-label={label}
      onChange={(e) => setText(singleLine ? e.target.value.replace(/\n/g, " ") : e.target.value)}
      onBlur={() => {
        const t = text.trim();
        if (singleLine && !t) return setText(value);
        if (t !== value) onCommit(t);
      }}
      onKeyDown={(e) => {
        if (singleLine && e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

type SheetProps = {
  card: KanbanCard;
  columns: KanbanColumn[];
  people: KanbanPerson[];
  labels: KanbanLabel[];
  today: string;
  position: number;
  total: number;
  direction: number;
  closing: boolean;
  openMenu: OpenMenu;
  onChange: (patch: Partial<KanbanCard>) => void;
  onStep: (dir: 1 | -1) => void;
  onClose: () => void;
  onDelete: () => void;
};

function Sheet({ card, columns, people, labels, today, position, total, direction, closing, openMenu, onChange, onStep, onClose, onDelete }: SheetProps) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const dateInput = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const person = people.find((p) => p.id === card.assignee);
  const priority = card.priority ?? "none";
  const chosen = (card.labels ?? []).map((id) => labels.find((l) => l.id === id)).filter(Boolean) as KanbanLabel[];

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (!reducedMotion()) {
      el.animate([{ opacity: 0, transform: "translateX(24px) scale(0.985)" }, { opacity: 1, transform: "none" }], { duration: SHEET_IN_MS, easing: EASE_SMOOTH });
    }
  }, []);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copy = () => {
    const text = card.ref ?? card.title;
    navigator.clipboard?.writeText(text).then(
      () => setCopied(true),
      () => setCopied(true),
    );
  };

  const toggleLabel = (id: string) => {
    const current = card.labels ?? [];
    onChange({ labels: current.includes(id) ? current.filter((x) => x !== id) : [...current, id] });
  };

  const quickDates = today
    ? [
        { label: "Today", value: today },
        { label: "Tomorrow", value: addDays(today, 1) },
        { label: "Next week", value: addDays(today, ((8 - dateOf(today).getDay()) % 7 || 7)) },
      ]
    : [];

  return (
    <aside
      ref={ref}
      className={styles.sheet}
      data-sheet=""
      data-closing={closing || undefined}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(e) => {
        const typing = (e.target as HTMLElement).matches("input, textarea");
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          if (typing) (e.target as HTMLElement).blur();
          onClose();
        } else if (!typing && (e.key === "j" || e.key === "k")) {
          e.preventDefault();
          onStep(e.key === "j" ? 1 : -1);
        } else if (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
          e.preventDefault();
          onStep(e.key === "ArrowDown" ? 1 : -1);
        }
      }}
    >
      <header className={styles.sheetBar}>
        <button type="button" className={styles.refChip} onClick={copy} aria-label={copied ? "Copied" : `Copy ${card.ref ?? "title"}`}>
          <span className={styles.refSwap} data-on={!copied || undefined}>
            <Svg>{Icon.copy}</Svg>
            {card.ref ?? "Task"}
          </span>
          <span className={styles.refSwap} data-on={copied || undefined} aria-hidden="true">
            <Svg>{Icon.check}</Svg>
            Copied
          </span>
        </button>
        <span className={styles.position}>
          {position} / {total}
        </span>
        <span className={styles.sheetNav}>
          <button type="button" className={styles.iconBtn} aria-label="Previous task (K)" title="Previous · K" disabled={total < 2} onClick={() => onStep(-1)}>
            <Svg>{Icon.up}</Svg>
          </button>
          <button type="button" className={styles.iconBtn} aria-label="Next task (J)" title="Next · J" disabled={total < 2} onClick={() => onStep(1)}>
            <Svg>{Icon.down}</Svg>
          </button>
          <button type="button" className={styles.iconBtn} aria-label="Close (Esc)" title="Close · Esc" onClick={onClose}>
            <Svg>{Icon.close}</Svg>
          </button>
        </span>
      </header>

      <div className={styles.sheetScroll}>
        <div key={card.id} className={styles.sheetBody} data-dir={direction > 0 ? "next" : direction < 0 ? "prev" : undefined}>
          <h3 id={titleId} className={styles.srOnlyHeading}>
            {card.title}
          </h3>
          <EditableText key={`t-${card.id}`} value={card.title} onCommit={(title) => onChange({ title })} className={styles.sheetTitle} placeholder="Untitled" label="Title" singleLine />
          <EditableText key={`n-${card.id}`} value={card.notes ?? ""} onCommit={(notes) => onChange({ notes })} className={styles.notes} placeholder="Add notes, links or context…" label="Notes" />

          <dl className={styles.fields}>
            <div className={styles.field}>
              <dt>Stage</dt>
              <dd>
                <StageTrack columns={columns} value={card.column} onChange={(column) => onChange({ column })} />
              </dd>
            </div>
            <div className={styles.field}>
              <dt>Urgency</dt>
              <dd className={styles.inline}>
                <Glide
                  label="Urgency"
                  value={priority}
                  onChange={(v) => onChange({ priority: v ?? "none" })}
                  options={PRIORITY_ORDER.map((p) => ({ value: p, label: <PriorityGlyph level={p} />, title: PRIORITY[p].label }))}
                />
                <span className={styles.fieldNote}>
                  <span key={priority} className={styles.swap}>
                    {PRIORITY[priority].label}
                  </span>
                </span>
              </dd>
            </div>
            <div className={styles.field}>
              <dt>Owner</dt>
              <dd>
                <button
                  type="button"
                  className={styles.value}
                  data-menu="assignee"
                  onClick={(e) => openMenu(e.currentTarget, "assignee", [card.assignee ?? ""], (id) => onChange({ assignee: id || null }))}
                >
                  <span key={card.assignee ?? "none"} className={styles.pop}>
                    <Avatar person={person} size={20} />
                  </span>
                  <span data-muted={!person || undefined}>{person?.name ?? "No one yet"}</span>
                </button>
              </dd>
            </div>
            <div className={styles.field}>
              <dt>Tags</dt>
              <dd className={styles.tagRow}>
                {chosen.map((l) => (
                  <span key={l.id} className={styles.tag} style={{ "--hue": hueOf(l.id, l.hue) } as CSSProperties}>
                    <i />
                    {l.name}
                    <button type="button" aria-label={`Remove ${l.name}`} onClick={() => toggleLabel(l.id)}>
                      <Svg>{Icon.close}</Svg>
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  className={styles.ghostBtn}
                  data-menu="labels"
                  onClick={(e) => openMenu(e.currentTarget, "labels", card.labels ?? [], toggleLabel)}
                >
                  <Svg>{Icon.plus}</Svg>
                  {chosen.length ? "Add" : "Add tag"}
                </button>
              </dd>
            </div>
            <div className={styles.field}>
              <dt>Effort</dt>
              <dd className={styles.inline}>
                <Glide
                  label="Effort"
                  allowEmpty
                  value={card.effort ?? null}
                  onChange={(v) => onChange({ effort: v })}
                  options={EFFORT.map((e) => ({ value: e.value, label: e.label, title: e.hint }))}
                  className={styles.effort}
                />
                <span className={styles.fieldNote}>
                  <span key={card.effort ?? "none"} className={styles.swap}>
                    {EFFORT.find((e) => e.value === card.effort)?.hint ?? "Not sized"}
                  </span>
                </span>
              </dd>
            </div>
            <div className={styles.field}>
              <dt>Due</dt>
              <dd className={styles.dueRow}>
                {card.due ? (
                  <span className={styles.dueValue} data-tone={dueTone(card.due, today)}>
                    <Svg>{Icon.calendar}</Svg>
                    <span key={card.due} className={styles.swap}>
                      {DAYS[dateOf(card.due).getDay()]}, {shortDate(card.due)}
                      {today && <span className={styles.dueRel}> · {relative(card.due, today)}</span>}
                    </span>
                    <button type="button" aria-label="Clear due date" onClick={() => onChange({ due: null })}>
                      <Svg>{Icon.close}</Svg>
                    </button>
                  </span>
                ) : null}
                <span className={styles.quickDates}>
                  {quickDates.map((d) => (
                    <button key={d.label} type="button" className={styles.ghostBtn} aria-pressed={card.due === d.value} onClick={() => onChange({ due: d.value })}>
                      {d.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={styles.ghostBtn}
                    onClick={() => {
                      const el = dateInput.current;
                      if (!el) return;
                      try {
                        el.showPicker();
                      } catch {
                        el.focus();
                      }
                    }}
                  >
                    <Svg>{Icon.calendar}</Svg>
                    Pick
                  </button>
                  <input
                    ref={dateInput}
                    type="date"
                    tabIndex={-1}
                    aria-hidden="true"
                    className={styles.dateInput}
                    value={card.due ?? ""}
                    onChange={(e) => onChange({ due: e.target.value || null })}
                  />
                </span>
              </dd>
            </div>
          </dl>

          <Steps key={`s-${card.id}`} steps={card.steps ?? []} onChange={(steps) => onChange({ steps })} />
        </div>
      </div>

      <footer className={styles.sheetFoot}>
        <button type="button" className={styles.danger} onClick={onDelete}>
          <Svg>{Icon.trash}</Svg>
          Delete
        </button>
        <span className={styles.keys} aria-hidden="true">
          <kbd>J</kbd>
          <kbd>K</kbd> to move through tasks
        </span>
      </footer>
    </aside>
  );
}

function FilterButton({
  label,
  icon,
  field,
  selected,
  openMenu,
  onToggle,
}: {
  label: string;
  icon: ReactNode;
  field: keyof Filters;
  selected: string[];
  openMenu: OpenMenu;
  onToggle: (field: keyof Filters, id: string) => void;
}) {
  const count = selected.length;
  return (
    <button
      type="button"
      className={styles.filter}
      data-on={count > 0 || undefined}
      aria-label={count ? `${label}, ${count} selected` : `Filter by ${label.toLowerCase()}`}
      onClick={(e) => openMenu(e.currentTarget, `filter-${field}` as MenuKind, selected, (id) => onToggle(field, id))}
    >
      <Svg>{icon}</Svg>
      {label}
      {count > 0 && (
        <span key={count} className={cn(styles.badge, styles.pop)}>
          {count}
        </span>
      )}
    </button>
  );
}

/* ── Board ───────────────────────────────────────────────────────────────── */

type Drag = { id: string; group: string; index: number; mode: "pointer" | "keyboard"; height: number; from: { group: string; index: number } };
type Session = {
  id: string;
  pointerId: number;
  el: HTMLElement;
  pointerType: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  lastX: number;
  vx: number;
  rot: number;
  offX: number;
  offY: number;
  started: boolean;
  timer: number;
};
type Undo = { card: KanbanCard; at: number; key: number };
type Filters = { priority: string[]; labels: string[]; assignee: string[] };
type Group = { id: string; title: string; icon: ReactNode };

const GROUP_OPTIONS: { value: KanbanGroupBy; label: string }[] = [
  { value: "stage", label: "Stage" },
  { value: "owner", label: "Owner" },
  { value: "urgency", label: "Urgency" },
];

export function KanbanBoard({
  title = "Board",
  columns,
  people = [],
  labels = [],
  cards: cardsProp,
  defaultCards = [],
  onCardsChange,
  prefix = "TSK",
  defaultGroupBy = "stage",
  className,
  style,
  onKeyDown,
  ...props
}: KanbanBoardProps) {
  const uid = useId();
  const today = useToday();
  const [inner, setInner] = useState(defaultCards);
  const cards = cardsProp ?? inner;
  const [groupBy, setGroupBy] = useState<KanbanGroupBy>(defaultGroupBy);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [ghost, setGhost] = useState<{ card: KanbanCard; width: number } | null>(null);
  const [menu, setMenu] = useState<MenuSpec | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>({ priority: [], labels: [], assignee: [] });
  const [undo, setUndo] = useState<Undo | null>(null);
  const [announce, setAnnounce] = useState("");
  const [sheet, setSheet] = useState<{ id: string; dir: number; closing: boolean } | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const lists = useRef(new Map<string, HTMLUListElement>());
  const cols = useRef(new Map<string, HTMLElement>());
  const session = useRef<Session | null>(null);
  const settling = useRef(false);
  const frame = useRef(0);
  const flip = useRef<Map<string, DOMRect> | null>(null);
  const focusNext = useRef<string | null>(null);
  const menuSpec = useRef<MenuSpec | null>(null);
  const unlisten = useRef<() => void>(() => {});

  const groups: Group[] = useMemo(() => {
    if (groupBy === "owner")
      return [...people.map((p) => ({ id: p.id, title: p.name, icon: <Avatar person={p} size={18} /> })), { id: "", title: "No owner", icon: <Avatar size={18} /> }];
    if (groupBy === "urgency") return PRIORITY_ORDER.map((p) => ({ id: p, title: PRIORITY[p].label, icon: <PriorityGlyph level={p} /> }));
    return columns.map((c, i) => ({ id: c.id, title: c.title, icon: <StageGlyph step={i} steps={columns.length} hue={c.hue} /> }));
  }, [groupBy, columns, people]);

  const q = query.trim().toLowerCase();
  const isVisible = useCallback(
    (c: KanbanCard) => {
      if (filters.priority.length && !filters.priority.includes(c.priority ?? "none")) return false;
      if (filters.assignee.length && !filters.assignee.includes(c.assignee ?? "")) return false;
      if (filters.labels.length && !(c.labels ?? []).some((l) => filters.labels.includes(l))) return false;
      if (!q) return true;
      const person = people.find((p) => p.id === c.assignee)?.name ?? "";
      const names = (c.labels ?? []).map((id) => labels.find((l) => l.id === id)?.name ?? "").join(" ");
      return `${c.title} ${c.ref ?? ""} ${person} ${names} ${c.notes ?? ""}`.toLowerCase().includes(q);
    },
    [filters, q, people, labels],
  );

  const byGroup = useMemo(() => {
    const map = new Map<string, KanbanCard[]>(groups.map((g) => [g.id, []]));
    for (const card of cards) if (isVisible(card)) map.get(groupOf(groupBy, card))?.push(card);
    return map;
  }, [cards, groups, groupBy, isVisible]);

  const ordered = useMemo(() => groups.flatMap((g) => byGroup.get(g.id) ?? []), [groups, byGroup]);

  const commit = useCallback(
    (next: KanbanCard[]) => {
      if (cardsProp === undefined) setInner(next);
      onCardsChange?.(next);
    },
    [cardsProp, onCardsChange],
  );

  // Handlers on window read the latest render through this.
  const live = useRef({ cards, drag, byGroup, isVisible, commit, groups, groupBy });
  useIsoLayoutEffect(() => {
    live.current = { cards, drag, byGroup, isVisible, commit, groups, groupBy };
  });

  const scale = () => {
    const root = rootRef.current;
    return root ? root.getBoundingClientRect().width / root.offsetWidth || 1 : 1;
  };
  const toLocal = (cx: number, cy: number) => {
    const root = rootRef.current!;
    const rect = root.getBoundingClientRect();
    const s = rect.width / root.offsetWidth || 1;
    return { x: (cx - rect.left) / s, y: (cy - rect.top) / s };
  };

  /* FLIP: record where everything is, change state, then slide from there. */
  const snapshot = (alias?: { from: string; to: string }) => {
    const map = new Map<string, DOMRect>();
    rootRef.current?.querySelectorAll<HTMLElement>("[data-flip]").forEach((el) => map.set(el.dataset.flip!, el.getBoundingClientRect()));
    if (alias && map.has(alias.from)) map.set(alias.to, map.get(alias.from)!);
    flip.current = map;
  };

  useIsoLayoutEffect(() => {
    const before = flip.current;
    if (!before) return;
    flip.current = null;
    const root = rootRef.current;
    if (!root || reducedMotion()) return;
    const s = scale();
    const els = Array.from(root.querySelectorAll<HTMLElement>("[data-flip]"));
    for (const el of els) for (const a of el.getAnimations()) if (a.id === "flip") a.cancel();
    const view = scrollerRef.current?.getBoundingClientRect();
    for (const el of els) {
      const prev = before.get(el.dataset.flip!);
      const now = el.getBoundingClientRect();
      let anim: Animation;
      if (!prev) {
        const keys = el.dataset.enter === "fade" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(-6px) scale(0.98)" }, { opacity: 1, transform: "none" }];
        anim = el.animate(keys, { duration: ENTER_MS, easing: EASE_OUT });
      } else {
        const dx = (prev.left - now.left) / s;
        const dy = (prev.top - now.top) / s;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
        // Skip cards that are off screen both before and after; nobody sees them travel.
        if (view && (now.right < view.left || now.left > view.right) && (prev.right < view.left || prev.left > view.right)) continue;
        anim = el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], { duration: MOVE_MS, easing: EASE_SMOOTH });
      }
      anim.id = "flip";
    }
  });

  // Put focus back on a card after it moved or a panel closed.
  useIsoLayoutEffect(() => {
    const id = focusNext.current;
    if (!id) return;
    focusNext.current = null;
    rootRef.current?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: false });
  });

  const updateCard = (id: string, patch: Partial<KanbanCard>) => {
    const current = live.current.cards;
    const before = current.find((c) => c.id === id);
    // Changing the grouped field moves the card to another column; slide it there.
    if (before && Object.keys(patch).some((k) => (k === "column" || k === "assignee" || k === "priority") && patch[k as keyof KanbanCard] !== before[k as keyof KanbanCard])) snapshot();
    commit(current.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  /* ── Menus ── */

  const closeMenu = useCallback((restoreFocus: boolean) => {
    const spec = menuSpec.current;
    if (!spec) return;
    menuSpec.current = null;
    const back = spec.returnTo.isConnected ? spec.returnTo : spec.anchor;
    if (restoreFocus && back.isConnected) back.focus({ preventScroll: true });
    const done = () => setMenu((m) => (m === spec ? null : m));
    const el = menuRef.current?.firstElementChild as HTMLElement | null;
    if (!el || reducedMotion()) return done();
    el.style.pointerEvents = "none";
    el.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.97)" }], { duration: 120, easing: "ease", fill: "forwards" }).onfinish = done;
  }, []);

  const countBy = (fn: (c: KanbanCard) => boolean) => cards.filter(fn).length;

  const openMenu: OpenMenu = (anchor, kind, selected, onPick) => {
    if (menu?.anchor === anchor) return closeMenu(false);
    const root = rootRef.current;
    if (!root) return;
    const s = scale();
    const rootRect = root.getBoundingClientRect();
    const a = anchor.getBoundingClientRect();
    const filter = kind.startsWith("filter-");
    const base = filter ? kind.slice(7) : kind;
    const items: MenuItem[] =
      base === "priority"
        ? PRIORITY_ORDER.map((p) => ({
            id: p,
            label: PRIORITY[p].label,
            hint: filter ? undefined : PRIORITY[p].key,
            count: filter ? countBy((c) => (c.priority ?? "none") === p) : undefined,
            icon: <PriorityGlyph level={p} />,
          }))
        : base === "labels"
          ? labels.map((l) => ({
              id: l.id,
              label: l.name,
              count: filter ? countBy((c) => (c.labels ?? []).includes(l.id)) : undefined,
              icon: <i className={styles.dot} style={{ background: hueOf(l.id, l.hue) }} />,
            }))
          : [
              ...people.map((p) => ({ id: p.id, label: p.name, count: filter ? countBy((c) => c.assignee === p.id) : undefined, icon: <Avatar person={p} size={18} /> })),
              { id: "", label: "No one", count: filter ? countBy((c) => !c.assignee) : undefined, icon: <Avatar size={18} /> },
            ];
    const h = items.length * MENU_ROW + MENU_PAD * 2;
    const left = (a.left - rootRect.left) / s;
    const top = (a.bottom - rootRect.top) / s + 6;
    const above = top + h > root.offsetHeight - 8 && (a.top - rootRect.top) / s - h - 6 > 8;
    const active = document.activeElement as HTMLElement | null;
    const spec: MenuSpec = {
      kind,
      anchor,
      returnTo: active && active !== document.body && root.contains(active) ? active : anchor,
      items,
      selected,
      multi: base === "labels" || filter,
      label: { priority: "Urgency", labels: "Tags", assignee: "Owner" }[base as "priority" | "labels" | "assignee"],
      onPick,
      x: clamp(left, 8, root.offsetWidth - MENU_W - 8),
      y: above ? (a.top - rootRect.top) / s - h - 6 : top,
      above,
    };
    menuSpec.current = spec;
    setMenu(spec);
  };

  /* ── Detail sheet ── */

  const openSheet = (id: string, dir = 0) => {
    setSheet({ id, dir, closing: false });
    reveal(id);
  };

  // Keep a card in view beside the sheet, scrolling only the board, never the page.
  const reveal = (id: string) => {
    requestAnimationFrame(() => {
      const root = rootRef.current;
      const scroller = scrollerRef.current;
      const el = root?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`);
      const panel = root?.querySelector<HTMLElement>("[data-sheet]");
      if (!scroller || !el) return;
      const s = scale();
      const view = scroller.getBoundingClientRect();
      const col = (el.closest("section") ?? el).getBoundingClientRect();
      // Layout position of the sheet, not its animated one: it may still be sliding in.
      const right = panel && panel.offsetWidth < root!.offsetWidth * 0.8 ? root!.getBoundingClientRect().right - (panel.offsetWidth + 8 + 12) * s : view.right;
      const behavior = reducedMotion() ? "auto" : "smooth";
      if (col.right > right) scroller.scrollBy({ left: (col.right - right) / s, behavior });
      else if (col.left < view.left) scroller.scrollBy({ left: (col.left - view.left) / s - 8, behavior });
      const list = el.parentElement;
      if (list) {
        const r = el.getBoundingClientRect();
        const lr = list.getBoundingClientRect();
        if (r.top < lr.top || r.bottom > lr.bottom) list.scrollBy({ top: (r.top - lr.top) / s - 8, behavior });
      }
    });
  };

  const closeSheet = useCallback(() => {
    setSheet((s) => {
      if (!s || s.closing) return s;
      focusNext.current = s.id;
      return { ...s, closing: true };
    });
  }, []);

  useEffect(() => {
    if (!sheet?.closing) return;
    const t = window.setTimeout(() => setSheet((s) => (s?.closing ? null : s)), reducedMotion() ? 0 : SHEET_OUT_MS);
    return () => window.clearTimeout(t);
  }, [sheet]);

  const sheetCard = sheet ? cards.find((c) => c.id === sheet.id) : undefined;
  const sheetIndex = sheetCard ? ordered.findIndex((c) => c.id === sheetCard.id) : -1;

  const stepSheet = (dir: 1 | -1) => {
    if (!ordered.length) return;
    const next = ordered[(Math.max(sheetIndex, 0) + dir + ordered.length) % ordered.length];
    if (next) openSheet(next.id, dir);
  };

  /* ── Pointer drag ── */

  const hitTest = (cx: number, cy: number) => {
    let best: string | null = null;
    let bestDist = Infinity;
    for (const [id, el] of cols.current) {
      const r = el.getBoundingClientRect();
      const d = cx < r.left ? r.left - cx : cx > r.right ? cx - r.right : 0;
      if (d < bestDist) {
        bestDist = d;
        best = id;
      }
    }
    const list = best !== null ? lists.current.get(best) : null;
    if (best === null || !list) return null;
    const s = scale();
    const top = list.getBoundingClientRect().top + list.clientTop * s;
    let index = 0;
    // Layout positions, not animated ones, so a sliding card never makes the slot flicker.
    for (const el of list.querySelectorAll<HTMLElement>(":scope > [data-card]")) {
      const mid = top + (el.offsetTop - list.scrollTop + el.offsetHeight / 2) * s;
      if (cy > mid) index++;
    }
    return { group: best, index };
  };

  const autoScroll = (cx: number, cy: number) => {
    const s = scale();
    const scroller = scrollerRef.current;
    if (scroller) {
      const r = scroller.getBoundingClientRect();
      const edge = EDGE * s;
      if (cx < r.left + edge) scroller.scrollLeft -= Math.ceil(((r.left + edge - cx) / edge) * 14);
      else if (cx > r.right - edge) scroller.scrollLeft += Math.ceil(((cx - (r.right - edge)) / edge) * 14);
    }
    const d = live.current.drag;
    const list = d ? lists.current.get(d.group) : null;
    if (list) {
      const r = list.getBoundingClientRect();
      const edge = 40 * s;
      if (cy < r.top + edge) list.scrollTop -= Math.ceil(((r.top + edge - cy) / edge) * 10);
      else if (cy > r.bottom - edge) list.scrollTop += Math.ceil(((cy - (r.bottom - edge)) / edge) * 10);
    }
  };

  const placeGhost = () => {
    const s = session.current;
    const el = ghostRef.current;
    if (!s || !el) return;
    const { x, y } = toLocal(s.x, s.y);
    el.style.transformOrigin = `${s.offX}px ${s.offY}px`;
    el.style.transform = `translate3d(${x - s.offX}px, ${y - s.offY}px, 0) rotate(${s.rot.toFixed(2)}deg)`;
  };

  const tick = () => {
    const s = session.current;
    if (!s?.started) return;
    // Lean into the direction of travel, like a card held by one corner.
    s.vx = s.vx * 0.7 + (s.x - s.lastX) * 0.3;
    s.lastX = s.x;
    const lean = reducedMotion() ? 0 : clamp(s.vx * 0.8, -6, 6);
    s.rot += (lean - s.rot) * 0.18;
    placeGhost();
    autoScroll(s.x, s.y);
    const hit = hitTest(s.x, s.y);
    const d = live.current.drag;
    if (hit && d && (hit.group !== d.group || hit.index !== d.index)) {
      snapshot();
      setDrag({ ...d, group: hit.group, index: hit.index });
    }
    frame.current = requestAnimationFrame(tick);
  };

  const begin = () => {
    const s = session.current;
    if (!s || s.started) return;
    const { cards: current, byGroup: map, groupBy: by } = live.current;
    const card = current.find((c) => c.id === s.id);
    if (!card) return;
    const k = scale();
    const rect = s.el.getBoundingClientRect();
    s.offX = (s.startX - rect.left) / k;
    s.offY = (s.startY - rect.top) / k;
    s.started = true;
    const group = groupOf(by, card);
    const index = (map.get(group) ?? []).findIndex((c) => c.id === card.id);
    menuSpec.current = null;
    setMenu(null);
    snapshot({ from: card.id, to: `slot:${group}` });
    setDrag({ id: card.id, group, index, mode: "pointer", height: rect.height / k, from: { group, index } });
    setGhost({ card, width: rect.width / k });
    setAnnounce(`Picked up ${card.title}.`);
    frame.current = requestAnimationFrame(tick);
  };

  useIsoLayoutEffect(() => {
    if (!ghost) return;
    placeGhost();
    const innerCard = ghostRef.current?.firstElementChild as HTMLElement | null;
    const id = requestAnimationFrame(() => innerCard?.setAttribute("data-lifted", ""));
    return () => cancelAnimationFrame(id);
  }, [ghost]);

  const complete = () => {
    const d = live.current.drag;
    settling.current = false;
    if (!d) return;
    snapshot({ from: `slot:${d.group}`, to: d.id });
    const { cards: current, isVisible: visible, groupBy: by, groups: gs } = live.current;
    const next = moveCard(current, d.id, by, d.group, d.index, visible);
    if (!sameBoard(next, current)) live.current.commit(next);
    const g = gs.find((x) => x.id === d.group);
    setAnnounce(`Dropped in ${g?.title ?? d.group}, position ${d.index + 1}.`);
    setDrag(null);
    setGhost(null);
  };

  const land = () => {
    const d = live.current.drag;
    const list = d ? lists.current.get(d.group) : null;
    const slot = list?.querySelector<HTMLElement>(":scope > [data-slot]");
    const el = ghostRef.current;
    if (!d || !list || !slot || !el) return complete();
    // Bring the slot into view inside its column before flying to it.
    if (slot.offsetTop < list.scrollTop) list.scrollTop = slot.offsetTop - 8;
    else if (slot.offsetTop + slot.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = slot.offsetTop + slot.offsetHeight - list.clientHeight + 8;
    const s = scale();
    const r = list.getBoundingClientRect();
    const target = toLocal(r.left + (list.clientLeft + slot.offsetLeft - list.scrollLeft) * s, r.top + (list.clientTop + slot.offsetTop - list.scrollTop) * s);
    (el.firstElementChild as HTMLElement | null)?.removeAttribute("data-lifted");
    const anim = el.animate([{ transform: el.style.transform }, { transform: `translate3d(${target.x}px, ${target.y}px, 0) rotate(0deg)` }], {
      duration: reducedMotion() ? 0 : LAND_MS,
      easing: EASE_SMOOTH,
      fill: "forwards",
    });
    anim.onfinish = complete;
  };

  const stopListening = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("touchmove", onTouchMove);
    window.removeEventListener("keydown", onDragKey, true);
    cancelAnimationFrame(frame.current);
  };

  const finish = (cancel: boolean) => {
    const s = session.current;
    stopListening();
    session.current = null;
    if (!s) return;
    window.clearTimeout(s.timer);
    if (!s.started) {
      // A press that never became a drag is a click: open the card.
      if (!cancel) {
        const idx = ordered.findIndex((c) => c.id === s.id);
        openSheet(s.id, sheet && sheetIndex >= 0 && idx >= 0 ? Math.sign(idx - sheetIndex) : 0);
      }
      return;
    }
    settling.current = true;
    // The release would otherwise click whatever sits under the card.
    const swallow = (e: MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener("click", swallow, true);
    window.setTimeout(() => window.removeEventListener("click", swallow, true), 0);
    const d = live.current.drag;
    if (cancel && d) {
      snapshot();
      setDrag({ ...d, group: d.from.group, index: d.from.index });
      requestAnimationFrame(land);
    } else land();
  };

  function onMove(e: PointerEvent) {
    const s = session.current;
    if (!s || e.pointerId !== s.pointerId) return;
    s.x = e.clientX;
    s.y = e.clientY;
    const dist = Math.hypot(s.x - s.startX, s.y - s.startY);
    if (!s.started) {
      if (s.pointerType === "touch") {
        if (dist > 8) finish(true);
      } else if (dist > DRAG_SLOP) begin();
    }
  }
  function onUp(e: PointerEvent) {
    if (e.pointerId === session.current?.pointerId) finish(false);
  }
  function onCancel(e: PointerEvent) {
    if (e.pointerId === session.current?.pointerId) finish(true);
  }
  function onTouchMove(e: TouchEvent) {
    if (session.current?.started) e.preventDefault();
  }
  function onDragKey(e: globalThis.KeyboardEvent) {
    if (e.key === "Escape" && session.current?.started) {
      e.preventDefault();
      e.stopPropagation();
      finish(true);
    }
  }

  useEffect(() => () => unlisten.current(), []);

  const onCardPointerDown = (e: ReactPointerEvent<HTMLElement>, card: KanbanCard) => {
    if (e.button !== 0 || session.current || settling.current || live.current.drag) return;
    if ((e.target as HTMLElement).closest("button, input, textarea, a")) return;
    session.current = {
      id: card.id,
      pointerId: e.pointerId,
      el: e.currentTarget,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      vx: 0,
      rot: 0,
      offX: 0,
      offY: 0,
      started: false,
      timer: e.pointerType === "touch" ? window.setTimeout(begin, TOUCH_HOLD_MS) : 0,
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("keydown", onDragKey, true);
    unlisten.current = stopListening;
  };

  /* ── Keyboard ── */

  const visibleIn = (group: string, without?: string) => (byGroup.get(group) ?? []).filter((c) => c.id !== without);

  const focusCardAt = (group: string, index: number) => {
    const list = lists.current.get(group);
    const items = list ? Array.from(list.querySelectorAll<HTMLElement>(":scope > [data-card]")) : [];
    items[clamp(index, 0, items.length - 1)]?.focus();
  };

  const remove = (card: KanbanCard) => {
    const at = cards.findIndex((c) => c.id === card.id);
    const group = visibleIn(groupOf(groupBy, card));
    const index = group.findIndex((c) => c.id === card.id);
    snapshot();
    commit(cards.filter((c) => c.id !== card.id));
    setUndo({ card, at, key: ++seq });
    setAnnounce(`Deleted ${card.title}. Undo is available.`);
    const neighbour = group[index + 1] ?? group[index - 1];
    focusNext.current = neighbour?.id ?? null;
    if (sheet?.id === card.id) setSheet(null);
  };

  const restore = () => {
    if (!undo) return;
    const next = [...cards];
    next.splice(Math.min(undo.at, next.length), 0, undo.card);
    snapshot();
    commit(next);
    focusNext.current = undo.card.id;
    setUndo(null);
    setAnnounce(`Restored ${undo.card.title}.`);
  };

  const onCardKeyDown = (e: KeyboardEvent<HTMLElement>, card: KanbanCard) => {
    if (e.target !== e.currentTarget) return;
    const d = drag;
    const gIndex = groups.findIndex((g) => g.id === groupOf(groupBy, card));

    if (d && d.mode === "keyboard" && d.id === card.id) {
      const cur = groups.findIndex((g) => g.id === d.group);
      let next: Drag | null = null;
      if (e.key === "ArrowUp") next = { ...d, index: Math.max(0, d.index - 1) };
      else if (e.key === "ArrowDown") next = { ...d, index: Math.min(visibleIn(d.group, d.id).length, d.index + 1) };
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const target = groups[cur + (e.key === "ArrowLeft" ? -1 : 1)];
        if (target) next = { ...d, group: target.id, index: Math.min(d.index, visibleIn(target.id, d.id).length) };
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        snapshot();
        const moved = moveCard(cards, d.id, groupBy, d.group, d.index, isVisible);
        if (!sameBoard(moved, cards)) commit(moved);
        setDrag(null);
        focusNext.current = d.id;
        setAnnounce(`Dropped in ${groups[cur]?.title}, position ${d.index + 1}.`);
        return;
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        snapshot();
        setDrag(null);
        focusNext.current = d.id;
        setAnnounce("Move cancelled.");
        return;
      } else if (e.key === "Tab") {
        e.preventDefault();
        return;
      } else return;
      e.preventDefault();
      if (next && (next.group !== d.group || next.index !== d.index)) {
        snapshot();
        setDrag(next);
        focusNext.current = d.id;
        setAnnounce(`${groups.find((g) => g.id === next.group)?.title}, position ${next.index + 1}.`);
      }
      return;
    }

    const group = groupOf(groupBy, card);
    const list = visibleIn(group);
    const index = list.findIndex((c) => c.id === card.id);
    switch (e.key) {
      case " ": {
        e.preventDefault();
        snapshot();
        setDrag({ id: card.id, group, index, mode: "keyboard", height: 0, from: { group, index } });
        focusNext.current = card.id;
        setAnnounce(`Picked up ${card.title}. Arrow keys move it, Space drops it, Escape cancels.`);
        return;
      }
      case "Enter":
        e.preventDefault();
        openSheet(card.id);
        return;
      case "Delete":
      case "Backspace":
        e.preventDefault();
        remove(card);
        return;
      case "ArrowUp":
      case "ArrowDown":
        e.preventDefault();
        focusCardAt(group, index + (e.key === "ArrowUp" ? -1 : 1));
        return;
      case "ArrowLeft":
      case "ArrowRight": {
        e.preventDefault();
        const step = e.key === "ArrowLeft" ? -1 : 1;
        for (let i = gIndex + step; i >= 0 && i < groups.length; i += step) {
          if (visibleIn(groups[i].id).length) return focusCardAt(groups[i].id, index);
        }
        return;
      }
      case "u":
      case "t":
      case "o": {
        const kind = { u: "priority", t: "labels", o: "assignee" }[e.key];
        e.currentTarget.querySelector<HTMLButtonElement>(`[data-menu="${kind}"]`)?.click();
        e.preventDefault();
      }
    }
  };

  /* ── Adding ── */

  const nextRef = () => {
    let max = 0;
    for (const c of cards) {
      const n = Number(c.ref?.split("-").pop());
      if (Number.isFinite(n)) max = Math.max(max, n);
    }
    return `${prefix}-${max + 1}`;
  };

  const add = (group: string, draft: Draft) => {
    const card: KanbanCard = {
      id: newId(),
      ref: nextRef(),
      title: draft.title,
      column: columns[0]?.id ?? "",
      priority: "none",
      assignee: null,
      labels: draft.labels,
      ...patchFor(groupBy, group),
      ...(draft.priority ? { priority: draft.priority } : {}),
      ...(draft.assignee !== undefined ? { assignee: draft.assignee } : {}),
    };
    const first = cards.findIndex((c) => groupOf(groupBy, c) === group);
    const next = [...cards];
    next.splice(first >= 0 ? first : next.length, 0, card);
    snapshot();
    commit(next);
    setAnnounce(`Added ${card.title}.`);
  };

  const openComposer = (group: string | null) => {
    snapshot();
    setAdding(group);
  };
  const closeComposer = useCallback(() => {
    snapshot();
    setAdding(null);
  }, []);

  useEffect(() => {
    if (!undo) return;
    const t = window.setTimeout(() => setUndo(null), 6000);
    return () => window.clearTimeout(t);
  }, [undo]);

  const changeGroup = (by: KanbanGroupBy) => {
    if (by === groupBy) return;
    snapshot();
    setAdding(null);
    setGroupBy(by);
    scrollerRef.current?.scrollTo({ left: 0 });
  };

  const setFilter = (key: keyof Filters, id: string) => {
    snapshot();
    setFilters((f) => ({ ...f, [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id] }));
  };
  const clearFilters = () => {
    snapshot();
    setFilters({ priority: [], labels: [], assignee: [] });
    setQuery("");
  };

  const filterCount = filters.priority.length + filters.labels.length + filters.assignee.length;
  const filtered = q !== "" || filterCount > 0;
  const shownCount = ordered.length;
  const hintId = `${uid}-hint`;

  return (
    <div
      ref={rootRef}
      className={cn(styles.root, className)}
      data-dragging={drag?.mode === "pointer" || undefined}
      data-sheet-open={(sheet && !sheet.closing) || undefined}
      style={style}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        const typing = (e.target as HTMLElement).matches("input, textarea, [contenteditable]");
        if (typing || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("[data-menu-root]")) return;
        if (e.key === "/") {
          e.preventDefault();
          e.stopPropagation();
          searchRef.current?.focus();
        } else if (e.key === "n" && !(e.target as HTMLElement).closest("[data-sheet]")) {
          e.preventDefault();
          openComposer(groups[0]?.id ?? null);
        }
      }}
      {...props}
    >
      <header className={styles.head}>
        <div className={styles.heading}>
          <h2 className={styles.boardTitle}>{title}</h2>
          <span className={styles.total}>
            {filtered ? `${shownCount} of ${cards.length}` : cards.length} {cards.length === 1 ? "task" : "tasks"}
          </span>
        </div>
        <button type="button" className={styles.newTask} data-composer-toggle="" onClick={() => openComposer(adding === groups[0]?.id ? null : (groups[0]?.id ?? null))}>
          <Svg>{Icon.plus}</Svg>
          New task
          <kbd aria-hidden="true">N</kbd>
        </button>
      </header>

      <div className={styles.toolbar}>
        <div className={styles.filters}>
          <label className={styles.search}>
            <Svg>{Icon.search}</Svg>
            <input
              ref={searchRef}
              value={query}
              placeholder="Find a task"
              aria-label="Find a task"
              onChange={(e) => {
                snapshot();
                setQuery(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  if (query) {
                    snapshot();
                    setQuery("");
                  } else e.currentTarget.blur();
                }
              }}
            />
            {query ? (
              <button
                type="button"
                className={styles.clear}
                aria-label="Clear search"
                onClick={() => {
                  snapshot();
                  setQuery("");
                }}
              >
                <Svg>{Icon.close}</Svg>
              </button>
            ) : (
              <kbd className={styles.slash} aria-hidden="true">
                /
              </kbd>
            )}
          </label>
          <FilterButton label="Urgency" icon={Icon.urgency} field="priority" selected={filters.priority} openMenu={openMenu} onToggle={setFilter} />
          {labels.length > 0 && <FilterButton label="Tags" icon={Icon.tag} field="labels" selected={filters.labels} openMenu={openMenu} onToggle={setFilter} />}
          {people.length > 0 && <FilterButton label="Owner" icon={Icon.person} field="assignee" selected={filters.assignee} openMenu={openMenu} onToggle={setFilter} />}
          <button type="button" className={styles.reset} data-shown={filtered || undefined} tabIndex={filtered ? 0 : -1} aria-hidden={!filtered || undefined} onClick={clearFilters}>
            Reset
          </button>
        </div>
        <div className={styles.groupBy}>
          <span className={styles.groupLabel}>Group</span>
          <Glide label="Group by" value={groupBy} onChange={(v) => v && changeGroup(v)} options={GROUP_OPTIONS} className={styles.groupGlide} />
        </div>
      </div>

      <div
        ref={scrollerRef}
        className={styles.board}
        onPointerDown={(e) => {
          if (sheet && !(e.target as HTMLElement).closest("[data-card-id], button, form, [data-sheet]")) closeSheet();
        }}
      >
        {groups.map((group, gIndex) => {
          const visible = visibleIn(group.id, drag?.id);
          const over = drag?.group === group.id;
          const items: ReactNode[] = visible.map((card) => (
            <li
              key={card.id}
              data-card=""
              data-flip={card.id}
              data-card-id={card.id}
              tabIndex={0}
              className={styles.card}
              aria-roledescription="task"
              aria-describedby={hintId}
              aria-current={sheet?.id === card.id && !sheet.closing ? "true" : undefined}
              onPointerDown={(e) => onCardPointerDown(e, card)}
              onKeyDown={(e) => onCardKeyDown(e, card)}
            >
              <CardFace card={card} people={people} labels={labels} today={today} openMenu={openMenu} onChange={(patch) => updateCard(card.id, patch)} />
            </li>
          ));
          if (drag && over) {
            const card = cards.find((c) => c.id === drag.id);
            items.splice(
              drag.index,
              0,
              drag.mode === "pointer" ? (
                <li key="slot" data-slot="" data-flip={`slot:${group.id}`} data-enter="fade" className={styles.slot} style={{ height: drag.height }} aria-hidden="true" />
              ) : card ? (
                <li
                  key={card.id}
                  data-slot=""
                  data-flip={card.id}
                  data-card-id={card.id}
                  data-lifted=""
                  tabIndex={0}
                  className={styles.card}
                  aria-roledescription="task"
                  aria-describedby={hintId}
                  onKeyDown={(e) => onCardKeyDown(e, card)}
                  onBlur={() => {
                    // Leaving mid-move drops nothing; the card goes home.
                    if (focusNext.current) return;
                    snapshot();
                    setDrag((d) => (d?.mode === "keyboard" ? null : d));
                  }}
                >
                  <CardFace card={card} people={people} labels={labels} today={today} inert />
                </li>
              ) : null,
            );
          }
          const headId = `${uid}-g${gIndex}`;
          return (
            <section
              key={`${groupBy}:${group.id}`}
              ref={(el) => {
                if (el) cols.current.set(group.id, el);
                else cols.current.delete(group.id);
              }}
              className={styles.column}
              data-over={(over && drag?.mode === "pointer") || undefined}
              data-flip={`col:${groupBy}:${group.id}`}
              data-enter="fade"
              aria-labelledby={headId}
            >
              <header className={styles.colHead}>
                <span className={styles.colIcon}>{group.icon}</span>
                <h3 id={headId} className={styles.colTitle}>
                  {group.title}
                </h3>
                <span className={styles.count}>{visible.length + (over ? 1 : 0)}</span>
                <button
                  type="button"
                  className={styles.iconBtn}
                  aria-label={`Add task to ${group.title}`}
                  aria-expanded={adding === group.id}
                  data-composer-toggle=""
                  onClick={() => openComposer(adding === group.id ? null : group.id)}
                >
                  <Svg className={styles.plus}>{Icon.plus}</Svg>
                </button>
              </header>
              {adding === group.id && (
                <QuickAdd group={group.title} people={people} labels={labels} openMenu={openMenu} onAdd={(draft) => add(group.id, draft)} onClose={closeComposer} />
              )}
              <ul
                ref={(el) => {
                  if (el) lists.current.set(group.id, el);
                  else lists.current.delete(group.id);
                }}
                className={styles.list}
              >
                {items}
                {items.length === 0 && adding !== group.id && (
                  <li key="empty" className={styles.empty} data-flip={`empty:${groupBy}:${group.id}`} data-enter="fade">
                    <button type="button" data-composer-toggle="" onClick={() => openComposer(group.id)}>
                      {filtered ? "Nothing matches" : "Add a task"}
                    </button>
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>

      {sheet && sheetCard && (
        <Sheet
          card={sheetCard}
          columns={columns}
          people={people}
          labels={labels}
          today={today}
          position={sheetIndex + 1 || 1}
          total={ordered.length}
          direction={sheet.dir}
          closing={sheet.closing}
          openMenu={openMenu}
          onChange={(patch) => {
            updateCard(sheetCard.id, patch);
            if ("column" in patch || "assignee" in patch || "priority" in patch) reveal(sheetCard.id);
          }}
          onStep={stepSheet}
          onClose={closeSheet}
          onDelete={() => remove(sheetCard)}
        />
      )}

      <div ref={menuRef} className={styles.layer}>
        {menu && <Menu key={`${menu.kind}-${menu.x}-${menu.y}`} spec={menu} onClose={closeMenu} />}
      </div>

      {ghost && (
        <div ref={ghostRef} className={styles.ghost} style={{ width: ghost.width }} aria-hidden="true">
          <div className={styles.ghostCard}>
            <CardFace card={ghost.card} people={people} labels={labels} today={today} inert />
          </div>
        </div>
      )}

      {undo && (
        <div key={undo.key} className={styles.toast} role="status">
          <span className={styles.toastText}>
            Deleted <b>{undo.card.title}</b>
          </span>
          <button type="button" onClick={restore}>
            Undo
          </button>
        </div>
      )}

      <p id={hintId} className={styles.sr}>
        Enter opens the task. Drag to move, or press Space to pick up and arrow keys to move. Delete removes. U, T and O set urgency, tags and owner.
      </p>
      <p className={styles.sr} aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
