# Changelog

All notable changes to the Hovera UI registry and site.

## 2026-12-25 — House Seats, rebuilt in 3D

### Changed

- `house-seats`: the flat plan is now a 3D model of the hall you can turn, with a balcony and people in the sold seats. Sit here drops the camera into the exact seat as the house lights go down; from there you can look around and step to the next seat or row. Tickets carry the view from their seat. Drawn with WebGL, with no new packages.
- `house-seats`: `view` is gone, since views are drawn rather than taken from a photo. Tiers take `balcony`, `color` must be a six-digit hex, and `onSit` is new.

## 2026-12-25 — Swipe Inbox and Up Next

### Added

- `swipe-inbox`: a mail list cleared by gesture. Near and far swipes either way, drag down the avatars to paint a selection, snooze in place, and undo anything.
- `up-next`: a music player in three sizes that are one object. Pull the bar up into the full player and on into the queue, flick the cover to change song, and reorder or swipe rows away with Undo. `useUpNext` plays or queues a song from the page behind it.

### Changed

- Hover styles in eight components now apply only to pointers that can hover, so they no longer stick after a tap.
- Fourteen components dip slightly when a button is pressed.

### Fixed

- `kanban-board`: due dates no longer cause a hydration error when the page was rendered on an earlier day.
- `ring-chart-card`: no longer sets state directly inside an effect when motion is reduced.

## 2026-12-25 — Share Dialog

### Added

- `share-dialog`: add people and set their access. Reads a pasted list of emails, `Name <email>` entries and names, flags people outside your organisation and starts them as view only, flies each face to its row on send, and lets you undo a removal in place.

## 2026-12-24 — Habit Stack, Tumble and Teardown

### Added

- A new material: X-ray.
- `habit-stack`: a habit tracker as a wallet of colour cards. Each habit has its own gesture (fill, dial, track or eclipse); finished cards drop to the back, the next opens, and a finished day fans out.
- `tumble`: a spreadsheet import with physics. Columns are pills to throw into a contact card, questions are cards to swipe, and rows are balls to pour. Tip them out to undo.
- `teardown`: an x-ray of a product that comes apart. Parts slide off in a wave, the view turns with a flick, and the lit part gets room and a line up to its name.

## 2026-12-24 — Spaces, starting with Quest

### Added

- Spaces, a new section at `/spaces` for whole workspaces, dashboards and screens. Each has a page with a live preview at desktop or phone size, runs alone at `/live/<slug>`, and ships as one registry item with its whole folder.
- `quest`: a full event editor (all-day and multi-day events, repeats, reminders, travel time, guests, checklists), an agenda view, an inbox, a timesheet with a running timer, time off requests, a right-click menu and calendar file export. Selecting an event draws a plain ring, with no lift or glow.
- `quest`: a calendar workspace with day, week, month and year views, a composer that reads plain sentences, a task tray that places itself, a day dial, team availability, time off, insights and a focus timer, in four finishes, light and dark.

### Changed

- The site bar links to Spaces. On phones it is tighter, and Sounds moves to the footer.

## 2026-12-22 — Meridian, Fair Share, House Seats, Waypoint and Read Along

### Added

- Daylight, a new material: ink on paper, with colour coming only from the information.
- `meridian`: a meeting time across cities. One line crosses every city's day and bends like a ribbon as you drag it, suns and moons rise and set under it, the clocks roll, and it says who would be up early, late or asleep.
- `fair-share`: a bill split on one bar. Dragging a join moves money between the two people beside it, even splits click, paid shares lock, people can be added or removed, and the bar closes up once everyone has paid.
- `house-seats`: a curved seating plan. Seats swell around the pointer, a sight line runs to the stage, the photo turns to the view from that seat, and picks drop in as tickets.
- `waypoint`: a delivery or trip along its route. The marker steers round the bends as you look back or ahead, stops tick as it passes, the next one unfolds, and one tap returns to live.
- `read-along`: a recording you read. Words fill with ink as they are spoken, dragging through them scrubs, and the waveform swells under the pointer in each speaker's colour.

## 2026-12-13 — Variant Picker, Compare Slider, Avatar Stack, Voice Dictation, Response Variants and Prompt Enhance

### Added

