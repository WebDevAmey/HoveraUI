import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "composer",
  name: "Composer",
  description: "A message box that grows as you write, takes files by button, paste or drop, and turns its send button into Stop while a reply is on its way",
  category: "essentials",
  material: "Essential",
  exports: ["Composer"],
  props: [
    { name: "onSend", type: "(message, signal) => Promise<void> | void", description: "Gets { text, files, tools }. Return a promise to show Stop until it settles; signal aborts when Stop is pressed." },
    { name: "onStop", type: "() => void", description: "Called when Stop is pressed or Escape is hit while sending." },
    { name: "placeholder", type: "string", default: '"Write a message…"', description: "Hint in the empty box." },
    { name: "tools", type: "{ id, label, hue?, icon? }[]", description: "Toggle pills in the toolbar. Their ids are sent with the message." },
    { name: "defaultTools", type: "string[]", description: "Tool ids switched on at first." },
    { name: "commands", type: "{ id, label, hint?, insert? }[]", description: "Typing / at the start opens these. insert fills the box; otherwise onCommand runs." },
    { name: "onCommand", type: "(id: string) => void", description: "Runs a command that has no insert text." },
    { name: "accept", type: "string", description: 'Turns attachments on, as for the input\'s accept attribute. Pass "" to accept anything.' },
    { name: "maxLength", type: "number", description: "Character limit. A countdown appears at 80%." },
    { name: "disabled", type: "boolean", default: "false", description: "Turn the composer off." },
    { name: "label", type: "string", default: '"Message"', description: "Accessible name for the text box." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { Composer } from "@/components/ui/composer/composer";

<Composer
  placeholder="Ask anything"
  accept="image/*,.pdf"
  tools={[{ id: "search", label: "Search", hue: "sky" }]}
  onSend={async ({ text, files, tools }, signal) => {
    await streamReply({ text, files, tools, signal });
  }}
/>`,
  accessibility: [
    "Enter sends and Shift+Enter adds a line; Escape stops a reply in progress. Text being composed with an input method is never sent early.",
    "With commands, the box is a combobox: arrows move through the list, Enter or Tab picks, Escape closes it.",
    "Tool pills are toggle buttons with aria-pressed. Attach, Remove, Send and Stop all have names.",
    "Typing and growing never animate. Only state changes do: the send button filling, Stop arriving, attachments and the command menu.",
    "Reduced motion drops the scaling, the orbiting ring and the icon blur.",
  ],
};

export default meta;
