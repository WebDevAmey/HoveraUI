import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "lacquer-nav",
  name: "Lacquer Nav",
  description:
    "A floating glazed navbar whose highlight follows the pointer, with a glass bead that glides between links and a glowing dot that stretches to the current page",
  category: "navigation",
  material: "Tactile",
  exports: ["LacquerNav"],
  props: [
    {
      name: "brand",
      type: "{ name: string; href?: string; icon?: ReactNode }",
      description:
        "Wordmark and glazed tile on the left. The tile shows a spark when no icon is given.",
    },
    {
      name: "links",
      type: "{ href; label; color?; badge? }[]",
      description:
        "Links in the bar. `color` tints the dot under the current link; `badge` adds a small chip.",
    },
    {
      name: "value",
      type: "string",
      description: "The current link's href, when you control it.",
    },
    {
      name: "defaultValue",
      type: "string",
      default: "first link",
      description: "Starting link when uncontrolled.",
    },
    {
      name: "onNavigate",
      type: "(href, event) => void",
      description:
        "Called when a link is chosen. Call event.preventDefault() to route yourself.",
    },
    {
      name: "onSearch",
      type: "(query: string) => void",
      description:
        "Called when search is submitted. Leave it out to hide search.",
    },
    {
      name: "hotkey",
      type: "boolean",
      default: "false",
      description: "Open search with Cmd/Ctrl + K and show the key hint.",
    },
    {
      name: "cta",
      type: "{ label; href?; onClick? }",
      description:
        "Call to action on the right. Renders a link with href, a button without.",
    },
    {
      name: "tone",
      type: '"lacquer" | "porcelain"',
      default: '"lacquer"',
      description: "Dark or light glaze.",
    },
    {
      name: "accent",
      type: '"violet" | "coral" | "ocean" | "lime"',
      default: '"violet"',
      description:
        "Colour of the tile, call to action, badges and default dot.",
    },
  ],
  usage: `import { LacquerNav } from "@/components/ui/lacquer-nav/lacquer-nav";

<LacquerNav
  brand={{ name: "Hovera", href: "/" }}
  links={[
    { href: "/docs", label: "Docs" },
    { href: "/components", label: "Components", color: "#3fb4ff" },
    { href: "/blocks", label: "Blocks", badge: "New" },
  ]}
  value={pathname}
  onSearch={openSearch}
  hotkey
  cta={{ label: "Get started", href: "/docs" }}
/>`,
  accessibility: [
    'Renders a nav landmark with real links; the current one carries aria-current="page".',
    "The glass bead follows keyboard focus as well as the pointer.",
    "Search is a labelled button that expands into a search field. Escape clears and closes it.",
    "On narrow containers the links move into a sheet behind a menu button with aria-expanded; Escape closes it and the hidden sheet is inert.",
    "With reduced motion nothing slides, tilts or stretches; only colour and opacity change.",
  ],
  variants: [
    { name: "Lacquer", description: "Dark glaze with a violet accent." },
    {
      name: "Porcelain",
      description: "Light glaze with a coral accent, starting on Blocks.",
    },
  ],
};

export default meta;
