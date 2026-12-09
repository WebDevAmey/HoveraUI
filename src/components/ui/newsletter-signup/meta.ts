import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "newsletter-signup",
  name: "Newsletter Signup",
  description: "An email signup that reacts as you type: the envelope opens on focus, the button wakes once the address looks right, shrinks into a spinner while sending, shakes on a mistake, and sends a paper plane off as you join the count",
  category: "essentials",
  material: "Essential",
  exports: ["NewsletterSignup"],
  dependencies: ["motion"],
  props: [
    { name: "onSubscribe", type: "(email: string) => Promise<boolean | void> | boolean | void", description: "Called with a valid address. Throw, reject or return false to show the error." },
    { name: "placeholder", type: "string", default: '"you@example.com"', description: "Placeholder in the field." },
    { name: "buttonLabel", type: "ReactNode", default: '"Subscribe"', description: "Text on the button." },
    { name: "hint", type: "ReactNode", default: '"One email a month. Unsubscribe anytime."', description: "Line under the field while idle." },
    { name: "successMessage", type: "(email: string) => ReactNode", description: "Line under the field once subscribed." },
    { name: "errorMessage", type: "ReactNode", default: '"That didn\'t go through. Try again?"', description: "Line shown when onSubscribe fails." },
    { name: "count", type: "number", description: "How many people have subscribed. Counts up by one when the reader joins." },
    { name: "avatars", type: "ReactNode[]", description: "Up to four subscribers as initials or images, stacked beside the count." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { NewsletterSignup } from "@/components/ui/newsletter-signup/newsletter-signup";

<NewsletterSignup
  count={4218}
  avatars={["AK", "MR", "JS"]}
  onSubscribe={async (email) => {
    const res = await fetch("/api/subscribe", { method: "POST", body: JSON.stringify({ email }) });
    return res.ok;
  }}
/>`,
  accessibility: [
    "The field is a real email input with autocomplete=\"email\" and a label; the hint, error and success lines are tied to it with aria-describedby and read out through a polite live region.",
    "A wrong address sets aria-invalid and keeps focus in the field. While sending, the button is named \"Subscribing\".",
    "Once subscribed, \"Use another email\" puts the field back and focuses it.",
    "The envelope, paper plane, avatars and rolling count are decoration and hidden from screen readers.",
    "Reduced motion drops the shake, plane, tilt and drawn check, keeping plain fades.",
  ],
};

export default meta;
