import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "agent-trace",
  name: "Agent Trace",
  description: "The working view of an AI agent: a steady matrix orb in the header and an orb for each kind of work on its step, a headline that rolls to each new step, steps that grow onto a rail as they start, tool output you can open, and a fold into a quiet summary when the run is done",
  category: "blocks",
  material: "Essential",
  exports: ["AgentTrace", "AgentChips", "AgentDiff", "AgentTerminal"],
  dependencies: ["motion"],
  requires: ["thinking-orb"],
  props: [
    { name: "steps", type: "AgentStep[]", description: "{ id, kind?, label, meta?, detail?, output?, status }. kind is think, search, read, edit, run or tool; status is pending, running, done or error. A step with output opens to show it." },
    { name: "status", type: '"running" | "done" | "error" | "stopped"', description: "Overall state. Worked out from the steps when left out." },
    { name: "onStop", type: "() => void", description: "Shows a Stop button in the header while running." },
    { name: "runningLabel", type: "ReactNode", default: '"Working"', description: "Headline while running and no step is live." },
    { name: "elapsed", type: "number", description: "Elapsed time in ms. Leave it out and the trace keeps its own clock from mount." },
    { name: "collapseOnDone", type: "boolean", default: "true", description: "Folds the steps away shortly after the run finishes, unless the reader has opened or closed them." },
    { name: "defaultOpen", type: "boolean", default: "true", description: "Whether the steps start open." },
    { name: "AgentChips", type: "{ items: ReactNode[] }", description: "Small mono tags for a step's detail, such as files read or sources found." },
    { name: "AgentDiff", type: "{ file: string; lines: string[] }", description: "A compact diff for a step's output. Lines starting with + are added, - removed." },
    { name: "AgentTerminal", type: "{ command: string; lines: string[] }", description: "Terminal output for a step. Lines starting with ✓ or ✗ are tinted as passes and failures." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { AgentTrace, AgentChips, AgentDiff } from "@/components/ui/agent-trace/agent-trace";

<AgentTrace
  steps={[
    { id: "plan", kind: "think", label: "Planning the change", status: "done" },
    {
      id: "read",
      kind: "read",
      label: "Reading 2 files",
      status: "running",
      detail: <AgentChips items={["layout.tsx", "billing.tsx"]} />,
    },
    {
      id: "edit",
      kind: "edit",
      label: "Editing billing.tsx",
      meta: "+1 −1",
      status: "pending",
      output: <AgentDiff file="billing.tsx" lines={["-showBanner(msg);", "+toast(msg);"]} />,
    },
  ]}
/>`,
  accessibility: [
    "The header is a button with aria-expanded that shows and hides the steps; folded steps are inert, so they leave the tab order.",
    "A step with output has a button row with aria-expanded that opens the diff or terminal; added and removed diff lines are labelled for screen readers.",
    "Steps are an ordered list. The live step carries aria-current=\"step\", and every step has its state in visually hidden text.",
    "The Thinking Orbs are decoration and hidden from screen readers; the step text and states carry the meaning.",
    "Finishing or failing is announced once through a polite live region; the ticking clock is not.",
    "Reduced motion stops the light running through live text and turns slides, springs and height changes into plain fades.",
  ],
  tall: true,
};

export default meta;
