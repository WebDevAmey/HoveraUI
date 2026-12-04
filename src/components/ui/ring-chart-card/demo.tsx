"use client";

import { RingChartCard } from "./ring-chart-card";

export default function Demo() {
  return (
    <RingChartCard
      title="Storage"
      capacity={256}
      format={(gb) => `${gb} GB`}
      segments={[
        { label: "Photos", value: 84 },
        { label: "Apps", value: 52 },
        { label: "Documents", value: 31 },
        { label: "Mail", value: 15 },
      ]}
    />
  );
}
