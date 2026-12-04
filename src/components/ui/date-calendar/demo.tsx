"use client";

import { useState, type FormEvent } from "react";
import { DateCalendar, type DateRange } from "./date-calendar";
import styles from "./demo.module.css";

type Mode = "single" | "range";
type Reminder = { id: string; from: Date; to: Date | null; text: string };

const short = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const long = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const DAY = 86_400_000;

function label(from: Date, to: Date | null) {
  if (!to || to.getTime() === from.getTime()) return long.format(from);
  if (from.getMonth() === to.getMonth()) return `${short.format(from)} – ${to.getDate()}`;
  return `${short.format(from)} – ${short.format(to)}`;
}

export default function Demo() {
  const [mode, setMode] = useState<Mode>("single");
  const [date, setDate] = useState<Date | null>(null);
  const [range, setRange] = useState<DateRange>({ from: null, to: null });
  const [text, setText] = useState("");
  const [reminders, setReminders] = useState<Reminder[]>([]);

  const from = mode === "single" ? date : range.from;
  const to = mode === "single" ? null : range.to;
  const ready = mode === "single" ? !!date : !!(range.from && range.to);
  const days = from && to ? Math.round((to.getTime() - from.getTime()) / DAY) + 1 : 1;

  const placeholder = ready
    ? `Note for ${label(from!, to)}${days > 1 ? ` · ${days} days` : ""}`
    : mode === "single"
      ? "Pick a day to add a note"
      : range.from
        ? "Now pick an end day"
        : "Pick a start day";

  const isMarked = (d: Date) => reminders.some((r) => d >= r.from && d <= (r.to ?? r.from));

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!ready || !text.trim()) return;
    const next = { id: crypto.randomUUID(), from: from!, to, text: text.trim() };
    setReminders((list) => [...list, next].sort((a, b) => a.from.getTime() - b.from.getTime()));
    setText("");
  };

  return (
    <div className={styles.root}>
      <div className={styles.toggle} role="radiogroup" aria-label="Selection mode" data-mode={mode}>
        <span className={styles.thumb} aria-hidden="true" />
        {(["single", "range"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            className={styles.option}
            onClick={() => setMode(m)}
          >
            {m === "single" ? "Single day" : "Date range"}
          </button>
        ))}
      </div>

      {mode === "single" ? (
        <DateCalendar aria-label="Reminder date" value={date} onChange={setDate} isDateMarked={isMarked} />
      ) : (
        <DateCalendar aria-label="Reminder dates" mode="range" value={range} onChange={setRange} isDateMarked={isMarked} />
      )}

      <form className={styles.form} onSubmit={add}>
        <input
          className={styles.input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          disabled={!ready}
          maxLength={80}
        />
        <button type="submit" className={styles.add} disabled={!ready || !text.trim()}>
          Add
        </button>
      </form>

      <ul className={styles.list} aria-label="Reminders">
        {reminders.length === 0 && <li className={styles.empty}>No reminders yet</li>}
        {reminders.map((r) => (
          <li key={r.id} className={styles.item}>
            <span className={styles.when}>{label(r.from, r.to)}</span>
            <span className={styles.text}>{r.text}</span>
            <button
              type="button"
              className={styles.remove}
              aria-label={`Remove ${r.text}`}
              onClick={() => setReminders((list) => list.filter((x) => x.id !== r.id))}
            >
              <svg viewBox="0 0 12 12" aria-hidden="true">
                <path d="m3 3 6 6M9 3 3 9" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
