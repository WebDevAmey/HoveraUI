import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "bar-chart-card",
  name: "Bar Chart Card",
  description: "A quiet run of flat columns, one in colour; point at a bar and its value takes the headline",
  category: "charts",
  material: "Essential",
  exports: ["BarChartCard"],
  props: [
    { name: "title", type: "string", description: "What is measured, above the headline." },
    { name: "data", type: "{ label, value, name? }[]", description: "One bar each. name is the long form for the headline and screen readers." },
    { name: "highlight", type: "number", description: "Index of the bar in colour when nothing is hovered. Defaults to the last." },
    { name: "goal", type: "number", description: "Draws a dashed target line; the hovered day reads over or under it." },
    { name: "format", type: "(value: number) => string", description: "Formats the headline and goal." },
    { name: "caption", type: "(total, mean) => string", description: "A line under the headline." },
    { name: "color", type: "string", default: '"#e8600c"', description: "Colour of the bar in focus." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { BarChartCard } from "@/components/ui/bar-chart-card/bar-chart-card";

<BarChartCard
  title="Focus time this week"
  data={days}
  goal={240}
  format={(min) => \`\${Math.floor(min / 60)}h \${min % 60}m\`}
/>`,
  accessibility: [
    "Every bar is a button named with its day and value, and whether it met the goal; Tab walks the week.",
    "The hit area is the whole column, so short bars are as easy to point at as tall ones.",
    "A hidden table carries every value.",
    "Reduced motion fades the bars in instead of raising them.",
  ],
};

export default meta;