- `variant-picker`: product options with a working bag. Swatches swing the product round to the new colour while the stage retints, a plate slides between sizes and a sold-out one shakes its head, low stock is called out, and Add to bag throws the colour into the bag. The bag opens as a sheet where lines merge, step up or down, bin at one and check out.
- `compare-slider`: a before and after comparison. The divider springs to wherever you click or drag, the grip widens and its arrows part while held, each label slides aside as the divider reaches it, a new pair fades in out of a blur, and it sweeps once on first view. The demo grades four real landscape photos.
- `avatar-stack`: who's here, as overlapping faces. Pointing at the row fans it open on one spring, the face under the pointer rises while its neighbours lean away and a single name tag glides between faces, online dots ping, and +N deals the rest of the group out of the chip.
- `voice-dictation`: dictation for an AI composer. The mic you press stretches into a recording bar and becomes its stop button, the waveform flows in from the right and the dot swells with your voice; stopping eases the wave into a slow ripple while it transcribes, then a tick lands and it folds back into the mic.
- `response-variants`: an AI reply that keeps every take. Regenerate pours in a shimmering draft, the arrows slide between takes the way you moved, the card eases to each height, and the counter rolls.
- `prompt-enhance`: a prompt box that rewrites itself. A coloured glow runs around the field while a sheen crosses the text, then the better prompt writes itself in with the added words lit up; Keep it or Undo.

## 2026-12-11 — Cookie Consent, Feature Spotlight, Testimonial Deck, Model Picker, Context Meter and Edit Review

### Added

- `cookie-consent`: a cookie banner that grows into preferences in place. Accept or reject sweeps the switches in a wave, the cookie takes a bite, and the card folds into a small cookie button that opens it again.
- `feature-spotlight`: a feature list beside a live preview. It walks through the features with a filling bar, a plate glides to the current one, its blurb unfolds, and the preview rises in out of a soft blur. Hovering holds it.
- `testimonial-deck`: a stack of quote cards. Fling the top one either way and it tilts off the deck while the rest step forward out of a blur; the stars pop in and a pill and counter roll along.
- `model-picker`: a model switcher for AI tools. A highlight glides through the menu, speed and smarts pips perk up on hover, the name rolls in the trigger, and a reasoning control slides between low, medium and high.
- `context-meter`: how full an AI chat's context window is. A ring fills slice by slice and warms to amber and red, numbers roll, the legend lights its slice on hover, and Compact squeezes the chat back down.
- `edit-review`: review an AI's proposed code edit hunk by hunk. Accepting folds the old lines away and settles the new ones, a stamp pops in with Undo, counts roll down, and Apply lights up once nothing is left.

## 2026-12-09 — Glaze Nav, Pricing Table, Newsletter Signup and Page Feedback

### Added

- `glaze-nav`: a floating, glazed site navigation bar. A highlight glides under the pointer, menus morph from one to the next with their content sliding the way you moved, the current page carries a lit dot, ⌘K dips the search keys, the bar steps aside while you read down and returns on the way up, a hairline fills with reading progress, and on narrow screens the links fold into a sheet.
- `pricing-table`: pricing cards with a billing switch. The thumb glides, the saving tag pops with a glint, prices roll digit by digit like an odometer, the old price is struck through, and the chosen plan wears a ring that glides from card to card.
- `newsletter-signup`: an email signup. The envelope opens on focus, the button wakes once the address looks right and shrinks into a spinner while sending, a mistake shakes the field, and joining sends a paper plane off while the reader count ticks up by one.
- `page-feedback`: "Was this helpful?" for docs pages. Thumbs lean the way they vote, a picked thumb throws a few sparks, a fold opens with quick reasons and a note whose ring fills as you write, and the thank-you settles in with a heartbeat.

## 2026-12-08 — Command Menu, Stream Message and Onboarding Checklist

### Added

- `command-menu`: a command palette. Matched letters light up as you type, a glass highlight glides between rows, items can open nested pages that slide in with a breadcrumb, and the list eases to its new height.
- `stream-message`: an AI reply as it streams. Each word fades up out of a soft blur, a glowing caret rides the end of the text, a reasoning fold reads "Thinking" then "Thought for 3s", sources slide in as cards once it settles, and a quiet bar offers copy, retry and rating.
- `onboarding-checklist`: a get-started card. The ring fills as steps are checked off, a finished step strikes through and folds, the next one opens by itself, and the card throws a few sparks when everything is done.

### Changed

