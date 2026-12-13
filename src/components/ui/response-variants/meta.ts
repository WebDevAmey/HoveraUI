import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "response-variants",
  name: "Response Variants",
  description: "An AI reply that keeps every take. Regenerate spins its arrow and pours in a shimmering draft that resolves into the new answer, the arrows slide between takes the way you moved, the card eases to each one's height, the counter rolls, and Copy draws a tick",
  category: "blocks",
  material: "Essential",
  exports: ["ResponseVariants"],
  dependencies: ["motion"],
  props: [
    { name: "variants", type: "{ id, content, text? }[]", description: "Every take so far, oldest first. text is what Copy puts on the clipboard." },
    { name: "onRegenerate", type: "() => Promise<void>", description: "Ask for another take. Append it to variants before resolving; the card moves to it." },
    { name: "label", type: "string", default: '"Assistant"', description: "Name shown at the top." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { ResponseVariants } from "@/components/ui/response-variants/response-variants";

<ResponseVariants
  variants={takes}
  onRegenerate={async () => {
    const next = await ask(prompt);
    setTakes((t) => [...t, { id: next.id, content: <Markdown>{next.text}</Markdown>, text: next.text }]);
  }}
/>`,
  accessibility: [
    "The reply is a polite live region and is marked busy while a new take is written.",
    "Previous and Next are named buttons that disable at either end; the counter reads as Take 2 of 3.",
    "Copy announces itself as Copied once it's done.",
    "Reduced motion swaps the slides and the shimmer for plain fades.",
  ],
};

export default meta;
