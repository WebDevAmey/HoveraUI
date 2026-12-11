import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "cookie-consent",
  name: "Cookie Consent",
  description: "A cookie banner that grows into preferences in place: accept or reject sweeps the switches in a wave, the cookie takes a bite, and the card folds into a small cookie button that opens it again",
  category: "blocks",
  material: "Essential",
  exports: ["CookieConsent"],
  dependencies: ["motion"],
  props: [
    { name: "categories", type: "{ id, label, description?, required?, defaultOn? }[]", description: "Cookie groups. Required ones are locked on." },
    { name: "title", type: "ReactNode", default: '"We use cookies"', description: "Heading of the banner." },
    { name: "description", type: "ReactNode", description: "One or two lines under the heading." },
    { name: "policyHref", type: "string", default: '"#"', description: "Link to the cookie policy." },
    { name: "onDecide", type: '(choices: Record<string, boolean>, how: "accept" | "reject" | "save") => void', description: "Called once the reader decides." },
    { name: "defaultOpen", type: "boolean", default: "true", description: "Start open, or as the small cookie button." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { CookieConsent } from "@/components/ui/cookie-consent/cookie-consent";

<div className="fixed bottom-4 left-4 z-50">
  <CookieConsent
    defaultOpen={!localStorage.getItem("consent")}
    onDecide={(choices) => localStorage.setItem("consent", JSON.stringify(choices))}
  />
</div>`,
  accessibility: [
    "The banner is a region named by its heading. Every choice is a real button.",
    "Each category is a switch with role=\"switch\" and aria-checked, named by its label. Required ones are aria-disabled.",
    "Once closed, the cookie button is named Cookie settings and opens straight into preferences.",
    "Reduced motion drops the morph, wave and bite and keeps plain fades.",
  ],
};

export default meta;
