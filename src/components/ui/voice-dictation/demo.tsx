"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { VoiceDictation } from "./voice-dictation";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const lines = [
  "Draft a short note to the team about moving Thursday's review to Friday morning.",
  "Summarise the three main risks from the launch plan in plain language.",
  "Turn yesterday's call notes into a tidy list of action items with owners.",
];

export default function VoiceDictationDemo() {
  const [notes, setNotes] = useState<{ id: number; text: string }[]>([]);

  return (
    <div
      style={{
        display: "grid",
        gap: 10,
        width: "100%",
        maxWidth: 400,
        padding: 12,
        borderRadius: 20,
        background: "var(--hv-raised)",
        boxShadow: "inset 0 0 0 1px var(--hv-line), 0 12px 30px -16px rgb(20 20 30 / 0.25)",
      }}
    >
      <div style={{ minHeight: 76, padding: "6px 6px 0", fontSize: 14.5, lineHeight: 1.55, color: "var(--hv-ink)" }}>
        {notes.length === 0 && <span style={{ color: "var(--hv-ink-3)" }}>Tap the mic and say what you need…</span>}
        <AnimatePresence initial={false}>
          {notes.slice(-1).map((note) => (
            <motion.p key={note.id} style={{ margin: 0 }}>
              {note.text.split(" ").map((word, n) => (
                <motion.span
                  key={n}
                  initial={{ opacity: 0, filter: "blur(4px)", y: 4 }}
                  animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                  transition={{ duration: 0.32, delay: n * 0.035, ease: [0.23, 1, 0.32, 1] }}
                  style={{ display: "inline-block", whiteSpace: "pre" }}
                >
                  {word}{" "}
                </motion.span>
              ))}
            </motion.p>
          ))}
        </AnimatePresence>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", minHeight: 44 }}>
        <VoiceDictation
          transcribe={async () => {
            await wait(1100);
            return lines[notes.length % lines.length];
          }}
          onTranscript={(text) => setNotes((n) => [...n, { id: Date.now(), text }])}
        />
      </div>
    </div>
  );
}
