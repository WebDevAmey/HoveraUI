import type { ComponentMeta } from "@/registry/types";

const meta: ComponentMeta = {
  slug: "page-feedback",
  name: "Page Feedback",
  description: "\"Was this helpful?\" for docs and help pages: thumbs that lean the way they vote, a burst of sparks when one is picked, a fold that opens with quick reasons and a note, a ring that fills as you write, and a thank-you with a heartbeat once it's sent",
  category: "feedback",
  material: "Essential",
  exports: ["PageFeedback"],
  dependencies: ["motion"],
  props: [
    { name: "question", type: "ReactNode", default: '"Was this page helpful?"', description: "The question beside the thumbs." },
    { name: "reasons", type: "{ up: string[]; down: string[] }", description: "Quick reasons offered after each vote. They swap sides when the vote changes." },
    { name: "onVote", type: "(vote: \"up\" | \"down\") => void", description: "Called the moment a thumb is pressed, so a vote counts even without a comment." },
    { name: "onSubmit", type: "(result: { vote, reasons, comment }) => Promise<boolean | void> | boolean | void", description: "Called on Send or ⌘↵. Reject or return false to let the reader try again." },
    { name: "maxLength", type: "number", default: "280", description: "Longest comment. The ring turns amber and counts down near the end." },
    { name: "thanks", type: "ReactNode", default: '"Thanks, that helps us make this page better."', description: "The line shown once feedback is sent." },
    { name: "...props", type: "HTMLAttributes<HTMLDivElement>", description: "Passed to the root." },
  ],
  usage: `import { PageFeedback } from "@/components/ui/page-feedback/page-feedback";

<PageFeedback
  onVote={(vote) => track("page_vote", { vote })}
  onSubmit={async ({ vote, reasons, comment }) => {
    const res = await fetch("/api/feedback", {
      method: "POST",
      body: JSON.stringify({ page: location.pathname, vote, reasons, comment }),
    });
    return res.ok;
  }}
/>`,
  accessibility: [
    "The thumbs are a labelled group of toggle buttons named Yes and No, with aria-pressed. Pressing the chosen one again takes the vote back.",
    "Quick reasons are toggle buttons with aria-pressed inside a group named for the vote.",
    "The comment box has a label, keeps its own maxLength, and sends with ⌘↵ or Ctrl+↵.",
    "A failed send is announced with role=\"alert\"; the thank-you is a status message.",
    "The sparks, the leaning thumbs and the character ring are decoration. Reduced motion removes them and turns the fold into a fade.",
  ],
};

export default meta;
