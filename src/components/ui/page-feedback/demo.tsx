"use client";

import { useState } from "react";
import { PageFeedback } from "./page-feedback";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function PageFeedbackDemo() {
  const [key, setKey] = useState(0);
  return (
    <div style={{ width: "100%", maxWidth: 460, display: "grid", gap: 12 }}>
      <PageFeedback
        key={key}
        onSubmit={async () => {
          await wait(900);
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
