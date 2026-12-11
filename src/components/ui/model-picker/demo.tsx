"use client";

import { useState } from "react";
import { ModelPicker, type PickerModel, type ReasoningEffort } from "./model-picker";

const models: PickerModel[] = [
  { id: "swift", name: "Swift", tagline: "Quick answers and drafts", speed: 5, smarts: 2, tint: "#1f9d5a" },
  { id: "balance", name: "Balance", tagline: "Everyday work, coding and writing", speed: 4, smarts: 4, tint: "#2f6fe4" },
  { id: "deep", name: "Deep", tagline: "Hard problems, long context", speed: 2, smarts: 5, badge: "New", tint: "#8a4fd8" },
  { id: "vision", name: "Vision", tagline: "Images, charts and screenshots", speed: 3, smarts: 4, tint: "#d0713a" },
];

export default function ModelPickerDemo() {
  const [model, setModel] = useState("balance");
  const [effort, setEffort] = useState<ReasoningEffort>("medium");
  return (
    <div style={{ display: "grid", gap: 14, justifyItems: "start", alignContent: "start", minHeight: 330, width: "100%", maxWidth: 360 }}>
      <ModelPicker models={models} value={model} onChange={setModel} effort={effort} onEffortChange={setEffort} />
      <p style={{ margin: 0, fontSize: 12.5, color: "var(--hv-ink-3)" }}>
        Using {models.find((m) => m.id === model)?.name} with {effort} reasoning
      </p>
    </div>
  );
}
