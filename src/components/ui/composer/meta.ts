import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "composer",
  name: "Composer",
  description: "A message box with icon tool pills that tint and grow a cross when on, a send button that turns into Stop, and a quiet footer for branch, project folder, usage and model",
  category: "essentials",
  material: "Essential",
  exports: ["Composer"],
  props: [
    { name: "onSend", type: "(message, signal) => Promise<void> | void", description: "Gets { text, files, tools }. Return a promise to show Stop until it settles; signal aborts when Stop is pressed." },
    { name: "onStop", type: "() => void", description: "Called when Stop is pressed or Escape is hit while sending." },
    { name: "placeholder", type: "string", default: '"Write a message…"', description: "Hint in the empty box." },
    { name: "tools", type: "{ id, label, hue?, icon? }[]", description: "Toggle pills in the toolbar: a line icon (a small ring when none is given) and a label, tinted with hue when on. Their ids are sent with the message." },
    { name: "defaultTools", type: "string[]", description: "Tool ids switched on at first." },
    { name: "commands", type: "{ id, label, hint?, insert? }[]", description: "Typing / at the start opens these. insert fills the box; otherwise onCommand runs." },
    { name: "onCommand", type: "(id: string) => void", description: "Runs a command that has no insert text." },
    { name: "accept", type: "string", description: 'Turns attachments on, as for the input\'s accept attribute. Pass "" to accept anything.' },
    { name: "maxLength", type: "number", description: "Character limit. A countdown appears at 80%." },
    { name: "disabled", type: "boolean", default: "false", description: "Turn the composer off." },
    { name: "label", type: "string", default: '"Message"', description: "Accessible name for the text box." },
    { name: "branch", type: "string", description: "Current git branch, shown under the box on the left." },
    { name: "branches", type: "string[]", description: "Branches offered by the branch menu." },
    { name: "onBranchChange", type: "(branch: string) => void", description: "Called with the picked branch." },
    { name: "folder", type: "string | null", description: "The project folder's name. Leave it out to let the button keep what onPickFolder returns." },
    { name: "onPickFolder", type: "() => Promise<string | null> | string | null", description: "Opens a folder picker. Return the folder's name to show it." },
    { name: "usage", type: "{ used: number; label: string }", description: "A ring meter on the right; used is 0 to 1. Turns amber at 80% and red at 95%." },
    { name: "models", type: "{ id, label, hint? }[]", description: "Model menu on the right." },
    { name: "model", type: "string", description: "Selected model id." },
    { name: "onModelChange", type: "(id: string) => void", description: "Called with the picked model." },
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
    "Tool pills are toggle buttons with aria-pressed; their icon and cross are decoration and hidden from screen readers. Attach, Remove, Send and Stop all have names.",
    "The branch and model menus are listboxes opened by a button: arrows move, Enter picks, Escape closes, and focus returns to the button. Usage is a meter with its percentage and limit.",
    "Typing and growing never animate. Only state changes do: the send button filling, Stop arriving, attachments and the command menu.",
    "Reduced motion drops the scaling, the orbiting ring and the icon blur.",
  ],
};

export default meta;
