import { useEffect, useState } from "react";
import {
  ArrowRightIcon,
  BellIcon,
  CarProfileIcon,
  CheckIcon,
  CopyIcon,
  DownloadSimpleIcon,
  EyeIcon,
  LinkIcon,
  ListChecksIcon,
  MapPinIcon,
  PlusIcon,
  RepeatIcon,
  TrashIcon,
  UsersIcon,
  XIcon,
} from "./icons";
import { findGap, takesTime } from "../lib/gaps";
import { saveIcs } from "../lib/ics";
import { from } from "../lib/layout";
import { PEOPLE } from "../lib/seed";
import { occurrences, type Scope } from "../lib/series";
import { addDays, dayLabel, diffDays, fmt, fmtDur, fmtRange, startOfWeek, WD, weekday } from "../lib/time";
import { CATS, catName, type Draft, type Repeat } from "../lib/types";
import { cells, shiftFor, verdict } from "../lib/zones";
import { duplicate, go, remove, save, ui, useByDate, useNow, useSettings, useStore, useUI } from "../store";
import { HoldButton, Modal, Seg } from "./bits";
import { DayStrip } from "./day-strip";
import { DateField, Field, Pick, TimeField } from "./fields";

const LENGTHS = [15, 30, 45, 60, 90, 120];
export const REMIND = [
  { id: -1, name: "No reminder" },
  { id: 0, name: "When it starts" },
  { id: 5, name: "5 min before" },
  { id: 10, name: "10 min before" },
  { id: 30, name: "30 min before" },
  { id: 60, name: "1 hour before" },
  { id: 1440, name: "1 day before" },
];
const TRAVEL = [0, 15, 30, 45, 60].map((m) => ({ id: m, name: m ? `${fmtDur(m)} travel` : "No travel" }));
const RULES = ["none", "day", "weekday", "week", "week2", "month"] as const;
type Rule = (typeof RULES)[number];
const RULE_NAME: Record<Rule, string> = {
  none: "No repeat",
  day: "Every day",
  weekday: "Every weekday",
  week: "Every week",
  week2: "Every 2 weeks",
  month: "Every month",
};
const ruleOf = (r?: Repeat): Rule =>
  !r ? "none" : r.every !== "week" ? r.every : r.n === 2 ? "week2" : [...(r.days ?? [])].sort().join() === "1,2,3,4,5" ? "weekday" : "week";
const makeRule = (r: Rule, wd: number, months: number): Repeat | undefined =>
  r === "none"
    ? undefined
    : r === "day" || r === "month"
      ? { every: r, n: 1, months }
      : { every: "week", n: r === "week2" ? 2 : 1, days: r === "weekday" ? [1, 2, 3, 4, 5] : [wd], months };
const isLink = (s = "") => /^(https?:\/\/|www\.)\S+$/i.test(s.trim());

