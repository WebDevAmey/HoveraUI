"use client";

import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./share-dialog.module.css";

export type ShareRole = "edit" | "view";
export type SharePerson = { email: string; name: string; hue: number };
export type ShareAccess = { person: SharePerson; role: ShareRole; state: "owner" | "member" | "invited" | "joined" };

const ROLE: Record<ShareRole, string> = { edit: "Can edit", view: "Can view" };

/** Light and body of each avatar colour. */
const HUES = [
  ["#ffab7a", "#fb3d1c"],
  ["#94bcff", "#2756f5"],
  ["#ffe48f", "#ff9a0d"],
  ["#ffb8d3", "#ee2f78"],
  ["#8df0bd", "#09a164"],
  ["#93e9f2", "#0a8fb5"],
  ["#ffd0a8", "#c65312"],
] as const;

const EMAIL = /[^\s<>,;"']+@[^\s<>,;"']+\.[^\s<>,;"'.]{2,}/;
const domain = (email: string) => email.split("@")[1]?.toLowerCase() ?? "";
const first = (p: SharePerson) => p.name.split(" ")[0];

export function personFromEmail(raw: string, name?: string): SharePerson {
  const email = raw.toLowerCase();
  const guess = email
    .split("@")[0]
    .split(/[._+-]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
  let h = 7;
  for (const c of email) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { email, name: name?.trim() || guess || email, hue: h % HUES.length };
}

/** Resolve one typed entry: an email, `Name <email>`, or the full name of someone we know. */
function resolve(text: string, known: SharePerson[]): SharePerson | null {
  const t = text.trim(),
    hit = t.match(EMAIL)?.[0];
  if (hit) {
    const name = t.slice(0, t.indexOf(hit)).replace(/[<"']/g, "").trim();
    return known.find((p) => p.email === hit.toLowerCase()) ?? personFromEmail(hit, name);
  }
  return known.find((p) => p.name.toLowerCase() === t.toLowerCase()) ?? null;
}

type Piece = { text: string; person: SharePerson | null };
/** Read a pasted list. Separators are commas, semicolons or new lines; bare emails may also be split by spaces. */
export function readPeople(text: string, known: SharePerson[]): Piece[] {
  return text
    .split(/[,;\n\t]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((s) => {
      const w = s.split(/\s+/);
      return w.length > 1 && w.every((x) => EMAIL.test(x)) ? w : [s];
    })
    .map((s) => ({ text: s, person: resolve(s, known) }));
}

export function searchPeople(q: string, known: SharePerson[]) {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return known.filter(
    (p) =>
      p.email.startsWith(s) ||
      p.name
        .toLowerCase()
        .split(" ")
        .some((w) => w.startsWith(s)) ||
      p.name.toLowerCase().startsWith(s),
  );
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Carry a node from where it was to wherever `target` is, frame by frame, with two soft echoes behind it.
 * The target is measured live, so it can still be moving while the panel resizes.
 */
function fly(node: HTMLElement, from: DOMRect, target: () => Element | null, delay: number, done: () => void) {
  const layers = [0, 1, 2].map((i) => {
    const c = node.cloneNode(true) as HTMLElement;
    c.style.cssText = `position:fixed;left:0;top:0;margin:0;width:${from.width}px;height:${from.height}px;transform-origin:0 0;pointer-events:none;z-index:${90 - i};opacity:${[1, 0.3, 0.14][i]};filter:blur(${[0, 2, 5][i]}px);transform:translate(${from.x}px,${from.y}px)`;
    c.ariaHidden = "true";
    document.body.append(c);
    return c;
  });
  const t0 = performance.now() + delay,
    T = 520;
  const step = (now: number) => {
    const to = target()?.getBoundingClientRect();
    if (!to) {
      layers.forEach((l) => l.remove());
      done();
      return;
    }
    layers.forEach((l, i) => {
      const e = ease(Math.max(0, Math.min(1, (now - t0 - i * 24) / T)));
      const k = 1 + (to.width / from.width - 1) * e;
      const x = from.x + (to.x - from.x) * e - Math.sin(e * Math.PI) * 14;
      const y = from.y + (to.y - from.y) * e;
      l.style.transform = `translate(${x}px,${y}px) scale(${k})`;
    });
    if (now < t0 + T) {
      requestAnimationFrame(step);
      return;
    }
    layers.forEach((l) => l.remove());
    done();
  };
  requestAnimationFrame(step);
}

export type ShareDialogHandle = {
  /** Read a list as if it had been pasted into the field. */
  paste: (text: string) => void;
};

export type ShareDialogProps = Omit<HTMLAttributes<HTMLElement>, "title" | "onChange"> & {
  title: string;
  url: string;
  /** Your organisation. Anyone on another email domain is treated as outside it. */
  org: { name: string; domain: string };
  /** People the field can suggest. */
  directory: SharePerson[];
  /** Who has access to begin with. */
  access: ShareAccess[];
  /** Emails of invited people who have since opened the file. */
  opened?: string[];
  defaultLinkOpen?: boolean;
  /** Reject to keep the names in the field and show an error. */
  onInvite?: (people: { email: string; role: ShareRole }[]) => void | Promise<void>;
  /** A new role, or null once a removal can no longer be undone. */
  onAccessChange?: (email: string, role: ShareRole | null) => void;
  onLinkChange?: (open: boolean) => void;
  ref?: Ref<ShareDialogHandle>;
};

const OUT = [0.23, 1, 0.32, 1] as const;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------- small parts ---------- */

function Swap({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span className={styles.swap}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={id}
          className={styles.swapIn}
          initial={{ opacity: 0, transform: "translateY(6px)", filter: "blur(4px)" }}
          animate={{ opacity: 1, transform: "translateY(0px)", filter: "blur(0px)" }}
          exit={{ opacity: 0, transform: "translateY(-6px)", filter: "blur(4px)", transition: { duration: 0.12 } }}
          transition={{ duration: 0.22, ease: OUT }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Animates to the height of whatever is inside it. */
function Auto({ children }: { children: ReactNode }) {
  const still = useReducedMotion();
  const inner = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<number | "auto">("auto");
  useLayoutEffect(() => {
    const el = inner.current!,
      ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <motion.div
      className={styles.auto}
      initial={false}
      animate={{ height: h }}
      transition={still ? { duration: 0 } : { type: "spring", duration: 0.38, bounce: 0 }}
    >
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}

/** Awake once someone has the file, asleep while their invite is unopened. */
function Avatar({ person, asleep = false, size }: { person: SharePerson; asleep?: boolean; size: number }) {
  const g = useId(),
    [light, body] = HUES[person.hue];
  const blink = ((person.email.length * 1.7) % 5) + 2;
  return (
    <svg
      data-face=""
      className={styles.av}
      viewBox="0 0 36 36"
      width={size}
      height={size}
      data-asleep={asleep}
      aria-hidden="true"
      style={{ "--hue": body } as CSSProperties}
    >
      <defs>
        <radialGradient id={g} cx=".32" cy=".2" r=".95">
          <stop offset="0" stopColor={light} />
          <stop offset=".62" stopColor={body} />
          <stop offset="1" stopColor={body} />
        </radialGradient>
      </defs>
      <circle cx="18" cy="18" r="18" fill={`url(#${g})`} />
      <g data-gaze="" className={styles.gaze}>
        <g className={styles.lids} style={{ animationDelay: `${blink}s` }}>
          <rect x="11.6" y="13.2" width="3.4" height="7.6" rx="1.7" />
          <rect x="21" y="13.2" width="3.4" height="7.6" rx="1.7" />
        </g>
      </g>
    </svg>
  );
}

const Check = () => (
  <svg className={styles.ic} viewBox="0 0 16 16" aria-hidden="true">
    <path className={styles.draw} pathLength="1" d="M3.5 8.4 6.6 11.4 12.6 5" />
  </svg>
);

function RolePicker({
  value,
  onPick,
  onRemove,
  label,
}: {
  value: ShareRole;
  onPick: (r: ShareRole) => void;
  onRemove?: () => void;
  label: string;
}) {
  const btn = useRef<HTMLButtonElement>(null),
    menu = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<null | { x: number; y: number; up: boolean }>(null);
  const items: { key: string; text: string; act: () => void }[] = [
    ...(["edit", "view"] as ShareRole[]).map((r) => ({ key: r, text: ROLE[r], act: () => onPick(r) })),
    ...(onRemove ? [{ key: "remove", text: "Remove", act: onRemove }] : []),
  ];
  const show = () => {
    const el = btn.current!,
      r = el.getBoundingClientRect(),
      up = r.bottom + 150 > window.innerHeight;
    const zoom = (el as { currentCSSZoom?: number }).currentCSSZoom ?? 1; // coordinates are read outside any CSS zoom, and set inside it
    setAt({ x: r.right / zoom, y: (up ? r.top - 6 : r.bottom + 6) / zoom, up });
  };
  const close = (refocus = true) => {
    setAt(null);
    if (refocus) btn.current?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    if (!at) return;
    menu.current?.showPopover?.();
    menu.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    const away = (e: Event) => {
      if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close(false);
    };
    const gone = () => close(false);
    document.addEventListener("pointerdown", away);
    window.addEventListener("resize", gone);
    window.addEventListener("scroll", gone, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("resize", gone);
      window.removeEventListener("scroll", gone, true);
    };
  }, [at]);
  const keys = (e: KeyboardEvent) => {
    const all = [...menu.current!.querySelectorAll<HTMLElement>("button")],
      i = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") all[(i + 1) % all.length].focus();
    else if (e.key === "ArrowUp") all[(i - 1 + all.length) % all.length].focus();
    else if (e.key === "Escape" || e.key === "Tab") close();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={styles.role}
        aria-haspopup="menu"
        aria-expanded={!!at}
        aria-label={`${label}: ${ROLE[value]}`}
        onClick={() => (at ? close() : show())}
      >
        <Swap id={value}>{ROLE[value]}</Swap>
        <svg className={cn(styles.ic, styles.chev)} viewBox="0 0 16 16" aria-hidden="true">
          <path d="m5 6.5 3 3 3-3" />
        </svg>
      </button>
      <AnimatePresence>
        {at && (
          <motion.div
            ref={menu}
            popover="manual"
            className={styles.menu}
            role="menu"
            aria-label={label}
            onKeyDown={keys}
            style={{ left: at.x, top: at.y, transformOrigin: at.up ? "100% 100%" : "100% 0%", x: "-100%", y: at.up ? "-100%" : 0 }}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
            transition={{ duration: 0.16, ease: OUT }}
          >
            {items.map((it) => (
              <button
                key={it.key}
                type="button"
                role={it.key === "remove" ? "menuitem" : "menuitemradio"}
                aria-checked={it.key === "remove" ? undefined : it.key === value}
                data-remove={it.key === "remove"}
                onPointerEnter={(e) => e.currentTarget.focus({ preventScroll: true })}
                onClick={() => {
                  close();
                  it.act();
                }}
              >
                {it.text}
                {it.key === value && <Check />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ---------- the dialog ---------- */

export function ShareDialog({
  title,
  url,
  org,
  directory,
  access: initial,
  opened = [],
  defaultLinkOpen = false,
  onInvite,
  onAccessChange,
  onLinkChange,
  ref,
  className,
  onPointerMove,
  ...props
}: ShareDialogProps) {
  const still = useReducedMotion();
  const [access, setAccess] = useState(initial);
  const [chips, setChips] = useState<SharePerson[]>([]);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<ShareRole>("edit");
  const [outside, setOutside] = useState<ShareRole>("view");
  const [armed, setArmed] = useState(false); // backspace selects the last chip before removing it
  const [active, setActive] = useState(0);
  const [reading, setReading] = useState<Piece[] | null>(null);
  const [problem, setProblem] = useState("");
  const [landing, setLanding] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [open, setOpen] = useState(defaultLinkOpen);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);

  const root = useRef<HTMLElement>(null),
    input = useRef<HTMLInputElement>(null),
    list = useRef<HTMLUListElement>(null);
  const timers = useRef(new Map<string, number>());
  /* What handlers read after waiting, when their own render is out of date. */
  const chipsNow = useRef(chips),
    accessNow = useRef(access),
    removedNow = useRef(removed),
    tell = useRef(onAccessChange);
  useLayoutEffect(() => {
    chipsNow.current = chips;
    accessNow.current = access;
    removedNow.current = removed;
    tell.current = onAccessChange;
  });
  const ids = useId();
  // closing the dialog settles any removal still waiting on Undo
  useEffect(() => {
    const t = timers.current;
    return () => {
      t.forEach((id, email) => {
        clearTimeout(id);
        tell.current?.(email, null);
      });
      t.clear();
    };
  }, []);

  const isOut = (p: SharePerson) => domain(p.email) !== org.domain;
  const has = (p: SharePerson) => access.some((a) => a.person.email === p.email && !removed.includes(p.email));
  const outsiders = chips.filter(isOut);

  /** People we have no colour for yet take one nobody here is using. */
  const tint = (people: SharePerson[]) => {
    const used = new Set([
      ...accessNow.current.map((a) => a.person.hue),
      ...chipsNow.current.map((c) => c.hue),
      ...people.filter((p) => directory.includes(p)).map((p) => p.hue),
    ]);
    return people.map((p) => {
      if (directory.includes(p) || accessNow.current.some((a) => a.person.email === p.email)) return p;
      const free = HUES.findIndex((_, i) => !used.has(i)),
        hue = used.has(p.hue) && free >= 0 ? free : p.hue;
      used.add(hue);
      return { ...p, hue };
    });
  };

  /* results take the place of the list while you type */
  const q = query.trim();
  const matches = searchPeople(q, directory).filter((p) => !chips.some((c) => c.email === p.email));
  const typed = resolve(q, directory);
  const results = q
    ? (typed && !matches.some((m) => m.email === typed.email) && !chips.some((c) => c.email === typed.email)
        ? [...matches, typed]
        : matches
      ).slice(0, 4)
    : [];

  const add = (p: SharePerson) => {
    if (has(p)) {
      setProblem(`${first(p)} already has access`);
      setQuery("");
      return;
    }
    setChips((c) => (c.some((x) => x.email === p.email) ? c : [...c, ...tint([p])]));
    setQuery("");
    setActive(0);
    setArmed(false);
    setProblem("");
    input.current?.focus({ preventScroll: true });
  };
  const drop = (p: SharePerson) => {
    setChips((c) => c.filter((x) => x.email !== p.email));
    setArmed(false);
    input.current?.focus({ preventScroll: true });
  };

  /* Show what was understood for a beat, then turn it into people. */
  const paste = async (text: string) => {
    const pieces = readPeople(text, directory);
    if (!pieces.length || reading) return;
    setQuery("");
    setProblem("");
    setReading(pieces);
    await wait(calm() ? 0 : 620);
    setReading(null);
    const found = pieces.flatMap((p) => p.person ?? []),
      missed = pieces.filter((p) => !p.person).map((p) => p.text);
    const fresh = tint(
      found.filter(
        (p, i) =>
          found.findIndex((x) => x.email === p.email) === i &&
          !accessNow.current.some((a) => a.person.email === p.email && !removedNow.current.includes(p.email)),
      ),
    );
    const seen = found.length - fresh.length;
    setChips((c) => [...c, ...fresh.filter((p) => !c.some((x) => x.email === p.email))]);
    if (missed.length) {
      setQuery(missed.join(", "));
      setProblem(`“${missed[0].slice(0, 24)}” needs an email address`);
    } else if (seen) setProblem(seen === 1 ? "Skipped 1 person who was already here" : `Skipped ${seen} people who were already here`);
    input.current?.focus({ preventScroll: true });
  };
  useImperativeHandle(ref, () => ({ paste }));

  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" && results.length) {
      e.preventDefault();
      setActive((active + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length) {
      e.preventDefault();
      setActive((active - 1 + results.length) % results.length);
    } else if (e.key === "Enter" || (e.key === "," && q)) {
      e.preventDefault();
      if (results[active]) add(results[active]);
      else if (q) setProblem(`“${q.slice(0, 24)}” needs an email address`);
      else if (e.key === "Enter" && chips.length) void send();
    } else if (e.key === "Escape" && query) {
      e.preventDefault();
      setQuery("");
      setProblem("");
    } else if (e.key === "Backspace" && !query && chips.length) {
      if (armed) drop(chips[chips.length - 1]);
      else setArmed(true);
    } else if (armed) setArmed(false);
  };

  const send = async () => {
    if (busy || !chipsNow.current.length) return;
    // never send while quietly dropping something still in the field
    if (q && !typed) {
      setProblem(`“${q.slice(0, 24)}” needs an email address`);
      input.current?.focus({ preventScroll: true });
      return;
    }
    const extra = typed && !has(typed) && !chipsNow.current.some((c) => c.email === typed.email) ? tint([typed]) : [];
    const people = [...chipsNow.current, ...extra];
    setBusy(true);
    setProblem("");
    setQuery("");
    const invites = people.map((person) => ({ person, role: isOut(person) ? (role === "view" ? "view" : outside) : role }));
    try {
      await onInvite?.(invites.map((i) => ({ email: i.person.email, role: i.role })));
    } catch {
      setBusy(false);
      setProblem("The invites didn’t send. Try again.");
      return;
    }

    const start = people.map((p) => {
      const el = root.current?.querySelector<HTMLElement>(`[data-chip="${CSS.escape(p.email)}"] [data-face]`);
      return { p, el, rect: el?.getBoundingClientRect() };
    });
    const emails = people.map((p) => p.email),
      moves = !calm();
    timers.current.forEach((id, k) => {
      if (emails.includes(k)) {
        clearTimeout(id);
        timers.current.delete(k);
      }
    });
    setRemoved((r) => r.filter((x) => !emails.includes(x)));
    setAccess((a) => {
      const rest = a.filter((x) => !emails.includes(x.person.email));
      return [
        ...rest.filter((x) => x.state === "owner"),
        ...invites.map((i): ShareAccess => ({ ...i, state: "invited" })),
        ...rest.filter((x) => x.state !== "owner"),
      ];
    });
    if (moves) setLanding(emails);
    setChips([]);
    setArmed(false);
    setBusy(false);
    setOutside("view");
    list.current?.scrollTo({ top: 0 });
    if (moves)
      start.forEach(({ p, el, rect }, i) => {
        const land = () => setLanding((l) => l.filter((x) => x !== p.email));
        if (!el || !rect) {
          land();
          return;
        }
        fly(el, rect, () => root.current?.querySelector(`[data-row="${CSS.escape(p.email)}"] [data-face]`) ?? null, i * 55, land);
      });
  };

  const change = (email: string, r: ShareRole) => {
    setAccess((a) => a.map((x) => (x.person.email === email ? { ...x, role: r } : x)));
    onAccessChange?.(email, r);
  };
  const remove = (email: string) => {
    setRemoved((r) => [...r, email]);
    timers.current.set(
      email,
      window.setTimeout(() => {
        timers.current.delete(email);
        setAccess((a) => a.filter((x) => x.person.email !== email));
        setRemoved((r) => r.filter((x) => x !== email));
        tell.current?.(email, null);
      }, 4000),
    );
  };
  const undo = (email: string) => {
    clearTimeout(timers.current.get(email));
    timers.current.delete(email);
    setRemoved((r) => r.filter((x) => x !== email));
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setProblem(`Copying is blocked here. The link is ${url}`);
    }
  };

  /* Eyes follow the pointer, or the text while you type. */
  const look = (x: number, y: number) => {
    if (calm()) return;
    root.current?.querySelectorAll<SVGElement>("[data-face]").forEach((el) => {
      const r = el.getBoundingClientRect(),
        dx = x - r.x - r.width / 2,
        dy = y - r.y - r.height / 2,
        d = Math.hypot(dx, dy) || 1,
        k = Math.min(1, d / 90) * 3.6;
      el.querySelector<SVGElement>("[data-gaze]")!.style.transform = `translate(${(dx / d) * k}px,${(dy / d) * k}px)`;
    });
  };
  const frame = useRef(0);
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => look(clientX, clientY));
  };
  useEffect(() => {
    if (!query) return;
    const r = input.current!.getBoundingClientRect();
    look(r.x + Math.min(r.width, query.length * 7.5), r.y + r.height / 2);
  }, [query]);

  const live = access.filter((a) => !removed.includes(a.person.email) && !landing.includes(a.person.email));
  const awake = (a: ShareAccess) => a.state !== "invited" || opened.includes(a.person.email);
  const stack = live.slice(0, 5);
  const n = chips.length;
  const action = copied ? "Copied" : busy ? "Sending" : n ? `Send ${n} ${n === 1 ? "invite" : "invites"}` : "Copy link";

  return (
    <section
      aria-label={`Share ${title}`}
      {...props}
      ref={root}
      className={cn(styles.root, className)}
      onPointerMove={(e) => {
        onPointerMove?.(e);
        onMove(e);
      }}
    >
      <header className={styles.top}>
        <h2>{title}</h2>
        <div
          className={styles.stack}
          data-dim={!!focus}
          aria-label={`${live.length} ${live.length === 1 ? "person has" : "people have"} access`}
          role="img"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {stack.map((a) => (
              <motion.span
                key={a.person.email}
                layout={still ? false : "position"}
                data-on={focus === a.person.email}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.14 } }}
                transition={{ type: "spring", duration: 0.42, bounce: 0.28 }}
              >
                <i>
                  <Avatar person={a.person} asleep={!awake(a)} size={26} />
                </i>
              </motion.span>
            ))}
            {live.length > 5 && (
              <motion.span
                key="more"
                layout="position"
                className={styles.more}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <Swap id={`${live.length}`}>+{live.length - 5}</Swap>
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </header>

      <div
        className={styles.field}
        data-reading={!!reading}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget || (e.target as Element).classList.contains(styles.chips)) {
            e.preventDefault();
            input.current?.focus();
          }
        }}
      >
        <Auto>
          {reading ? (
            <p className={styles.reading} aria-hidden="true">
              {reading.map((p, i) => (
                <span key={i}>
                  <mark data-kind={!p.person ? "none" : isOut(p.person) ? "out" : "in"} style={{ animationDelay: `${60 + i * 55}ms` }}>
                    {p.text}
                  </mark>
                  {i < reading.length - 1 && ", "}
                </span>
              ))}
            </p>
          ) : (
            <div className={styles.chips}>
              <AnimatePresence initial={false} mode="popLayout">
                {chips.map((p, i) => (
                  <motion.span
                    key={p.email}
                    layout={still ? false : "position"}
                    className={styles.chip}
                    data-chip={p.email}
                    data-out={isOut(p)}
                    data-armed={armed && i === n - 1}
                    title={p.email}
                    initial={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }}
                    transition={{ type: "spring", duration: 0.34, bounce: 0.18, delay: Math.min(i, 5) * 0.03 }}
                  >
                    <Avatar person={p} size={22} />
                    {first(p)}
                    <button type="button" aria-label={`Take ${p.name} off the list`} onClick={() => drop(p)}>
                      <svg className={styles.ic} viewBox="0 0 16 16" aria-hidden="true">
                        <path d="m5 5 6 6M11 5l-6 6" />
                      </svg>
                    </button>
                  </motion.span>
                ))}
              </AnimatePresence>
              <label className={styles.sr} htmlFor={`${ids}q`}>
                Add people by name or email
              </label>
              <input
                ref={input}
                id={`${ids}q`}
                value={query}
                placeholder={n ? "Add more" : "Add by name or email"}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={busy}
                role="combobox"
                aria-expanded={!!results.length}
                aria-controls={`${ids}r`}
                aria-activedescendant={results[active] ? `${ids}r${active}` : undefined}
                aria-describedby={`${ids}p`}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                  setProblem("");
                  setArmed(false);
                }}
                onKeyDown={keys}
                onPaste={(e) => {
                  const t = e.clipboardData.getData("text");
                  if (/[,;\n\t]|@/.test(t)) {
                    e.preventDefault();
                    void paste(t);
                  }
                }}
                onBlur={() => setArmed(false)}
              />
            </div>
          )}
        </Auto>
        {!reading && <RolePicker value={role} onPick={setRole} label="Access for new people" />}
      </div>

      <Auto>
        <p className={styles.problem} id={`${ids}p`} role="status" hidden={!problem}>
          {problem}
        </p>
        {outsiders.length > 0 && role === "edit" && (
          <div className={styles.out}>
            <span>
              {outsiders.length === 1 ? first(outsiders[0]) : `${outsiders.length} people`} {outsiders.length === 1 ? "is" : "are"} outside{" "}
              {org.name}
            </span>
            <div className={styles.seg} role="radiogroup" aria-label={`Access for people outside ${org.name}`} data-at={outside}>
              {(["view", "edit"] as ShareRole[]).map((r) => (
                <label key={r}>
                  <input type="radio" name={`${ids}o`} checked={outside === r} onChange={() => setOutside(r)} />
                  {ROLE[r]}
                </label>
              ))}
            </div>
          </div>
        )}
      </Auto>

      <Auto>
        {q && !reading && (results.length || !problem) ? (
          <ul className={styles.results} role="listbox" id={`${ids}r`} aria-label="Matches">
            {results.map((p, i) => (
              <li
                key={p.email}
                role="option"
                id={`${ids}r${i}`}
                aria-selected={i === active}
                aria-disabled={has(p)}
                onPointerMove={(e) => {
                  if (e.movementX || e.movementY) setActive(i); /* not when the list merely appears under a resting cursor */
                }}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => add(p)}
              >
                <Avatar person={p} size={32} />
                <span className={styles.who}>
                  <b>{p.name}</b>
                  <small>{p.email}</small>
                </span>
                <span className={styles.tag}>{has(p) ? "Has access" : isOut(p) ? `Outside ${org.name}` : ""}</span>
              </li>
            ))}
            {!results.length && <li className={styles.none}>No one called “{q.slice(0, 24)}”. Type a full email to invite them.</li>}
          </ul>
        ) : (
          <motion.ul layoutScroll className={styles.list} ref={list} onPointerLeave={() => setFocus(null)}>
            <AnimatePresence initial={false} mode="popLayout">
              {access.map((a) => {
                const { email, name } = a.person,
                  off = removed.includes(email),
                  wake = awake(a),
                  air = landing.includes(email);
                return (
                  <motion.li
                    key={email}
                    layout={still ? false : "position"}
                    exit={{ opacity: 0, transition: { duration: 0.14 } }}
                    transition={still ? { duration: 0 } : { type: "spring", duration: 0.38, bounce: 0 }}
                    onPointerEnter={(e) => e.pointerType === "mouse" && setFocus(off ? null : email)}
                    onFocus={() => setFocus(email)}
                    onBlur={() => setFocus(null)}
                  >
                    <div className={styles.row} data-row={email} data-off={off} data-air={air}>
                      <span className={styles.face}>
                        <Avatar person={a.person} asleep={!wake || off} size={32} />
                      </span>
                      <span className={styles.who}>
                        <b>{name}</b>
                        <small>
                          <Swap id={off ? "off" : a.state === "invited" ? (wake ? "joined" : "invited") : "mail"}>
                            {off ? "Access removed" : a.state === "invited" ? (wake ? "Opened just now" : "Invite sent") : email}
                          </Swap>
                        </small>
                      </span>
                      {a.state === "owner" ? (
                        <span className={styles.tag}>Owner</span>
                      ) : off ? (
                        <button type="button" className={styles.undo} onClick={() => undo(email)}>
                          Undo
                        </button>
                      ) : (
                        <RolePicker
                          value={a.role}
                          onPick={(r) => change(email, r)}
                          onRemove={() => remove(email)}
                          label={`Access for ${name}`}
                        />
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </Auto>

      <footer className={styles.foot}>
        <label className={styles.link}>
          <svg className={styles.lock} viewBox="0 0 20 20" data-open={open} aria-hidden="true">
            <path className={styles.shackle} d="M6.8 8.8V6.6a3.2 3.2 0 0 1 6.4 0v6" />
            <rect x="4.4" y="9" width="11.2" height="7.6" rx="2.4" />
          </svg>
          <span>
            <Swap id={String(open)}>{open ? "Anyone with the link can view" : "Only invited people can open it"}</Swap>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={open}
            onChange={(e) => {
              setOpen(e.target.checked);
              onLinkChange?.(e.target.checked);
            }}
            aria-label="Let anyone with the link view"
          />
          <i />
        </label>
        <button type="button" className={styles.main} disabled={busy} data-busy={busy} onClick={() => (n ? void send() : void copy())}>
          <Swap id={action}>
            {copied && <Check />}
            {action}
          </Swap>
        </button>
      </footer>
    </section>
  );
}
