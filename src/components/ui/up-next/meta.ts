import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "up-next",
  name: "Up Next",
  description: "A music player in three sizes that are one object: a bar that grows into the full player and on into the queue under your finger",
  category: "cards",
  material: "Tactile",
  exports: ["UpNext", "useUpNext"],
  dependencies: ["motion"],
  tall: true,
  props: [
    { name: "tracks", type: "{ id, title, artist, seconds, color, art }[]", description: "The first one is loaded, the rest are queued. art is an image address or any element that fills a square." },
    { name: "defaultView", type: '"mini" | "full" | "queue"', default: '"mini"', description: "The size it starts at." },
    { name: "children", type: "ReactNode", description: "The page the player sits on. It steps back as the player opens." },
    { name: "onTrackChange", type: "(track: Track) => void", description: "Called when a different song takes over." },
    { name: "onPlayingChange", type: "(playing: boolean) => void", description: "Called on play and pause. The player keeps time but makes no sound, so start and stop your audio here." },
    { name: "onSeek", type: "(seconds: number) => void", description: "Called when the place in the song is moved, by the progress bar or by starting it again." },
    { name: "onQueueChange", type: "(queue: Track[]) => void", description: "Called when the queue is reordered or changed." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root. It is 600px tall unless you set a height." },
  ],
  usage: `import { UpNext, useUpNext } from "@/components/ui/up-next/up-next";

<UpNext
  tracks={[
    { id: "1", title: "Low Tide", artist: "Marlo Venn", seconds: 214, color: "#3f9fb5", art: "/covers/low-tide.webp" },
    { id: "2", title: "Greenhouse", artist: "Niko Aramaki", seconds: 198, color: "#6aa84f", art: "/covers/greenhouse.webp" },
  ]}
  onPlayingChange={(playing) => (playing ? audio.play() : audio.pause())}
>
  <Library />
</UpNext>

// Inside Library
const { play, add, now } = useUpNext();`,
  variants: [
    { name: "Mini", description: "A bar at the foot of the page. Tap it or pull it up." },
    { name: "Full", description: "Flick the cover to change song, pull down to shrink, pull up for the queue." },
    { name: "Queue", description: "Tap to play, move by the grip, swipe left to remove." },
  ],
  accessibility: [
    "Every gesture has a button: open, shrink, queue, next, previous and remove. Escape steps down a size.",
    "The grip moves a song with the up and down arrows, and Delete on a song removes it, with Undo.",
    "The progress bar is a slider: arrows skip five seconds. A change of song is announced.",
    "Parts that are out of sight cannot be reached by keyboard, and focus follows the player as it changes size.",
    "Reduced motion changes size at once. Dragging still follows the finger.",
  ],
};

export default meta;