- `agent-trace` is now a card. The headline rolls to each new step, steps grow onto the rail instead of popping in, edit and run steps open to show a diff or terminal output, and an optional Stop button ends the run.
- Command Menu, Stream Message, Onboarding Checklist and Agent Trace use [Motion](https://motion.dev) for springs and height animation. Their pages list it, and the CLI installs it for you.
- The site's main calls to action use the Gloss Button.
- `stream-message` paces bursty tokens into an even flow that speeds up when it falls behind and always cuts at the end of a word. Words fade in where they land instead of lifting out of a blur, a small dot replaces the glowing caret, and half-streamed bold and code are styled before they close.
- `command-menu` no longer lags: one highlight moves with a transform, gliding under the pointer and jumping at once for arrow keys and typing. Pages swap with a short fade and the list height eases only when the page changes. Search now underlines the word you meant, so "pro" finds "profile", not the p in "Open".
- `stream-message` reads more calmly: about 40 characters a second, leaning forward to at most 240 when it falls behind. Each word drifts in out of a soft blur with Motion, and words that land together cascade in.
- `agent-trace` uses Thinking Orbs in place of the blue beacon and spinning ring: the header keeps the flickering matrix orb for the whole run, and the live step shows one for its own work: a radar while searching, an eye while reading, a scribe while editing, a signal while running and a sparkle while thinking. Component pages now list other HoveraUI components a component needs, and the CLI installs them with it.
- The docs sidebar marks new components with the word New instead of a dot.
- `composer` tool pills are flat line icons with a label instead of glass orbs. When on, a pill takes a light tint and grows a small cross.

## 2026-12-07 — Code Input, Toast Stack and Agent Trace

### Added

- `code-input`: a one-time-code field drawn as slots over one real input, so paste, autofill and the SMS code suggestion just work. Characters rise into their slots out of a soft blur, a light scans across while the code is checked, a wrong code shakes once and clears, and a right one settles into green slot by slot.
- `toast-stack`: notifications with a `toast()` call and one `<Toaster />`. Newer toasts sit in front of older ones like a deck; hover or focus fans them into a list and pauses their timers. `toast.promise` turns one spinning toast into its result, toasts can carry an action, and a sideways flick throws one away.
- `agent-trace`: the working view of an AI agent in Blocks. The headline names the live step with light running through it, each step sits on a rail that fills as it finishes, details such as files read arrive as small chips, and the whole trace folds into "Worked for 19s" when the run ends.

## 2026-12-04 — Everyday inputs and chart cards

### Added

- `date-calendar`: a month calendar for one day or a range. The selection pill glides between days, the caption zooms out to months and years, and days can be disabled or marked with a corner dot.
- `file-upload`: a drop tray whose stack of glossy tiles fans out as a file arrives. Each file gets a row that tracks progress and pops a check when it lands, with size and type limits, cancel and remove.
- `auth-card`: a sign-in card with passkey, social providers, email and password, a sign-in link with a timed resend, and SSO, gliding between steps.
- `fold-select`: a dropdown that unfolds out of its trigger from the chosen row, then folds back and slides the pick into place.
- `kanban-board`: a task board in a new Blocks category. Cards lift and lean as you drag them, the others slide aside, and the card settles into its slot on release. Clicking a card opens a sheet with a stage track you can click along, urgency and effort switches whose highlight glides, owner and tags, quick due dates that read as "tomorrow" or "2 days late", and steps whose checks draw in and strike through. J and K walk through tasks. The board can be grouped by stage, owner or urgency, and filtered by urgency, tags and owner. Quick add reads `#tag`, `@person` and `!urgency` as you type.
- `composer`: a message box with glass-orb tool pills, `/` commands, attachments, a character countdown and a send button that turns into Stop. A quiet footer carries the branch, project folder, a usage ring and the model menu.
- `lacquer-nav`: a floating glazed navbar. A pool of light and a bright rim follow the pointer across the glaze, a glass bead glides between links, and the current page's glowing dot stretches as it travels to its new link. Search grows out of its icon, the call to action catches a glint and grows its arrow, and on narrow containers the links fold into a sheet behind a menu button that morphs into a cross. Dark lacquer or light porcelain, with four accents.
- A Charts category with three cards:
  - `area-chart-card`: one series over time on a soft wash, with a headline total, a range switch that redraws the line and a keyboard-driven crosshair.
  - `bar-chart-card`: flat columns with one in colour; pointing at a bar brings its value to the headline, with an optional dashed goal line.
  - `ring-chart-card`: parts of a whole on a glossy ring that sweeps in once; hover or pin a part to bring its figure to the centre.

### Changed

- `ring-chart-card` hover is smoother: the part in focus slides out from the centre, its legend swatch lights up, and the centre figure rolls to the new value instead of snapping.
- The docs sidebar highlight leaves as soon as a row is clicked rather than after the next page loads, and longer trips take a little longer so every move travels at a similar, calm speed.

## 2026-11-23 — Hairline Accordion and Tile Accordion

### Added

- `hairline-accordion`: a quiet FAQ list between hairlines. Opening a row turns its plus into a minus (one bar swings half a turn, the other falls away) while the answer eases down and lifts into place.
- `tile-accordion`: each question on its own soft tile with a ring that firms on hover. Opening one swings its plus round into a cross with a slight overshoot as the answer grows in and fades up.

### Removed

- `line-accordion` and `shelf-accordion`, with their demos and registry items.

## 2026-11-23 — Branch Sidebar, Ruler Sidebar and Gloss Button

### Added

- `gloss-button`: a glazed button with a lighter top, a deeper rim, a lit inner edge and a soft cast shadow. It lifts a touch on hover and sinks on press (pointer or keyboard). Blue, ink and neutral tones, three sizes, and a rounded or pill shape.
- `ruler-sidebar`: a sidebar drawn as a fine ruler. Each row hangs off a tick with minor ticks between rows, the active tick reaches further out and its label slides with it, edges fade only while there is more to scroll, and one button slides the whole panel away to a hairline.
- `branch-sidebar`: a panel sidebar with quick search, collapsible groups on a hairline branch, a lit tick on the active row and one highlight that glides between rows.
- `branch-sidebar` feels smoother: a soft hover wash follows the pointer from row to row, the active highlight lands on a longer ease-out, rows press in slightly on click, and the active row no longer changes weight, so its text stays still.

### Removed

- `quiet-tooltip` and `rolling-number`, with their demos and registry items.
- The Inputs category: `stepped-otp`, `detent-slider` and `command-palette`. Site search keeps its palette as a site-only component.
- `dither-image` and `led-meter`, with their demos and registry items. The home page features `gloss-button` in place of the LED meter.

### Changed

- `ruler-sidebar` is calmer and has a character of its own: major and minor ticks now differ in length and weight, an accent needle with a bead glides to the active row, a loupe swells and darkens the ticks and labels under the pointer (and follows keyboard focus), and a header carries an optional title and the row count.

### Fixed

- The navbar no longer flashes a large dark box with a pale shadow on page load or reload. Its first measurement used to animate the shell down from its full open size; it now snaps into place, and the bar carries the same shadow before and after hydration.

## 2026-11-17 — A quieter, clearer site

### Changed

- Docs and component pages sit on one raised sheet; the sidebar is a flat list with a gliding active state and a search button.
- The components index shows every demo live, with category filters that also follow `#cat-<id>` links.
- Component pages: Preview and Code tabs share one frame, installation offers CLI (npm, pnpm, yarn, bun) or manual steps, long code folds, and an "On this page" guide tracks your place.
- Search opens from the sidebar, the hero, ⌘K or `/`, and matches descriptions and categories as well as names. `command-palette` gains an optional `keywords` field on items.
- Calmer motion: a shorter navbar morph, a quicker palette entrance, and no spring overshoot on `hover-reveal`. Copy icons swap from 80% scale instead of 50%.

### Fixed

- The navbar shell no longer clips the GitHub button when web fonts load after the first measure.

## 2026-11-16 — Fewer, finer components

### Added

- An Accordions category: the refined `plus-minus-accordion` and four new ones, `line-accordion`, `shelf-accordion`, `layer-accordion` and `cascade-accordion`.
- A morphing navbar: one dark shell that grows into the Components and Docs panels.

### Changed

- `fan-deck` is rebuilt: cards fan from a shared pivot with a staggered spread, lift on hover, and fit narrow containers.
- `plus-minus-accordion` animates height with grid rows, morphs plus into minus and survives rapid toggling.
- `anchor-popover` opens and closes with a short fade and offset, stays tied to its anchor and keeps its content while it exits.
- Previews are one clean stage with a replay button. The site uses one light theme.

### Removed

`stack-toast`, `morph-tabs`, `timeline-rail`, `orbit-gallery`, `sliding-segment`, `aura`, `pixel-wipe`, `ascii-resolve`, `grain`, `halftone-trail`, `dither-field`, `sky-cutout`, `slab-flip`, `corner-fold`, `gilded-frame`, `glass-specimen`, `split-label` and `detent-toggle`, with their registry items. The per-preview Fit, Mobile and theme controls.

## 2026-10-31 — Essentials and a calmer site

### Added

An Essentials category with six everyday components: `morph-button`, `glide-tabs`, `soft-switch`, `quiet-tooltip`, `rolling-number` and `copy-field`. Each ships with a live demo, props, accessibility notes and a registry item.

### Changed

- Warmer neutrals, and Newsreader replaces Instrument Serif as `--hv-font-serif`.
- The docs sidebar has a filter, group icons and counts, and a highlight that glides between items.
- Header search (⌘K) built on the Command Palette. Code is highlighted at build time.
- The landing page is now a centred hero, a curated bento of six live components, an install section and the FAQ.

## 2026-10-30 — A smaller, stranger library

Rebuilt from first principles. All previous components and their registry URLs are retired.

### Added

31 original components across buttons, cards, effects, inputs, navigation and feedback, each with a live demo, props table, accessibility notes and gzipped size. New token system (warm neutrals, one ultramarine accent, an expressive material palette), flash-free theming, and a registry generated directly from component source.

### Removed

Every earlier component, Framer Motion, Lenis, cmdk, Radix, lucide, next-themes, class-variance-authority, the preloader, custom cursor, smooth scroll and dock.

## 2026-07-06 — The Monochrome Cut (86 → 32 → 36 items)

HoveraUI is now a curated monochrome effect library: every component expresses
through light, shadow, blur, displacement and motion — never color.

### Added (4 signature effects)

`displacement-text`, `liquid-text`, `light-lines`, `pixel-trail` — all pure
black/white, reduced-motion-safe, registry snippets byte-identical to the live
components.

### Removed (54 retired slugs — install URLs now 404)

`aether-navbar`, `aurora`, `aurora-warm`, `blob-hover-button`, `border-reveal`, `bouncing-dots-loader`, `conic-swirl`, `crosshatch`, `diagonal-lines`, `dot-grid`, `dot-matrix`, `duotone-drift`, `ember-drift`, `frosted-glass-button`, `glass-shard`, `glow-button`, `gradient-link-button`, `gradient-text`, `grid-pattern`, `hex-grid`, `hover-arrow-button`, `link-button`, `luminance-flux-button`, `magma-vein`, `marquee`, `mesh-gradient`, `neon-swipe-button`, `new-button`, `noise-veil`, `outline-button`, `play-now-button`, `press-button`, `prism-spectrum`, `radical-navbar`, `read-more-button`, `rivet-press-button`, `rose-border-button`, `shimmer-swipe-button`, `skeleton-loader`, `slide-fill-button`, `slide-text-button`, `spinner-loader`, `spotlight-2`, `spotlight-3`, `spotlight-4`, `spotlight-5`, `spotlight-6`, `square-pattern`, `swipe-button`, `testimonial-carousel`, `timeline`, `underline-hover-button`, `vertex-navbar`, `violet-border-button`

### Changed

- All 32 surviving components converted to strict monochrome (chromatic hues →
  neutral scale, colored glows → grayscale via max-channel; BorderBeam is now a
  white-head/gray-tail comet). Registry snippets stayed byte-identical to sources.
- Site IA: component pages moved to `/components/<slug>` (old `/docs/<slug>`
  URLs 301 for survivors), gallery at `/components`, six real guide pages under
  `/docs/*`, sidebar split into Documentation / Components.
- Homepage rebuilt effect-forward: the hero headline IS the DisplacementText
  component over the LightLines component; live signature bento; quick-start
  with copy buttons. WebGL chrome (`ogl`) removed — the effects are the wow.
- Glow/gradient color tokens removed from `globals.css`; chrome is pure B&W.
- Lighthouse (prod): desktop 99 perf / 100 a11y; mobile 88 perf / 100 a11y
  (FCP 0.9s, TBT 0ms, CLS 0; remaining mobile LCP gap is the webfont repaint
  under 4G throttling).

## 2026-07-06 — Site redesign (glow identity)

### New components (3 → 86 items total)

- **Border Beam** (cards): a light lapping the card border, one composited rotation
- **Magnetic Button** (buttons): spring-pulled toward the cursor, mouse-only
- **Meteors** (backgrounds): staggered CSS streaks over a dotted night field

### Site experience (chrome only — library components untouched)

- Signature glow identity: `--glow-1`/`--glow-2` (electric violet → cyan),
  `--gradient-brand`/`--gradient-glow` tokens added alongside the monochrome set
- Lenis smooth scroll app-wide (root mode, so native scroll events and the
  docs scroll-spy keep working); disabled under `prefers-reduced-motion`
- Cinematic hero: ogl WebGL duotone glow (dynamically imported, DPR-capped,
  pauses off-screen, CSS poster fallback), per-word kinetic headline,
  scroll-linked parallax; the hero is a scoped dark panel in both themes
- Pinned three-beat story section (`AnticipatoryScenes`), velocity-coupled
  marquee, count-up stats (now counting all 10 data arrays), gradient CTA ring
- Once-per-session preloader, custom magnetic cursor (fine pointers only),
  CSS-driven route transitions via `template.tsx`
- Hydration-safe reduced-motion handling (`useReducedMotionSafe`) across all
  structurally-branching chrome; `AnimatedTabs` snippet fixed for SSR consumers
- Verified in a real browser: zero console errors full-motion and reduced-motion,
  docs TOC tracks under Lenis, WebGL/preloader/cursor/Lenis all disabled under
  reduced motion. Lighthouse (prod build, desktop): **99 performance /
  100 accessibility**, LCP 0.8s, CLS 0. Mobile-emulated: 63 performance
  (throttled hydration cost; acceptable for a desktop-first showcase).
  Screenshots in `.github/screens/`.

## 2026-07-06

### Registry schema (breaking for tooling that parsed the old output)

- Registry items now emit the full shadcn `registry-item.json` surface when present:
  `description`, `dependencies`, `registryDependencies`, `cssVars`, `tailwind`.
  Descriptions are auto-joined from the doc entries, so every one of the 83 items has one.
- Added `public/r/registry.json` — a shadcn `registry.json` index of all items
  (files listed without inline content).
- `scripts/build-registry.mjs` now ships full-module snippets verbatim (imports,
  hooks, `"use client"`); bare-JSX snippets are still wrapped in a component as before.
- Added root `components.json` so the repo can self-consume its own registry.
- Note: no `version` field was added to `registry.json` — the shadcn registry
  schema does not define one. Versioning lives in this changelog instead.

### Install story (verified against the real shadcn CLI)

- Full-URL install (always works): `npx shadcn@latest add <host>/r/<slug>.json`
- Namespaced shorthand (opt-in): add to your project's `components.json`:
  ```json
  "registries": { "@hovera": "https://<registry-host>/r/{name}.json" }
  ```
  then `npx shadcn@latest add @hovera/<slug>`. Verified working, including
  automatic npm dependency installation (`framer-motion`, `@radix-ui/react-tabs`, `cmdk`).

### New components (16)

- **Cards**: Spotlight Card, Tilt Card
- **Tabs**: Animated Tabs (Radix + spring layout pill)
- **Marquee**: Marquee
- **Navbars**: Floating Navbar (scroll-direction aware)
- **Loaders**: Skeleton Loader
- **Backgrounds**: Aurora Flow, Beams, Particle Field — the first animated backgrounds
- **Text**: Text Reveal, Typewriter, Gradient Text
- **Sections**: Bento Grid, Timeline, Testimonial Carousel
- **Command**: Command Menu (cmdk)

All new components: GPU-accelerated transforms/opacity only, `prefers-reduced-motion`
respected with a designed fallback (not just disabled), focus-visible states, touch
guards where cursor-driven, and registry metadata (real `dependencies`) from day one.

### Accessibility & site

- Every button and navbar registry item (41 components + their registry snippets)
  gained `focus-visible` outlines, kept in lockstep between the live component and
  the installable code string.
- `CommandPalette` rebuilt on `cmdk`: combobox ARIA, filtering, and keyboard
  navigation now come from the library. The long-standing `jsx-a11y` combobox
  warning is resolved; `eslint` is fully clean.
- Component gallery gained filter pills for the six new categories; landing page
  gained a "New arrivals" section with live previews.
- `CONTRIBUTING.md` corrected (no fictional `@hovera` alias claim, no fictional
  flat `/components/<slug>` route; doc entries documented as required) and
  `README.md` replaced create-next-app boilerplate.
