import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowCounterClockwiseIcon,
  CheckIcon,
  MagnifyingGlassIcon,
  MoonIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  SunIcon,
  XIcon,
} from "./icons";
import { burst, restyle, tick } from "../lib/fx";
import { dayLabel, fmt, fmtDur, fmtRange } from "../lib/time";
import { add, go, patch, ui, useNow, useSettings, useStore, useUI, type Finish, type View } from "../store";
import { Dot, Modal, Seg } from "./bits";
import { useSlot } from "./composer";
import { NAV } from "./side";

type Item = { id: string; name: string; hint?: string; icon: React.ReactNode; run: () => void };
function Palette() {
  const [q, setQ] = useState(""),
    [i, setI] = useState(0),
    list = useRef<HTMLDivElement>(null);
  const events = useStore((s) => s.events),
    { today } = useNow(),
    { h24, mode } = useSettings(),
    slot = useSlot(q);
  const close = () => ui({ overlay: null });
  const items = useMemo<Item[]>(() => {
    const t = q.trim().toLowerCase(),
      has = (s: string) => s.toLowerCase().includes(t);
    const cmds: Item[] = [
      ...NAV.map((n) => ({ id: n.id, name: `Go to ${n.name}`, icon: <n.Icon />, run: () => ui({ page: n.id }) })),
      ...(["day", "week", "month", "year"] as View[]).map((v) => ({
        id: v,
        name: `Show ${v}`,
        hint: v[0].toUpperCase(),
        icon: <CheckIcon />,
        run: () => ui({ page: "calendar", view: v }),
      })),
      {
        id: "mode",
        name: mode === "light" ? "Switch to dark" : "Switch to light",
        icon: mode === "light" ? <MoonIcon /> : <SunIcon />,
        run: () => restyle({ mode: mode === "light" ? "dark" : "light" }),
      },
      { id: "undo", name: "Undo last change", hint: "⌘Z", icon: <ArrowCounterClockwiseIcon />, run: () => useStore.getState().undo() },
    ].filter((c) => !t || has(c.name));
    if (!t) return cmds;
    const seen = new Set<string>();
    const found = events
      .filter((e) => has(e.title) || has(e.place ?? "") || e.people?.some(has))
      .sort((a, b) => (a.date < today ? 1 : 0) - (b.date < today ? 1 : 0) || a.date.localeCompare(b.date))
      .filter((e) => {
        const k = e.title;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, 6)
      .map((e) => ({
        id: e.id,
        name: e.title,
        hint: `${dayLabel(e.date, today)}, ${fmt(e.start, h24)}`,
        icon: <Dot cat={e.cat} />,
        run: () => {
          ui({ page: "calendar", view: useUI.getState().view === "year" ? "week" : useUI.getState().view });
          go(e.date, true);
          setTimeout(() => {
            document.querySelector(`[data-ev="${e.id}"]`)?.scrollIntoView({ block: "center" });
            ui({ open: e.id, isNew: false });
          }, 60);
        },
      }));
    const make: Item[] = slot?.title
      ? [
          {
            id: "new",
            name: `Add “${slot.title}”`,
            hint: `${dayLabel(slot.date, today)}, ${fmtRange(slot.start, slot.end, h24)}`,
            icon: <PlusIcon weight="bold" />,
            run: () => {
              add(
                {
                  title: slot.title,
                  date: slot.date,
                  start: slot.start,
                  end: slot.end,
                  cat: slot.cat,
                  place: slot.place,
                  people: slot.people.length ? slot.people : undefined,
                },
                "Event added",
              );
              ui({ page: "calendar" });
              go(slot.date, true);
            },
          },
        ]
      : [];
    return [...found, ...cmds, ...make];
  }, [q, events, slot, mode, h24, today]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- a new query starts at the top
  useEffect(() => setI(0), [q]);
  useEffect(() => {
    list.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
  }, [i]);
  const run = (it?: Item) => {
    if (it) {
      close();
      it.run();
    }
  };
  return (
    <Modal className="modal palette" label="Search" onClose={close}>
      <div className="pal-in">
        <MagnifyingGlassIcon weight="bold" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find an event, jump somewhere, or describe a new one"
          role="combobox"
          aria-expanded
          aria-controls="pal"
          aria-activedescendant={items[i] && "p-" + items[i].id}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setI((i + 1) % items.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setI((i - 1 + items.length) % items.length);
            } else if (e.key === "Enter") run(items[i]);
          }}
        />
      </div>
      <div className="pal-l" id="pal" role="listbox" aria-label="Results" ref={list}>
        {items.map((it, k) => (
          <button
            key={it.id}
            id={"p-" + it.id}
            role="option"
            tabIndex={-1}
            aria-selected={k === i}
            onPointerMove={() => k !== i && setI(k)}
            onClick={() => run(it)}
          >
            <span className="pal-ic">{it.icon}</span>
            <b>{it.name}</b>
            {it.hint && <em>{it.hint}</em>}
          </button>
        ))}
      </div>
    </Modal>
  );
}
const FIN: { id: Finish; name: string }[] = [
  { id: "garnet", name: "Garnet" },
  { id: "sapphire", name: "Sapphire" },
  { id: "malachite", name: "Malachite" },
  { id: "amethyst", name: "Amethyst" },
];
function SettingsBox() {
  const s = useSettings(),
    { set, reset } = useStore.getState(),
    close = () => ui({ overlay: null });
  return (
    <Modal className="modal settings" label="Settings" onClose={close}>
      <header>
        <h2>Settings</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <XIcon weight="bold" />
        </button>
      </header>
      <div className="fins" role="group" aria-label="Colour">
        {FIN.map((f) => (
          <button
            key={f.id}
            className="fin"
            data-finish={f.id}
            aria-pressed={s.finish === f.id}
            onClick={(e) => {
              tick(700);
              restyle({ finish: f.id }, { x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2 });
            }}
          >
            <i>
              <u />
            </i>
            {f.name}
          </button>
        ))}
      </div>
      <div className="row">
        <span>Canvas</span>
        <Seg
          id="mode"
          label="Canvas"
          value={s.mode}
          options={[
            { id: "light", name: "Light" },
            { id: "dark", name: "Dark" },
          ]}
          onChange={(m) => restyle({ mode: m }, { x: innerWidth / 2, y: innerHeight / 2 })}
        />
      </div>
      <div className="row">
        <span>Clock</span>
        <Seg
          id="clock"
          label="Clock"
          value={s.h24 ? "24" : "12"}
          options={[
            { id: "12", name: "12 hour" },
            { id: "24", name: "24 hour" },
          ]}
          onChange={(v) => set({ h24: v === "24" })}
        />
      </div>
      <div className="row">
        <span>Week starts</span>
        <Seg
          id="ws"
          label="Week starts"
          value={String(s.ws)}
          options={[
            { id: "1", name: "Monday" },
            { id: "0", name: "Sunday" },
          ]}
          onChange={(v) => set({ ws: +v as 0 | 1 })}
        />
      </div>
      <label className="row">
        <span>Hour height</span>
        <input type="range" min={40} max={150} value={s.hourH} onChange={(e) => set({ hourH: +e.target.value })} />
      </label>
      <label className="row">
        <span>Sounds while dragging</span>
        <input
          type="checkbox"
          className="switch"
          checked={s.sound}
          onChange={(e) => {
            set({ sound: e.target.checked });
            tick(1200);
          }}
        />
      </label>
      <footer>
        <button className="btn" onClick={() => ui({ overlay: "help" })}>
          Keyboard shortcuts
        </button>
        <button
          className="btn"
          onClick={() => {
            reset();
            close();
          }}
        >
          Restore sample data
        </button>
      </footer>
    </Modal>
  );
}
const KEYS: [string, string][] = [
  ["N", "Type a new event"],
  ["⌘ K", "Search or jump"],
  ["T", "Today"],
  ["← →", "Previous, next"],
  ["D W M Y", "Change view"],
  ["⌘ Z", "Undo"],
  ["⇧ ⌘ Z", "Redo"],
  ["⌥ arrows", "Move the focused event"],
  ["Delete", "Delete the focused event"],
  ["Esc", "Cancel a drag or close"],
  ["⌘ scroll", "Stretch the hours"],
  ["?", "This list"],
];
const Help = () => (
  <Modal className="modal settings" label="Keyboard shortcuts" onClose={() => ui({ overlay: null })}>
    <header>
      <h2>Keyboard shortcuts</h2>
      <button className="icon" aria-label="Close" onClick={() => ui({ overlay: null })}>
        <XIcon weight="bold" />
      </button>
    </header>
    <dl className="keys">
      {KEYS.map(([k, v]) => (
        <div key={k}>
          <dt>{v}</dt>
          <dd>
            {k.split(" ").map((x) => (
              <kbd key={x}>{x}</kbd>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  </Modal>
);
function Focus({ id }: { id: string }) {
  const ev = useStore((s) => s.events.find((e) => e.id === id)),
    dur = ev ? (ev.end - ev.start) * 60 : 1;
  const [left, setLeft] = useState(dur),
    [on, setOn] = useState(true),
    ring = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!on) return;
    const end = Date.now() + left * 1000;
    const t = setInterval(() => {
      const l = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(l);
      if (!l) {
        setOn(false);
        tick(880, 0.08);
      }
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the clock restarts only on play and pause
  }, [on]);
  if (!ev) return null;
  const close = () => ui({ focus: null }),
    p2 = (n: number) => String(n).padStart(2, "0"),
    H = Math.floor(left / 3600);
  return (
    <Modal className={`focus c-${ev.cat}`} label={`Focus on ${ev.title}`} onClose={close}>
      <button className="icon on focus-x" aria-label="Leave focus" onClick={close}>
        <XIcon weight="bold" />
      </button>
      <div className={`focus-ring${on ? "" : " paused"}`}>
        <svg viewBox="0 0 400 400" ref={ring} aria-hidden>
          <circle cx="200" cy="200" r="180" />
          <circle
            className="go"
            cx="200"
            cy="200"
            r="180"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={-(1 - left / dur)}
            transform="rotate(-90 200 200)"
          />
        </svg>
        <div role="timer">
          <b>
            {H ? `${H}:${p2(Math.floor(left / 60) % 60)}` : Math.floor(left / 60)}:{p2(left % 60)}
          </b>
          <h2>{ev.title}</h2>
          <p>{left ? `of ${fmtDur(dur / 60)}` : "Time’s up. Nicely done."}</p>
        </div>
      </div>
      <div className="focus-b">
        <button className="btn" onClick={() => setOn(!on)} disabled={!left}>
          {on ? <PauseIcon weight="fill" /> : <PlayIcon weight="fill" />}
          {on ? "Pause" : "Resume"}
        </button>
        <button
          className="btn primary"
          onClick={() => {
            burst(ring.current!);
            patch(ev.id, { done: true }, `“${ev.title}” marked as done`);
            setTimeout(close, 380);
          }}
        >
          <CheckIcon weight="bold" />
          Mark as done
        </button>
      </div>
    </Modal>
  );
}
export function Overlays() {
  const o = useUI((s) => s.overlay),
    f = useUI((s) => s.focus);
  return (
    <>
      {o === "palette" && <Palette />}
      {o === "settings" && <SettingsBox />}
      {o === "help" && <Help />}
      {f && <Focus id={f} key={f} />}
    </>
  );
}
