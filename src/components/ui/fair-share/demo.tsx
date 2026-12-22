"use client";

import { FairShare } from "./fair-share";

const people = [
  { id: "noor", name: "Noor" },
  { id: "theo", name: "Theo" },
  { id: "mina", name: "Mina" },
  { id: "you", name: "You" },
];

export default function FairShareDemo() {
  return <FairShare total={14860} people={people} />;
}
