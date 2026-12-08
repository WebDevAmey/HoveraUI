import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "stream-message",
  name: "Stream Message",
  description: "An AI reply as it streams: bursty tokens are paced into a calm reading flow, each word drifts in out of a soft blur, a small dot rides the end of the text, and sources and a quiet copy, retry and rating bar arrive once it settles",
  category: "blocks",
  material: "Ethereal",
  exports: ["StreamMessage"],
  dependencies: ["motion"],
  props: [
    { name: "text", type: "string", description: "The reply so far; grow it as tokens arrive. Handles paragraphs, \"- \" lists, **bold**, `code` and [n] citations. A bold or code run that has not closed yet is styled already, and half a citation is held back." },
    { name: "smooth", type: "boolean", default: "true", description: "Buffers tokens and reveals them at a calm reading pace (about 40 characters a second, leaning forward to at most 240 when it falls behind), always cutting at the end of a word. Words that land together cascade in. Turn off to show text exactly as it arrives." },
    { name: "streaming", type: "boolean", default: "false", description: "True while tokens are arriving. Shows the dot and keeps sources and actions back until the reply has finished revealing." },
    { name: "author", type: "{ name: string; mark?: ReactNode }", description: "Name and mark above the reply. The default mark turns slowly while writing." },
    { name: "reasoning", type: "{ content; active?; duration? }", description: "A fold above the reply. While active it reads \"Thinking\" with light running through it, then \"Thought for Ns\"." },
    { name: "sources", type: "{ title; url; site? }[]", description: "Numbered source cards; [n] in the text links to source n." },
    { name: "onRetry", type: "() => void", description: "Shows a retry button that spins once when pressed." },
    { name: "onRate", type: '(rating: "up" | "down" | null) => void', description: "Called when the reader rates the reply or clears their rating." },
  ],
  usage: `import { StreamMessage } from "@/components/ui/stream-message/stream-message";

<StreamMessage
  author={{ name: "Assistant" }}
  text={reply}
  streaming={!done}
  sources={[{ title: "Streaming", url: "https://vercel.com/docs/streaming" }]}
  onRetry={regenerate}
/>`,
  accessibility: [
    "The body is aria-busy while streaming, so screen readers wait for the reply instead of reading every token; \"Reply finished\" is announced once.",
    "Citations are links named after their source, and sources are an ordered list of links.",
    "Copy, retry and the two ratings are labelled buttons; ratings are toggle buttons with aria-pressed.",
    "Reduced motion keeps the word fade and blur, which do not move anything, and stops the dot and mark from moving.",
  ],
};

export default meta;
