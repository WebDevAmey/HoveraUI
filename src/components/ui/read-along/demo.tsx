"use client";

import { ReadAlong } from "./read-along";

const passages = [
  {
    id: "tide",
    title: "Before the tide",
    speaker: "Imke",
    color: "#e98a6d",
    start: 0,
    end: 13,
    text: "You learn the tide before you learn the boat. My aunt made me sit on the wall for a month, just watching the water come in and go out again.",
  },
  {
    id: "wall",
    title: "On the wall",
    speaker: "Rafe",
    color: "#7c93e8",
    start: 13,
    end: 22,
    text: "A whole month? I would have been in the water by the second morning. What were you meant to be looking for?",
  },
  {
    id: "birds",
    title: "What the birds know",
    speaker: "Imke",
    color: "#e98a6d",
    start: 22,
    end: 35,
    text: "The birds, mostly. They move up the sand a few minutes early. Once you notice that, you stop checking the clock and start checking the beach.",
  },
];

export default function ReadAlongDemo() {
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 14, width: "100%" }}>
      <ReadAlong title="Harbour conversations" passages={passages} />
      <span style={{ font: "400 13px/1.4 var(--hv-font-sans)", color: "var(--hv-ink-2)" }}>Silent demo. Pass a recording and it plays along.</span>
    </div>
  );
}
