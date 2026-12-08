import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "command-menu",
  name: "Command Menu",
  description: "A command palette where matched letters light up as you type, the highlight glides under the pointer and keeps pace with the arrow keys, and items open nested pages that slide in",
  category: "navigation",
  material: "Glass",
  exports: ["CommandMenu"],
  dependencies: ["motion"],
  props: [
    { name: "groups", type: "CommandGroup[]", description: "{ heading?, items }[]. Each item is { id, label, icon?, keywords?, shortcut?, hint?, page?, onSelect? }." },
    { name: "items[].page", type: "{ placeholder?, groups }", description: "Opening the item shows these commands as a new page. Backspace on an empty field or the breadcrumb goes back." },
    { name: "items[].keywords", type: "string[]", description: "Extra words that should find the item, such as \"dark\" for a theme command." },
    { name: "placeholder", type: "string", default: '"Type a command or search…"', description: "Placeholder on the first page." },
    { name: "empty", type: "ReactNode", default: '"No results"', description: "Shown when nothing matches." },
    { name: "onRun", type: "(item) => void", description: "Called with every item that runs, after its own onSelect." },
    { name: "onClose", type: "() => void", description: "Called on Escape from the first page with an empty field. Close your dialog here." },
    { name: "autoFocus", type: "boolean", default: "true", description: "Focus the field on mount." },
  ],
  usage: `import { CommandMenu } from "@/components/ui/command-menu/command-menu";

<CommandMenu
  groups={[
    {
      heading: "Suggestions",
      items: [
        { id: "new", label: "New issue", shortcut: ["C"], onSelect: createIssue },
        { id: "ask", label: "Ask AI", keywords: ["chat"], onSelect: openAssistant },
      ],
    },
  ]}
  onClose={() => setOpen(false)}
/>`,
  accessibility: [
    "The field is a combobox that controls a listbox; the active row is announced through aria-activedescendant, so focus never leaves the field.",
    "Arrow keys (or Ctrl+N and Ctrl+P) move, Enter runs or opens, Backspace on an empty field goes back a page, and Escape clears, goes back, then closes.",
    "Groups are labelled groups of options, and shortcuts are read out with their keys.",
    "Arrow keys and typing move the highlight at once, never animated, so fast navigation never lags. Reduced motion also makes pointer moves, page slides and height changes instant.",
  ],
};

export default meta;
