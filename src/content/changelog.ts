export type Release = {
  date: string;
  title: string;
  body: string;
  tags: string[];
};

/** Newest first. Earlier entries summarise CHANGELOG.md. */
export const releases: Release[] = [
  {
    date: "2026-12-25",
    title: "House Seats, rebuilt in 3D",
    body: "Sit in the seat before you book it. The plan is now a model of the hall you can turn in your hands, with people in the sold seats. Sit down and the camera drops into that exact spot, the house lights fade, and you see the stage past the heads in front. Look around, step to the next seat or row, and compare the view printed on each ticket.",
    tags: ["Release"],
  },
  {
    date: "2026-12-25",
    title: "Swipe Inbox and Up Next",
    body: "Two pieces built around gestures. Swipe Inbox clears mail with near and far swipes and paints a selection down the avatars. Up Next is a music player that grows from a bar to full size to its queue under one finger. Across the older pieces, hover styles no longer stick after a tap and buttons answer a press.",
    tags: ["Release"],
  },
  {
    date: "2026-12-25",
    title: "Share Dialog",
    body: "The box every product needs, done with care. Paste any messy list of people and it reads it back, then turns it into faces. Anyone outside your organisation is flagged and starts as view only. On send, each face flies to its row and sleeps there until the invite is opened. Removing someone leaves an Undo in their place.",
    tags: ["Release"],
  },
  {
    date: "2026-12-24",
    title: "Habit Stack, Tumble and Teardown",
    body: "Three pieces to play with. Habit Stack is a wallet of colour cards, one per habit, each with its own gesture: pull water up, wind a dial, roll a ball over hills, slide the moon across the sun. Tumble imports a spreadsheet with weight: throw columns into a contact card, swipe through the odd question, then pour every row in. Teardown is an x-ray of a product you can pull apart, turn and light up part by part.",
    tags: ["Release"],
  },
  {
    date: "2026-12-24",
    title: "Spaces, starting with Quest",
    body: "A new section for whole workspaces, dashboards and screens. Each one runs live in the page at desktop or phone size, opens full screen, and installs as a folder with one command. The first is Quest, a calendar workspace: type a sentence and it finds the slot, drag tasks onto the week, sweep the day dial to book time, find an hour that suits everyone, and plan time off around the holidays. It comes in four finishes, each light or dark.",
    tags: ["Release", "Spaces"],
  },
  {
    date: "2026-12-22",
    title: "Daylight: Meridian, Fair Share, House Seats, Waypoint and Read Along",
    body: "Five new pieces in a new look, where colour only ever comes from the information. Meridian finds a meeting time by dragging one line through every city's day while suns and moons rise and set under it. Fair Share splits a bill by pulling on one bar, to the cent. House Seats turns a photo of the stage to show the view from the seat you point at. Waypoint follows a delivery along its route and lets you look back or ahead. Read Along fills a transcript with ink as it is spoken, and scrubs when you drag through the words.",
    tags: ["Release"],
  },
  {
    date: "2026-12-13",
    title: "Variant Picker, Compare Slider, Avatar Stack and three for AI",
    body: "Variant Picker swings a product round to each colour, throws your pick into the bag and opens a bag you can edit and check out. Compare Slider springs a before and after divider to your pointer across real landscape photos. Avatar Stack fans a row of faces open on hover with a name tag that glides between them. For AI tools, Voice Dictation stretches the mic into a recording bar with a flowing waveform, Response Variants keeps every take of a reply and slides between them, and Prompt Enhance rewrites a prompt with a glow and lights up what it added.",
    tags: ["Release"],
  },
  {
    date: "2026-12-11",
    title: "Three for websites, three for AI tools",
    body: "Cookie Consent grows into preferences in place, sweeps its switches in a wave and folds into a bitten cookie. Feature Spotlight walks a landing page through its features beside a live preview. Testimonial Deck lets you fling quote cards off a stack. For AI tools, Model Picker glides through models with speed and smarts pips and a reasoning control, Context Meter shows how full the chat is and squeezes it down with Compact, and Edit Review lets you accept or reject an AI's code edit hunk by hunk.",
    tags: ["Release"],
  },
  {
    date: "2026-12-11",
    title: "Droplet Menu",
    body: "A round button whose actions bead off it as liquid. Each droplet pulls out on a neck of liquid that stretches, snaps and wobbles into place, while the button recoils a little. Hovering a droplet swells it and lets it lean toward the pointer, picking one ripples and draws a tick for actions like Copy link, and closing drinks the droplets back in, last first, before the button gulps. It runs sideways as a share row or upward as a floating create button.",
    tags: ["Release"],
  },
  {
    date: "2026-12-09",
    title: "Liquid Stepper",
    body: "A step indicator drawn in liquid. The current step winds up, pours along a channel to the next one and leaves a bead on every step it finishes. It lands with a jelly wobble and flicks a few droplets that are pulled straight back in. Going back drains it the other way, and finishing turns the last number into a tick with a ripple down the whole line. It is the first component built on GSAP timelines.",
    tags: ["Release"],
  },
  {
    date: "2026-12-09",
    title: "Glaze Nav, Pricing Table, Newsletter Signup and Page Feedback",
    body: "Four pieces every website needs. Glaze Nav is a floating, glazed navigation bar with a highlight that glides under the pointer, menus that morph into one another, a ⌘K key and a bar that steps aside while you read. Pricing Table rolls its prices like an odometer when you switch to yearly and rings the plan you pick. Newsletter Signup opens its envelope as you type, turns into a spinner while sending and sends a paper plane off when you join. Page Feedback asks if a page helped, throws a few sparks when you vote, and opens quick reasons and a note.",
    tags: ["Release"],
  },
  {
    date: "2026-12-08",
    title: "Command Menu, Stream Message and Onboarding Checklist",
    body: "Command Menu is a palette whose matched letters light up, with a highlight that glides between rows and nested pages that slide in. Stream Message shows an AI reply word by word out of a soft blur, with a reasoning fold, source cards and copy, retry and rating. Onboarding Checklist fills a ring as steps are checked off and opens the next one by itself. Agent Trace is rebuilt as a card with a rolling headline, steps that grow in smoothly and tool output you can open. These four use Motion for their springs.",
    tags: ["Release"],
  },
  {
    date: "2026-12-07",
    title: "Code Input, Toast Stack and Agent Trace",
    body: "Three pieces for apps and AI tools. Code Input is a one-time-code field whose characters rise into their slots, with a scanning light while it checks and a single shake when the code is wrong. Toast Stack stacks notifications like a deck, fans them out on hover, turns a promise into one live toast and lets you flick one away. Agent Trace shows an AI agent at work: a live headline, steps on a rail that fills as each finishes, and a fold into a quiet summary when the run is done.",
    tags: ["Release"],
  },
  {
    date: "2026-12-04",
    title: "Everyday inputs and chart cards",
    body: "Five new essentials: Date Calendar for a day or a range, File Upload with a tray of tiles that fans out as files arrive, Auth Card with passkey, social, password, sign-in link and SSO in one place, Fold Select, and Composer, a message box with tool pills, / commands and a footer for branch, folder, usage and model. A new Charts section adds Area, Bar and Ring chart cards. A new Blocks section opens with Kanban Board: drag cards between columns, open any card into a detail sheet with a stage track, steps and due dates, regroup by stage, owner or urgency, and quick-add with inline #tags, @people and !urgency. The docs sidebar highlight now moves the moment you click.",
    tags: ["Release", "Site"],
  },
  {
    date: "2026-11-23",
    title: "Sidebars, a gloss button and new accordions",
    body: "Branch Sidebar and Ruler Sidebar bring two takes on navigation, and Gloss Button adds a glazed, tactile button. Hairline and Tile accordions replace Line and Shelf. Quiet Tooltip, Rolling Number, Dither Image, LED Meter and the Inputs category are retired, and the navbar no longer flashes on page load.",
    tags: ["Release", "Cut"],
  },
  {
    date: "2026-11-17",
    title: "A quieter, clearer site",
    body: "Pages sit on one raised sheet beside a flat sidebar. The components index runs every demo live, with category filters. Component pages switch between Preview and Code in one frame, install by CLI for npm, pnpm, yarn or bun or by hand, fold long code, and keep an \u201cOn this page\u201d guide. Search opens from the sidebar, the hero, \u2318K or / and also matches descriptions. Motion across the site and a few components is shorter and calmer.",
    tags: ["Site"],
  },
  {
    date: "2026-11-16",
    title: "Fewer, finer components",
    body: "The library is cut to 25 components and every one is held to the same bar. Accordions get their own section with four new pieces: Line, Shelf, Layer and Cascade. Plus-Minus Accordion, Anchor Popover and Fan Deck are reworked for smoother motion. The site moves to one light theme, a morphing navigation bar and a preview stage with nothing but the component on it. Eighteen components are retired.",
    tags: ["Release", "Cut", "Site"],
  },
  {
    date: "2026-10-31",
    title: "Essentials and a calmer site",
    body: "Six clean everyday components join the library: Morph Button, Glide Tabs, Soft Switch, Quiet Tooltip, Rolling Number and Copy Field. The site moves to a warm palette with Newsreader headlines, a sidebar with a filter and a gliding highlight, ⌘K search and highlighted code.",
    tags: ["Release", "Site"],
  },
  {
    date: "2026-10-30",
    title: "A smaller, stranger library",
    body: "Rebuilt from first principles: 31 original components across six categories, each with one idea, one material and zero runtime dependencies beyond React. New token system, new docs, a registry generated straight from source.",
    tags: ["Release", "Breaking"],
  },
  {
    date: "2026-07-06",
    title: "The monochrome cut",
    body: "Trimmed the catalogue from 86 items to 36 and moved every surviving component to a strict black and white palette.",
    tags: ["Cut"],
  },
  {
    date: "2026-07-06",
    title: "Site redesign",
    body: "New landing page, gallery and component pages, and the first installable shadcn registry.",
    tags: ["Site"],
  },
];
