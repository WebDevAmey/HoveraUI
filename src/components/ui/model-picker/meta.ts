import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "model-picker",
  name: "Model Picker",
  description: "A model switcher for AI tools: a highlight glides through the menu, speed and smarts pips perk up on hover, the name rolls in the trigger when it changes, and a reasoning control slides a thumb between low, medium and high",
  category: "essentials",
  material: "Essential",
  exports: ["ModelPicker"],
  dependencies: ["motion"],
  props: [
    { name: "models", type: "{ id, name, tagline?, speed?, smarts?, badge?, tint?, icon? }[]", description: "The models. Speed and smarts are 1 to 5." },
    { name: "value / defaultValue", type: "string", description: "Selected model id, controlled or not." },
    { name: "onChange", type: "(id: string) => void", description: "Called when a model is picked." },
    { name: "effort / defaultEffort", type: '"low" | "medium" | "high"', default: '"medium"', description: "Reasoning effort, controlled or not." },
    { name: "onEffortChange", type: "(effort) => void", description: "Pass it to show the reasoning control and the bars in the trigger." },
    { name: "side", type: '"top" | "bottom"', default: '"bottom"', description: "Open the menu upward for a composer at the bottom of the screen." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { ModelPicker } from "@/components/ui/model-picker/model-picker";

<ModelPicker
  side="top"
  models={[
    { id: "swift", name: "Swift", tagline: "Quick answers", speed: 5, smarts: 2 },
    { id: "deep", name: "Deep", tagline: "Hard problems", speed: 2, smarts: 5, badge: "New" },
  ]}
  onChange={setModel}
  onEffortChange={setEffort}
/>`,
  accessibility: [
    "The trigger has aria-haspopup=\"listbox\" and aria-expanded. ↓ or ↑ opens it.",
    "The menu is a listbox with aria-activedescendant: ↑ ↓ move, Enter picks, Escape closes and puts focus back on the trigger.",
    "Reasoning is a radiogroup of labelled radios.",
    "The menu opens without animation-heavy staging, since it's reached for often. Reduced motion drops the roll and the glide.",
  ],
};

export default meta;
