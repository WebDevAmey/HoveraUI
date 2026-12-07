import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "agent-trace",
  name: "Agent Trace",
  description: "The working view of an AI agent: a live headline with light running through it, each step on a rail that fills as it finishes, and a fold into a quiet summary when the run is done",
  category: "blocks",
  material: "Essential",
  exports: ["AgentTrace", "AgentChips"],
  props: [
    { name: "steps", type: "AgentStep[]", description: "{ id, kind?, label, meta?, detail?, status }. kind is think, search, read, edit, run or tool; status is pending, running, done or error." },
    { name: "status", type: '"running" | "done" | "error"', description: "Overall state. Worked out from the steps when left out." },
    { name: "runningLabel", type: "ReactNode", default: '"Working"', description: "Headline while running and no step is live." },
    { name: "elapsed", type: "number", description: "Elapsed time in ms. Leave it out and the trace keeps its own clock from mount." },
    { name: "collapseOnDone", type: "boolean", default: "true", description: "Folds the steps away shortly after the run finishes, unless the reader has opened or closed them." },
    { name: "defaultOpen", type: "boolean", default: "true", description: "Whether the steps start open." },
    { name: "AgentChips", type: "{ items: ReactNode[] }", description: "Small mono tags for a step's detail, such as files read or sources found." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { AgentTrace, AgentChips } from "@/components/ui/agent-trace/agent-trace";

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
    { id: "edit", kind: "edit", label: "Editing billing.tsx", status: "pending" },
  ]}
/>`,
  accessibility: [
    "The header is a button with aria-expanded that shows and hides the steps; folded steps are inert, so they leave the tab order.",
    "Steps are an ordered list. The live step carries aria-current=\"step\", and every step has its state in visually hidden text.",
    "Finishing or failing is announced once through a polite live region; the ticking clock is not.",
    "Reduced motion stops the light running through live text, fades steps in without lifting them and folds without the height change.",
  ],
  tall: true,
};

export default meta;
