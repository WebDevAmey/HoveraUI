"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import styles from "./auth-card.module.css";

export type AuthMode = "sign-in" | "sign-up";
export type AuthDetails = { mode: AuthMode; email: string; password: string; name?: string };
export type AuthProvider = "google" | "apple" | "github" | "microsoft";

export type AuthCardProps = Omit<HTMLAttributes<HTMLDivElement>, "onSubmit"> & {
  /** Product name used in the headings. */
  brand?: string;
  /** A mark for the brand tile. Defaults to a key glyph. */
  logo?: ReactNode;
  defaultMode?: AuthMode;
  /** Runs on submit. Throw an Error to show its message under the password. */
  onSubmit?: (details: AuthDetails) => Promise<void> | void;
  /** Adds a passkey button at the top. Throw to show an error. */
  onPasskey?: () => Promise<void> | void;
  /** Social sign-in buttons, in this order. */
  providers?: AuthProvider[];
  /** Runs when a provider button is pressed. Throw to show an error. */
  onProvider?: (provider: AuthProvider) => Promise<void> | void;
  /** Adds "Email me a sign-in link instead" on the password step, and a check-your-inbox step. */
  onMagicLink?: (email: string) => Promise<void> | void;
  /** Adds a "Sign in with SSO" link under the email field. */
  onSSO?: (email: string) => Promise<void> | void;
  /** Adds a "Forgot password?" link on the sign-in password step. */
  onForgotPassword?: (email: string) => void;
  /** Called when the person signs out from the success view. */
  onSignOut?: () => void;
  /** Small print under the card when creating an account. */
  terms?: ReactNode;
};

type Step = "email" | "details" | "sent" | "done";
type Busy = "submit" | "passkey" | "link" | "sso" | AuthProvider | null;
type Hue = "blue" | "teal" | "sky" | "green";

const HUES: Record<Hue, [string, string, string]> = {
  blue: ["#60a5fa", "#3b82f6", "#1d4ed8"],
  teal: ["#5eead4", "#14b8a6", "#0f766e"],
  sky: ["#7dd3fc", "#0ea5e9", "#0369a1"],
  green: ["#4ade80", "#22c55e", "#15803d"],
};

const PROVIDER_NAME: Record<AuthProvider, string> = {
  google: "Google",
  apple: "Apple",
  github: "GitHub",
  microsoft: "Microsoft",
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RESEND_AFTER = 30;
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function strength(password: string) {
  if (!password) return { score: 0, label: "" };
  if (password.length < 8) return { score: 1, label: `Too short, ${8 - password.length} more to go` };
  let score = 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) score++;
  return { score, label: `${["", "Weak", "Fair", "Good", "Strong"][score]} password` };
}

function Glaze({ hue, size = 44, children }: { hue: Hue; size?: number; children: ReactNode }) {
  const [hi, mid, lo] = HUES[hue];
  return (
    <span
      className={styles.glaze}
      aria-hidden="true"
      style={{ "--g-hi": hi, "--g-mid": mid, "--g-lo": lo, "--g-size": `${size}px` } as CSSProperties}
    >
      {children}
    </span>
  );
}

const Icon = {
  key: (
    <svg viewBox="0 0 24 24" className={styles.glyph}>
      <circle cx="8.5" cy="12" r="3.5" />
      <path d="M12 12h8M17 12v3M20 12v2" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" className={cn(styles.glyph, styles.draw)}>
      <path d="m6.5 12.5 3.6 3.6L17.5 8.5" pathLength={1} />
    </svg>
  ),
  mail: (
    <svg viewBox="0 0 24 24" className={styles.glyph}>
      <rect x="4" y="6" width="16" height="12" rx="2.5" />
      <path d="m4.8 7.5 7.2 5.2 7.2-5.2" />
    </svg>
  ),
  passkey: (
    <svg viewBox="0 0 24 24" className={styles.glyph}>
      <path d="M8.5 19.5c1.2-2 1.8-4.4 1.8-7a1.7 1.7 0 0 1 3.4 0c0 1.2-.1 2.4-.3 3.5" />
      <path d="M5.4 16.5c.6-1.2.9-2.6.9-4a5.7 5.7 0 0 1 9.6-4.2" />
      <path d="M17.6 10.6c.1.6.1 1.2.1 1.9 0 2.6-.5 5-1.4 7" />
    </svg>
  ),
  eye: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M1.75 8S4.25 3.5 8 3.5 14.25 8 14.25 8 11.75 12.5 8 12.5 1.75 8 1.75 8Z" />
      <circle cx="8" cy="8" r="2" />
    </svg>
  ),
  eyeOff: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M1.75 8S4.25 3.5 8 3.5 14.25 8 14.25 8 11.75 12.5 8 12.5 1.75 8 1.75 8Z" />
      <circle cx="8" cy="8" r="2" />
      <path d="m2.5 13.5 11-11" />
    </svg>
  ),
  arrow: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
    </svg>
  ),
  pencil: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="m10.5 3 2.5 2.5L6 12.5H3.5V10z" />
    </svg>
  ),
};

