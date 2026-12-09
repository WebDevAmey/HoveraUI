import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "pricing-table",
  name: "Pricing Table",
  description: "Pricing cards with a billing switch: the thumb glides, the saving tag pops with a glint, prices roll digit by digit like an odometer, the old price is struck through, and the chosen plan wears a ring that glides from card to card",
  category: "cards",
  material: "Essential",
  exports: ["PricingTable"],
  dependencies: ["motion"],
  props: [
    { name: "plans", type: "PricingPlan[]", description: "{ id, name, description?, price: { monthly, yearly }, features, cta?, featured?, badge? }. Prices are per month, in whole units." },
    { name: "billing", type: '"monthly" | "yearly"', description: "The billing period, when you control it." },
    { name: "defaultBilling", type: '"monthly" | "yearly"', default: '"monthly"', description: "The starting period when uncontrolled." },
    { name: "onBillingChange", type: "(billing) => void", description: "Called when the switch changes." },
    { name: "onSelect", type: "(plan, billing) => void", description: "Called when a plan's button is pressed. The plan is then marked as the current plan." },
    { name: "selected", type: "string | null", description: "Id of the chosen plan, when you control it." },
    { name: "currency", type: "string", default: '"$"', description: "Symbol shown before each price." },
    { name: "saveLabel", type: "string", default: '"Save 20%"', description: "The tag beside the switch that pops when yearly is on." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { PricingTable } from "@/components/ui/pricing-table/pricing-table";

<PricingTable
  plans={[
    { id: "hobby", name: "Hobby", price: { monthly: 0, yearly: 0 }, features: ["1 project"] },
    {
      id: "pro",
      name: "Pro",
      featured: true,
      badge: "Popular",
      price: { monthly: 24, yearly: 19 },
      features: ["Unlimited projects", "Priority support"],
    },
  ]}
  onSelect={(plan, billing) => checkout(plan.id, billing)}
/>`,
  accessibility: [
    "The billing switch is a radio group: arrow keys move between Monthly and Yearly, and only the checked option is in the tab order.",
    "Each price has a visually hidden sentence such as \"$19 per month, billed yearly\"; the rolling digits are hidden from screen readers.",
    "A plan's button has aria-pressed, which turns true once it is the current plan.",
    "Hover lifts only run on devices with a real pointer.",
    "Reduced motion swaps the rolling digits, the gliding ring and the drawn checks for instant changes.",
  ],
  tall: true,
};

export default meta;
