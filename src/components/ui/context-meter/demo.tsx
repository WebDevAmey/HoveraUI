"use client";

import { useState } from "react";
import { ContextMeter, type ContextSegment } from "./context-meter";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const start: ContextSegment[] = [
  { id: "system", label: "System prompt", tokens: 6200 },
  { id: "tools", label: "Tools", tokens: 11800 },
  { id: "files", label: "Files", tokens: 38400 },
  { id: "chat", label: "Messages", tokens: 52600 },
];

export default function ContextMeterDemo() {
  const [segments, setSegments] = useState(start);

  function send() {
    setSegments((prev) =>
      prev.map((s) => (s.id === "chat" ? { ...s, tokens: s.tokens + 14000 + Math.round(Math.random() * 6000) } : s)),
    );
  }

  return (
    <div style={{ display: "grid", gap: 12, minHeight: 330, alignContent: "end", width: "100%", maxWidth: 340 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <ContextMeter
          segments={segments}
          limit={200_000}
          onCompact={async () => {
            await wait(900);
            setSegments((prev) => prev.map((s) => (s.id === "chat" ? { ...s, tokens: Math.round(s.tokens * 0.18) } : s)));
          }}
        />
        <button
          type="button"
          onClick={send}
          style={{ height: 30, padding: "0 12px", border: 0, borderRadius: 99, background: "var(--hv-sunken)", boxShadow: "inset 0 0 0 1px var(--hv-line)", color: "var(--hv-ink-2)", font: "inherit", fontSize: 12.5, cursor: "pointer" }}
        >
          Send a message
        </button>
      </div>
    </div>
  );
}
