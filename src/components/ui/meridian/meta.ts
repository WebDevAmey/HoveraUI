import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "meridian",
  name: "Meridian",
  description:
    "Find a meeting time across cities by dragging one line through every city's day. Suns and moons rise and set under it, the clocks roll, the line bends like a ribbon as it moves, and it tells you who would be up early, late or asleep",
  category: "essentials",
  material: "Daylight",
  exports: ["Meridian"],
  dependencies: ["motion"],
  props: [
    { name: "cities", type: "{ id, name, timeZone }[]", description: "Cities with their IANA zones. The first one is home." },
    { name: "date", type: "string", description: "The day as YYYY-MM-DD, so daylight saving comes out right." },
    { name: "defaultHour", type: "number", default: "15", description: "Starting hour in the first city." },
    { name: "duration", type: "number", default: "60", description: "Length of the meeting in minutes." },
    { name: "step", type: "number", default: "30", description: "Minutes the line settles on." },
    { name: "workday", type: "[number, number]", default: "[9, 18]", description: "Working hours used to judge each time." },
    { name: "onChange", type: "(start: Date) => void", description: "Called as the line moves to a new time." },
    { name: "onHold", type: "(start: Date) => void", description: "Called by Hold this time." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { Meridian } from "@/components/ui/meridian/meridian";

<Meridian
  date="2027-03-04"
  cities={[
    { id: "lis", name: "Lisbon", timeZone: "Europe/Lisbon" },
    { id: "nyc", name: "New York", timeZone: "America/New_York" },
  ]}
  onHold={(start) => createEvent(start)}
/>`,
  accessibility: [
    "The rows are one slider: arrows move a step, Page Up and Page Down move three hours, Home and End go to the ends of the day.",
    "Each move reads out the time in every city, and the verdict is announced as it changes.",
    "Keyboard moves land at once instead of gliding.",
    "Reduced motion stops the rolling clocks, the ribbon and the ripple.",
  ],
};

export default meta;