function Form({ id, first, onClose }: { id: string | null; first: Draft; onClose: () => void }) {
  const [d, setD] = useState(first),
    [scope, setScope] = useState<Scope>("one"),
    [step, setStep] = useState(""),
    [more, setMore] = useState({ people: !!first.people?.length, steps: !!first.steps?.length });
  const { h24, len } = useSettings(),
    { today } = useNow(),
    by = useByDate(),
    all = useStore((s) => s.events);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const series = !!id && !!first.series,
    ruleChanged = JSON.stringify(d.repeat) !== JSON.stringify(first.repeat);

  // A new event shows on the grid behind while you set it up.
  useEffect(() => {
    if (!id) ui({ ghost: d.allDay ? null : { ...d, id: "ghost" } });
  }, [id, d]);
  useEffect(() => () => ui({ ghost: null }), []);

  const dur = d.end - d.start,
    others = (by.get(d.date) ?? []).filter((e) => e.id !== id),
    clash = d.allDay || d.free ? [] : others.filter((e) => takesTime(e) && from(e) < d.end && e.end > from({ ...d, id: "" }));
  const gap = clash.length
    ? findGap(
        all.filter((e) => e.id !== id),
        dur + (d.travel ?? 0),
        d.date,
        from({ ...d, id: "" }),
        { weekends: true, close: Math.max(1200, d.end) },
      )
    : null;
  const setDate = (date: string) => {
    // A weekly rule on one day follows the date, unless it belongs to a series already.
    const r = d.repeat,
      follow = !series && r?.days?.length === 1;
    set({
      date,
      until: d.until && addDays(date, diffDays(d.date, d.until)),
      repeat: follow ? { ...r, days: [weekday(date)] } : r,
    });
  };
  const setRule = (r: Rule, months = d.repeat?.months ?? (r === "day" || r === "weekday" ? 1 : 3)) => {
    set({ repeat: makeRule(r, weekday(d.date), months) });
    if (series) setScope("later");
  };
  const addStep = () => {
    if (step.trim()) set({ steps: [...(d.steps ?? []), { text: step.trim() }] });
    setStep("");
  };
  const submit = () => {
    const steps = step.trim() ? [...(d.steps ?? []), { text: step.trim() }] : d.steps;
    const clean: Draft = {
      ...d,
      title: d.title.trim() || "New event",
      place: d.place?.trim() || undefined,
      note: d.note?.trim() || undefined,
      people: d.people?.length ? d.people : undefined,
      steps: steps?.length ? steps : undefined,
      until: d.allDay && d.until && d.until > d.date ? d.until : undefined,
      ...(d.allDay ? { start: 0, end: 1440, travel: undefined } : null),
    };
    const n = d.repeat ? occurrences(d.date, d.repeat).length : 1;
    const when = clean.allDay ? dayLabel(d.date, today) : `${dayLabel(d.date, today)}, ${fmtRange(d.start, d.end, h24)}`;
    save(
      id,
      clean,
      ruleChanged && series ? "later" : scope,
      id ? "Event saved" : n > 1 ? `Added ${n} events, starting ${when}` : `Added ${when}`,
    );
    onClose();
    go(d.date);
  };
  const spare = (d.steps?.length ?? 0) > 0 || more.steps,
    status = d.tentative ? "tentative" : d.free ? "free" : "busy";
  const wk = Array.from({ length: 7 }, (_, i) => weekday(addDays(startOfWeek(d.date, 1), i)));
  return (
    <form
      className="ed-f"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          submit();
        }
      }}
    >
      <header>
        <div>
          <h2>{id ? "Edit event" : "New event"}</h2>
          <p>{series ? "This one is part of a series." : `${catName(d.cat)} calendar`}</p>
        </div>
        <button type="button" className="icon" aria-label="Close" onClick={onClose}>
          <XIcon weight="bold" />
        </button>
      </header>
      <div className="ed-b">
        <Field label="Title">
          <input
            data-first
            className="field big"
            aria-label="Title"
            placeholder="What is it?"
            value={d.title}
            onChange={(e) => set({ title: e.target.value })}
          />
        </Field>
        <div className="ed-row">
          <label className="ed-sw">
            <input
              type="checkbox"
              className="switch"
              checked={!!d.allDay}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? { allDay: true }
                    : { allDay: undefined, until: undefined, ...(dur >= 1440 ? { start: 540, end: 540 + len } : null) },
                )
              }
            />
            All day
          </label>
          <div className="sw-row" role="radiogroup" aria-label="Calendar">
            {CATS.map((c) => (
              <button
                type="button"
                key={c.id}
                role="radio"
                aria-checked={c.id === d.cat}
                aria-label={c.name}
                title={c.name}
                className={`sw c-${c.id}`}
                onClick={() => set({ cat: c.id })}
              />
            ))}
          </div>
        </div>
        {d.allDay ? (
          <div className="ed-when two">
            <Field label="First day">
              <DateField label="First day" value={d.date} onChange={setDate} />
            </Field>
            <Field label="Last day" hint={d.until && d.until > d.date ? `${diffDays(d.date, d.until) + 1} days` : undefined}>
              <DateField label="Last day" value={d.until ?? d.date} min={d.date} onChange={(until) => set({ until })} />
            </Field>
          </div>
        ) : (
          <>
            <div className="ed-when">
              <Field label="Date">
                <DateField label="Date" value={d.date} onChange={setDate} />
              </Field>
              <Field label="Start">
                <TimeField
                  label="Start"
                  value={d.start}
                  onChange={(m) => set({ start: Math.min(m, 1425), end: Math.min(1440, Math.min(m, 1425) + dur) })}
                />
              </Field>
              <ArrowRightIcon aria-hidden className="ed-to" />
              <Field label="End">
                <TimeField label="End" value={d.end} from={d.start} onChange={(m) => m > d.start && set({ end: m })} />
              </Field>
            </div>
            <div className="ed-day">
              <DayStrip
                events={others}
                start={d.start}
                end={d.end}
                travel={d.travel}
                cat={d.cat}
                onChange={(start, end) => set({ start, end })}
              />
              <div className="ed-len">
                <div className="tags" role="group" aria-label="Length">
                  {LENGTHS.map((m) => (
                    <button
                      type="button"
                      key={m}
                      className="tag"
                      aria-pressed={dur === m}
                      onClick={() => set({ end: Math.min(1440, d.start + m) })}
                    >
                      {fmtDur(m)}
                    </button>
                  ))}
                </div>
                <p aria-live="polite" className={clash.length ? "warn" : ""}>
                  {clash.length ? (clash.length === 1 ? `Overlaps ${clash[0].title}` : `Overlaps ${clash.length} events`) : "Clear"}
                  {gap && gap.date === d.date && (
                    <button type="button" onClick={() => set({ start: gap.start + (d.travel ?? 0), end: gap.end })}>
                      Use {fmt(gap.start + (d.travel ?? 0), h24)}
                    </button>
                  )}
                </p>
              </div>
            </div>
          </>
        )}
        <div className="ed-opts">
          <Pick
            label="Repeat"
            icon={<RepeatIcon />}
            value={ruleOf(d.repeat)}
            options={RULES.map((r) => ({ id: r, name: RULE_NAME[r] }))}
            onChange={(r) => setRule(r)}
          />
          {!d.allDay && (
            <Pick
              label="Reminder"
              icon={<BellIcon />}
              value={d.remind ?? -1}
              options={REMIND}
              onChange={(m) => set({ remind: m < 0 ? undefined : m })}
            />
          )}
          <Pick
            label="Show as"
            icon={<EyeIcon />}
            value={status}
            options={[
              { id: "busy", name: "Busy" },
              { id: "tentative", name: "Tentative" },
              { id: "free", name: "Free" },
            ]}
            onChange={(s) => set({ tentative: s === "tentative" || undefined, free: s === "free" || undefined })}
          />
        </div>
        {d.repeat && (
          <div className="ed-rep">
            {d.repeat.every === "week" && (
              <div className="days" role="group" aria-label="Repeat on">
                {wk.map((w) => {
                  const on = !!d.repeat!.days?.includes(w),
                    own = w === weekday(d.date);
                  return (
                    <button
                      type="button"
                      key={w}
                      aria-pressed={on}
                      aria-label={WD[w]}
                      disabled={own && on}
                      onClick={() => {
                        set({
                          repeat: { ...d.repeat!, days: on ? d.repeat!.days!.filter((x) => x !== w) : [...(d.repeat!.days ?? []), w] },
                        });
                        if (series) setScope("later");
                      }}
                    >
                      {WD[w][0]}
                    </button>
                  );
                })}
              </div>
            )}
            <Pick
              label="Runs for"
              value={d.repeat.months}
              options={[1, 3, 6, 12].map((m) => ({ id: m, name: m === 12 ? "For a year" : m === 1 ? "For a month" : `For ${m} months` }))}
              onChange={(m) => {
                set({ repeat: { ...d.repeat!, months: m } });
                if (series) setScope("later");
              }}
            />
            <span>{occurrences(d.date, d.repeat).length} events</span>
          </div>
        )}
        <Field label="Where">
          <div className="ed-place">
            <label className="field">
              {isLink(d.place) ? <LinkIcon /> : <MapPinIcon />}
              <input
                aria-label="Where"
                placeholder="Add a place or a link"
                value={d.place ?? ""}
                onChange={(e) => set({ place: e.target.value })}
              />
            </label>
            {!d.allDay && !isLink(d.place) && (
              <Pick
                label="Travel"
                icon={<CarProfileIcon />}
                value={d.travel ?? 0}
                options={TRAVEL}
                onChange={(m) => set({ travel: m || undefined })}
              />
            )}
          </div>
        </Field>
        {more.people && (
          <Field label="Guests">
            <div className="guests">
              {PEOPLE.map((p) => {
                const on = !!d.people?.includes(p.name),
                  shift = shiftFor(p, d.date),
                  a = Math.floor(d.start / 30),
                  st = d.allDay ? null : verdict(cells(p, d.date, shift).slice(a, Math.max(a + 1, Math.ceil(d.end / 30)))),
                  local = (((d.start + shift) % 1440) + 1440) % 1440;
                return (
                  <button
                    type="button"
                    key={p.id}
                    aria-pressed={on}
                    data-s={st ?? undefined}
                    onClick={() => set({ people: on ? d.people!.filter((n) => n !== p.name) : [...(d.people ?? []), p.name] })}
                  >
                    <i className={`avatar c-${p.cat}`}>{on ? <CheckIcon weight="bold" /> : p.name[0]}</i>
                    <b>{p.name}</b>
                    {st && (
                      <span>
                        {fmt(local, h24)}, {st.toLowerCase()}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </Field>
        )}
        <Field label="Notes">
          <textarea
            className="field area"
            rows={2}
            aria-label="Notes"
            placeholder="Anything to remember"
            value={d.note ?? ""}
            onChange={(e) => set({ note: e.target.value })}
          />
        </Field>
        {spare && (
          <Field label="Checklist">
            <div className="steps">
              {d.steps?.map((s, i) => (
                <div key={i}>
                  <button
                    type="button"
                    className="tickbox"
                    aria-label={s.done ? `Untick ${s.text}` : `Tick ${s.text}`}
                    aria-pressed={!!s.done}
                    onClick={() => set({ steps: d.steps!.map((x, k) => (k === i ? { ...x, done: !x.done } : x)) })}
                  >
                    <CheckIcon weight="bold" />
                  </button>
                  <input
                    aria-label={`Item ${i + 1}`}
                    value={s.text}
                    onChange={(e) => set({ steps: d.steps!.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)) })}
                  />
                  <button
                    type="button"
                    className="icon"
                    aria-label={`Remove ${s.text}`}
                    onClick={() => set({ steps: d.steps!.filter((_, k) => k !== i) })}
                  >
                    <XIcon />
                  </button>
                </div>
              ))}
              <div>
                <PlusIcon />
                <input
                  aria-label="Add an item"
                  placeholder="Add an item"
                  autoFocus={more.steps && !first.steps?.length}
                  value={step}
                  onChange={(e) => setStep(e.target.value)}
                  onBlur={addStep}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
                      e.preventDefault();
                      addStep();
                    }
                  }}
                />
              </div>
            </div>
          </Field>
        )}
        {(!more.people || !spare) && (
          <div className="ed-more">
            {!more.people && (
              <button type="button" onClick={() => setMore({ ...more, people: true })}>
                <UsersIcon />
                Add guests
              </button>
            )}
            {!spare && (
              <button type="button" onClick={() => setMore({ ...more, steps: true })}>
                <ListChecksIcon />
                Add a checklist
              </button>
            )}
          </div>
        )}
      </div>
      {series && (
        <div className="ed-scope">
          <span>Applies to</span>
          <Seg
            id="scope"
            label="Applies to"
            value={ruleChanged ? "later" : scope}
            options={(ruleChanged ? (["later"] as Scope[]) : (["one", "later", "all"] as Scope[])).map((s) => ({
              id: s,
              name: s === "one" ? "This one" : s === "later" ? "This and later" : "All of them",
            }))}
            onChange={setScope}
          />
        </div>
      )}
      <footer>
        {id && (
          <>
            <HoldButton label="Hold to delete event" onDone={() => remove(id, scope)}>
              <TrashIcon />
            </HoldButton>
            <button type="button" className="icon" aria-label="Duplicate" title="Duplicate" onClick={() => duplicate(id)}>
              <CopyIcon />
            </button>
            <button
              type="button"
              className="icon"
              aria-label="Save as a calendar file"
              title="Save as a calendar file"
              onClick={() => saveIcs([{ ...d, id }], d.title)}
            >
              <DownloadSimpleIcon />
            </button>
          </>
        )}
        <span className="grow" />
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button className="btn primary" disabled={!d.title.trim()}>
          {id ? "Save" : "Create event"}
        </button>
      </footer>
    </form>
  );
}
export function Editor() {
  const e = useUI((s) => s.editor),
    close = () => ui({ editor: null });
  if (!e) return null;
  return (
    <Modal className="modal editor" label={e.id ? "Edit event" : "New event"} onClose={close}>
      <Form key={e.id ?? "new"} id={e.id} first={e.draft} onClose={close} />
    </Modal>
  );
}
