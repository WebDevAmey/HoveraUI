import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "fair-share",
  name: "Fair Share",
  description:
    "Split a bill by pulling on it. Everyone has a length of one bar, and dragging a join moves money between the two people beside it to the cent. Even splits click and turn the grip into an equals sign, paid shares lock under fine lines, and the bar closes up once everyone has paid",
  category: "cards",
  material: "Daylight",
  exports: ["FairShare"],
  dependencies: ["motion"],
  props: [
    { name: "total", type: "number", description: "The bill in cents." },
    { name: "people", type: "{ id, name, color?, paid? }[]", description: "Who is splitting it. It starts out even." },
    { name: "currency", type: "string", default: '"USD"', description: "ISO currency code." },
    { name: "locale", type: "string", default: '"en-US"', description: "Used to format amounts." },
    { name: "max", type: "number", default: "6", description: "Most people the bill can be split between." },
    { name: "step", type: "number", default: "25", description: "Cents a join moves in while dragged." },
    { name: "onChange", type: "(shares: Share[]) => void", description: "Called whenever a share, person or payment changes." },
    { name: "onSettled", type: "(shares: Share[]) => void", description: "Called when the last person is marked paid." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { FairShare } from "@/components/ui/fair-share/fair-share";

<FairShare
  total={14860}
  people={[
    { id: "noor", name: "Noor" },
    { id: "theo", name: "Theo" },
  ]}
  onSettled={(shares) => closeBill(shares)}
/>`,
  accessibility: [
    "Each join is a slider named after the two people beside it; arrows move one unit of currency, Shift moves ten, Enter makes the pair even.",
    "Amounts, paid checkboxes and Remove are all in the list, so nothing depends on the bar.",
    "Paid shares are hatched as well as tinted, and a locked join says why it won't move.",
    "Reduced motion stops the rolling amounts and lets the bar change at once.",
  ],
};

export default meta;
