import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "toast-stack",
  name: "Toast Stack",
  description: "Notifications that stack like a deck, fan out into a list on hover, turn a promise into one live toast and fly off with a sideways flick",
  category: "feedback",
  material: "Essential",
  exports: ["Toaster", "toast"],
  props: [
    { name: "position", type: '"bottom-right" | "bottom-center" | "bottom-left"', default: '"bottom-right"', description: "Where the stack sits." },
    { name: "contained", type: "boolean", default: "false", description: "Pin the stack inside the nearest positioned parent instead of the viewport." },
    { name: "visible", type: "number", default: "3", description: "How many toasts peek out of the collapsed stack." },
    { name: "duration", type: "number", default: "4000", description: "Default lifetime in ms. Timers pause while the stack is open or the tab is hidden." },
    { name: "toast(title, options?)", type: "(ReactNode, ToastOptions) => number", description: "Shows a toast and returns its id. Options: description, tone, duration, action { label, onClick }, id (to update one in place)." },
    { name: "toast.success / error / info", type: "(title, options?) => number", description: "Shorthands that set the tone." },
    { name: "toast.promise(promise, messages)", type: "(Promise<T>, { loading, success, error }) => Promise<T>", description: "One toast that spins while the promise runs, then becomes its result." },
    { name: "toast.dismiss(id?)", type: "(id?: number) => void", description: "Dismiss one toast, or all of them." },
  ],
  usage: `import { Toaster, toast } from "@/components/ui/toast-stack/toast-stack";

// Once, near the root
<Toaster />

// Anywhere
toast.success("Changes saved");
toast.promise(deploy(), {
  loading: "Deploying…",
  success: "Deployed",
  error: "Deploy failed",
});`,
  accessibility: [
    "The stack is a labelled region; each toast is a status, and error toasts are alerts so they are announced right away.",
    "Focusing anything inside the stack opens it and pauses every timer, the same as hovering. Escape dismisses the front toast.",
    "Every toast has a named Dismiss button, so swiping is never the only way out.",
    "Timers pause while the tab is hidden, so nobody comes back to a message they never saw.",
    "Reduced motion keeps the fades and drops the sliding, scaling and the drawn check marks.",
  ],
  tall: true,
};

export default meta;
