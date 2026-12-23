"use client";

import { Teardown, type TeardownPart } from "./teardown";

const lens: TeardownPart[] = [
  {
    id: "mount",
    name: "Mount",
    spec: "Brass",
    detail: "Three lugs turn 60 degrees to lock the lens to the camera.",
    profile: [[0, 54], [10, 54], [10, 64], [18, 64]],
    at: -38,
    bore: 42,
    lugs: 3,
  },
  {
    id: "rear",
    name: "Rear element",
    spec: "Aspheric",
    detail: "Flattens the picture so the corners stay as sharp as the middle.",
    profile: [[0, 34], [6, 44], [12, 44], [17, 36], [20, 20]],
    at: -20,
    glass: true,
  },
  {
    id: "iris",
    name: "Iris",
    spec: "7 blades",
    detail: "Closes from f/1.8 to f/16. Seven curved blades keep highlights round.",
    profile: [[0, 60], [9, 60]],
    at: -8,
    bore: 48,
    blades: 7,
    ribs: 24,
  },
  {
    id: "focus",
    name: "Focus ring",
    spec: "120° throw",
    detail: "A long, damped turn from 30 cm to infinity. The ribs are cut, not moulded.",
    profile: [[0, 68], [4, 74], [30, 74], [34, 68]],
    at: 12,
    bore: 58,
    ribs: 60,
  },
  {
    id: "front",
    name: "Front element",
    spec: "52 mm",
    detail: "Gathers the light. Eleven coats keep glare down when you shoot into the sun.",
    profile: [[0, 52], [7, 56], [14, 50], [20, 36], [23, 18]],
    at: 24,
    glass: true,
  },
  {
    id: "hood",
    name: "Hood",
    spec: "Aluminium",
    detail: "Screws in to shade the glass, and takes the knock when you drop it.",
    profile: [[0, 62], [5, 66], [24, 74]],
    at: 40,
    bore: 66,
    ribs: 16,
  },
];

export default function TeardownDemo() {
  return <Teardown label="35 mm lens, taken apart" parts={lens} defaultPart="iris" />;
}
