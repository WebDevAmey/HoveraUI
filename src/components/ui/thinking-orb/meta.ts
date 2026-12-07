import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "thinking-orb",
  name: "Thinking Orb",
  description: "Twenty tiny looping glyphs for an assistant at work, from a flickering matrix and an infinity loop to a dividing cell, a glancing eye and a radar sweep",
  category: "feedback",
  material: "Essential",
  exports: ["ThinkingOrb"],
  props: [
    { name: "variant", type: "ThinkingOrbVariant", default: '"matrix"', description: "Which of the twenty patterns to draw; thinkingOrbVariants lists them all." },
    { name: "size", type: "number", default: "20", description: "Width and height in pixels. Sits on the text baseline, so 16–20 fits next to a line of copy." },
    { name: "color", type: "string", description: "Any CSS colour. Defaults to currentColor, so it follows the text around it." },
    { name: "speed", type: "number", default: "1", description: "Multiplies the animation speed; 2 is twice as fast." },
    { name: "label", type: "string", default: '"Thinking"', description: "Announced to screen readers." },
    { name: "...props", type: "HTMLAttributes<HTMLSpanElement>", description: "Passed to the root." },
  ],
  usage: `import { ThinkingOrb } from "@/components/ui/thinking-orb/thinking-orb";

<ThinkingOrb variant="matrix" />
<ThinkingOrb variant="divide" size={24} color="#3fb4ff" />`,
  accessibility: [
    "The root is role=\"status\" with an aria-label, so it is announced once when it appears; the drawing itself is hidden.",
    "Every pattern is CSS keyframes on SVG transform, opacity and stroke offsets, so it keeps running while the main thread is busy.",
    "Reduced motion stops the moving parts and slowly breathes the whole glyph instead, so it still reads as in progress.",
  ],
  variants: [
    { name: "matrix", description: "A 3×3 grid of cells flickering on uneven clocks." },
    { name: "wave", description: "Light sweeping corner to corner through the same grid." },
    { name: "sparkle", description: "A four-point star breathing and turning, with specks twinkling beside it." },
    { name: "infinity", description: "A bright segment lapping a dim infinity loop." },
    { name: "helix", description: "Two strands of beads turning around each other; size and fade fake the depth." },
    { name: "atom", description: "Three tilted orbits, each with a dot riding it at its own speed." },
    { name: "signal", description: "A trace running across a heartbeat line, in on the left and out on the right." },
    { name: "scribe", description: "Three lines of text written one after another, held, then lifted away." },
    { name: "bloom", description: "Six petals swelling clockwise while the flower slowly turns." },
    { name: "hourglass", description: "Sand drains through the neck, then the glass flips." },
    { name: "cube", description: "An isometric cube with light walking around its three faces." },
    { name: "divide", description: "A cell splitting into two and fusing back, melted together by a goo filter." },
    { name: "tri", description: "Three dots stepping a third of a turn, shrinking as they travel." },
    { name: "constellation", description: "Lines join five stars, hold, then slip off the far end." },
    { name: "glance", description: "An eye darting left and right, with a blink between." },
    { name: "radar", description: "A sweep with a fading wake; two contacts flare as it passes them." },
    { name: "layers", description: "Three planes breathing apart and settling back into a stack." },
    { name: "clock", description: "One hand laps twelve times for each turn of the other." },
    { name: "halftone", description: "A 5×5 dot screen with a ripple rolling out from the centre." },
    { name: "tiles", description: "Four tiles flipping over and back, one after another, clockwise." },
  ],
};

export default meta;
