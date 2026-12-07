"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type CSSProperties,
  type HTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";
import styles from "./code-input.module.css";

export type CodeInputStatus = "idle" | "verifying" | "success" | "error";

export type CodeInputProps = Omit<HTMLAttributes<HTMLDivElement>, "onChange"> & {
  /** How many characters the code has. */
  length?: number;
  /** Puts a small dash after every this-many slots. 0 for none. */
  groupSize?: number;
  /** Digits only, or letters and digits. */
  mode?: "numeric" | "alphanumeric";
  /** Controlled value. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /**
   * Called once every slot is filled. Return (or resolve to) false to reject the code:
   * the slots shake and clear. While a promise is pending the slots shimmer.
   */
  onComplete?: (code: string) => Promise<boolean | void> | boolean | void;
  /** Accessible name for the field. */
  label?: string;
  /** Short line under the slots. Replaced by the error or success message when there is one. */
  hint?: string;
  errorMessage?: string;
  successMessage?: string;
  disabled?: boolean;
  autoFocus?: boolean;
};

const SHAKE_MS = 420;

/**
 * A one-time-code field drawn as separate slots over a single real input, so paste, autofill,
 * selection and the SMS code suggestion all work like a normal text box.
 */
export function CodeInput({
  length = 6,
  groupSize = 3,
  mode = "numeric",
  value: valueProp,
  defaultValue = "",
  onChange,
  onComplete,
  label = "Verification code",
  hint,
  errorMessage = "That code didn’t work. Try again.",
  successMessage = "Verified",
  disabled,
  autoFocus,
  className,
  style,
  ...props
}: CodeInputProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [inner, setInner] = useState(defaultValue.slice(0, length));
  const value = valueProp ?? inner;
  const [focused, setFocused] = useState(false);
  const [status, setStatus] = useState<CodeInputStatus>("idle");
  const run = useRef(0);
  const completeRef = useRef(onComplete);

  useEffect(() => {
    completeRef.current = onComplete;
  });

  const clean = (raw: string) => {
    const pattern = mode === "numeric" ? /[^0-9]/g : /[^a-zA-Z0-9]/g;
    return raw.replace(pattern, "").toUpperCase().slice(0, length);
  };

  const set = (next: string) => {
    if (valueProp === undefined) setInner(next);
    onChange?.(next);
  };

  const submit = async (code: string) => {
    const token = ++run.current;
    setStatus("verifying");
    let ok: boolean | void = true;
    try {
      ok = await completeRef.current?.(code);
    } catch {
      ok = false;
    }
    if (token !== run.current) return;
    if (ok === false) {
      setStatus("error");
      window.setTimeout(() => {
        if (token !== run.current) return;
        set("");
        inputRef.current?.focus();
      }, SHAKE_MS);
    } else {
      setStatus("success");
      inputRef.current?.blur();
    }
  };

  const update = (raw: string) => {
    const next = clean(raw);
    if (next === value) return;
    run.current++;
    setStatus("idle");
    set(next);
    if (next.length === length) void submit(next);
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => update(event.target.value);

  // A paste can carry spaces or dashes ("123 456", "AB-12CD"); keep only what fits.
  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    update(event.clipboardData.getData("text"));
  };

  const locked = disabled || status === "verifying" || status === "success";
  const active = focused && !locked ? Math.min(value.length, length - 1) : -1;
  const message = status === "error" ? errorMessage : status === "success" ? successMessage : hint;

  const slots = Array.from({ length }, (_, i) => i);

  return (
    <div
      {...props}
      className={cn(styles.root, className)}
      style={{ "--slots": length, ...style } as CSSProperties}
      data-status={status}
      data-disabled={disabled || undefined}
    >
      <div className={cn(styles.field, status === "error" && styles.shake)}>
        <input
          ref={inputRef}
          id={id}
          className={styles.input}
          value={value}
          onChange={onInput}
          onPaste={onPaste}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          // Keep the caret at the end: the slots are filled left to right.
          onSelect={(event) => {
            const el = event.currentTarget;
            if (el.selectionStart !== el.value.length) el.setSelectionRange(el.value.length, el.value.length);
          }}
          inputMode={mode === "numeric" ? "numeric" : "text"}
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={length}
          pattern={mode === "numeric" ? "[0-9]*" : "[A-Za-z0-9]*"}
          disabled={disabled}
          readOnly={status === "verifying" || status === "success"}
          autoFocus={autoFocus}
          aria-label={label}
          aria-invalid={status === "error" || undefined}
          aria-describedby={message ? `${id}-msg` : undefined}
        />
        {slots.map((i) => {
          const char = value[i];
          const gap = groupSize > 0 && i > 0 && i % groupSize === 0;
          return (
            <span key={i} className={styles.cell}>
              {gap && <span className={styles.dash} aria-hidden="true" />}
              <span
                className={styles.slot}
                aria-hidden="true"
                data-filled={char ? "" : undefined}
                data-active={i === active || undefined}
                style={{ "--i": i } as CSSProperties}
              >
                {char ? (
                  <span key={char + i} className={styles.char}>
                    {char}
                  </span>
                ) : null}
                {i === active && !char && <span className={styles.caret} />}
              </span>
            </span>
          );
        })}
      </div>
      <p id={`${id}-msg`} className={styles.message} aria-live="polite">
        {status === "success" && (
          <svg className={styles.tick} width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3.5 8.5l3 3 6-7" pathLength={1} />
          </svg>
        )}
        <span key={status} className={styles.messageText}>
          {status === "verifying" ? "Checking…" : message}
        </span>
      </p>
    </div>
  );
}
