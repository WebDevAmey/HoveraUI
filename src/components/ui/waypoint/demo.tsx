"use client";

import { useEffect, useState } from "react";
import { Waypoint } from "./waypoint";

const route: [number, number][] = [
  [28, 168],
  [92, 178],
  [128, 112],
  [84, 52],
  [168, 28],
  [232, 84],
  [262, 160],
  [340, 176],
  [372, 106],
  [342, 48],
  [450, 40],
];

const stops = [
  { id: "bakery", name: "Marlow Bakery", detail: "Packed and handed over", at: 0, minutes: 0 },
  { id: "bridge", name: "Canal Bridge", detail: "Picking up one more order", at: 0.34, minutes: 9 },
  { id: "market", name: "Old Market", detail: "Slow traffic on the way there", at: 0.68, minutes: 21 },
  { id: "home", name: "14 Linden Row", detail: "Ivo will ring the top bell", at: 1, minutes: 32 },
];

export default function WaypointDemo() {
  const [progress, setProgress] = useState(0.26);

  // Stands in for live updates from a courier.
  useEffect(() => {
    const timer = window.setInterval(() => setProgress((p) => (p >= 1 ? 1 : Math.min(1, p + 0.012))), 1400);
    return () => window.clearInterval(timer);
  }, []);

  return <Waypoint route={route} stops={stops} progress={progress} startsAt={18 * 60 + 8} slow={[0.44, 0.6]} delay={progress > 0.46 ? 4 : 0} />;
}