const ProviderIcon: Record<AuthProvider, ReactNode> = {
  google: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.brandIcon} fill="none" strokeWidth="3.2">
      <path d="M16.95 7.05A7 7 0 0 0 7.05 7.05" stroke="#ea4335" />
      <path d="M7.05 7.05A7 7 0 0 0 5.94 15.5" stroke="#fbbc05" />
      <path d="M5.94 15.5A7 7 0 0 0 15.5 18.06" stroke="#34a853" />
      <path d="M15.5 18.06A7 7 0 0 0 19 12h-6.5" stroke="#4285f4" />
    </svg>
  ),
  apple: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.brandIcon} fill="currentColor">
      <path d="M16.2 12.7c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.7-1.3-.1-2.5.8-3.1.8-.7 0-1.6-.8-2.7-.7-1.4 0-2.7.8-3.4 2.1-1.5 2.6-.4 6.4 1 8.5.7 1 1.5 2.2 2.6 2.1 1.1 0 1.4-.7 2.7-.7s1.6.7 2.7.7c1.1 0 1.8-1 2.5-2.1.8-1.2 1.1-2.3 1.1-2.4-.1 0-2.2-.8-2.2-3.4ZM14.1 6.5c.6-.7 1-1.7.9-2.7-.8 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6.9.1 1.9-.5 2.5-1.2Z" />
    </svg>
  ),
  github: (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={styles.brandIcon} fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  ),
  microsoft: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.brandIcon}>
      <rect x="3" y="3" width="8.5" height="8.5" fill="#f25022" />
      <rect x="12.5" y="3" width="8.5" height="8.5" fill="#7fba00" />
      <rect x="3" y="12.5" width="8.5" height="8.5" fill="#00a4ef" />
      <rect x="12.5" y="12.5" width="8.5" height="8.5" fill="#ffb900" />
    </svg>
  ),
};

/**
 * A sign-in card that offers every common route without crowding: passkey and social
 * providers up top, then an email-first form that folds the email into a chip and asks for
 * a password, a one-tap sign-in link, or single sign-on. The card glides to each step's
 * height, and the brand tile turns into an envelope or a check as the flow moves on.
 */
