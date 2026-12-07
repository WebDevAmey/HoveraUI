"use client";

import { useState } from "react";
import { CodeInput } from "./code-input";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function Demo() {
  const [round, setRound] = useState(0);

  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 14 }}>
      <CodeInput
        key={round}
        hint="Try 424242, or any other code to see it fail"
        onComplete={async (code) => {
          await wait(900);
          return code === "424242";
        }}
      />
      <button
        type="button"
        onClick={() => setRound((n) => n + 1)}
        style={{
          border: 0,
          background: "none",
          padding: "4px 8px",
          font: "500 12.5px/1 var(--hv-font-sans)",
          color: "var(--hv-ink-3)",
          cursor: "pointer",
        }}
      >
        Reset
      </button>
    </div>
  );
}
