"use client";

import { ThinkingOrb, thinkingOrbVariants } from "./thinking-orb";

export default function Demo() {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(5, 1fr)",
        gap: 8,
        width: "min(100%, 380px)",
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
