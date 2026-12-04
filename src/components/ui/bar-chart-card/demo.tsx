"use client";

import { BarChartCard } from "./bar-chart-card";

const week = [
  { label: "Mon", name: "Monday", value: 232 },
  { label: "Tue", name: "Tuesday", value: 268 },
  { label: "Wed", name: "Wednesday", value: 198 },
  { label: "Thu", name: "Thursday", value: 287 },
  { label: "Fri", name: "Friday", value: 254 },
  { label: "Sat", name: "Saturday", value: 96 },
  { label: "Sun", name: "Sunday", value: 64 },
];

const time = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
};

export default function Demo() {
  return (
    <BarChartCard
      title="Focus time this week"
      data={week}
      highlight={4}
      goal={240}
      max={360}
      format={time}
      caption={(_, mean) => `Daily average ${time(mean)} · goal met ${week.filter((d) => d.value >= 240).length} of ${week.length} days`}
    />
  );
}
