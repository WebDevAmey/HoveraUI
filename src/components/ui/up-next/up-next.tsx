"use client";

import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import {
  AnimatePresence,
  MotionConfig,
  Reorder,
  animate,
  motion,
  useDragControls,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./up-next.module.css";

export type Track = {
  id: string;
  title: string;
  artist: string;
  seconds: number;
  /** Tints the player while this one is on. */
  color: string;
  /** An image address, or anything that fills a square. */
  art: ReactNode;
};

export type PlayerView = "mini" | "full" | "queue";

export type UpNextProps = HTMLAttributes<HTMLDivElement> & {
  /** The first one is loaded, the rest are queued. */
  tracks: Track[];
  defaultView?: PlayerView;
  /** The page the player sits on. Call useUpNext inside it to play or queue a song. */
  children?: ReactNode;
  onTrackChange?: (track: Track) => void;
  onPlayingChange?: (playing: boolean) => void;
  /** Called when the place in the song is moved, by the progress bar or by starting it again. */
  onSeek?: (seconds: number) => void;
  onQueueChange?: (queue: Track[]) => void;
};

type Entry = { key: string; track: Track };
type Player = { now: Track; playing: boolean; play: (track: Track) => void; add: (track: Track) => void; toggle: () => void };

const PlayerContext = createContext<Player | null>(null);

/** The player around this component: what is on, and ways to play or queue a song. */
export function useUpNext() {
  const player = useContext(PlayerContext);
  if (!player) throw new Error("useUpNext must be used inside <UpNext>");
  return player;
}

const VIEWS: PlayerView[] = ["mini", "full", "queue"];
const ART = 300;
const MINI = 64;
const PEEK = 60;
const HEAD = 104;
const GAP = 14;
/** How far a finger may wander before a press becomes a drag. */
const SLOP = 6;

/** A pressed button carries no force, so it lands flat. A thrown sheet may bounce a touch. */
const calm = { type: "spring", stiffness: 340, damping: 37 } as const;
const thrown = { type: "spring", stiffness: 300, damping: 29 } as const;
const quick = { type: "spring", stiffness: 520, damping: 42 } as const;

const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** Picks a value between the mini, full and queue poses. */
const pose = (o: number, mini: number, full: number, queue: number) => (o <= 1 ? mini + (full - mini) * clamp(o) : full + (queue - full) * clamp(o - 1));
/** 1 when fully open, gone by the time either neighbour is near. */
const near = (o: number, reach = 2.4) => clamp(1 - Math.abs(o - 1) * reach);

type Box = { w: MotionValue<number>; h: MotionValue<number> };
const artSize = (w: number, h: number) => Math.max(96, Math.min(w - 72, h - 328));
/** On a narrow screen the cover is held back by width, so the spare height goes above and below. */
const artTop = (w: number, h: number) => 48 + Math.max(0, h - 328 - artSize(w, h)) / 2;

function Art({ track }: { track: Track }) {
  // eslint-disable-next-line @next/next/no-img-element
  return typeof track.art === "string" ? <img src={track.art} alt="" draggable={false} /> : track.art;
}

const Glyph = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** One cover in the row of three. The outer two tuck behind the middle one as the player closes. */
function Cover({ entry, slot, open, swipe, breath, box }: { entry: Entry; slot: -1 | 0 | 1; open: MotionValue<number>; swipe: MotionValue<number>; breath: MotionValue<number>; box: Box }) {
  const size = useTransform(() => {
    const o = open.get();
    return pose(o, 44, artSize(box.w.get(), box.h.get()), 52) * (1 - (1 - breath.get()) * near(o, 1));
  });
  const x = useTransform(() => {
    const o = open.get();
    const [w, s] = [box.w.get(), artSize(box.w.get(), box.h.get())];
    const inset = (pose(o, 44, s, 52) - size.get()) / 2;
    return pose(o, 18, (w - s) / 2, 20) + inset + (slot * (s + GAP) + swipe.get()) * near(o, 1);
  });
  const y = useTransform(() => {
    const o = open.get();
    const s = artSize(box.w.get(), box.h.get());
    return pose(o, 10, artTop(box.w.get(), box.h.get()), 38) + (pose(o, 44, s, 52) - size.get()) / 2;
  });
  const scale = useTransform(() => size.get() / ART);
  const borderRadius = useTransform(() => pose(open.get(), 10, 20, 12) / scale.get());
  return (
    <motion.div className={styles.cover} data-slot={slot} style={{ x, y, scale, borderRadius }} aria-hidden="true">
      <Art track={entry.track} />
    </motion.div>
  );
}

/** A line of text that travels between its three places and slides when the song changes. */
function Line({ text, id, dir, className, place }: { text: string; id: string; dir: number; className: string; place: { x: MotionValue<number>; y: MotionValue<number>; scale: MotionValue<number>; width: MotionValue<number> } }) {
  return (
    <motion.div className={cn(styles.line, className)} style={place}>
      <AnimatePresence initial={false} mode="popLayout" custom={dir}>
        <motion.span
          key={id}
          custom={dir}
          variants={{ in: (d: number) => ({ x: d * 24, opacity: 0 }), on: { x: 0, opacity: 1 }, out: (d: number) => ({ x: d * -24, opacity: 0, transition: { duration: 0.12 } }) }}
          initial="in"
          animate="on"
          exit="out"
          transition={quick}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </motion.div>
  );
}

function Row({
  entry,
  at,
  count,
  nudge,
  bounds,
  onPlay,
  onRemove,
  onShift,
}: {
  entry: Entry;
  at: number;
  count: number;
  nudge: boolean;
  bounds: RefObject<HTMLUListElement | null>;
  onPlay: (from: HTMLElement) => void;
  onRemove: () => void;
  onShift: (by: number) => void;
}) {
  const { track } = entry;
  const controls = useDragControls();
  const x = useMotionValue(0);
  const [lifted, setLifted] = useState(false);
  const [armed, setArmed] = useState(false);
  const moved = useRef(false);
  const art = useRef<HTMLSpanElement>(null);
  const shown = useTransform(x, [-56, -12, 0], [1, 0.3, 0]);
  useMotionValueEvent(x, "change", (v) => setArmed(v < -96));

  // The first time the queue opens, its top row shows what is behind it.
  useEffect(() => {
    if (!nudge) return;
    const peek = animate(x, [0, -44, 0], { duration: 0.9, times: [0, 0.4, 1], delay: 0.35, ease: [0.32, 0.72, 0, 1] });
    return () => peek.stop();
  }, [nudge, x]);

  return (
    <Reorder.Item
      value={entry}
      className={styles.item}
      data-key={entry.key}
      data-lifted={lifted || undefined}
      dragListener={false}
      dragControls={controls}
      dragConstraints={bounds}
      dragElastic={0.08}
      onDragStart={() => setLifted(true)}
      onDragEnd={() => setLifted(false)}
      initial={{ opacity: 0, height: 0, scale: 1 }}
      animate={{ opacity: 1, height: 60, scale: 1 }}
      exit={{ opacity: 0, height: 0, transition: { duration: 0.2, ease: [0.23, 1, 0.32, 1] } }}
      whileDrag={{ scale: 1.03 }}
      transition={quick}
    >
      <motion.span className={styles.bin} data-armed={armed || undefined} style={{ opacity: shown }} aria-hidden="true">
        <Glyph d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />
      </motion.span>
      <motion.div
        className={styles.row}
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragMomentum={false}
        dragConstraints={{ left: -400, right: 0 }}
        dragElastic={0.06}
        onPointerDown={() => (moved.current = false)}
        onDragStart={() => (moved.current = true)}
        onDragEnd={(_, info) => {
          if (x.get() < -96 || info.velocity.x < -600) animate(x, -420, { duration: 0.18, ease: [0.23, 1, 0.32, 1] }).then(onRemove);
          else animate(x, 0, { ...thrown, velocity: info.velocity.x });
        }}
      >
        <button
          type="button"
          className={styles.pick}
          aria-label={`Play ${track.title} by ${track.artist}, ${clock(track.seconds)}`}
          onClick={(e) => (!moved.current || e.detail === 0) && onPlay(art.current!)}
          onKeyDown={(e) => {
            if (e.key !== "Delete" && e.key !== "Backspace") return;
            e.preventDefault();
            onRemove();
          }}
        >
          <span ref={art} className={styles.thumb}>
            <Art track={track} />
          </span>
          <span className={styles.names}>
            <b>{track.title}</b>
            <span>{track.artist}</span>
          </span>
        </button>
        <span className={styles.end}>
          <time aria-hidden="true">{clock(track.seconds)}</time>
          <button type="button" aria-label={`Remove ${track.title}`} onClick={onRemove}>
            <Glyph d="M7 7l10 10M17 7 7 17" />
          </button>
        </span>
        <button
          type="button"
          className={styles.grip}
          aria-label={`Move ${track.title}, ${at + 1} of ${count}. Use the up and down arrows`}
          onPointerDown={(e) => {
            e.stopPropagation();
            controls.start(e);
          }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            onShift(e.key === "ArrowUp" ? -1 : 1);
          }}
        >
          <Glyph d="M6 9.500h12M6 14.500h12" />
        </button>
      </motion.div>
    </Reorder.Item>
  );
}

