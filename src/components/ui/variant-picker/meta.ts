import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "variant-picker",
  name: "Variant Picker",
  description: "Product options with a working bag. Swatches swing the product round to the new colour while the stage retints, a plate slides between sizes and a sold-out one shakes its head, Add to bag throws the colour into the bag, and the bag opens as a sheet where lines can be stepped up, binned or checked out",
  category: "cards",
  material: "Essential",
  exports: ["VariantPicker"],
  dependencies: ["motion"],
  props: [
    { name: "name", type: "string", description: "Product name." },
    { name: "colors", type: "{ id, name, hex }[]", description: "Colour swatches; the first is chosen to start." },
    { name: "sizes", type: "{ id, label, price, soldOut?, left? }[]", description: "Sizes with their prices. Sold-out sizes can't be picked; left shows a low-stock line." },
    { name: "renderPreview", type: "(color) => ReactNode", description: "Draws the product in the chosen colour." },
    { name: "currency", type: "string", default: '"$"', description: "Put in front of the price." },
    { name: "shipping", type: "string", default: '"Free delivery, arrives in 2–3 days"', description: "Delivery line under the sizes." },
    { name: "onAdd", type: "({ color, size, quantity }) => Promise<void> | void", description: "Called by Add to bag. The colour flies into the bag once it resolves." },
    { name: "onCartChange", type: "(lines: CartLine[]) => void", description: "Called whenever the bag changes." },
    { name: "onCheckout", type: "(lines: CartLine[]) => Promise<void> | void", description: "Called by Checkout in the bag sheet." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { VariantPicker } from "@/components/ui/variant-picker/variant-picker";

<VariantPicker
  name="Stoneware mug"
  colors={[{ id: "clay", name: "Terracotta", hex: "#c8643f" }]}
  sizes={[{ id: "s", label: "8 oz", price: 24 }]}
  renderPreview={(color) => <img src={\`/mug-\${color.id}.png\`} alt="" />}
  onAdd={(choice) => cart.add(choice)}
/>`,
  accessibility: [
    "Colours and sizes are radio groups; each swatch is named by its colour.",
    "Sold-out sizes are announced as sold out and marked aria-disabled.",
    "Quantity, colour name and the bag count are announced as they change.",
    "The bag is a button that opens a dialog sheet; focus moves to Close, Escape or the scrim closes it and focus returns to the bag.",
    "At one, the minus becomes a bin and is announced as Remove.",
    "Reduced motion swaps the swings and the flight for simple fades.",
  ],
};

export default meta;
