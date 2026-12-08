import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "stream-message",
  name: "Stream Message",
  description: "An AI reply as it streams: each word fades up out of a soft blur, a glowing caret rides the end of the text, sources slide in once it settles, and a quiet bar offers copy, retry and rating",
  category: "blocks",
  material: "Ethereal",
  exports: ["StreamMessage"],
  dependencies: ["motion"],
  props: [
    { name: "text", type: "string", description: "The reply so far; grow it as tokens arrive. Handles paragraphs, \"- \" lists, **bold**, `code` and [n] citations. Half-streamed markers are held back instead of shown raw." },
    { name: "streaming", type: "boolean", default: "false", description: "True while tokens are arriving. Shows the caret and hides sources and actions until the reply settles." },
    { name: "author", type: "{ name: string; mark?: ReactNode }", description: "Name and mark above the reply. The default mark twinkles while streaming." },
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
    "Reduced motion fades words in without blur or lift, and stops the caret and mark from moving.",
  ],
};

export default meta;
