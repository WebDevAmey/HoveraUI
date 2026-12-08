"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CommandMenu, type CommandGroup } from "./command-menu";

const icon = (d: string) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const groups: CommandGroup[] = [
  {
    heading: "Suggestions",
    items: [
      { id: "new", label: "New issue", icon: icon("M8 3.5v9M3.5 8h9"), shortcut: ["C"] },
      { id: "ask", label: "Ask AI", icon: icon("M8 2.5 9.3 6.7 13.5 8 9.3 9.3 8 13.5 6.7 9.3 2.5 8 6.7 6.7z"), shortcut: ["⌘", "J"], keywords: ["assistant", "chat"] },
      { id: "docs", label: "Search documentation", icon: icon("M4 2.5h5l3 3v8H4zM9 2.5v3h3"), hint: "Docs" },
    ],
  },
  {
    heading: "Go to",
    items: [
      { id: "inbox", label: "Inbox", icon: icon("M2.5 9.5h3l1 1.5h3l1-1.5h3M3.5 4h9l1 5.5v3h-11v-3z"), shortcut: ["G", "I"] },
      { id: "projects", label: "Projects", icon: icon("M2.5 4.5h4l1 1.5h6v6.5h-11z"), shortcut: ["G", "P"] },
      { id: "cycles", label: "Current cycle", icon: icon("M13 8a5 5 0 1 1-1.5-3.5M13 3v2.5h-2.5"), hint: "Team" },
    ],
  },
  {
    heading: "Preferences",
    items: [
      {
        id: "theme",
        label: "Change theme…",
        icon: icon("M8 2.5a5.5 5.5 0 1 0 0 11V2.5Z"),
        keywords: ["dark", "light", "appearance"],
        page: {
          placeholder: "Pick a theme…",
          groups: [
            {
              items: [
                { id: "light", label: "Light", icon: icon("M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5") },
                { id: "dark", label: "Dark", icon: icon("M13 9.5A5.5 5.5 0 1 1 6.5 3a4.5 4.5 0 0 0 6.5 6.5Z") },
                { id: "system", label: "Match system", icon: icon("M2.5 3.5h11v7h-11zM6 13.5h4") },
              ],
            },
          ],
        },
      },
      {
        id: "workspace",
        label: "Switch workspace…",
        icon: icon("M3 5.5 8 3l5 2.5L8 8zM3 8.5 8 11l5-2.5M3 11.5 8 14l5-2.5"),
        page: {
          placeholder: "Find a workspace…",
          groups: [
            {
              heading: "Workspaces",
              items: [
                { id: "w-north", label: "Northwind", hint: "12 members" },
                { id: "w-fern", label: "Fernhill Studio", hint: "4 members" },
                { id: "w-orbit", label: "Orbit Labs", hint: "31 members" },
              ],
            },
          ],
        },
      },
    ],
  },
];

export default function Demo() {
  const [last, setLast] = useState<{ label: string; n: number } | null>(null);
  return (
    <div style={{ display: "grid", justifyItems: "center", alignContent: "start", gap: 14, width: "min(100%, 560px)" }}>
      <CommandMenu groups={groups} autoFocus={false} onRun={(item) => setLast((p) => ({ label: item.label, n: (p?.n ?? 0) + 1 }))} />
      <div style={{ height: 20, font: "13px/20px var(--hv-font-sans)", color: "var(--hv-ink-3)" }} aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          {last && (
            <motion.span
              key={last.n}
              style={{ display: "inline-block" }}
              initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
            >
              Ran <span style={{ color: "var(--hv-ink)" }}>{last.label}</span>
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
