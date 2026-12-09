import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "glaze-nav",
  name: "Glaze Nav",
  description: "A floating, glazed site navigation bar: a highlight that glides under the pointer, menus that morph from one to the next, a ⌘K search key that dips when pressed, a bar that steps aside while you read and returns on the way up, and a sheet on narrow screens",
  category: "navigation",
  material: "Glass",
  exports: ["GlazeNav"],
  dependencies: ["motion"],
  props: [
    { name: "brand", type: "{ label: ReactNode; href?: string; mark?: ReactNode }", description: "Name and glossy mark at the start of the bar. The mark tilts on hover." },
    { name: "links", type: "GlazeNavLink[]", description: "{ label, href?, items? }. A link with items opens a menu of { label, href, description?, icon? }." },
    { name: "active", type: "string", description: "href of the current page. Its link carries a small lit dot that glides when the page changes." },
    { name: "onSearch", type: "() => void", description: "Shows the search key. ⌘K or Ctrl+K also calls it." },
    { name: "cta", type: "{ label: ReactNode; href?: string; onClick?: () => void }", description: "The call to action at the end of the bar." },
    { name: "tone", type: '"dark" | "light"', default: '"dark"', description: "A dark glaze or a light frosted bar." },
    { name: "hideOnScroll", type: "boolean", default: "true", description: "Slides the bar away while reading down and brings it back on the way up. Focus always brings it back." },
    { name: "progress", type: "boolean", default: "false", description: "A hairline along the bottom of the bar that fills as the page is read." },
    { name: "scrollContainer", type: "RefObject<HTMLElement | null>", description: "The element that scrolls, when it is not the window." },
    { name: "onNavigate", type: "(href: string, event: MouseEvent) => void", description: "Called for every link. Call event.preventDefault() to route on the client." },
    { name: "...props", type: "HTMLAttributes<HTMLElement>", description: "Passed to the header." },
  ],
  usage: `import { GlazeNav } from "@/components/ui/glaze-nav/glaze-nav";

<GlazeNav
  brand={{ label: "Lumen", mark: <Logo /> }}
  links={[
    {
      label: "Product",
      items: [
        { label: "Editor", href: "/editor", description: "Write, review and ship" },
        { label: "Insights", href: "/insights", description: "See what moved and why" },
      ],
    },
    { label: "Pricing", href: "/pricing" },
    { label: "Blog", href: "/blog" },
  ]}
  active="/pricing"
  onSearch={() => setSearchOpen(true)}
  cta={{ label: "Get started", href: "/signup" }}
/>`,
  accessibility: [
    "The bar is a header with a labelled nav. The current page's link has aria-current=\"page\".",
    "Menu triggers are buttons with aria-expanded and aria-controls. Enter or Space toggles a menu, Arrow Down opens it and moves focus to its first link, and Escape closes it and returns focus to the trigger.",
    "Menus open after a short hover pause so a passing pointer doesn't flash them, and move straight between triggers once one is open.",
    "The search key has aria-keyshortcuts, and ⌘K or Ctrl+K calls onSearch from anywhere on the page.",
    "A bar hidden by scrolling comes back as soon as anything in it takes focus.",
    "On narrow screens the links fold into a sheet opened by a menu button with aria-expanded; Escape closes it.",
    "Hover effects only run on devices with a real pointer. Reduced motion turns slides, springs and tilts into plain fades.",
  ],
  variants: [
    { name: "Scrolling", description: "The demo scrolls inside its frame: read down and the bar steps aside, scroll up and it returns, with the progress hairline filling as you go." },
  ],
  tall: true,
};

export default meta;
