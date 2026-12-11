import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "feature-spotlight",
  name: "Feature Spotlight",
  description: "A landing-page feature list beside a live preview: it walks through the features on its own with a filling bar, a plate glides to the current one, its blurb unfolds, and the preview rises in out of a soft blur. Hovering holds it",
  category: "blocks",
  material: "Essential",
  exports: ["FeatureSpotlight"],
  dependencies: ["motion"],
  props: [
    { name: "features", type: "{ id, title, description, icon?, visual }[]", description: "The features. `visual` is what the preview shows for each." },
    { name: "interval", type: "number", default: "5200", description: "Milliseconds each feature stays. 0 turns autoplay off." },
    { name: "defaultValue", type: "string", description: "Feature to start on." },
    { name: "onChange", type: "(id: string) => void", description: "Called when the feature changes, by hand or on its own." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { FeatureSpotlight } from "@/components/ui/feature-spotlight/feature-spotlight";

<FeatureSpotlight
  features={[
    { id: "inbox", title: "One calm inbox", description: "…", visual: <InboxShot /> },
    { id: "insights", title: "Insights that explain", description: "…", visual: <ChartShot /> },
  ]}
/>`,
  accessibility: [
    "The list is a vertical tablist and the preview its tabpanel. Arrow keys, Home and End move between features.",
    "Autoplay holds while the pointer is over it or focus is inside it, so nothing changes under a reader.",
    "Reduced motion turns autoplay off and swaps the preview with a plain fade.",
  ],
};

export default meta;
