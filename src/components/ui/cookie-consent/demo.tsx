"use client";

import { useState } from "react";
import { CookieConsent, type CookieDecision } from "./cookie-consent";

export default function CookieConsentDemo() {
  const [last, setLast] = useState<{ how: CookieDecision; on: number } | null>(null);
  return (
    <div style={{ width: "100%", maxWidth: 420, display: "grid", gap: 12 }}>
      <CookieConsent
        onDecide={(choices, how) => setLast({ how, on: Object.values(choices).filter(Boolean).length })}
      />
      <p style={{ margin: 0, minHeight: 18, fontSize: 12.5, color: "var(--hv-ink-3)" }}>
        {last ? `Saved: ${last.how}, ${last.on} on. Tap the cookie to change it.` : "Try Customise, then Accept all."}
      </p>
    </div>
  );
}
