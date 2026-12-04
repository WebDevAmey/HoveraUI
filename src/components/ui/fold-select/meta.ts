import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "fold-select",
  name: "Fold Select",
  description: "A dropdown that unfolds out of its trigger from the chosen row, then folds back and slides your pick into the trigger's place",
  category: "essentials",
  material: "Essential",
  exports: ["FoldSelect"],
  props: [
    { name: "options", type: "FoldSelectOption[]", description: "{ value, label, hint?, hue?, disabled? }. hue colours the glossy dot." },
    { name: "value", type: "string", description: "Controlled value." },
    { name: "defaultValue", type: "string", description: "Initial value when uncontrolled." },
    { name: "onChange", type: "(value: string) => void", description: "Called with the picked value." },
    { name: "label", type: "ReactNode", description: "Visible label above the trigger." },
    { name: "placeholder", type: "string", default: '"Select…"', description: "Shown when nothing is chosen." },
    { name: "disabled", type: "boolean", default: "false", description: "Turn the select off." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { FoldSelect } from "@/components/ui/fold-select/fold-select";

<FoldSelect
  label="Status"
  value={status}
  onChange={setStatus}
  options={[
    { value: "planned", label: "Planned", hue: "sky" },
    { value: "progress", label: "In progress", hue: "amber" },
    { value: "done", label: "Done", hue: "green" },
  ]}
/>`,
  accessibility: [
    "A button with aria-haspopup and aria-expanded opens a listbox; the active option is announced through aria-activedescendant.",
    "Arrow keys, Home and End move, typing jumps to a matching option, Enter or Space picks, Escape and Tab close. Focus returns to the trigger.",
    "Keyboard moves are instant; only the pointer gets the gliding highlight.",
    "The menu nudges itself back inside the viewport when the chosen row sits near an edge.",
    "Reduced motion swaps the unfold and fold for a short fade.",
  ],
};

export default meta;
