import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "testimonial-deck",
  name: "Testimonial Deck",
  description: "A stack of quote cards for landing pages: fling the top one either way and it tilts off the deck, the rest step forward out of a soft blur, the stars pop in, and a pill and counter roll along with it",
  category: "cards",
  material: "Tactile",
  exports: ["TestimonialDeck"],
  dependencies: ["motion"],
  props: [
    { name: "items", type: "{ id, quote, name, role?, avatar?, rating? }[]", description: "The testimonials. Avatar falls back to initials." },
    { name: "depth", type: "number", default: "3", description: "Cards visible in the stack, the top one included." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { TestimonialDeck } from "@/components/ui/testimonial-deck/testimonial-deck";

<TestimonialDeck
  items={[
    { id: "1", quote: "We swapped three tools for this in a week.", name: "Maya Chen", role: "Head of Ops", rating: 5 },
    { id: "2", quote: "Setup took ten minutes.", name: "Ana Ruiz", role: "Founder" },
  ]}
/>`,
  accessibility: [
    "The deck is a region with aria-roledescription=\"carousel\". The stack is focusable and takes ← and → to move.",
    "Previous and Next are labelled buttons, so dragging is never the only way through.",
    "Cards behind the top one are hidden from screen readers; changes are announced politely.",
    "Reduced motion removes the fling, blur and star pop and keeps fades.",
  ],
};

export default meta;
