import { useState } from "react";
import { CheckIcon, MagnifyingGlassIcon, TrashIcon, XIcon } from "./icons";
import { shortDay } from "../lib/time";
import type { Leave, LeaveStatus } from "../lib/types";
import { edit, useNow, useStore } from "../store";
import { HoldButton } from "./bits";

export const TYPES = [
  { id: "holiday" as const, name: "Holiday" },
  { id: "sick" as const, name: "Sick" },
  { id: "unpaid" as const, name: "Unpaid" },
];
export const typeName = (l: Leave) => TYPES.find((t) => t.id === (l.type ?? "holiday"))!.name;
const NAME: Record<LeaveStatus, string> = { pending: "Pending", approved: "Approved", declined: "Declined", cancelled: "Cancelled" };
/** Every request ever made. The approve and decline buttons stand in for a manager, so the flow can be tried end to end. */
export function Requests({ cost }: { cost: (l: Leave) => number }) {
  const leaves = useStore((s) => s.leaves),
    { today } = useNow(),
    [q, setQ] = useState(""),
    [st, setSt] = useState<LeaveStatus | "all">("all");
  const set = (id: string, p: Partial<Leave>, msg?: string) =>
    edit((d) => ({ leaves: d.leaves.map((l) => (l.id === id ? { ...l, ...p } : l)) }), msg);
  const n = (s: LeaveStatus | "all") => leaves.filter((l) => s === "all" || l.status === s).length;
  const rows = leaves
    .filter(
      (l) =>
        (st === "all" || l.status === st) && `${l.title} ${typeName(l)} ${l.note ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => b.from.localeCompare(a.from));
  return (
    <div className="scroll pad rq">
      <div className="rq-top">
        <div className="tags" role="group" aria-label="Status">
          {(["all", "pending", "approved", "declined", "cancelled"] as const)
            .filter((s) => s === "all" || n(s))
            .map((s) => (
              <button key={s} className="tag" aria-pressed={st === s} onClick={() => setSt(s)}>
                {s === "all" ? "All" : NAME[s]} {n(s)}
              </button>
            ))}
        </div>
        <label className="field">
          <MagnifyingGlassIcon />
          <input aria-label="Search requests" placeholder="Search requests" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      {rows.map((l) => (
        <article key={l.id} className="rq-row">
          <div className="rq-d">
            <b>{shortDay(l.from)}</b>
            <span>{l.to !== l.from ? `to ${shortDay(l.to)}` : l.half ? "Half day" : "One day"}</span>
          </div>
          <div className="rq-m">
            <b>{l.title}</b>
            <input
              key={l.note}
              aria-label={`Note for ${l.title}`}
              placeholder="Add a note"
              defaultValue={l.note}
              onBlur={(e) => e.target.value !== (l.note ?? "") && set(l.id, { note: e.target.value || undefined })}
            />
          </div>
          <span className="rq-n">
            {typeName(l)}, {cost(l)} {cost(l) === 1 ? "day" : "days"}
          </span>
          <em data-s={l.status}>{NAME[l.status]}</em>
          <div className="rq-a">
            {l.status === "pending" && (
              <>
                <button
                  className="icon"
                  title="Approve"
                  aria-label={`Approve ${l.title}`}
                  onClick={() => set(l.id, { status: "approved" }, `“${l.title}” approved`)}
                >
                  <CheckIcon weight="bold" />
                </button>
                <button
                  className="icon"
                  title="Decline"
                  aria-label={`Decline ${l.title}`}
                  onClick={() => set(l.id, { status: "declined" }, `“${l.title}” declined`)}
                >
                  <XIcon weight="bold" />
                </button>
              </>
            )}
            {l.status === "approved" && l.from > today && (
              <button className="btn" onClick={() => set(l.id, { status: "cancelled" }, `“${l.title}” cancelled`)}>
                Cancel
              </button>
            )}
            <HoldButton
              label={`Hold to delete ${l.title}`}
              onDone={() => edit((d) => ({ leaves: d.leaves.filter((x) => x.id !== l.id) }), "Request deleted")}
            >
              <TrashIcon />
            </HoldButton>
          </div>
        </article>
      ))}
      {!rows.length && <p className="empty">No requests match. Clear the search or pick another status.</p>}
    </div>
  );
}
