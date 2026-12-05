"use client";

import { ThinkingOrb, thinkingOrbVariants } from "./thinking-orb";

export default function Demo() {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(64px, 1fr))",
        gap: 12,
        width: "min(100%, 520px)",
        color: "var(--hv-ink-2)",
      }}
    >
      {thinkingOrbVariants.map((variant) => (
        <div
          key={variant}
          title={variant}
          style={{ display: "grid", placeItems: "center", aspectRatio: "1", borderRadius: 14 }}
        >
          <ThinkingOrb variant={variant} size={28} label={`Thinking (${variant})`} />
        </div>
      ))}
    </div>
  );
}
