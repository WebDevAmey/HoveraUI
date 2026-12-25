"use client";

import { HouseSeats } from "./house-seats";

const tiers = [
  { id: "front", name: "Front", price: 84, color: "#c8323a", rows: 2 },
  { id: "stalls", name: "Stalls", price: 62, color: "#c9772f", rows: 3 },
  { id: "balcony", name: "Balcony", price: 38, color: "#3f7f8c", rows: 2, balcony: true },
];

const taken = [
  "A2", "A3", "A6", "B1", "B5", "B8", "C3", "C4", "C10", "D2", "D5", "D6", "D11", "D12",
  "E1", "E5", "E9", "E10", "E14", "F3", "F4", "F8", "F13", "F14", "F18", "G2", "G6", "G7", "G11", "G16", "G17",
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function HouseSeatsDemo() {
  return <HouseSeats tiers={tiers} taken={taken} defaultSelected={["D7"]} onReserve={() => wait(1100).then(() => true)} />;
}
