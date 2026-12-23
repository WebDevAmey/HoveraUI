import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "habit-stack",
  name: "Habit Stack",
  description:
    "A habit tracker as a wallet of colour cards, each with its own gesture: pull water up, wind a dial, roll a ball over hills, slide the moon across the sun. A finished card drops to the back and the next one opens",
  category: "cards",
  material: "Tactile",
  exports: ["HabitStack"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "habits", type: "{ id, name, goal, unit, step?, control, colors }[]", description: 'control is "fill", "dial", "track" or "eclipse". Eclipse is for yes or no habits with a goal of 1. Three to five fit well.' },
    { name: "history", type: "{ date, values }[]", description: "One entry per day, oldest first, ending with today. The last seven are shown. values holds amounts by habit id." },
    { name: "locale", type: "string", default: '"en-US"', description: "Used to name the days." },
    { name: "onChange", type: "(day: StackDay) => void", description: "Called when an amount settles, on any day." },
    { name: "onDayDone", type: "(day: StackDay) => void", description: "Called when the last habit of a day reaches its goal." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { HabitStack } from "@/components/ui/habit-stack/habit-stack";

<HabitStack
  habits={[
    {
      id: "water",
      name: "Drink water",
      goal: 8,
      unit: "glasses",
      control: "fill",
      colors: { card: "#cfe0ff", accent: "#2b62f0", ink: "#0c1f55" },
    },
  ]}
  history={[{ date: "2026-12-24", values: { water: 3 } }]}
  onChange={(day) => save(day)}
/>`,
  accessibility: [
    "Fill, dial and track are sliders: arrow keys move one step, Home and End jump to empty and the goal. Eclipse is a switch that Enter or Space flips.",
    "Card tabs are buttons that say whether they are open, and closed cards cannot be tabbed into.",
    "Each day button reads out how much was done, and what is left is announced as it changes.",
    "Reduced motion sets every control straight to its value, with no waves, coasting or fanning.",
  ],
};

export default meta;
