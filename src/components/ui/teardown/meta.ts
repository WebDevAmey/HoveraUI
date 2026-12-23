import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "teardown",
  name: "Teardown",
  description:
    "An x-ray of a product that comes apart in your hands. Pull it open and the parts slide off in a wave, drag to turn it, and point at one: it lights up, its neighbours make room and a line runs up to its name",
  category: "cards",
  material: "X-ray",
  exports: ["Teardown"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "parts", type: "TeardownPart[]", description: "Round parts from back to front, each with a name, a detail, a profile and where it sits when assembled." },
    { name: "label", type: "string", description: "Names the whole product for screen readers." },
    { name: "defaultPull", type: "number", default: "0.85", description: "How far apart it starts, 0 to 1." },
    { name: "defaultPart", type: "string", description: "Id of the part lit to begin with." },
    { name: "onSelect", type: "(id: string | null) => void", description: "Called when a part is picked or let go." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { Teardown } from "@/components/ui/teardown/teardown";

<Teardown
  label="Desk lamp, taken apart"
  parts={[
    // profile: [distance along the axis, radius] from back to front
    { id: "base", name: "Base", detail: "Cast iron.", profile: [[0, 70], [12, 66]], at: -20 },
    { id: "shade", name: "Shade", detail: "Spun steel.", profile: [[0, 30], [40, 64]], at: 24, bore: 58 },
  ]}
/>`,
  accessibility: [
    "Every part is a button under the drawing, and pulling apart is a native slider, so nothing depends on the canvas.",
    "The picked part's description is announced; descriptions shown by hovering are not.",
    "Turning is optional: nothing is only visible from one side. Double click puts the view back.",
    "Reduced motion moves parts straight to their places and drops the spin after a flick.",
  ],
};

export default meta;
