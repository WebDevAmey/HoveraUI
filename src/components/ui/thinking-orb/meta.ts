import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "thinking-orb",
  name: "Thinking Orb",
  description: "Tiny looping glyphs for an assistant at work: a flickering matrix, a diagonal wave, a twinkling sparkle, a light lapping an infinity loop and more",
  category: "feedback",
  material: "Essential",
  exports: ["ThinkingOrb"],
  props: [
    { name: "variant", type: '"matrix" | "wave" | "sparkle" | "infinity" | "orbit" | "pulse" | "bars"', default: '"matrix"', description: "Which pattern to draw." },
    { name: "size", type: "number", default: "20", description: "Width and height in pixels. Sits on the text baseline, so 16–20 fits next to a line of copy." },
    { name: "color", type: "string", description: "Any CSS colour. Defaults to currentColor, so it follows the text around it." },
    { name: "speed", type: "number", default: "1", description: "Multiplies the animation speed; 2 is twice as fast." },
    { name: "label", type: "string", default: '"Thinking"', description: "Announced to screen readers." },
    { name: "...props", type: "HTMLAttributes<HTMLSpanElement>", description: "Passed to the root." },
  ],
  usage: `import { ThinkingOrb } from "@/components/ui/thinking-orb/thinking-orb";

<ThinkingOrb variant="matrix" />
<ThinkingOrb variant="infinity" size={24} color="#9a78ff" />`,
  accessibility: [
    "The root is role=\"status\" with an aria-label, so it is announced once when it appears; the drawing itself is hidden.",
    "Every pattern is pure CSS on SVG opacity and transform, so it stays smooth while the main thread is busy.",
    "Reduced motion stops the moving parts and slowly breathes the whole glyph instead, so it still reads as in progress.",
  ],
  variants: [
    { name: "matrix", description: "A 3×3 grid of cells flickering on uneven clocks." },
    { name: "wave", description: "Light sweeping corner to corner through the same grid." },
    { name: "sparkle", description: "A four-point star breathing and turning, with specks twinkling beside it." },
    { name: "infinity", description: "A bright segment lapping a dim infinity loop." },
    { name: "orbit", description: "A comet tail chasing around a ring of dots." },
    { name: "pulse", description: "A core with rings rolling outward." },
    { name: "bars", description: "An uneven four-bar equaliser." },
  ],
};

export default meta;
