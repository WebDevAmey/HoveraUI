import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "house-seats",
  name: "House Seats",
  description:
    "Pick seats in a 3D model of the hall, then sit in one. The camera drops into the seat, the house lights go down, and you see the stage past the people in front of you. Step from seat to seat, look around, and compare views on the tickets",
  category: "blocks",
  material: "Physical",
  exports: ["HouseSeats"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "tiers", type: "{ id, name, price, color, rows, balcony? }[]", description: "Price tiers from the stage back. Their rows build the hall, and balcony puts them upstairs. Colours are six-digit hex." },
    { name: "taken", type: "string[]", default: "[]", description: 'Sold seats, such as "B4". Someone is sitting in each.' },
    { name: "defaultSelected", type: "string[]", default: "[]", description: "Seats picked at the start." },
    { name: "max", type: "number", default: "6", description: "Most seats one person can pick." },
    { name: "currency", type: "string", default: '"USD"', description: "ISO currency code." },
    { name: "locale", type: "string", default: '"en-US"', description: "Used to format prices." },
    { name: "onChange", type: "(seats: HouseSeat[]) => void", description: "Called when the picks change." },
    { name: "onSit", type: "(seat: HouseSeat | null) => void", description: "Called when someone sits in a seat to see its view, and with null when they stand up." },
    { name: "onReserve", type: "(seats: HouseSeat[]) => Promise<boolean | void>", description: "Called by Reserve. Resolve to false if the seats went." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root. Give each plan on a page its own id." },
  ],
  usage: `import { HouseSeats } from "@/components/ui/house-seats/house-seats";

<HouseSeats
  tiers={[
    { id: "front", name: "Front", price: 84, color: "#c8323a", rows: 2 },
    { id: "balcony", name: "Balcony", price: 38, color: "#3f7f8c", rows: 2, balcony: true },
  ]}
  taken={["A2", "B5"]}
  onReserve={(seats) => hold(seats)}
/>`,
  accessibility: [
    "The hall is one tab stop: arrows move along and between rows, Enter or Space picks a seat.",
    "Each seat reads out its row, number, price, distance and side, and whether it is taken.",
    "Dragging is never required: buttons sit you down, move you a seat or a row at a time, and stand you up. Escape stands up too.",
    "Taps go to the nearest seat, so small seats stay easy to hit on a phone.",
    "Reduced motion cuts straight to each view and keeps the audience still.",
    "Without WebGL the seats become a flat plan that works the same way.",
  ],
};

export default meta;