/**
 * A music player in three sizes that are one object. The bar grows into the full player and on
 * into the queue under your finger, and can be caught, reversed or thrown at any point.
 */
export function UpNext({ tracks, defaultView = "mini", children, onTrackChange, onPlayingChange, onSeek, onQueueChange, className, ...props }: UpNextProps) {
  const reduce = useReducedMotion();
  const [{ past, now, queue }, setDeck] = useState(() => {
    const all = tracks.map((track, i): Entry => ({ key: `${track.id}-${i}`, track }));
    return { past: [] as Entry[], now: all[0], queue: all.slice(1) };
  });
  const [view, setView] = useState(() => VIEWS.indexOf(defaultView));
  const [playing, setPlaying] = useState(false);
  const [scrub, setScrub] = useState(false);
  const [dir, setDir] = useState(1);
  const [nudge, setNudge] = useState<"wait" | "go" | "done">("wait");
  const [gone, setGone] = useState<{ entry: Entry; index: number } | null>(null);
  const [flight, setFlight] = useState<{ entry: Entry; x: number; y: number; scale: number } | null>(null);

  const root = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const count = useRef(tracks.length);
  const drag = useRef<{ id: number; x: number; y: number; axis: "" | "x" | "y"; from: number; swipe: number; zoom: number; last: number; at: number; speed: number } | null>(null);
  const moved = useRef(false);
  const inView = useInView(root);

  // 0 is the bar, 1 the full player, 2 the queue. Everything on screen is worked out from it.
  const open = useMotionValue(view);
  const swipe = useMotionValue(0);
  const breath = useMotionValue(0.92);
  const time = useMotionValue(0);
  const w = useMotionValue(360);
  const h = useMotionValue(600);
  const box = { w, h };

  const top = () => artTop(w.get(), h.get()) + artSize(w.get(), h.get());
  const sheetY = useTransform(() => {
    const o = open.get();
    return Math.max(0, 1 - o) * (h.get() - MINI - 8);
  });
  const clip = useTransform(() => {
    const shut = clamp(1 - open.get());
    return `inset(0px ${8 * shut}px ${(h.get() - MINI) * shut}px ${8 * shut}px round ${28 - 8 * shut}px)`;
  });
  const shade = useTransform(() => clamp(open.get()) * 0.4);
  const pageScale = useTransform(() => 1 - clamp(open.get()) * 0.06);
  const onlyMini = useTransform(() => clamp(1 - open.get() * 4));
  const onlyFull = useTransform(() => near(open.get()));
  const chrome = useTransform(() => clamp(open.get() * 3 - 1.6));

  const title = {
    x: useTransform(() => pose(open.get(), 74, 32, 84)),
    y: useTransform(() => pose(open.get(), 12, top() + 20, 42)),
    scale: useTransform(() => pose(open.get(), 0.68, 1, 0.75)),
    width: useTransform(() => pose(open.get(), (w.get() - 190) / 0.68, w.get() - 64, (w.get() - 194) / 0.75)),
  };
  const artist = {
    x: title.x,
    y: useTransform(() => pose(open.get(), 34, top() + 48, 66)),
    scale: useTransform(() => pose(open.get(), 0.84, 1, 0.87)),
    width: useTransform(() => pose(open.get(), (w.get() - 190) / 0.84, w.get() - 64, (w.get() - 194) / 0.87)),
  };
  const keysY = () => top() + 172;
  const play = {
    x: useTransform(() => pose(open.get(), w.get() - 78, w.get() / 2, w.get() - 84)),
    y: useTransform(() => pose(open.get(), 32, keysY(), 64)),
    scale: useTransform(() => pose(open.get(), 0.69, 1, 0.69)),
  };
  const skip = {
    x: useTransform(() => pose(open.get(), w.get() - 34, w.get() / 2 + 84, w.get() - 38)),
    y: play.y,
  };
  const back = { x: useTransform(() => w.get() / 2 - 84), y: play.y, opacity: onlyFull };
  const barY = useTransform(() => top() + 78);
  const panelY = useTransform(() => pose(open.get(), h.get(), h.get() - PEEK, HEAD));
  const peekFade = useTransform(() => clamp(1 - (open.get() - 1) * 3));
  const listFade = useTransform(() => clamp((open.get() - 1) * 3 - 0.6));

  const part = useTransform(() => clamp(time.get() / now.track.seconds));
  const spent = useTransform(() => clock(time.get()));
  const left = useTransform(() => `-${clock(Math.max(0, now.track.seconds - time.get()))}`);
  useMotionValueEvent(spent, "change", (text) => {
    bar.current?.setAttribute("aria-valuenow", String(Math.floor(time.get())));
    bar.current?.setAttribute("aria-valuetext", `${text} of ${clock(now.track.seconds)}`);
  });

  useEffect(() => {
    const el = root.current!;
    const size = new ResizeObserver(() => {
      w.set(el.clientWidth);
      h.set(el.clientHeight);
    });
    size.observe(el);
    return () => {
      size.disconnect();
      clearTimeout(timer.current);
    };
  }, [w, h]);

  useEffect(() => {
    const settle = animate(breath, playing ? 1 : 0.92, reduce ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 20 });
    return () => settle.stop();
  }, [playing, breath, reduce]);

  /* ---------- Moving between sizes ---------- */

  function go(to: number, velocity?: number) {
    setView(to);
    if (to === 2 && nudge === "wait") setNudge(reduce ? "done" : "go");
    else if (to !== 2 && nudge === "go") setNudge("done");
    animate(open, to, reduce ? { duration: 0 } : velocity === undefined ? calm : { ...thrown, velocity });
  }

  /** For buttons that vanish once used: focus moves to the one that undoes them. */
  function step(to: number, keyboard: boolean) {
    flushSync(() => go(to));
    if (keyboard) (to === 0 ? opener : closer).current?.focus({ preventScroll: true });
  }

  const reach = () => [h.get() - MINI - 8, h.get() - PEEK - HEAD];
  const toPx = (o: number) => (o <= 1 ? o * reach()[0] : reach()[0] + (o - 1) * reach()[1]);
  function toOpen(px: number) {
    const [a, b] = reach();
    // Past either end the sheet gives a little, less the further it is pulled.
    if (px < 0) return -Math.sqrt(-px) / a;
    if (px > a + b) return 2;
    return px <= a ? px / a : 1 + (px - a) / b;
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    moved.current = false;
    if (e.button !== 0 || drag.current || (e.target as Element).closest("[data-still]")) return;
    const el = root.current!;
    open.stop();
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      axis: "",
      from: toPx(open.get()),
      swipe: swipe.get(),
      zoom: el.getBoundingClientRect().width / el.offsetWidth || 1,
      last: 0,
      at: e.timeStamp,
      speed: 0,
    };
  }

  const move = useEffectEvent((e: globalThis.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    let [dx, dy] = [(e.clientX - d.x) / d.zoom, (e.clientY - d.y) / d.zoom];
    if (!d.axis) {
      if (Math.hypot(dx, dy) < SLOP) return;
      d.axis = Math.abs(dx) > Math.abs(dy) && view === 1 ? "x" : "y";
      if (d.axis === "x") {
        swipe.stop();
        d.swipe = swipe.get();
      }
      // Take off only the threshold. A fast flick can arrive as a single move, and all of it counts.
      const [offX, offY] = [Math.sign(dx) * SLOP, Math.sign(dy) * SLOP];
      d.x += offX * d.zoom;
      d.y += offY * d.zoom;
      dx -= offX;
      dy -= offY;
      moved.current = true;
      sheet.current!.setPointerCapture(e.pointerId);
    }
    const along = d.axis === "x" ? dx : -dy;
    const gap = Math.max(1, e.timeStamp - d.at);
    d.speed = d.speed * 0.4 + ((along - d.last) / gap) * 1000 * 0.6;
    d.last = along;
    d.at = e.timeStamp;
    if (d.axis === "y") return open.set(toOpen(d.from + along));
    const want = d.swipe + along;
    const wall = want < 0 ? !queue.length : !past.length;
    swipe.set(wall ? Math.sign(want) * Math.sqrt(Math.abs(want)) * 3 : want);
  });

  const up = useEffectEvent((e: globalThis.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    // Holding still before letting go means place it, not throw it.
    const speed = e.timeStamp - d.at > 80 ? 0 : d.speed;
    if (d.axis === "x") {
      const lands = swipe.get() + speed * 0.18;
      const third = artSize(w.get(), h.get()) / 3;
      if (lands < -third && queue.length) next(speed);
      else if (lands > third && past.length) previous(speed);
      else animate(swipe, 0, reduce ? { duration: 0 } : { ...thrown, velocity: speed });
      return;
    }
    if (!d.axis) {
      if (open.get() !== view) animate(open, view, calm);
      return;
    }
    const target = Math.round(toOpen(toPx(open.get()) + speed * 0.2));
    const [a, b] = reach();
    go(clamp(target, Math.max(0, view - 1), Math.min(2, view + 1)), speed / (open.get() < 1 ? a : b));
  });

  // On the window, because a quick pull leaves the small bar before the first move is heard.
  useEffect(() => {
    const off = new AbortController();
    window.addEventListener("pointermove", (e) => move(e), { signal: off.signal });
    window.addEventListener("pointerup", (e) => up(e), { signal: off.signal });
    window.addEventListener("pointercancel", (e) => up(e), { signal: off.signal });
    return () => off.abort();
  }, []);

  /* ---------- Songs ---------- */

  function commit(deck: { past: Entry[]; now: Entry; queue: Entry[] }, way: number, slide = false, speed = 0) {
    const from = swipe.get();
    swipe.stop();
    // The row of covers shifts by one and jumps back by one in the same frame, so only the glide is seen.
    flushSync(() => {
      setDeck(deck);
      setDir(way);
    });
    if (slide && !reduce) {
      swipe.jump(from + way * (artSize(w.get(), h.get()) + GAP));
      animate(swipe, 0, speed ? { ...thrown, velocity: speed } : calm);
    } else swipe.jump(0);
    time.set(0);
    if (deck.now !== now) onTrackChange?.(deck.now.track);
    if (deck.queue !== queue) onQueueChange?.(deck.queue.map((x) => x.track));
  }

  function next(speed = 0) {
    if (queue.length) commit({ past: [...past, now], now: queue[0], queue: queue.slice(1) }, 1, view === 1, speed);
  }

  function previous(speed = 0) {
    if (past.length) commit({ past: past.slice(0, -1), now: past[past.length - 1], queue: [now, ...queue] }, -1, view === 1, speed);
  }

  /** The button starts the song again first, as every player does. */
  function rewind() {
    if (time.get() <= 3 && past.length) return previous();
    animate(time, 0, reduce ? { duration: 0 } : { duration: 0.25, ease: [0.23, 1, 0.32, 1] });
    onSeek?.(0);
  }

  function setOn(on: boolean) {
    setPlaying(on);
    if (on !== playing) onPlayingChange?.(on);
  }

  const setQueue = (rest: Entry[]) => {
    setDeck((deck) => ({ ...deck, queue: rest }));
    onQueueChange?.(rest.map((x) => x.track));
  };

  function focusRow(entry?: Entry) {
    const row = entry && [...(list.current?.children ?? [])].find((el) => (el as HTMLElement).dataset.key === entry.key);
    (row?.querySelector("button") ?? closer.current)?.focus({ preventScroll: !row });
  }

  /** A row about to leave hands its focus to a neighbour, so the keyboard keeps its place. */
  function handOver(entry: Entry) {
    if (!list.current?.contains(document.activeElement)) return;
    const i = queue.indexOf(entry);
    focusRow(queue[i + 1] ?? queue[i - 1]);
  }

  function pick(entry: Entry, from: HTMLElement) {
    handOver(entry);
    if (!reduce) {
      const el = root.current!.getBoundingClientRect();
      const r = from.getBoundingClientRect();
      const zoom = el.width / root.current!.offsetWidth || 1;
      setFlight({ entry, x: (r.left - el.left) / zoom, y: (r.top - el.top) / zoom, scale: r.width / zoom / ART });
    }
    commit({ past: [...past, now], now: entry, queue: queue.filter((x) => x !== entry) }, 1);
    setOn(true);
  }

  function remove(entry: Entry) {
    handOver(entry);
    setGone({ entry, index: queue.indexOf(entry) });
    setQueue(queue.filter((x) => x !== entry));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setGone(null), 5000);
  }

  function restore() {
    if (!gone) return;
    flushSync(() => {
      setQueue([...queue.slice(0, gone.index), gone.entry, ...queue.slice(gone.index)]);
      setGone(null);
    });
    focusRow(gone.entry);
  }

  function shift(i: number, by: number) {
    const j = i + by;
    if (j < 0 || j >= queue.length) return;
    const rest = [...queue];
    [rest[i], rest[j]] = [rest[j], rest[i]];
    setQueue(rest);
  }

  const fresh = (track: Track): Entry => ({ key: `${track.id}-${++count.current}`, track });
  const player: Player = {
    now: now.track,
    playing,
    play: (track) => {
      commit({ past: [...past, now], now: fresh(track), queue }, 1);
      setOn(true);
    },
    add: (track) => setQueue([...queue, fresh(track)]),
    toggle: () => setOn(!playing),
  };

  const tick = useEffectEvent((dt: number) => {
    if (scrub) return;
    const to = time.get() + dt;
    if (to < now.track.seconds) time.set(to);
    else if (queue.length) next();
    else {
      time.set(0);
      onSeek?.(0);
      setOn(false);
    }
  });
  useEffect(() => {
    if (!playing || !inView) return;
    let id = 0;
    let last = performance.now();
    const frame = (t: number) => {
      tick(Math.min((t - last) / 1000, 1));
      last = t;
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [playing, inView]);

  function seek(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    time.stop();
    time.set(clamp((e.clientX - r.left) / r.width) * now.track.seconds);
  }

  function seekKeys(e: KeyboardEvent) {
    const t = time.get();
    const to = { ArrowLeft: t - 5, ArrowRight: t + 5, Home: 0, End: now.track.seconds - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    time.set(clamp(to, 0, now.track.seconds - 1));
    onSeek?.(time.get());
  }

  const covers: { entry: Entry; slot: -1 | 0 | 1 }[] = [{ entry: now, slot: 0 }];
  if (past.length) covers.unshift({ entry: past[past.length - 1], slot: -1 });
  if (queue.length) covers.push({ entry: queue[0], slot: 1 });
  const minutes = Math.round(queue.reduce((s, x) => s + x.track.seconds, 0) / 60);

  return (
    <MotionConfig reducedMotion="user">
      <div ref={root} className={cn(styles.root, className)} data-view={VIEWS[view]} {...props}>
        <motion.div className={styles.page} style={{ scale: pageScale }} inert={view > 0}>
          <PlayerContext value={player}>{children}</PlayerContext>
        </motion.div>
        <motion.div className={styles.shade} style={{ opacity: shade }} aria-hidden="true" />
        <motion.div className={styles.lift} style={{ opacity: onlyMini }} aria-hidden="true" />

        <motion.section
          ref={sheet}
          className={styles.sheet}
          aria-label="Player"
          style={{ y: sheetY, clipPath: clip, "--tint": now.track.color } as unknown as CSSProperties}
          onPointerDown={down}
          onClickCapture={(e) => {
            // The click that ends a drag is not a press. One from the keyboard always is.
            if (moved.current && e.detail > 0 && !(e.target as Element).closest("[data-still]")) e.stopPropagation();
          }}
          onKeyDown={(e) => {
            if (e.key !== "Escape" || !view) return;
            e.stopPropagation();
            step(view - 1, true);
          }}
        >
          <button ref={opener} type="button" className={styles.opener} aria-label={`Open player: ${now.track.title} by ${now.track.artist}`} inert={view !== 0} onClick={(e) => step(1, e.detail === 0)} />
          <motion.button
            ref={closer}
            type="button"
            className={styles.closer}
            style={{ opacity: chrome }}
            inert={view === 0}
            aria-label={view === 2 ? "Close queue" : "Shrink player"}
            onClick={(e) => step(view - 1, e.detail === 0)}
          >
            <Glyph d="M6 9.500l6 5 6-5" />
          </motion.button>

          {covers.map(({ entry, slot }) => (
            <Cover key={entry.key} entry={entry} slot={slot} open={open} swipe={swipe} breath={breath} box={box} />
          ))}

          <Line text={now.track.title} id={now.key} dir={dir} className={styles.title} place={title} />
          <Line text={now.track.artist} id={now.key} dir={dir} className={styles.artist} place={artist} />
          <span className={styles.said} role="status">
            {now.track.title} by {now.track.artist}
          </span>

          <motion.div className={styles.progress} style={{ y: barY, opacity: onlyFull }} inert={view !== 1} data-scrub={scrub || undefined}>
            <div
              ref={bar}
              className={styles.bar}
              data-still=""
              role="slider"
              tabIndex={0}
              aria-label="Position in song"
              aria-valuemin={0}
              aria-valuemax={now.track.seconds}
              aria-valuenow={0}
              onKeyDown={seekKeys}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setScrub(true);
                seek(e);
              }}
              onPointerMove={(e) => scrub && seek(e)}
              onLostPointerCapture={() => {
                setScrub(false);
                onSeek?.(time.get());
              }}
            >
              <span>
                <motion.i style={{ scaleX: part }} />
              </span>
            </div>
            <div className={styles.times} aria-hidden="true">
              <motion.span>{spent}</motion.span>
              <motion.span>{left}</motion.span>
            </div>
          </motion.div>
          <motion.div className={styles.thread} style={{ opacity: onlyMini }} aria-hidden="true">
            <motion.i style={{ scaleX: part }} />
          </motion.div>

          <motion.div className={styles.key} style={back} inert={view !== 1}>
            <button type="button" aria-label="Previous song" onClick={rewind}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19 6.500v11L10 12zM6 6.500v11" />
              </svg>
            </button>
          </motion.div>
          <motion.div className={styles.key} style={play}>
            <button type="button" className={styles.main} aria-label={playing ? "Pause" : "Play"} onClick={() => setOn(!playing)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <motion.path initial={false} animate={{ d: playing ? "M7 5.500L10.500 5.500L10.500 18.500L7 18.500ZM13.500 5.500L17 5.500L17 18.500L13.500 18.500Z" : "M8 5.500L13 8.750L13 15.250L8 18.500ZM13 8.750L18 12L18 12L13 15.250Z" }} transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }} />
              </svg>
            </button>
          </motion.div>
          <motion.div className={styles.key} style={skip}>
            <button type="button" aria-label="Next song" aria-disabled={!queue.length} onClick={() => next()}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 6.500v11l9-5.500zM18 6.500v11" />
              </svg>
            </button>
          </motion.div>

          <motion.div className={styles.panel} style={{ y: panelY }} inert={view === 0}>
            <div className={styles.head}>
              <button type="button" className={styles.opener} aria-label={`Open queue, ${queue.length} ${queue.length === 1 ? "song" : "songs"}`} inert={view !== 1} onClick={(e) => step(2, e.detail === 0)} />
              <b>Up next</b>
              <motion.span className={styles.peek} style={{ opacity: peekFade }}>
                {queue[0]?.track.title ?? "Nothing queued"}
              </motion.span>
              <motion.span className={styles.sum} style={{ opacity: listFade }}>
                {queue.length > 0 && `${queue.length} ${queue.length === 1 ? "song" : "songs"}, ${minutes} min`}
              </motion.span>
            </div>
            <motion.div layoutScroll className={styles.scroll} data-still="" inert={view !== 2}>
              <Reorder.Group ref={list} axis="y" values={queue} onReorder={setQueue} className={styles.list}>
                <AnimatePresence initial={false}>
                  {queue.map((entry, i) => (
                    <Row
                      key={entry.key}
                      entry={entry}
                      at={i}
                      count={queue.length}
                      nudge={nudge === "go" && i === 0}
                      bounds={list}
                      onPlay={(from) => pick(entry, from)}
                      onRemove={() => remove(entry)}
                      onShift={(by) => shift(i, by)}
                    />
                  ))}
                </AnimatePresence>
              </Reorder.Group>
              {!queue.length && (
                <div className={styles.empty}>
                  <p>Nothing else is queued.</p>
                  {past.length > 0 && (
                    <button type="button" onClick={() => {
                        setDeck({ past: [], now, queue: past });
                        onQueueChange?.(past.map((x) => x.track));
                        closer.current?.focus({ preventScroll: true });
                      }}>
                      Queue earlier songs
                    </button>
                  )}
                </div>
              )}
            </motion.div>
            <AnimatePresence>
              {gone && view === 2 && (
                <motion.div className={styles.undo} data-still="" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10, transition: { duration: 0.12 } }} transition={quick}>
                  <span role="status">Removed {gone.entry.track.title}</span>
                  <button type="button" onClick={restore}>
                    Undo
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {flight && (
            <motion.div
              key={flight.entry.key}
              className={styles.flight}
              initial={{ x: flight.x, y: flight.y, scale: flight.scale }}
              animate={{ x: 20, y: 38, scale: 52 / ART }}
              transition={calm}
              onAnimationComplete={() => setFlight(null)}
              aria-hidden="true"
            >
              <Art track={flight.entry.track} />
            </motion.div>
          )}
        </motion.section>
      </div>
    </MotionConfig>
  );
}
