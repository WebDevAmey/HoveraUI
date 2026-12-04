import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "ring-chart-card",
  name: "Ring Chart Card",
  description: "Parts of a whole on a glossy ring that sweeps in once; hover or pin a part to lift it and bring its figure to the centre",
  category: "charts",
  material: "Essential",
  exports: ["RingChartCard"],
  props: [
    { name: "title", type: "string", description: "What the whole is." },
    { name: "segments", type: "{ label, value, color? }[]", description: "Parts in a fixed order. Colours follow a validated order: blue, orange, teal, pink." },
    { name: "capacity", type: "number", description: "The whole to measure against. The leftover shows as free track." },
    { name: "remainderLabel", type: "string", default: '"Free"', description: "Legend name for the leftover." },
    { name: "format", type: "(value: number) => string", description: "Formats every figure." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { RingChartCard } from "@/components/ui/ring-chart-card/ring-chart-card";

<RingChartCard
  title="Storage"
  capacity={256}
  format={(gb) => \`\${gb} GB\`}
  segments={[
    { label: "Photos", value: 84 },
    { label: "Apps", value: 52 },
  ]}
/>`,
  accessibility: [
    "The legend is always there and names every part with its value, so colour is never the only key.",
    "Legend rows are buttons: focus or hover previews a part, a click pins it (aria-pressed). The centre figure is announced.",
    "A hidden table carries each part's value and share.",
    "The four colours pass colour-blind separation and 3:1 contrast on light and dark cards. Reduced motion skips the sweep and the lift.",
  ],
};

export default meta;
