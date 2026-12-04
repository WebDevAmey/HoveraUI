import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "area-chart-card",
  name: "Area Chart Card",
  description: "One series over time on a soft wash of its colour, with a headline total, a range switch that redraws the line, and a crosshair you can drive with the keys",
  category: "charts",
  material: "Essential",
  exports: ["AreaChartCard"],
  props: [
    { name: "title", type: "string", description: "What is measured, above the headline." },
    { name: "ranges", type: "{ id, label, points, change?, period? }[]", description: "One entry per range. points are { label, value }; change is a fraction (0.12 is +12%)." },
    { name: "defaultRange", type: "string", description: "Range shown first. Defaults to the last." },
    { name: "format", type: "(value: number) => string", description: "Formats the headline and tooltip." },
    { name: "formatTick", type: "(value: number) => string", description: "Formats the y-axis. Defaults to a compact number." },
    { name: "color", type: "string", default: '"#0a84ff"', description: "Series colour." },
    { name: "rolling", type: "boolean", default: "true", description: "Roll the headline, change, ticks and tooltip digit by digit when they change. false swaps them instead." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { AreaChartCard } from "@/components/ui/area-chart-card/area-chart-card";

<AreaChartCard
  title="Revenue"
  format={(v) => usd.format(v)}
  ranges={[
    { id: "7d", label: "7D", points: week, change: 0.12, period: "vs last week" },
    { id: "30d", label: "30D", points: month, change: 0.08, period: "vs last month" },
  ]}
/>`,
  accessibility: [
    "The plot is focusable: left and right arrows, Home and End step through the points, and the tooltip is announced.",
    "A hidden table carries every point, so nothing is only in the drawing.",
    "The change badge says its direction with an arrow and a sign, not by colour alone.",
    "The range switch is a radio group. Reduced motion swaps the draw-in for a fade and sets rolling digits straight to their value.",
    "Rolling figures keep their text for screen readers; the turning digits are hidden from them.",
  ],
};

export default meta;
