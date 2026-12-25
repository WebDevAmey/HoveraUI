import { registry } from "@/registry";
import { spaces } from "@/registry/spaces";
import { categories, spaceKinds } from "@/registry/types";

export const github = "https://github.com/WebDevAmey/HoveraUI";

export type SidebarItem = { href: string; label: string; badge?: string };
export type SidebarGroup = { title: string; items: SidebarItem[] };

/** Components and spaces shipped in the latest release; the sidebar marks them "New". */
export const fresh = new Set(["quest", "habit-stack", "tumble", "teardown", "share-dialog", "swipe-inbox", "up-next"]);

export const docsNav: SidebarGroup[] = [
  {
    title: "Get started",
    items: [
      { href: "/docs/introduction", label: "Introduction" },
      { href: "/docs/installation", label: "Installation" },
      { href: "/docs/tokens", label: "Tokens" },
      { href: "/docs/faq", label: "FAQ" },
      { href: "/docs/changelog", label: "Changelog" },
    ],
  },
];

export function sidebarGroups(): SidebarGroup[] {
  return [
    ...docsNav,
    {
      title: "Spaces",
      items: spaces.map((space) => ({
        href: `/spaces/${space.slug}`,
        label: space.name,
        badge: fresh.has(space.slug) ? "New" : undefined,
      })),
    },
    ...categories.map((category) => ({
      title: category.label,
      items: registry
        .filter((entry) => entry.meta.category === category.id)
        .map((entry) => ({
          href: `/components/${entry.meta.slug}`,
          label: entry.meta.name,
          badge: fresh.has(entry.meta.slug) ? "New" : undefined,
        })),
    })),
  ];
}

/** Everything the header search can jump to: guides first, then spaces, then components by category. */
export function searchGroups() {
  return [
    { label: "Guides", items: docsNav[0].items },
    {
      label: "Spaces",
      items: spaces.map((space) => {
        const kind = spaceKinds.find((k) => k.id === space.kind);
        return {
          href: `/spaces/${space.slug}`,
          label: space.name,
          hint: kind?.one,
          keywords: `Spaces ${kind?.label} ${space.description} ${space.screens.map((s) => s.name).join(" ")}`,
        };
      }),
    },
    ...categories.map((category) => ({
      label: category.label,
      items: registry
        .filter((entry) => entry.meta.category === category.id)
        .map((entry) => ({
          href: `/components/${entry.meta.slug}`,
          label: entry.meta.name,
          hint: entry.meta.material,
          keywords: `${category.label} ${entry.meta.material} ${entry.meta.description}`,
        })),
    })),
  ];
}
