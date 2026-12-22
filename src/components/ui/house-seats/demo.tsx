"use client";

import { HouseSeats } from "./house-seats";

const tiers = [
  { id: "front", name: "Front stalls", price: 84, color: "#f3b84e", rows: 2 },
  { id: "stalls", name: "Stalls", price: 62, color: "#ee9080", rows: 2 },
  { id: "rear", name: "Rear stalls", price: 38, color: "#a6a0ea", rows: 2 },
];

const taken = ["A2", "A3", "A7", "B1", "B5", "B6", "B12", "C3", "C4", "C9", "C10", "C15", "D2", "D8", "D14", "D15", "E1", "E6", "E7", "E12", "E19", "F4", "F5", "F13", "F17", "F18"];

const view = {
  src: "https://images.unsplash.com/photo-1507924538820-ede94a04019d?auto=format&fit=crop&w=1200&q=75",
  alt: "The stage, seen from the chosen seat",
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function HouseSeatsDemo() {
  return <HouseSeats tiers={tiers} taken={taken} view={view} defaultSelected={["C7", "C8"]} onReserve={() => wait(1100).then(() => true)} />;
}
