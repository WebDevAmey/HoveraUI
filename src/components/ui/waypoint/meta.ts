import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "waypoint",
  name: "Waypoint",
  description:
    "Follow a delivery along its route. The line draws itself up to now, and dragging the marker looks back or ahead: it steers round the bends, stops swell and tick as it passes, the next one unfolds, and the clock rolls with it until one tap returns to live",
  category: "feedback",
  material: "Daylight",
  exports: ["Waypoint"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "route", type: "[number, number][]", description: "Points the line bends through, in a 480 by 210 box." },
    { name: "stops", type: "{ id, name, detail?, at, minutes }[]", description: "Stops from start to finish. at runs from 0 to 1 along the route." },
    { name: "progress", type: "number", description: "Where the trip is now, 0 to 1." },
    { name: "startsAt", type: "number", description: "Clock time of the start, in minutes after midnight." },
    { name: "delay", type: "number", default: "0", description: "Minutes behind plan. Moves every time still to come." },
    { name: "slow", type: "[number, number]", description: "Stretch of the route with slow traffic." },
    { name: "onScrub", type: "(progress: number | null) => void", description: "Called while looking along the route, and with null on return to live." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { Waypoint } from "@/components/ui/waypoint/waypoint";

<Waypoint
  route={[[28, 168], [128, 112], [262, 160], [450, 40]]}
  stops={[
    { id: "shop", name: "Marlow Bakery", at: 0, minutes: 0 },
    { id: "home", name: "14 Linden Row", at: 1, minutes: 32 },
  ]}
  progress={courier.progress}
  startsAt={18 * 60 + 8}
/>`,
  accessibility: [
    "The route is one slider: arrows look along it, Shift moves further, Home and End go to the ends, Escape returns to live.",
    "Every stop is a button with its name and time, so the trip can be read without the map.",
    "New arrival times are announced while live, and stay quiet while you look around.",
    "Reduced motion places the marker at once and removes the pulse.",
  ],
};

export default meta;
