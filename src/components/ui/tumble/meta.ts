import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "tumble",
  name: "Tumble",
  description:
    "Import a spreadsheet by hand. Columns are heavy pills in a pit: throw them into a contact card and it fills with real data, swipe through the odd question, then hold to pour every row in",
  category: "essentials",
  material: "Physical",
  exports: ["Tumble"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "columns", type: "{ id, label, samples }[]", description: "What is in the file. samples are a few real values, in row order. Up to seven fit well." },
    { name: "fields", type: "{ id, label, required?, aliases? }[]", description: "Where columns can go. aliases are other names Sort them for me accepts." },
    { name: "questions", type: "{ id, column, title, value?, left, right }[]", default: "[]", description: "Things only a person can decide, asked one card at a time. Skipped if the column is not used." },
    { name: "total", type: "number", description: "How many rows will be poured in." },
    { name: "noun", type: "string", default: '"rows"', description: 'What the rows are, such as "contacts".' },
    { name: "onChange", type: "(links: TumbleLinks) => void", description: "Called when a column lands or is taken out." },
    { name: "onDone", type: "(links: TumbleLinks, answers: Record<string, string>) => void", description: "Called when the last row lands." },
    { name: "onUndo", type: "() => void", description: "Called when a finished import is tipped out." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { Tumble } from "@/components/ui/tumble/tumble";

<Tumble
  columns={[{ id: "mail", label: "E-mail", samples: ["ines@arbor.co", "tomas@lind.se"] }]}
  fields={[{ id: "email", label: "Email", required: true }]}
  total={248}
  noun="contacts"
  onDone={(links, answers) => importFile(links, answers)}
/>`,
  accessibility: [
    "Nothing has to be thrown: Enter on a column picks it up, Enter on a field drops it there, Enter on a filled field takes it out and Escape lets go.",
    "Every question has two buttons, and one press of Hold to pour with the keyboard starts and stops the pour.",
    "Fields read out their column and current value, and each step and missing field is announced.",
    "Reduced motion lays the pills at rest, moves them straight into place and fills the pit at once.",
  ],
};

export default meta;
