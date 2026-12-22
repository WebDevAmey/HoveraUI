"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./read-along.module.css";

export type ReadAlongPassage = {
  id: string;
  /** Short title of the part. */
  title: string;
  speaker: string;
  /** Colour of this speaker in the waveform. */
  color: string;
  text: string;
  /** Seconds into the recording. */
  start: number;
  end: number;
  /** Start of each word in seconds. Worked out from word length when left out. */
  times?: number[];
};

export type ReadAlongProps = Omit<HTMLAttributes<HTMLDivElement>, "onTimeUpdate"> & {
  /** Parts in order, one shown at a time. */
  passages: ReadAlongPassage[];
  /** The recording. Without it the transcript still plays, silently. */
  src?: string;
  title?: string;
  /** Real loudness from 0 to 1, evenly spaced. Estimated from the words when left out. */
  peaks?: number[];
  rates?: number[];
  onTimeUpdate?: (seconds: number) => void;
};

type Word = { text: string; start: number; end: number; passage: number; index: number };

const ease = [0.23, 1, 0.32, 1] as const;
const BARS = 72;

const syllables = (w: string) => Math.max(1, (w.toLowerCase().match(/[aeiouy]+/g) ?? []).length) + w.length * 0.12;

function timeWords(passages: ReadAlongPassage[]): Word[] {
  const out: Word[] = [];
  passages.forEach((p, n) => {
    const words = p.text.split(/\s+/).filter(Boolean);
    // A breath after punctuation keeps the pace close to speech.
    const weight = words.map((w) => syllables(w) + (/[.?!]$/.test(w) ? 1.8 : /[,;:]$/.test(w) ? 0.9 : 0));
    const sum = weight.reduce((a, b) => a + b, 0);
    let t = p.start;
    words.forEach((text, i) => {
      const start = p.times?.[i] ?? t;
      t += (weight[i] / sum) * (p.end - p.start);
      out.push({ text, start, end: p.times ? (p.times[i + 1] ?? p.end) : t, passage: n, index: out.length });
    });
  });
  return out;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Digits that roll like an odometer, retargeting mid-roll. */
function Roll({ text }: { text: string }) {
  return (
    <span className={styles.roll} aria-hidden="true">
      {[...text].map((c, i) =>
        /\d/.test(c) ? (
          <span key={text.length - i} className={styles.digit}>
            <span style={{ transform: `translateY(${-Number(c) * 10}%)` }}>
              {Array.from({ length: 10 }, (_, n) => (
                <i key={n}>{n}</i>
              ))}
            </span>
          </span>
        ) : (
          <span key={`s${text.length - i}`}>{c}</span>
        ),
      )}
    </span>
  );
}

/**
 * A recording you read. Words fill with ink as they are spoken, and dragging through
 * them scrubs the audio. The waveform below swells under the pointer and carries each
 * speaker's colour, so you can see who is talking and jump there.
 */
export function ReadAlong({
  passages,
  src,
  title = "Recording",
  peaks,
  rates = [1, 1.25, 1.5, 2],
  onTimeUpdate,
  className,
  ...props
}: ReadAlongProps) {
  const reduce = useReducedMotion();
  const words = useMemo(() => timeWords(passages), [passages]);
  const length = passages[passages.length - 1].end;
  const audio = useRef<HTMLAudioElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const wave = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const time = useRef(0);
  const lens = useRef<number | null>(null);
  const [second, setSecond] = useState(0);
  const [word, setWord] = useState(0);
  const [part, setPart] = useState({ n: 0, dir: 1 });
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(0);
  const [grab, setGrab] = useState<"words" | "wave" | null>(null);
  const [missing, setMissing] = useState(false);

  const bars = useMemo(() => {
    return Array.from({ length: BARS }, (_, i) => {
      const t = ((i + 0.5) / BARS) * length;
      const w = words.find((x) => t < x.end) ?? words[words.length - 1];
      const mid = (w.start + w.end) / 2;
      const guess = 0.26 + 0.5 * Math.abs(Math.sin(i * 1.93) * Math.cos(i * 0.71)) + 0.2 * Math.max(0, 1 - Math.abs(t - mid));
      const level = peaks?.length ? peaks[Math.min(peaks.length - 1, Math.floor((i / BARS) * peaks.length))] : guess;
      return { level: Math.min(1, Math.max(0.12, level)), color: passages[w.passage].color, at: t };
    });
  }, [words, passages, length, peaks]);

  /** Draws one moment straight to the page, so playing costs no renders between words. */
  const paint = useCallback(
    (t: number) => {
      const now = t / length;
      const near = lens.current;
      wave.current?.querySelectorAll<HTMLElement>("[data-bar]").forEach((el, i) => {
        const at = (i + 0.5) / BARS;
        const swell = near === null || reduce ? 0 : 0.75 * Math.exp(-(((at - near) / 0.045) ** 2));
        const beat = reduce ? 0 : 0.35 * Math.exp(-(((at - now) / 0.012) ** 2));
        el.style.transform = `scaleY(${Math.min(1, bars[i].level * 0.62 * (1 + swell + beat)).toFixed(3)})`;
        el.toggleAttribute("data-on", at <= now);
      });
      if (head.current) head.current.style.left = `${now * 100}%`;
      page.current?.querySelectorAll<HTMLElement>("[data-word]").forEach((el) => {
        const w = words[Number(el.dataset.word)];
        const fill = Math.min(1, Math.max(0, (t - w.start) / Math.max(0.05, w.end - w.start)));
        const value = `${((1 - fill) * 100).toFixed(1)}%`;
        if (el.style.getPropertyValue("--rest") !== value) el.style.setProperty("--rest", value);
      });
    },
    [bars, words, length, reduce],
  );

  const sync = useCallback(
    (t: number) => {
      time.current = t;
      const found = words.findIndex((w) => t < w.end);
      const i = found === -1 ? words.length - 1 : found;
      const n = words[i].passage;
      setWord(i);
      setSecond(Math.floor(t));
      setPart((p) => (p.n === n ? p : { n, dir: n > p.n ? 1 : -1 }));
      paint(t);
      onTimeUpdate?.(t);
    },
    [words, paint, onTimeUpdate],
  );

  // Paint once on load, and again whenever a new passage puts new words on the page.
  useEffect(() => paint(time.current), [paint, part.n]);

  useEffect(() => {
    if (!playing || grab) return;
    let frame = 0;
    let before = performance.now();
    const step = (at: number) => {
      const el = audio.current;
      const t = el && !missing ? el.currentTime : time.current + ((at - before) / 1000) * rates[rate];
      before = at;
      if (t >= length) {
        sync(length);
        setPlaying(false);
        el?.pause();
        return;
      }
      sync(t);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, grab, rate, rates, length, sync, missing]);

  function seek(t: number) {
    const next = Math.min(length, Math.max(0, t));
    if (audio.current) audio.current.currentTime = next;
    sync(next);
  }

  function toggle() {
    if (!playing && time.current >= length - 0.05) seek(0);
    if (audio.current && !missing) {
      if (playing) audio.current.pause();
      else {
        audio.current.playbackRate = rates[rate];
        audio.current.play().catch(() => setMissing(true));
      }
    }
    setPlaying(!playing);
  }

  function changeRate() {
    const next = (rate + 1) % rates.length;
    setRate(next);
    if (audio.current) audio.current.playbackRate = rates[next];
  }

  /** The word under the pointer and how far across it, or the nearest one on that line. */
  function wordAt(x: number, y: number) {
    let best: { t: number; d: number } | null = null;
    page.current?.querySelectorAll<HTMLElement>("[data-word]").forEach((el) => {
      const box = el.getBoundingClientRect();
      const dy = y < box.top ? box.top - y : y > box.bottom ? y - box.bottom : 0;
      const dx = x < box.left ? box.left - x : x > box.right ? x - box.right : 0;
      const d = dy * 6 + dx;
      if (best && d >= best.d) return;
      const w = words[Number(el.dataset.word)];
      const across = Math.min(1, Math.max(0, (x - box.left) / box.width));
      best = { d, t: w.start + across * (w.end - w.start) * 0.98 };
    });
    return (best as { t: number } | null)?.t ?? null;
  }

  function onWords(e: PointerEvent<HTMLDivElement>, down: boolean) {
    if (down) {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setGrab("words");
    } else if (grab !== "words") return;
    const t = wordAt(e.clientX, e.clientY);
    if (t !== null) seek(t);
  }

  function onWave(e: PointerEvent<HTMLDivElement>, down: boolean) {
    const box = e.currentTarget.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    lens.current = f;
    if (down) {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setGrab("wave");
      seek(f * length);
    } else if (grab === "wave") seek(f * length);
    else paint(time.current);
  }

  function release() {
    setGrab(null);
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") seek(words[Math.min(words.length - 1, word + 1)].start + 0.01);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") seek(words[Math.max(0, word - 1)].start + 0.01);
    else if (e.key === "PageUp") seek(time.current - 5);
    else if (e.key === "PageDown") seek(time.current + 5);
    else if (e.key === "Home") seek(0);
    else if (e.key === "End") seek(length);
    else if (e.key === " " || e.key === "Enter") toggle();
    else return;
    e.preventDefault();
  }

  const shown = passages[part.n];
  const go = (n: number) => seek(passages[n].start + 0.01);

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} data-playing={playing || undefined} {...props}>
        {src && <audio ref={audio} src={src} preload="metadata" onError={() => setMissing(true)} />}

        <div className={styles.head}>
          <div className={styles.titles}>
            <AnimatePresence initial={false} mode="popLayout" custom={part.dir}>
              <motion.div
                key={shown.id}
                custom={part.dir}
                variants={{
                  from: (d: number) => ({ opacity: 0, x: d * 22, filter: "blur(4px)" }),
                  in: { opacity: 1, x: 0, filter: "blur(0px)" },
                  out: (d: number) => ({ opacity: 0, x: d * -22, filter: "blur(4px)", transition: { duration: 0.16, ease } }),
                }}
                initial="from"
                animate="in"
                exit="out"
                transition={{ duration: 0.32, ease }}
              >
                <strong>{shown.title}</strong>
                <span>
                  <i style={{ background: shown.color }} />
                  {shown.speaker}
                </span>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className={styles.steps}>
            <button type="button" onClick={() => go(Math.max(0, part.n - 1))} disabled={part.n === 0} aria-label="Previous part">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M9.8 3.8 5.6 8l4.2 4.2" />
              </svg>
            </button>
            <button type="button" onClick={() => go(part.n + 1)} disabled={part.n === passages.length - 1} aria-label="Next part">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M6.2 3.8 10.4 8l-4.2 4.2" />
              </svg>
            </button>
          </div>
        </div>

        <div
          ref={page}
          className={styles.page}
          data-grab={grab === "words" || undefined}
          onPointerDown={(e) => onWords(e, true)}
          onPointerMove={(e) => onWords(e, false)}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <AnimatePresence initial={false} mode="popLayout" custom={part.dir}>
            <motion.p
              key={shown.id}
              custom={part.dir}
              variants={{
                from: (d: number) => ({ opacity: 0, x: d * 46, filter: "blur(6px)" }),
                in: { opacity: 1, x: 0, filter: "blur(0px)" },
                out: (d: number) => ({ opacity: 0, x: d * -46, filter: "blur(6px)", transition: { duration: 0.18, ease } }),
              }}
              initial="from"
              animate="in"
              exit="out"
              transition={{ duration: 0.36, ease }}
            >
              {words
                .filter((w) => w.passage === part.n)
                .map((w) => (
                  <span key={w.index}>
                    <span className={styles.word} data-word={w.index} data-text={w.text} data-now={w.index === word || undefined}>
                      {w.text}
                    </span>{" "}
                  </span>
                ))}
            </motion.p>
          </AnimatePresence>
        </div>

        <div
          ref={wave}
          className={styles.wave}
          role="slider"
          tabIndex={0}
          aria-label={`${title}, position`}
          aria-valuemin={0}
          aria-valuemax={Math.round(length)}
          aria-valuenow={second}
          aria-valuetext={`${mmss(second)} of ${mmss(length)}, ${shown.speaker}, ${words[word].text}`}
          data-grab={grab === "wave" || undefined}
          onPointerDown={(e) => onWave(e, true)}
          onPointerMove={(e) => onWave(e, false)}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={() => {
            lens.current = null;
            paint(time.current);
          }}
          onKeyDown={onKey}
        >
          {bars.map((b, i) => (
            <span key={i} data-bar className={styles.bar} style={{ "--ra-tone": b.color } as CSSProperties} />
          ))}
          <span ref={head} className={styles.playhead} />
        </div>

        <div className={styles.controls}>
          <span className={styles.time}>
            <Roll text={mmss(second)} />
            <small>/ {mmss(length)}</small>
          </span>
          <button type="button" className={styles.play} onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
            {/* Two halves of a triangle that part into two bars. */}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path className={styles.half} d={playing ? "M7 6L10 6L10 18L7 18Z" : "M8 5.5L13 8.75L13 15.25L8 18.5Z"} />
              <path className={styles.half} d={playing ? "M14 6L17 6L17 18L14 18Z" : "M13 8.75L18 12L18 12L13 15.25Z"} />
            </svg>
          </button>
          <button type="button" className={styles.rate} onClick={changeRate} aria-label={`Speed ${rates[rate]} times`}>
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={rate}
                initial={{ opacity: 0, y: 12, filter: "blur(3px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -12, filter: "blur(3px)", transition: { duration: 0.12 } }}
                transition={{ duration: 0.24, ease }}
              >
                {rates[rate]}×
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
