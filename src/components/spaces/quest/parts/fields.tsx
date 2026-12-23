import {
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, CheckIcon } from "./icons";
import {
  addDays,
  addMonths,
  dayLabel,
  fmt,
  fmtDur,
  fromKey,
  MO,
  monthGrid,
  range,
  readClock,
  startOfWeek,
  WD,
  weekday,
  type Key,
} from "../lib/time";
import { useNow, useSettings } from "../store";

type Point = { x: number; y: number };
/** A small surface in the top layer, so no dialog or scroller can clip it. */
export function Pop({
  at,
  onClose,
  children,
  className = "",
  manual,
  match,
}: {
  at: RefObject<HTMLElement | null> | Point;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  /** The caller closes it, for lists that belong to a text field. */
  manual?: boolean;
  /** At least as wide as the thing it hangs from. */
  match?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const r = "x" in at ? new DOMRect(at.x, at.y, 0, 0) : at.current!.getBoundingClientRect();
    if (match) el.style.minWidth = `${r.width}px`;
    if (!el.matches(":popover-open")) el.showPopover();
    const w = el.offsetWidth,
      h = el.offsetHeight,
      up = r.bottom + 6 + h > innerHeight - 8 && r.top - 6 - h > 8;
    el.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
    el.style.top = `${up ? r.top - 6 - h : Math.max(8, Math.min(r.bottom + 6, innerHeight - h - 8))}px`;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- placed once, when it opens
  }, []);
  return (
    <div
      ref={ref}
      popover={manual ? "manual" : "auto"}
      className={`pop ${className}`}
      onToggle={(e) => {
        if (e.nativeEvent.newState === "closed") onClose();
      }}
    >
      {children}
    </div>
  );
}
/** Open state for a button that toggles a Pop. Pressing it while open only closes. */
export function usePop() {
  const [open, setOpen] = useState(false),
    ref = useRef<HTMLButtonElement>(null),
    was = useRef(false);
  return {
    open,
    ref,
    close: () => setOpen(false),
    bind: {
      onPointerDown: () => {
        was.current = open;
      },
      onClick: () => {
        setOpen(!was.current);
        was.current = false;
      },
      "aria-expanded": open,
    },
  };
}
/** Arrow keys walk the options of an open list. */
const walk = (e: KeyboardEvent<HTMLElement>) => {
  const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>("[role^=option],[role^=menuitem]")];
  all[(all.indexOf(document.activeElement as HTMLElement) + d + all.length) % all.length]?.focus();
};
export type Choice<T> = { id: T; name: string; hint?: string };
export function Pick<T extends string | number>({
  label,
  value,
  options,
  onChange,
  icon,
}: {
  label: string;
  value: T;
  options: Choice<T>[];
  onChange: (v: T) => void;
  icon?: ReactNode;
}) {
  const { open, ref: btn, close, bind } = usePop(),
    list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus();
  }, [open]);
  return (
    <>
      <button
        type="button"
        ref={btn}
        className="field"
        aria-label={`${label}: ${options.find((o) => o.id === value)?.name}`}
        aria-haspopup="listbox"
        {...bind}
      >
        {icon}
        <span>{options.find((o) => o.id === value)?.name}</span>
        <CaretDownIcon weight="bold" className="caret" />
      </button>
      {open && (
        <Pop at={btn} onClose={close} match>
          <div role="listbox" aria-label={label} ref={list} onKeyDown={walk}>
            {options.map((o) => (
              <button
                type="button"
                key={o.id}
                role="option"
                aria-selected={o.id === value}
                onClick={() => {
                  onChange(o.id);
                  close();
                  btn.current?.focus();
                }}
              >
                <span>{o.name}</span>
                {o.hint && <em>{o.hint}</em>}
                {o.id === value && <CheckIcon weight="bold" />}
              </button>
            ))}
          </div>
        </Pop>
      )}
    </>
  );
}
export function DateField({ label, value, onChange, min }: { label: string; value: Key; onChange: (k: Key) => void; min?: Key }) {
  const { open, ref: btn, close, bind } = usePop(),
    { today } = useNow(),
    { ws } = useSettings(),
    [at, setAt] = useState(value),
    grid = useRef<HTMLDivElement>(null);
  // The day under the keyboard keeps focus while the month changes around it.
  useEffect(() => {
    if (open) grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }, [open, at]);
  const pick = (d: Key) => {
    onChange(d);
    close();
    btn.current?.focus();
  };
  const d = fromKey(value);
  return (
    <>
      <button
        type="button"
        ref={btn}
        className="field"
        aria-label={`${label}: ${d.toDateString()}`}
        aria-haspopup="dialog"
        {...bind}
        onClick={() => {
          setAt(value);
          bind.onClick();
        }}
      >
        <span>
          {WD[d.getDay()].slice(0, 3)} {d.getDate()} {MO[d.getMonth()].slice(0, 3)}
          {value.slice(0, 4) !== today.slice(0, 4) && ` ${value.slice(0, 4)}`}
        </span>
        <CaretDownIcon weight="bold" className="caret" />
      </button>
      {open && (
        <Pop at={btn} onClose={close} className="cal-pop">
          <header>
            <b>
              {MO[+at.slice(5, 7) - 1]} {at.slice(0, 4)}
            </b>
            <button type="button" className="icon" aria-label="Previous month" onClick={() => setAt(addMonths(at, -1))}>
              <CaretLeftIcon weight="bold" />
            </button>
            <button type="button" className="icon" aria-label="Next month" onClick={() => setAt(addMonths(at, 1))}>
              <CaretRightIcon weight="bold" />
            </button>
          </header>
          <div
            className="cal-g"
            ref={grid}
            onKeyDown={(e) => {
              const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
              if (!n) return;
              e.preventDefault();
              const next = addDays(at, n);
              if (!min || next >= min) setAt(next);
            }}
          >
            {range(startOfWeek(at, ws), 7).map((k) => (
              <span key={k}>{WD[weekday(k)][0]}</span>
            ))}
            {monthGrid(at, ws).map((k) => (
              <button
                type="button"
                key={k}
                tabIndex={k === at ? 0 : -1}
                disabled={!!min && k < min}
                aria-pressed={k === value}
                className={`${k.slice(0, 7) !== at.slice(0, 7) ? "out" : ""}${k === today ? " today" : ""}`}
                aria-label={fromKey(k).toDateString()}
                onClick={() => pick(k)}
              >
                {fromKey(k).getDate()}
              </button>
            ))}
          </div>
          <footer>
            {[today, addDays(today, 1), addDays(startOfWeek(today, 1), 7)]
              .filter((k) => !min || k >= min)
              .map((k, i) => (
                <button type="button" key={i} className="tag" onClick={() => pick(k)}>
                  {i === 2 ? "Next Monday" : dayLabel(k, today)}
                </button>
              ))}
          </footer>
        </Pop>
      )}
    </>
  );
}
/** Type a time or pick one. With `from`, each option also says how long that makes it. */
export function TimeField({
  label,
  value,
  onChange,
  from,
}: {
  label: string;
  value: number;
  onChange: (m: number) => void;
  from?: number;
}) {
  const { h24 } = useSettings(),
    ref = useRef<HTMLInputElement>(null),
    list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState<string | null>(null),
    [on, setOn] = useState(false),
    [hot, setHot] = useState(value),
    box = useId();
  const first = from === undefined ? 0 : from + 15,
    options = Array.from({ length: Math.floor((1440 - first) / 15) + (from === undefined ? 0 : 1) }, (_, i) => first + i * 15);
  useEffect(() => {
    if (on) list.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "center" });
  }, [on, hot]);
  const commit = (m: number | null) => {
    if (m !== null) onChange(m);
    setText(null);
    setOn(false);
  };
  const typed = () => {
    if (text === null) return null;
    const m = readClock(text);
    return m === 0 && from !== undefined ? 1440 : m;
  };
  const show = () => {
    // The nearest quarter hour is where the arrows start.
    setHot(options.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a), options[0] ?? value));
    setOn(true);
  };
  return (
    <span className="field time" style={{ "--n": 1 } as CSSProperties}>
      <input
        ref={ref}
        aria-label={label}
        role="combobox"
        aria-expanded={on}
        aria-controls={box}
        autoComplete="off"
        value={text ?? fmt(value, h24)}
        onFocus={(e) => {
          e.currentTarget.select();
          show();
        }}
        onClick={() => !on && show()}
        onChange={(e) => {
          setText(e.target.value);
          const m = readClock(e.target.value);
          if (m !== null) setHot(Math.round(m / 15) * 15);
        }}
        onBlur={() => commit(typed())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!on) return show();
            const i = options.indexOf(hot) + (e.key === "ArrowDown" ? 1 : -1);
            if (options[i] !== undefined) {
              setHot(options[i]);
              setText(fmt(options[i], h24));
            }
          } else if (e.key === "Enter" && on) {
            e.preventDefault();
            commit(typed());
          } else if (e.key === "Escape" && on) {
            e.preventDefault();
            e.stopPropagation();
            setText(null);
            setOn(false);
          }
        }}
      />
      {on && options.length > 0 && (
        <Pop at={ref as RefObject<HTMLElement | null>} onClose={() => setOn(false)} manual className="times">
          <div role="listbox" id={box} aria-label={label} ref={list}>
            {options.map((m) => (
              <button
                type="button"
                key={m}
                role="option"
                tabIndex={-1}
                aria-selected={m === hot}
                // Keeps focus in the field, so blur does not commit the old text first.
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  commit(m);
                }}
              >
                <span>{fmt(m, h24)}</span>
                {from !== undefined && <em>{fmtDur(m - from)}</em>}
              </button>
            ))}
          </div>
        </Pop>
      )}
    </span>
  );
}
export const Field = ({
  label,
  children,
  hint,
  className = "",
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  className?: string;
}) => (
  <div className={`f ${className}`}>
    <span className="f-l">{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </div>
);
export { walk };
