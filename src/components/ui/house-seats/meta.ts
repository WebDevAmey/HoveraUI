import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "house-seats",
  name: "House Seats",
  description:
    "Choose seats on a curved plan. Seats swell and shuffle around the pointer, a dotted sight line runs from the one under it to the stage, and the photo turns to show the view from there. Picks drop into a row of tickets as the total rolls",
  category: "blocks",
  material: "Daylight",
  exports: ["HouseSeats"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "tiers", type: "{ id, name, price, color, rows }[]", description: "Price tiers from the stage back. Their rows make the plan." },
    { name: "view", type: "{ src, alt }", description: "A straight-on photo of the stage." },
    { name: "taken", type: "string[]", default: "[]", description: 'Sold seats, such as "B4".' },
    { name: "defaultSelected", type: "string[]", default: "[]", description: "Seats picked at the start." },
    { name: "max", type: "number", default: "6", description: "Most seats one person can pick." },
    { name: "currency", type: "string", default: '"USD"', description: "ISO currency code." },
    { name: "locale", type: "string", default: '"en-US"', description: "Used to format prices." },
    { name: "onChange", type: "(seats: HouseSeat[]) => void", description: "Called when the picks change." },
    { name: "onReserve", type: "(seats: HouseSeat[]) => Promise<boolean | void>", description: "Called by Reserve. Resolve to false if the seats went." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root. Give each plan on a page its own id." },
  ],
  usage: `import { HouseSeats } from "@/components/ui/house-seats/house-seats";

<HouseSeats
  tiers={[
    { id: "front", name: "Front stalls", price: 84, color: "#f3b84e", rows: 2 },
    { id: "rear", name: "Rear stalls", price: 38, color: "#a6a0ea", rows: 3 },
  ]}
  taken={["A2", "B5"]}
  view={{ src: "/stage.jpg", alt: "The stage from your seat" }}
  onReserve={(seats) => hold(seats)}
/>`,
  accessibility: [
    "The plan is one tab stop: arrows move along and between rows, Enter or Space picks a seat.",
    "Each seat reads out its row, number, price and whether it is taken.",
    "Taps go to the nearest seat, so the small dots stay easy to hit on a phone.",
    "Reduced motion keeps the seats still and cuts the view straight to the new seat.",
  ],
};

export default meta;
