"use client";

import { AreaChartCard, type AreaRange } from "./area-chart-card";

// A seeded random walk with a weekly rhythm and a gentle upward drift, so the page renders the
// same on server and client and the line looks like real trading rather than a sine wave.
function series(count: number, base: number, drift: number, seed: number, start: Date, unit: "day" | "week") {
  let state = seed;
  const random = () => ((state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296);
  let level = base;
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i * (unit === "week" ? 7 : 1));
    level += drift + (random() - 0.48) * base * 0.09;
    const weekend = unit === "day" && (date.getDay() === 0 || date.getDay() === 6) ? 0.82 : 1;
    const value = Math.round(level * weekend * (0.96 + random() * 0.08));
    const label = date.toLocaleDateString("en-US", unit === "day" && count <= 7 ? { weekday: "short" } : { month: "short", day: "numeric" });
    return { label, value };
  });
}

const ranges: AreaRange[] = [
  { id: "7d", label: "7D", points: series(7, 4900, 90, 7, new Date(2026, 10, 30), "day"), change: 0.124, period: "vs last week" },
  { id: "30d", label: "30D", points: series(30, 4300, 26, 42, new Date(2026, 10, 7), "day"), change: 0.082, period: "vs last month" },
  { id: "90d", label: "90D", points: series(13, 31000, 260, 11, new Date(2026, 8, 7), "week"), change: -0.031, period: "vs last quarter" },
];

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const tick = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 0 });

export default function Demo() {
  return <AreaChartCard title="Revenue" ranges={ranges} defaultRange="30d" format={(v) => money.format(v)} formatTick={(v) => tick.format(v)} />;
}
