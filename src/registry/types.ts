export const categories = [
  { id: "essentials", label: "Essentials" },
  { id: "accordions", label: "Accordions" },
  { id: "buttons", label: "Buttons" },
  { id: "cards", label: "Cards" },
  { id: "charts", label: "Charts" },
  { id: "navigation", label: "Navigation" },
  { id: "feedback", label: "Feedback" },
  { id: "blocks", label: "Blocks" },
] as const;

export type Category = (typeof categories)[number]["id"];

export type Material =
  | "Tactile"
  | "Pixel"
  | "Neumorphism"
  | "Editorial"
  | "Glass"
  | "Luxury"
  | "Paper"
  | "Physical"
  | "Surreal"
  | "Print"
  | "Film"
  | "Terminal"
  | "Ethereal"
  | "Elastic"
  | "Mechanical"
  | "Daylight"
  | "X-ray"
  | "Essential";

/** Spaces are whole products rather than parts: something you open, not something you place. */
export const spaceKinds = [
  { id: "workspaces", label: "Workspaces", one: "Workspace" },
  { id: "dashboards", label: "Dashboards", one: "Dashboard" },
  { id: "screens", label: "Screens", one: "Screen" },
] as const;

export type SpaceKind = (typeof spaceKinds)[number]["id"];

export type SpaceMeta = {
  slug: string;
  name: string;
  /** One line, no trailing period. */
  description: string;
  kind: SpaceKind;
  /** Exported component name in <slug>.tsx. */
  export: string;
  /** Stills in public/spaces, 1440 by 900. The second one shows on hover. */
  posters: { src: string; alt: string }[];
  /** The screens inside it. */
  screens: { name: string; description: string }[];
  /** Details worth trying in the preview. */
  moments: { name: string; description: string }[];
  /** A short usage snippet for its own route. */
  usage: string;
  accessibility: string[];
  /** npm packages it imports besides React. Unlike components, spaces may have a few. */
  dependencies: string[];
};

export type PropDoc = {
  name: string;
  type: string;
  default?: string;
  description: string;
};

export type ComponentMeta = {
  slug: string;
  name: string;
  /** One line, no trailing period. */
  description: string;
  category: Category;
  material: Material;
  /** Exported component name(s) in <slug>.tsx. */
  exports: string[];
  props: PropDoc[];
  /** A short usage snippet. */
  usage: string;
  /** Keyboard, screen reader and reduced-motion behaviour. */
  accessibility: string[];
  /** Optional notes on variants shown in the demo. */
  variants?: { name: string; description: string }[];
  /** npm packages the component imports besides React, such as "motion". */
  dependencies?: string[];
  /** Other HoveraUI components it imports, by slug. The CLI installs them too. */
  requires?: string[];
  /** Whether the demo needs a tall stage on its docs page. */
  tall?: boolean;
};
