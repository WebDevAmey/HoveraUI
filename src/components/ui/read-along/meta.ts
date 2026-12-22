import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "read-along",
  name: "Read Along",
  description:
    "A recording you read. Words fill with ink as they are spoken, and dragging through them scrubs the audio. The waveform swells under the pointer in each speaker's colour, parts slide past as the talk moves on, and the play button parts into two bars",
  category: "blocks",
  material: "Daylight",
  exports: ["ReadAlong"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "passages", type: "{ id, title, speaker, color, text, start, end, times? }[]", description: "Parts in order, with times in seconds. Word times are estimated unless you pass them." },
    { name: "src", type: "string", description: "The recording. Without it the transcript still plays, silently." },
    { name: "title", type: "string", default: '"Recording"', description: "Name of the recording for screen readers." },
    { name: "peaks", type: "number[]", description: "Real loudness from 0 to 1. Estimated from the words when left out." },
    { name: "rates", type: "number[]", default: "[1, 1.25, 1.5, 2]", description: "Speeds the speed button steps through." },
    { name: "onTimeUpdate", type: "(seconds: number) => void", description: "Called as it plays or is scrubbed." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { ReadAlong } from "@/components/ui/read-along/read-along";

<ReadAlong
  src="/episode.mp3"
  title="Harbour conversations"
  passages={[
    { id: "tide", title: "Before the tide", speaker: "Imke", color: "#e98a6d", start: 0, end: 13, text: "You learn the tide…" },
  ]}
/>`,
  accessibility: [
    "The waveform is a slider: arrows move a word, Page Up and Page Down move five seconds, Space plays or pauses.",
    "It reads out the time, who is speaking and the current word.",
    "The transcript is real text, and speakers are named as well as coloured.",
    "Reduced motion keeps the words and waveform still while ink and position update.",
  ],
};

export default meta;
