import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "swipe-inbox",
  name: "Swipe Inbox",
  description: "A mail list you clear with your thumb: near and far swipe actions, drag down the avatars to select, snooze in place and undo anything",
  category: "feedback",
  material: "Elastic",
  exports: ["SwipeInbox"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "messages", type: "{ id, from, subject, preview, time, unread?, color? }[]", description: "The mail to start with, newest first." },
    { name: "onAction", type: '(action: "done" | "delete" | "snooze", ids: string[], until?: string) => void', description: "Called when messages leave the list." },
    { name: "onUndo", type: "(ids: string[]) => void", description: "Called when the last action is taken back." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { SwipeInbox } from "@/components/ui/swipe-inbox/swipe-inbox";

<SwipeInbox
  messages={[{ id: "a", from: "Ines Moreau", subject: "The proofs are back", preview: "Page 12 still has the old colour.", time: "09:41", unread: true }]}
  onAction={(action, ids) => mail[action](ids)}
/>`,
  accessibility: [
    "No swiping needed: on a focused row, E marks done, # or Delete removes, S snoozes, X selects, U toggles read, Z undoes, and the arrows move between rows.",
    "Each avatar is a toggle button, and selecting reveals plain buttons for every batch action.",
    "The count and each undoable action are announced. The undo bar waits while the pointer is over it.",
    "Reduced motion removes the flights and springs.",
  ],
};

export default meta;
