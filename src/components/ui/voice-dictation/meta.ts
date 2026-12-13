import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "voice-dictation",
  name: "Voice Dictation",
  description: "Dictation for an AI composer. The mic grows into a recording pill with a pulsing dot, a live waveform that scrolls with your voice and a running clock; stopping flattens the wave into a shimmer while it transcribes, then a tick lands and the pill folds back into the mic",
  category: "feedback",
  material: "Essential",
  exports: ["VoiceDictation"],
  dependencies: ["motion"],
  props: [
    { name: "transcribe", type: "(duration: number) => Promise<string>", description: "Turns the recording into text. Gets its length in milliseconds." },
    { name: "onTranscript", type: "(text: string) => void", description: "Called with the text once it's ready." },
    { name: "getLevel", type: "() => number", description: "Live input level from 0 to 1. A speech-like wave is simulated without it." },
    { name: "onStart", type: "() => void", description: "Called when recording starts, to open a real microphone." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { VoiceDictation } from "@/components/ui/voice-dictation/voice-dictation";

<VoiceDictation
  onStart={startRecorder}
  getLevel={() => analyser.level()}
  transcribe={() => stopRecorder().then(speechToText)}
  onTranscript={(text) => setPrompt((p) => p + text)}
/>`,
  accessibility: [
    "Mic, cancel and stop are buttons with clear names.",
    "The clock and the transcribing state sit in a polite live region.",
    "The waveform is decorative and hidden from screen readers.",
    "Reduced motion stops the pulse and the shimmer; bars still follow the level.",
  ],
};

export default meta;
