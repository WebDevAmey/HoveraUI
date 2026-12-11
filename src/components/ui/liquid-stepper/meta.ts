import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "liquid-stepper",
  name: "Liquid Stepper",
  description:
    "A step indicator drawn in liquid: the current step pours along a channel to the next, leaves a bead on every step it finishes, lands with a jelly wobble and drains back when you return",
  category: "navigation",
  material: "Elastic",
  exports: ["LiquidStepper"],
  dependencies: ["gsap"],
  props: [
    { name: "steps", type: "{ title: string; caption?: string }[]", description: "The steps, in order." },
    { name: "current", type: "number", description: "Controlled step index. Pass steps.length to show the flow as finished." },
    { name: "defaultCurrent", type: "number", default: "0", description: "Starting step when uncontrolled." },
    { name: "onCurrentChange", type: "(index: number) => void", description: "Called when someone clicks a finished step to go back to it." },
    { name: "allowBack", type: "boolean", default: "true", description: "Let finished steps be clicked to return to them." },
    { name: "label", type: "string", default: '"Progress"', description: "Accessible name for the navigation." },
    { name: "...props", type: "HTMLAttributes<HTMLElement>", description: "Passed to the root nav." },
  ],
  usage: `import { LiquidStepper } from "@/components/ui/liquid-stepper/liquid-stepper";

const [step, setStep] = useState(0);

<LiquidStepper
  steps={[
    { title: "Account", caption: "Name and email" },
    { title: "Workspace" },
    { title: "Invite" },
    { title: "Launch" },
  ]}
  current={step}
  onCurrentChange={setStep}
/>`,
  accessibility: [
    "A nav with an ordered list of steps. The current one carries aria-current=\"step\", and each step's name says whether it is done or not started.",
    "Finished steps are buttons you can tab to and press to go back; steps not reached yet are skipped by Tab.",
    "A polite live region announces the step you land on, and “All steps done” at the end.",
    "Reduced motion skips the pour, the wobble, the droplets and the idle breathing: the stepper jumps to the new step and the number fades in.",
  ],
  variants: [
    { name: "Forward", description: "Wind-up, pour, bead left behind, waiting dot swallowed, jelly landing and droplets." },
    { name: "Back", description: "The blob drains the other way, pulling the beads up and setting the waiting dots back down." },
    { name: "Finished", description: "The last number becomes a drawn tick and a ripple runs down the whole line." },
  ],
};

export default meta;
