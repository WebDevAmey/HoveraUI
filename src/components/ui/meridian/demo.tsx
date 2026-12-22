"use client";

import { Meridian } from "./meridian";

const cities = [
  { id: "lis", name: "Lisbon", timeZone: "Europe/Lisbon" },
  { id: "nyc", name: "New York", timeZone: "America/New_York" },
  { id: "blr", name: "Bengaluru", timeZone: "Asia/Kolkata" },
  { id: "tyo", name: "Tokyo", timeZone: "Asia/Tokyo" },
];

export default function MeridianDemo() {
  return <Meridian cities={cities} date="2027-03-04" defaultHour={16} />;
}
