import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "onboarding-checklist",
  name: "Onboarding Checklist",
  description: "A get-started card whose ring fills as steps are checked off; a finished step strikes through and folds, the next one opens by itself, and the card throws a few sparks when everything is done",
  category: "cards",
  material: "Tactile",
  exports: ["OnboardingChecklist"],
  dependencies: ["motion"],
  props: [
    { name: "title", type: "ReactNode", description: "Heading while steps remain." },
    { name: "steps", type: "ChecklistStep[]", description: "{ id, title, description?, action? }. action is { label, onClick? }; pressing it runs onClick and marks the step done." },
    { name: "completed", type: "string[]", description: "Ids of finished steps, when you control them." },
    { name: "defaultCompleted", type: "string[]", default: "[]", description: "Finished steps to start with when uncontrolled." },
    { name: "onCompletedChange", type: "(completed: string[]) => void", description: "Called with every change, so you can save progress." },
    { name: "doneTitle", type: "ReactNode", default: "\"You're all set\"", description: "Heading once every step is done." },
    { name: "onDismiss", type: "() => void", description: "Shows a Dismiss button once every step is done." },
  ],
  usage: `import { OnboardingChecklist } from "@/components/ui/onboarding-checklist/onboarding-checklist";

<OnboardingChecklist
  title="Get started"
  steps={[
    { id: "invite", title: "Invite your team", action: { label: "Invite", onClick: openInvite } },
    { id: "connect", title: "Connect GitHub", description: "Link pull requests to issues." },
  ]}
  completed={progress}
  onCompletedChange={saveProgress}
  onDismiss={hideChecklist}
/>`,
  accessibility: [
    "Each check is a toggle button with aria-pressed, named after its step, so steps can be marked done or undone from the keyboard.",
    "Step titles are disclosure buttons with aria-expanded that show the step's description and action.",
    "Progress is announced politely as \"2 of 4 done\"; the ring itself is decorative.",
    "Reduced motion fills the ring at once, skips the sparks and turns folds and strikes into plain fades.",
  ],
};

export default meta;
