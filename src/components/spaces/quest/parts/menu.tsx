import { useEffect, useRef, type ReactNode } from "react";
import {
  CalendarPlusIcon,
  CheckIcon,
  ClipboardIcon,
  CopyIcon,
  CopySimpleIcon,
  PencilSimpleIcon,
  PlusIcon,
  SunHorizonIcon,
  TimerIcon,
  TrashIcon,
  TrayArrowDownIcon,
} from "./icons";
import { fmt } from "../lib/time";
import { CATS } from "../lib/types";
import { copy, draft, duplicate, editEvent, paste, patch, remove, shelve, ui, useSettings, useStore, useUI } from "../store";
import { Pop, walk } from "./fields";

const Item = ({
  icon,
  children,
  hint,
  onClick,
  bad,
}: {
  icon: ReactNode;
  children: ReactNode;
  hint?: string;
  onClick: () => void;
  bad?: boolean;
}) => (
  <button
    role="menuitem"
    className={bad ? "bad" : undefined}
    onClick={() => {
      ui({ menu: null });
      onClick();
    }}
  >
    {icon}
    <span>{children}</span>
    {hint && <em>{hint}</em>}
  </button>
);
/** Right-click an event, or an open time on the grid. */
export function Menu() {
  const m = useUI((s) => s.menu),
    clip = useUI((s) => s.clip),
    ev = useStore((s) => s.events.find((e) => e.id === m?.id)),
    { h24, len } = useSettings(),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (m) ref.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
  }, [m]);
  if (!m || (m.id && !ev)) return null;
  const at = m.start ?? 540;
  return (
    <Pop key={`${m.x}-${m.y}`} at={m} onClose={() => useUI.getState().menu === m && ui({ menu: null })} className="menu">
      <div role="menu" aria-label={ev?.title || "New here"} ref={ref} onKeyDown={walk}>
        {ev ? (
          <>
            <div className="menu-c" role="group" aria-label="Calendar">
              {CATS.map((c) => (
                <button
                  key={c.id}
                  role="menuitemradio"
                  aria-checked={c.id === ev.cat}
                  aria-label={c.name}
                  title={c.name}
                  className={`sw c-${c.id}`}
                  onClick={() => {
                    ui({ menu: null });
                    patch(ev.id, { cat: c.id }, `Moved to ${c.name}`);
                  }}
                />
              ))}
            </div>
            <Item icon={<PencilSimpleIcon />} hint="E" onClick={() => editEvent(ev.id)}>
              Edit
            </Item>
            <Item icon={<CheckIcon />} onClick={() => patch(ev.id, { done: !ev.done })}>
              {ev.done ? "Mark as not done" : "Mark as done"}
            </Item>
            {!ev.allDay && (
              <Item icon={<TimerIcon />} onClick={() => ui({ focus: ev.id })}>
                Start focus
              </Item>
            )}
            <hr />
            <Item icon={<CopySimpleIcon />} hint="⌘C" onClick={() => copy(ev.id)}>
              Copy
            </Item>
            <Item icon={<CopyIcon />} onClick={() => duplicate(ev.id)}>
              Duplicate
            </Item>
            <Item icon={<TrayArrowDownIcon />} onClick={() => shelve(ev.id)}>
              Move to To place
            </Item>
            <hr />
            <Item icon={<TrashIcon />} hint="⌫" bad onClick={() => remove(ev.id)}>
              {ev.series ? "Delete this one" : "Delete"}
            </Item>
            {ev.series && (
              <Item icon={<TrashIcon />} bad onClick={() => remove(ev.id, "later")}>
                Delete this and later
              </Item>
            )}
          </>
        ) : (
          <>
            <Item icon={<PlusIcon />} onClick={() => draft(m.date!, at, Math.min(1440, at + len))}>
              New event at {fmt(at, h24)}
            </Item>
            <Item icon={<SunHorizonIcon />} onClick={() => draft(m.date!, 0, 1440, { allDay: true })}>
              New all-day event
            </Item>
            <Item
              icon={<CalendarPlusIcon />}
              onClick={() => draft(m.date!, at, Math.min(1440, at + 90), { cat: "focus", title: "Focus time", repeat: undefined })}
            >
              Hold focus time
            </Item>
            {clip && (
              <Item icon={<ClipboardIcon />} hint="⌘V" onClick={() => paste(m.date!, clip.allDay ? undefined : m.start)}>
                Paste “{clip.title}”
              </Item>
            )}
          </>
        )}
      </div>
    </Pop>
  );
}
