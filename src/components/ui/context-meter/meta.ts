import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "context-meter",
  name: "Context Meter",
  description: "How full an AI chat's context window is: a ring in a small pill fills slice by slice and warms from ink to amber to red, numbers roll rather than jump, the panel's legend lights its slice on hover, and Compact squeezes the chat back down",
  category: "feedback",
  material: "Essential",
  exports: ["ContextMeter"],
  dependencies: ["motion"],
  props: [
    { name: "segments", type: "{ id, label, tokens, color? }[]", description: "What's filling the window, in order." },
    { name: "limit", type: "number", description: "Size of the context window in tokens." },
    { name: "onCompact", type: "() => Promise<void> | void", description: "Pass to show Compact. Update segments when it's done." },
    { name: "side", type: '"top" | "bottom"', default: '"top"', description: "Where the panel opens." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { ContextMeter } from "@/components/ui/context-meter/context-meter";

<ContextMeter
  limit={200_000}
  segments={[
    { id: "system", label: "System prompt", tokens: 6200 },
    { id: "files", label: "Files", tokens: 38400 },
    { id: "chat", label: "Messages", tokens: 52600 },
  ]}
  onCompact={() => summarizeConversation()}
/>`,
  accessibility: [
    "The pill is a button named with the percentage used, with aria-expanded for its panel.",
    "The panel is a labelled dialog that closes on Escape or a click outside.",
    "Every slice is listed in the legend as text, so colour is never the only cue.",
    "Reduced motion stops the breathing ring and the rolling numbers settle at once.",
  ],
};

export default meta;
