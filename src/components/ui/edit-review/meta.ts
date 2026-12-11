import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "edit-review",
  name: "Edit Review",
  description: "Review an AI's proposed code edit hunk by hunk: hovering Accept fades the lines it would drop, accepting folds them away and settles the new ones, a stamp pops in with Undo, counts roll down, and Apply lights up once nothing is left",
  category: "blocks",
  material: "Terminal",
  exports: ["EditReview"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "file", type: "string", description: "Path shown in the header." },
    { name: "hunks", type: '{ id, start, note?, lines: { type: "ctx" | "add" | "del", text }[] }[]', description: "The proposed changes, one block per hunk." },
    { name: "onChange", type: "(states: Record<string, \"pending\" | \"accepted\" | \"rejected\">) => void", description: "Called whenever a hunk is decided or undone." },
    { name: "onApply", type: "(accepted: string[]) => Promise<void> | void", description: "Called with the accepted hunk ids. Reject to let the reader try again." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { EditReview } from "@/components/ui/edit-review/edit-review";

<EditReview
  file="src/lib/auth.ts"
  hunks={proposal.hunks}
  onApply={(accepted) => applyPatch(proposal.id, accepted)}
/>`,
  accessibility: [
    "Accept and Reject are labelled with the line they act on, and every decision has an Undo button.",
    "Each hunk is a table of rows; added and removed lines are named as such, not only coloured.",
    "The running +/− count is a polite live region.",
    "Reduced motion swaps the folds and stamp for plain fades.",
  ],
};

export default meta;
