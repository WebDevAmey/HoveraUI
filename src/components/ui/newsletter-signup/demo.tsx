"use client";

import { useState } from "react";
import { NewsletterSignup } from "./newsletter-signup";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function NewsletterSignupDemo() {
  const [key, setKey] = useState(0);
  return (
    <div style={{ width: "100%", maxWidth: 440, display: "grid", gap: 18 }}>
      <div>
        <h3 style={{ margin: 0, fontFamily: "var(--hv-font-serif)", fontSize: 26, fontWeight: 400, letterSpacing: "-0.01em", color: "var(--hv-ink)" }}>
          Notes from the workshop
        </h3>
        <p style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.5, color: "var(--hv-ink-2)" }}>
          New components and the thinking behind them. Try an address ending in @fail.com to see it fail.
        </p>
      </div>
      <NewsletterSignup
        key={key}
        count={4218}
        avatars={["AK", "MR", "JS", "LT"]}
        onSubscribe={async (email) => {
          await wait(1100);
          return !email.endsWith("@fail.com");
        }}
      />
      <button
        type="button"
        onClick={() => setKey((k) => k + 1)}
        style={{ justifySelf: "start", padding: 0, border: 0, background: "none", color: "var(--hv-ink-3)", font: "inherit", fontSize: 12.5, cursor: "pointer" }}
      >
        Reset demo
      </button>
    </div>
  );
}
