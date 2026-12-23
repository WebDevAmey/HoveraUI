import { useEffect, useRef, type ReactNode } from "react";
import { motion } from "motion/react";
import { PEOPLE } from "../lib/seed";
import type { Cat } from "../lib/types";

export const Avatars = ({ names, max = 4 }: { names: string[]; max?: number }) => (
  <span className="avatars">
    {names.slice(0, max).map((n) => (
      <i key={n} title={n} className={`avatar c-${PEOPLE.find((p) => p.name === n)?.cat ?? "focus"}`}>
        {n[0]}
      </i>
    ))}
    {names.length > max && <i className="avatar more">+{names.length - max}</i>}
  </span>
);
export function Seg<T extends string>({
  id,
  value,
  options,
  onChange,
  label,
}: {
  id: string;
  value: T;
  options: { id: T; name: string; key?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o.id}
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          title={o.key ? `${o.name} (${o.key})` : undefined}
        >
          {o.id === value && (
            <motion.i layoutId={`seg-${id}`} className="seg-pill" transition={{ type: "spring", duration: 0.38, bounce: 0.18 }} />
          )}
          <span>{o.name}</span>
        </button>
      ))}
    </div>
  );
}
/** Native dialog: gives focus trapping, Escape and an inert page for free. */
export function Modal({
  onClose,
  className,
  label,
  children,
}: {
  onClose: () => void;
  className: string;
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    const first = d.querySelector<HTMLInputElement>("[data-first]");
    first?.focus();
    first?.setSelectionRange(999, 999);
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
/** Must be held for a beat, so nothing is deleted by a stray click. Keyboard activates directly. */
export function HoldButton({ children, onDone, label }: { children: ReactNode; onDone: () => void; label: string }) {
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(t.current);
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      className="hold"
      aria-label={label}
      title="Hold to delete"
      onPointerDown={() => {
        t.current = setTimeout(onDone, 700);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onDone();
        }
      }}
    >
      <span className="hold-fill" aria-hidden>
        {children}
      </span>
      {children}
    </button>
  );
}
export const Dot = ({ cat }: { cat: Cat }) => <i className={`dot c-${cat}`} aria-hidden />;
