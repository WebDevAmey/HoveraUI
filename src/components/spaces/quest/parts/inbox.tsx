import { useEffect, useMemo } from "react";
import { toast } from "sonner";
import { BellIcon, CheckIcon, IslandIcon, XIcon } from "./icons";
import { addDays, dayLabel, fmt, fmtRange, fromKey, shortDay, toKey } from "../lib/time";
import type { Ev } from "../lib/types";
import { edit, go, patch, remove, ui, uid, useNow, useSettings, useStore, useUI, type Ping } from "../store";
import { Avatars, Dot, Modal } from "./bits";

export const openEvent = (e: Pick<Ev, "id" | "date">) => {
  const v = useUI.getState().view;
  ui({ overlay: null, page: "calendar", view: v === "year" || v === "month" ? "week" : v });
  go(e.date, true);
  setTimeout(() => {
    document.querySelector(`[data-ev="${e.id}"]`)?.scrollIntoView({ block: "center" });
    ui({ open: e.id });
  }, 80);
};
/** Tentative events with other people in the next two weeks are invitations you have not answered. */
function useInvites() {
  const events = useStore((s) => s.events),
    { today } = useNow();
  return useMemo(() => {
    const end = addDays(today, 14);
    return events
      .filter((e) => e.tentative && e.people && e.date >= today && e.date <= end)
      .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  }, [events, today]);
}
export function useUnread() {
  const n = useInvites().length,
    late = useStore((s) => s.pings.filter((p) => p.at > s.seen).length);
  return n + late;
}
export function Bell() {
  const n = useUnread();
  return (
    <button className="icon bell" aria-label={n ? `Inbox, ${n} new` : "Inbox"} title="Inbox (I)" onClick={() => ui({ overlay: "inbox" })}>
      <BellIcon weight={n ? "fill" : "regular"} />
      {n > 0 && <i>{n}</i>}
    </button>
  );
}
/** Watches the clock and says when something is about to start. */
export function useReminders() {
  const events = useStore((s) => s.events),
    { today, min } = useNow(),
    h24 = useStore((s) => s.settings.h24);
  useEffect(() => {
    const now = fromKey(today).getTime() / 6e4 + min,
      { pings, settings } = useStore.getState(),
      had = new Set(pings.map((p) => p.id)),
      due: Ping[] = [];
    for (const e of events) {
      if (e.remind === undefined || e.allDay || e.done || e.date < today || e.date > addDays(today, 1)) continue;
      const start = fromKey(e.date).getTime() / 6e4 + e.start,
        id = `${e.id}-${e.date}-${e.start}`;
      if (now >= start - e.remind && now < start + 5 && !had.has(id))
        due.push({ id, ev: e.id, title: e.title, cat: e.cat, date: e.date, start: e.start, at: Date.now() });
    }
    if (!due.length) return;
    useStore.setState({ pings: [...due, ...pings].slice(0, 30) });
    for (const p of due) {
      const left = Math.round(fromKey(p.date).getTime() / 6e4 + p.start - now),
        when = left <= 0 ? "starting now" : left < 60 ? `in ${left} min` : `${dayLabel(p.date, today)} at ${fmt(p.start, h24)}`;
      toast(`${p.title}, ${when}`, { duration: 12e3, action: { label: "Open", onClick: () => openEvent({ id: p.ev, date: p.date }) } });
      if (settings.desktop && "Notification" in window && Notification.permission === "granted") new Notification(p.title, { body: when });
    }
  }, [events, today, min, h24]);
}
export function Inbox() {
  const invites = useInvites(),
    pings = useStore((s) => s.pings),
    events = useStore((s) => s.events),
    leaves = useStore((s) => s.leaves).filter((l) => l.status === "pending" && l.to >= toKey(new Date())),
    { today } = useNow(),
    { h24 } = useSettings(),
    close = () => ui({ overlay: null });
  useEffect(
    () => () => {
      useStore.setState({ seen: Date.now() });
    },
    [],
  );
  const clash = (e: Ev) =>
    events.find((x) => x.id !== e.id && x.date === e.date && !x.allDay && !x.free && !x.tentative && x.start < e.end && x.end > e.start);
  return (
    <Modal className="modal settings inbox" label="Inbox" onClose={close}>
      <header>
        <h2>Inbox</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <XIcon weight="bold" />
        </button>
      </header>
      {!invites.length && !leaves.length && !pings.length && (
        <p className="empty">All clear. Invitations and reminders will show up here.</p>
      )}
      {invites.length > 0 && (
        <section>
          <h3>Waiting for your answer</h3>
          {invites.map((e) => {
            const c = clash(e);
            return (
              <article key={e.id} className="in-row">
                <Avatars names={e.people!} max={2} />
                <button className="in-t" onClick={() => openEvent(e)}>
                  <b>{e.title}</b>
                  <span>
                    {dayLabel(e.date, today)}, {fmtRange(e.start, e.end, h24)}
                  </span>
                  {c && <span className="warn">Overlaps {c.title}</span>}
                </button>
                <button className="btn" onClick={() => remove(e.id)}>
                  Decline
                </button>
                <button className="btn primary" onClick={() => patch(e.id, { tentative: undefined }, `You’re going to “${e.title}”`)}>
                  Accept
                </button>
              </article>
            );
          })}
        </section>
      )}
      {leaves.length > 0 && (
        <section>
          <h3>Time off waiting for approval</h3>
          {leaves.map((l) => (
            <article key={l.id} className="in-row">
              <i className="in-i">
                <IslandIcon weight="fill" />
              </i>
              <button className="in-t" onClick={() => ui({ overlay: null, page: "timeoff" })}>
                <b>{l.title}</b>
                <span>
                  {shortDay(l.from)}
                  {l.to !== l.from && ` – ${shortDay(l.to)}`}
                </span>
              </button>
            </article>
          ))}
        </section>
      )}
      {pings.length > 0 && (
        <section>
          <h3>
            Reminders
            <button onClick={() => useStore.setState({ pings: [] })}>Clear</button>
          </h3>
          {pings.slice(0, 8).map((p) => (
            <article key={p.id} className="in-row">
              <Dot cat={p.cat} />
              <button className="in-t" onClick={() => openEvent({ id: p.ev, date: p.date })}>
                <b>{p.title}</b>
                <span>
                  {dayLabel(p.date, today)}, {fmt(p.start, h24)}
                </span>
              </button>
              <button
                className="btn"
                onClick={() =>
                  edit(
                    (d) => ({ tasks: [{ id: uid(), title: `Follow up: ${p.title}`, dur: 30, cat: p.cat }, ...d.tasks] }),
                    "Follow-up added to To place",
                  )
                }
              >
                <CheckIcon />
                Follow up
              </button>
            </article>
          ))}
        </section>
      )}
    </Modal>
  );
}
