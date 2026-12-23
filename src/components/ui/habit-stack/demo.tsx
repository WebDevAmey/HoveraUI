"use client";

import { HabitStack, type StackDay, type StackHabit } from "./habit-stack";

const habits: StackHabit[] = [
  { id: "water", name: "Drink water", goal: 8, unit: "glasses", control: "fill", colors: { card: "#cfe0ff", accent: "#2b62f0", ink: "#0c1f55" } },
  { id: "read", name: "Read", goal: 20, unit: "minutes", control: "dial", colors: { card: "#ffd84d", accent: "#f2a900", ink: "#3b2900" } },
  { id: "walk", name: "Walk", goal: 6000, step: 250, unit: "steps", control: "track", colors: { card: "#b9ec8f", accent: "#2f9e52", ink: "#12361c" } },
  { id: "sleep", name: "Bed by eleven", goal: 1, unit: "Tonight", control: "eclipse", colors: { card: "#ffc2dc", accent: "#5b3fd6", ink: "#1d1247" } },
];

const past: [number, number, number, number][] = [
  [8, 20, 6000, 1],
  [8, 20, 3500, 1],
  [5, 0, 6000, 0],
  [8, 20, 6000, 1],
  [8, 20, 6000, 1],
  [8, 20, 6000, 1],
  [3, 0, 0, 0],
];

const history: StackDay[] = past.map(([water, read, walk, sleep], n) => ({ date: `2026-12-${18 + n}`, values: { water, read, walk, sleep } }));

export default function HabitStackDemo() {
  return <HabitStack habits={habits} history={history} />;
}
