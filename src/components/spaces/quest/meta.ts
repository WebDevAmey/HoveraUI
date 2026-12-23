import type { SpaceMeta } from "@/registry/types";

const meta: SpaceMeta = {
  slug: "quest",
  name: "Quest",
  description: "A calendar workspace that plans with you: type a sentence, drag a task, sweep a dial, and the day fills itself in",
  kind: "workspaces",
  export: "Quest",
  posters: [
    { src: "/spaces/quest.webp", alt: "Quest's week view in deep garnet, with bright events, a task tray and a day dial" },
    { src: "/spaces/quest-dark.webp", alt: "The same week in Malachite, dark" },
  ],
  screens: [
    {
      name: "Calendar",
      description: "Day, week, month, year and agenda views, with a ribbon above them that shows how full each week is.",
    },
    { name: "Team", description: "Everyone's day on one line, in their own time zone, with the best shared slots already found." },
    {
      name: "Time off",
      description:
        "A year to sweep across. It spots the holidays where one day of leave buys a long break, and keeps every request with its status.",
    },
    { name: "Timesheet", description: "A running timer, and what you planned each day above what you actually worked." },
    { name: "Insights", description: "Where the hours went, how much focus survived, and which days ran too long." },
  ],
  moments: [
    {
      name: "Write it down",
      description: "Type “lunch with Maya Friday 1pm” in the composer and watch the slot appear on the grid as you type.",
    },
    {
      name: "Shape an event",
      description:
        "Repeats, reminders, travel time, a checklist and guests in their own time zones, with a strip of the day to slide the event along.",
    },
    {
      name: "Drag a task in",
      description: "Pull a task from the tray onto the week. Drag it back to unschedule it, or press Place all to let Quest find the gaps.",
    },
    { name: "Sweep the dial", description: "Drag around the day dial to book time on a 24-hour face." },
    {
      name: "Change the finish",
      description: "Garnet, Sapphire, Malachite and Amethyst, each light or dark. The new one opens in a circle from where you clicked.",
    },
    { name: "Hold to delete", description: "Deleting takes a short hold, and everything can be undone with ⌘Z." },
    { name: "Focus", description: "Start focus on any event for a full-window timer." },
  ],
  usage: `"use client";

import dynamic from "next/dynamic";

const Quest = dynamic(
  () => import("@/components/spaces/quest/quest").then((m) => m.Quest),
  { ssr: false },
);

export default function CalendarPage() {
  return <Quest />;
}`,
  accessibility: [
    "Single keys do the common things: D, W, M, Y and A change view, T goes to today, N starts a new event, I opens the inbox, ⌘K opens the palette and ? lists the rest.",
    "Focused events move with Alt and the arrow keys, Enter opens one and E edits it, so nothing depends on dragging.",
    "Dialogs are native, so focus stays inside and Escape closes them.",
    "Colours are checked for colour-blind separation in light and dark, and every category is also named.",
    "With reduced motion on, movement is dropped and fades stay.",
    "On touch screens you tap to create and edit. Dragging needs a mouse or trackpad.",
  ],
  dependencies: ["motion", "zustand", "sonner", "@fontsource-variable/mona-sans"],
};

export default meta;
