import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "compare-slider",
  name: "Compare Slider",
  description: "A before and after comparison for photos, redesigns or themes. The divider springs to wherever you click or drag, the grip widens and its arrows part while held, each label steps aside as the divider reaches it, a new pair of images fades in out of a soft blur, and it sweeps once on first view to show it moves",
  category: "blocks",
  material: "Essential",
  exports: ["CompareSlider"],
  dependencies: ["motion"],
  props: [
    { name: "before", type: "ReactNode", description: "Shown on the left of the divider." },
    { name: "after", type: "ReactNode", description: "Shown on the right of the divider." },
    { name: "beforeLabel", type: "string", default: '"Before"', description: "Tag in the top left corner." },
    { name: "afterLabel", type: "string", default: '"After"', description: "Tag in the top right corner." },
    { name: "defaultValue", type: "number", default: "50", description: "Where the divider starts, 0 to 100." },
    { name: "hint", type: "boolean", default: "true", description: "Sweep once when it first scrolls into view." },
    { name: "sceneKey", type: "string | number", description: "Change it when before and after show a new pair, and the new pair fades in over the old." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { CompareSlider } from "@/components/ui/compare-slider/compare-slider";

<CompareSlider
  before={<img src="/raw.jpg" alt="Unedited photo" />}
  after={<img src="/edited.jpg" alt="Edited photo" />}
/>`,
  accessibility: [
    "The grip is a slider: arrow keys move it by 2%, Shift by 10%, Home and End jump to the edges.",
    "Its value is read out as the share of the before side showing.",
    "Dragging captures the pointer and leaves vertical scrolling alone on touch screens.",
    "Reduced motion skips the first-view sweep.",
  ],
};

export default meta;
