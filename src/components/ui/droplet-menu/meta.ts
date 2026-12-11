import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "droplet-menu",
  name: "Droplet Menu",
  description:
    "A round button whose actions bead off it as liquid: each droplet pulls out on a neck that snaps and wobbles, leans toward the pointer, and is drunk back in when it closes",
  category: "buttons",
  material: "Elastic",
  exports: ["DropletMenu"],
  dependencies: ["gsap"],
  props: [
    { name: "actions", type: "{ id: string; label: string; icon: ReactNode; feedback?: string }[]", description: "The actions, nearest the button first. feedback is shown and announced after the action is picked." },
    { name: "direction", type: '"right" | "up"', default: '"right"', description: "Which way the droplets bead off the button." },
    { name: "tone", type: '"ink" | "accent"', default: '"ink"', description: "Colour of the liquid." },
    { name: "label", type: "string", default: '"Share"', description: "Accessible name of the button and its menu." },
    { name: "icon", type: "ReactNode", description: "The button's icon while closed. A share glyph by default; it turns into a close mark when open." },
    { name: "open", type: "boolean", description: "Controlled open state." },
    { name: "defaultOpen", type: "boolean", default: "false", description: "Starting state when uncontrolled." },
    { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when the menu opens or closes." },
    { name: "onSelect", type: "(id: string) => void", description: "Called with the id of the action picked." },
    { name: "closeOnSelect", type: "boolean", default: "true", description: "Close after an action is picked, once its feedback has shown." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root element." },
  ],
  usage: `import { DropletMenu } from "@/components/ui/droplet-menu/droplet-menu";

<DropletMenu
  label="Share"
  actions={[
    { id: "copy", label: "Copy link", feedback: "Link copied", icon: <LinkIcon /> },
    { id: "email", label: "Email", icon: <MailIcon /> },
    { id: "save", label: "Save for later", feedback: "Saved", icon: <BookmarkIcon /> },
  ]}
  onSelect={(id) => run(id)}
/>`,
  accessibility: [
    "The button has aria-haspopup=\"menu\" and aria-expanded, and controls a menu of menuitem buttons, each named by its label.",
    "Enter, Space or the arrow toward the droplets opens it and focuses the first action. Arrow keys move between actions, Home and End jump to the ends, Escape closes and returns focus to the button, and Tab closes and moves on.",
    "Clicking outside closes it. A polite live region announces each action's feedback, such as “Link copied”.",
    "Reduced motion skips the necks, the wobble, the lean and the gulp: the actions fade in and out in place.",
  ],
  variants: [
    { name: "Row", description: "direction=\"right\": a share row that beads off sideways, with tooltips above." },
    { name: "Column", description: "direction=\"up\" in the accent tone: a floating create button, with tooltips to the left." },
  ],
};

export default meta;
