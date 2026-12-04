"use client";

import { KanbanBoard, type KanbanCard, type KanbanColumn, type KanbanLabel, type KanbanPerson } from "./kanban-board";

const columns: KanbanColumn[] = [
  { id: "someday", title: "Someday" },
  { id: "queued", title: "Queued" },
  { id: "moving", title: "In motion" },
  { id: "checking", title: "Checking" },
  { id: "landed", title: "Landed" },
];

const people: KanbanPerson[] = [
  { id: "aiko", name: "Aiko Tanaka", hue: "teal" },
  { id: "rafael", name: "Rafael Ortiz", hue: "orange" },
  { id: "zuri", name: "Zuri Bello", hue: "violet" },
  { id: "tomas", name: "Tomas Novak", hue: "blue" },
  { id: "priya", name: "Priya Menon", hue: "pink" },
];

const tags: KanbanLabel[] = [
  { id: "fix", name: "Fix", hue: "red" },
  { id: "new", name: "New", hue: "violet" },
  { id: "polish", name: "Polish", hue: "pink" },
  { id: "platform", name: "Platform", hue: "slate" },
  { id: "writing", name: "Writing", hue: "teal" },
];

// Due dates sit around today so the board always shows something late, soon and later.
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const steps = (...items: [string, boolean][]) => items.map(([text, done], i) => ({ id: `s${i}-${text.length}`, text, done }));

const cards: KanbanCard[] = [
  { id: "1", ref: "HB-41", column: "someday", title: "Offline mode for saved trips", priority: "low", labels: ["new"], assignee: "zuri", effort: "xl" },
  { id: "2", ref: "HB-44", column: "someday", title: "Let guests split a booking", priority: "none", labels: ["new"] },
  { id: "3", ref: "HB-46", column: "someday", title: "Monthly travel recap email", priority: "low", labels: ["writing"] },
  {
    id: "4",
    ref: "HB-32",
    column: "queued",
    title: "Payment sheet freezes on slow networks",
    priority: "urgent",
    labels: ["fix"],
    assignee: "rafael",
    due: day(1),
    effort: "m",
    notes: "Seen on 3G in the field test. The spinner never resolves when the card check times out.",
    steps: steps(["Reproduce with network throttling", true], ["Add a timeout and a retry", false], ["Show a clear error state", false]),
  },
  { id: "5", ref: "HB-35", column: "queued", title: "Shareable trip itineraries", priority: "high", labels: ["new"], assignee: "aiko", effort: "l" },
  { id: "6", ref: "HB-37", column: "queued", title: "Empty states for first-time hosts", priority: "medium", labels: ["polish"], assignee: "zuri" },
  { id: "7", ref: "HB-39", column: "queued", title: "Cache map tiles near the user", priority: "medium", labels: ["platform"], assignee: "tomas", due: day(9) },
  {
    id: "8",
    ref: "HB-27",
    column: "moving",
    title: "Rebook in one tap after a cancellation",
    priority: "high",
    labels: ["new", "polish"],
    assignee: "rafael",
    due: day(3),
    effort: "l",
    notes: "Offer the three closest alternatives first. Keep the original price if the host cancelled.",
    steps: steps(["Pick alternatives on the server", true], ["Hold the original price", true], ["One-tap confirm sheet", false], ["Copy for the cancellation email", false]),
  },
  { id: "9", ref: "HB-29", column: "moving", title: "Quieter push notifications", priority: "low", labels: ["polish"], assignee: "priya", effort: "s" },
  {
    id: "10",
    ref: "HB-30",
    column: "moving",
    title: "Move image uploads to the edge",
    priority: "medium",
    labels: ["platform"],
    assignee: "tomas",
    due: day(-1),
    steps: steps(["Signed upload URLs", true], ["Backfill old photos", false]),
  },
  { id: "11", ref: "HB-22", column: "checking", title: "Help article for refunds", priority: "low", labels: ["writing"], assignee: "priya" },
  { id: "12", ref: "HB-24", column: "checking", title: "Calendar shows the wrong time zone", priority: "high", labels: ["fix"], assignee: "aiko", due: day(0) },
  {
    id: "13",
    ref: "HB-15",
    column: "landed",
    title: "Saved searches",
    priority: "medium",
    labels: ["new"],
    assignee: "priya",
    steps: steps(["Save from results", true], ["Alert on price drops", true], ["Manage list in settings", true]),
  },
  { id: "14", ref: "HB-17", column: "landed", title: "Faster app start on older phones", priority: "high", labels: ["platform"], assignee: "tomas" },
  { id: "15", ref: "HB-19", column: "landed", title: "Welcome tour for new guests", priority: "low", labels: ["polish", "writing"], assignee: "aiko" },
];

export default function Demo() {
  return <KanbanBoard title="Harbor · spring release" prefix="HB" columns={columns} people={people} labels={tags} defaultCards={cards} style={{ height: 640 }} />;
}
