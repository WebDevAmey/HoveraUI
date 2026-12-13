import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "prompt-enhance",
  name: "Prompt Enhance",
  description: "A prompt box that rewrites itself. Enhance sends a coloured glow around the field and a sheen across the text while the sparks twinkle, then the better prompt writes itself in word by word with every added word underlined in warm light that slowly fades; Keep it or Undo",
  category: "blocks",
  material: "Essential",
  exports: ["PromptEnhance"],
  dependencies: ["motion"],
  props: [
    { name: "value", type: "string", description: "The prompt text." },
    { name: "onChange", type: "(value: string) => void", description: "Called as the user types, and with the rewrite or the original on Undo." },
    { name: "enhance", type: "(value: string) => Promise<string>", description: "Returns the improved prompt." },
    { name: "placeholder", type: "string", default: '"Describe what you want…"', description: "Shown while empty." },
    { name: "label", type: "string", default: '"Prompt"', description: "Label above the field." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { PromptEnhance } from "@/components/ui/prompt-enhance/prompt-enhance";

const [prompt, setPrompt] = useState("");

<PromptEnhance
  value={prompt}
  onChange={setPrompt}
  enhance={(text) => rewritePrompt(text)}
/>`,
  accessibility: [
    "The field has a visible label, and ⌘E or Ctrl+E runs Enhance from the keyboard.",
    "The field turns read-only while it works, so nothing typed is lost to the rewrite.",
    "The rewritten prompt is announced, and Undo puts the original back exactly.",
    "Reduced motion stops the glow, sheen and twinkle; words simply fade in.",
  ],
};

export default meta;