export function AuthCard({
  brand = "Atelier",
  logo,
  defaultMode = "sign-in",
  onSubmit,
  onPasskey,
  providers,
  onProvider,
  onMagicLink,
  onSSO,
  onForgotPassword,
  onSignOut,
  terms,
  className,
  ...props
}: AuthCardProps) {
  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [step, setStep] = useState<Step>("email");
  const [dir, setDir] = useState<1 | -1>(1);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState(false);
  const [caps, setCaps] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState<Busy>(null);
  const [via, setVia] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [height, setHeight] = useState<number | null>(null);

  const innerRef = useRef<HTMLDivElement>(null);
  const focusNext = useRef<"email" | "name" | "password" | null>(null);
  const id = useId();
  const signUp = mode === "sign-up";
  const meter = strength(password);
  const providerList = providers && onProvider ? providers : [];

  // Follow the current step's height so the card glides instead of jumping.
  useIsoLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const observer = new ResizeObserver(() => setHeight(inner.offsetHeight));
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  // Focus moves only after the person acts, never on page load.
  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    focusNext.current = null;
    document.getElementById(`${id}-${target}`)?.focus({ preventScroll: true });
  });

  // Count down before the sign-in link can be sent again.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const go = (next: Step, direction: 1 | -1) => {
    setDir(direction);
    setStep(next);
  };

  const fail = (setter: (message: string) => void, message: string, field?: "email" | "password") => {
    setter(message);
    setShake((n) => n + 1);
    if (field) focusNext.current = field;
  };

  const run = async (kind: Exclude<Busy, null>, action: () => Promise<void> | void, onError: (message: string) => void) => {
    if (busy) return false;
    setBusy(kind);
    try {
      await action();
      return true;
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Something went wrong, try again");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const continueWithEmail = (event: FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!EMAIL.test(value)) {
      fail(setEmailError, value ? "Check the email, it looks incomplete" : "Enter your email to continue", "email");
      return;
    }
    setEmail(value);
    setEmailError("");
    setError("");
    focusNext.current = signUp ? "name" : "password";
    go("details", 1);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (signUp && meter.score < 2) {
      fail(setError, "Use at least 8 characters with a mix of letters and numbers", "password");
      return;
    }
    if (!password) {
      fail(setError, "Enter your password", "password");
      return;
    }
    setError("");
    const ok = await run(
      "submit",
      () => onSubmit?.({ mode, email, password, name: signUp ? name.trim() || undefined : undefined }),
      (message) => fail(setError, message, "password"),
    );
    if (ok) {
      setVia(`Signed in as ${email}`);
      go("done", 1);
    }
  };

  const passkey = async () => {
    if (!onPasskey) return;
    setEmailError("");
    const ok = await run("passkey", onPasskey, (message) => setEmailError(message || "Passkey sign-in was cancelled"));
    if (ok) {
      setVia("Signed in with your passkey");
      go("done", 1);
    }
  };

  const provider = async (p: AuthProvider) => {
    if (!onProvider) return;
    setEmailError("");
    const ok = await run(p, () => onProvider(p), setEmailError);
    if (ok) {
      setVia(`Signed in with ${PROVIDER_NAME[p]}`);
      go("done", 1);
    }
  };

  const sso = async () => {
    if (!onSSO) return;
    const value = email.trim();
    if (!EMAIL.test(value)) {
      fail(setEmailError, "Enter your work email to use single sign-on", "email");
      return;
    }
    const ok = await run("sso", () => onSSO(value), setEmailError);
    if (ok) {
      setVia(`Signed in through ${value.split("@")[1]} SSO`);
      go("done", 1);
    }
  };

  const sendLink = async (fromStep: Step) => {
    if (!onMagicLink) return;
    const ok = await run("link", () => onMagicLink(email), (message) => setError(message));
    if (ok) {
      setCooldown(RESEND_AFTER);
      if (fromStep !== "sent") go("sent", 1);
    }
  };

  const changeEmail = () => {
    setError("");
    setPassword("");
    setCooldown(0);
    focusNext.current = "email";
    go("email", -1);
  };

  const reset = () => {
    setPassword("");
    setError("");
    setReveal(false);
    focusNext.current = "email";
    go("email", -1);
    onSignOut?.();
  };

  const capsCheck = (event: KeyboardEvent<HTMLInputElement>) => setCaps(event.getModifierState?.("CapsLock") ?? false);

  const title = {
    email: signUp ? `Create your ${brand} account` : `Sign in to ${brand}`,
    details: signUp ? `Create your ${brand} account` : `Sign in to ${brand}`,
    sent: "Check your inbox",
    done: signUp && via.startsWith("Signed in as") ? "Your account is ready" : "You’re signed in",
  }[step];
  const subtitle = {
    email: signUp ? "It takes less than a minute." : "Welcome back. Pick up where you left off.",
    details: signUp ? "It takes less than a minute." : "Welcome back. Pick up where you left off.",
    sent: `We sent a sign-in link to ${email}. It works for 15 minutes.`,
    done: via,
  }[step];

  const working = busy != null;
  const tile = step === "done" ? "done" : step === "sent" ? "sent" : "brand";

  return (
    <div className={cn(styles.card, className)} data-mode={mode} data-step={step} {...props}>
      <header className={styles.head}>
        <div className={styles.tile} data-tile={tile}>
          <span className={styles.tileBrand}>
            <Glaze hue="blue">{logo ?? Icon.key}</Glaze>
          </span>
          <span className={styles.tileSent}>
            <Glaze hue="sky">{Icon.mail}</Glaze>
          </span>
          <span className={styles.tileDone}>{step === "done" && <Glaze hue="green">{Icon.check}</Glaze>}</span>
        </div>
        <h2 className={styles.title} key={title}>
          {title}
        </h2>
        <p className={styles.subtitle} key={subtitle}>
          {subtitle}
        </p>
      </header>

      <div
        className={styles.switch}
        role="radiogroup"
        aria-label="Account"
        data-hidden={step === "done" || step === "sent" || undefined}
        inert={step === "done" || step === "sent"}
      >
        <span className={styles.thumb} aria-hidden="true" />
        {(["sign-in", "sign-up"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            className={styles.option}
            onClick={() => {
              setMode(m);
              setError("");
            }}
          >
            {m === "sign-in" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>

      <div className={styles.viewport} style={height != null ? { height } : undefined} data-ready={height != null || undefined}>
        <div ref={innerRef}>
          <div key={step} className={styles.view} data-dir={dir > 0 ? "forward" : "back"}>
            {step === "email" && (
              <>
                {(onPasskey || providerList.length > 0) && (
                  <div className={styles.quick}>
                    {onPasskey && (
                      <button
                        type="button"
                        className={styles.passkey}
                        onClick={passkey}
                        data-busy={busy === "passkey" || undefined}
                        aria-busy={busy === "passkey"}
                        disabled={working}
                      >
                        <Glaze hue="teal" size={28}>
                          {Icon.passkey}
                        </Glaze>
                        <span className={styles.passkeyText}>
                          <span>Continue with a passkey</span>
                          <span className={styles.passkeyHint}>Face ID, Touch ID or a security key</span>
                        </span>
                        <span className={styles.trail} aria-hidden="true">
                          {busy === "passkey" ? <span className={styles.spinner} /> : Icon.arrow}
                        </span>
                      </button>
                    )}

                    {providerList.length > 0 && (
                      <div
                        className={styles.providers}
                        style={{ "--cols": providerList.length === 4 ? 2 : providerList.length } as CSSProperties}
                      >
                        {providerList.map((p) => (
                          <button
                            key={p}
                            type="button"
                            className={styles.provider}
                            onClick={() => provider(p)}
                            disabled={working}
                            aria-busy={busy === p}
                            aria-label={`Continue with ${PROVIDER_NAME[p]}`}
                          >
                            {busy === p ? <span className={styles.spinner} aria-hidden="true" /> : ProviderIcon[p]}
                            <span>{PROVIDER_NAME[p]}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className={styles.divider}>
                      <span>or continue with email</span>
                    </div>
                  </div>
                )}

                <form className={styles.form} onSubmit={continueWithEmail} noValidate>
                  <div
                    className={styles.field}
                    data-invalid={emailError ? "" : undefined}
                    data-shake={emailError ? shake % 2 : undefined}
                  >
                    <label htmlFor={`${id}-email`} className={styles.label}>
                      Email
                    </label>
                    <input
                      id={`${id}-email`}
                      className={styles.input}
                      type="email"
                      inputMode="email"
                      autoComplete="email webauthn"
                      spellCheck={false}
                      placeholder="you@studio.com"
                      value={email}
                      aria-invalid={emailError ? true : undefined}
                      aria-describedby={emailError ? `${id}-email-error` : undefined}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (emailError) setEmailError("");
                      }}
                    />
                    {emailError && (
                      <p id={`${id}-email-error`} className={styles.error} role="alert">
                        {emailError}
                      </p>
                    )}
                  </div>
                  <button type="submit" className={styles.primary} disabled={working}>
                    <span className={styles.primaryLabel}>Continue</span>
                    <span className={styles.primaryIcon} aria-hidden="true">
                      {Icon.arrow}
                    </span>
                  </button>
                  {onSSO && (
                    <button
                      type="button"
                      className={cn(styles.link, styles.centered)}
                      onClick={sso}
                      disabled={working}
                      aria-busy={busy === "sso"}
                    >
                      {busy === "sso" ? "Finding your company…" : "Sign in with single sign-on (SSO)"}
                    </button>
                  )}
                </form>
              </>
            )}

            {step === "details" && (
              <form className={styles.form} onSubmit={submit} noValidate>
                <button type="button" className={styles.chip} onClick={changeEmail} aria-label={`${email}, change email`}>
                  <span className={styles.avatar} aria-hidden="true">
                    {email.charAt(0).toUpperCase()}
                  </span>
                  <span className={styles.chipText}>{email}</span>
                  <span className={styles.chipEdit} aria-hidden="true">
                    {Icon.pencil}
                  </span>
                </button>

                <div className={styles.collapse} data-open={signUp || undefined} inert={!signUp}>
                  <div className={styles.collapseInner}>
                    <div className={styles.field}>
                      <label htmlFor={`${id}-name`} className={styles.label}>
                        Name <span className={styles.optional}>optional</span>
                      </label>
                      <input
                        id={`${id}-name`}
                        className={styles.input}
                        autoComplete="name"
                        placeholder="Ana Lima"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className={styles.field} data-invalid={error ? "" : undefined} data-shake={error ? shake % 2 : undefined}>
                  <div className={styles.labelRow}>
                    <label htmlFor={`${id}-password`} className={styles.label}>
                      Password
                    </label>
                    {!signUp && onForgotPassword && (
                      <button type="button" className={styles.link} onClick={() => onForgotPassword(email)}>
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className={styles.inputWrap}>
                    <input
                      id={`${id}-password`}
                      className={cn(styles.input, styles.withAction)}
                      type={reveal ? "text" : "password"}
                      autoComplete={signUp ? "new-password" : "current-password"}
                      placeholder={signUp ? "At least 8 characters" : "Your password"}
                      value={password}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={cn(error && `${id}-error`, signUp && `${id}-meter`, caps && `${id}-caps`) || undefined}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (error) setError("");
                      }}
                      onKeyDown={capsCheck}
                      onKeyUp={capsCheck}
                      onBlur={() => setCaps(false)}
                    />
                    <button
                      type="button"
                      className={styles.reveal}
                      aria-label={reveal ? "Hide password" : "Show password"}
                      aria-pressed={reveal}
                      onClick={() => setReveal((r) => !r)}
                    >
                      {reveal ? Icon.eyeOff : Icon.eye}
                    </button>
                  </div>

                  <div className={styles.collapse} data-open={signUp || undefined}>
                    <div className={styles.collapseInner}>
                      <div className={styles.meter} id={`${id}-meter`} data-score={meter.score} aria-live="polite">
                        <span className={styles.bars} aria-hidden="true">
                          {[1, 2, 3, 4].map((n) => (
                            <span key={n} data-on={meter.score >= n || undefined} style={{ "--i": n } as CSSProperties} />
                          ))}
                        </span>
                        <span className={styles.meterLabel}>{meter.label || "Use 8+ characters, mixing letters and numbers"}</span>
                      </div>
                    </div>
                  </div>

                  {caps && (
                    <p id={`${id}-caps`} className={styles.note}>
                      Caps Lock is on
                    </p>
                  )}
                  {error && (
                    <p id={`${id}-error`} className={styles.error} role="alert">
                      {error}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className={styles.primary}
                  data-busy={busy === "submit" || undefined}
                  aria-busy={busy === "submit"}
                  disabled={working}
                >
                  <span className={styles.primaryLabel} key={busy === "submit" ? "busy" : "idle"}>
                    {busy === "submit" ? (signUp ? "Creating account…" : "Signing in…") : signUp ? "Create account" : "Sign in"}
                  </span>
                  <span className={styles.primaryIcon} aria-hidden="true">
                    {busy === "submit" ? <span className={styles.spinner} /> : Icon.arrow}
                  </span>
                </button>

                {!signUp && onMagicLink && (
                  <button
                    type="button"
                    className={cn(styles.link, styles.centered)}
                    onClick={() => sendLink("details")}
                    disabled={working}
                    aria-busy={busy === "link"}
                  >
                    {busy === "link" ? "Sending link…" : "Email me a sign-in link instead"}
                  </button>
                )}
              </form>
            )}

            {step === "sent" && (
              <div className={styles.stack}>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => sendLink("sent")}
                  disabled={working || cooldown > 0}
                  aria-busy={busy === "link"}
                >
                  {busy === "link" ? "Sending…" : cooldown > 0 ? `Resend link in ${cooldown}s` : "Resend link"}
                </button>
                <button type="button" className={cn(styles.link, styles.centered)} onClick={changeEmail}>
                  Use a different email
                </button>
                {error && (
                  <p className={cn(styles.error, styles.centeredText)} role="alert">
                    {error}
                  </p>
                )}
              </div>
            )}

            {step === "done" && (
              <div className={styles.stack}>
                <button type="button" className={styles.secondary} onClick={reset}>
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {terms && signUp && (step === "email" || step === "details") && <p className={styles.terms}>{terms}</p>}
    </div>
  );
}
