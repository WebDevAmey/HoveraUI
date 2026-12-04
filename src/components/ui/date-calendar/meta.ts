import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "date-calendar",
  name: "Date Calendar",
  description: "A month calendar for one day or a range, with a selection pill that glides between days and a caption that zooms out to months and years",
  category: "essentials",
  material: "Essential",
  exports: ["DateCalendar"],
  props: [
    { name: "mode", type: '"single" | "range"', default: '"single"', description: "Pick one day, or a start and end day." },
    { name: "value", type: "Date | null | DateRange", description: "Controlled selection. A Date in single mode, { from, to } in range mode." },
    { name: "defaultValue", type: "Date | null | DateRange", description: "Initial selection when uncontrolled." },
    { name: "onChange", type: "(value) => void", description: "Called with the new Date or DateRange." },
    { name: "min", type: "Date", description: "Earliest selectable day. Earlier months can't be navigated to." },
    { name: "max", type: "Date", description: "Latest selectable day." },
    { name: "isDateDisabled", type: "(date: Date) => boolean", description: "Disable individual days, like weekends or booked dates." },
    { name: "isDateMarked", type: "(date: Date) => boolean", description: "Mark days with a small corner dot, for notes, reminders or saved days." },
    { name: "weekStartsOn", type: "0 | 1", default: "1", description: "0 starts weeks on Sunday, 1 on Monday." },
    { name: "locale", type: "string", default: '"en-US"', description: "Locale for month and weekday names and spoken labels." },
    { name: "defaultMonth", type: "Date", description: "The month shown first. Falls back to the selection, then today." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { DateCalendar, type DateRange } from "@/components/ui/date-calendar/date-calendar";

const [date, setDate] = useState<Date | null>(null);
<DateCalendar value={date} onChange={setDate} />

const [stay, setStay] = useState<DateRange>({ from: null, to: null });
<DateCalendar mode="range" value={stay} onChange={setStay} min={new Date()} />`,
  accessibility: [
    "The days are a grid with one tab stop. Arrow keys move by day and week, Home and End jump to the week's edges, Page Up and Page Down change month, and Shift with them changes year.",
    "Every day is a button named with its full date, plus today, range start, range end or unavailable where they apply. Today carries aria-current=\"date\".",
    "Marked days add \"has a note\" to their spoken label, so the dot is never the only signal.",
    "Unavailable days stay focusable with aria-disabled so keyboard travel never skips, but they can't be picked.",
    "The caption opens month and year pickers. Escape steps back out. The visible month is announced in a status region when it changes.",
    "Every month renders six weeks, so the card and the controls under it never shift.",
    "Reduced motion swaps slides, zooms and pops for short fades.",
  ],
  variants: [
    { name: "Reminders", description: "The demo pairs either mode with a note field. Saved days get a dot through isDateMarked." },
    { name: "Single", description: "One pill glides between days. Click an outside day to jump to its month." },
    { name: "Range", description: "Pick a start, hover to preview, pick an end. The band fills outward from the start." },
  ],
  tall: true,
};

export default meta;
