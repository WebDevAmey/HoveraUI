// Premium Clicks — starter collection (20) + everyday clinks (3).
// Each click is named after a material or object, and its sound comes from that
// material: wood = fast low partials, glass = high, long, inharmonic ring,
// felt = lowpassed noise with no ring, metal = bright inharmonic partials.
// Tonal bodies are tuned to D major pentatonic (D E F# A B) so any two sounds
// played together agree with each other and with the Paid/Landed chimes.
// "level" is set by scripts/calibrate.mjs so all clicks hit the same loudness.

export const clicks = [
  {
    id: 'cashmere', level: 1.093, name: 'Cashmere', category: 'Selection',
    character: 'Felted, soft, almost silent. A fingertip on a wrapped box.',
    use: 'List items, hover-select, dense UIs',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 1100, q: 0.8, gain: 0.5, decay: 0.03, attack: 0.012 },
      { type: 'tone', freq: 480, to: 400, gain: 0.1, decay: 0.026, attack: 0.01 },
    ],
    master: { drive: 1.0, lowpass: 2600 },
  },
  {
    id: 'onyx', level: 0.355, name: 'Onyx', category: 'Actions',
    character: 'Hard, dead stone strike. Dense, no ring.',
    use: 'Primary buttons in dark themes',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 2600, q: 1.2, gain: 0.55, decay: 0.005, lp: 7000 },
      { type: 'modal', partials: [[293.66, 0.5, 0.028], [730.3, 0.42, 0.02], [1468.3, 0.24, 0.012]] },
      { type: 'tone', freq: 82.41, gain: 0.22, decay: 0.035 },
    ],
    master: { drive: 1.4, lowpass: 8500 },
  },
  {
    id: 'crystal', level: 0.391, name: 'Crystal', category: 'Selection',
    character: 'Glass tick with a fine, high shimmer.',
    use: 'Selecting a premium tier, choosing a card',
    layers: [
      { type: 'noise', filter: 'highpass', freq: 6000, q: 0.7, gain: 0.2, decay: 0.004, lp: 12000 },
      { type: 'modal', partials: [[2349.32, 0.36, 0.12], [5008.7, 0.2, 0.08], [7689.3, 0.08, 0.045]] },
    ],
    master: { drive: 1.0, lowpass: 12000, room: 0.12, roomSize: 0.2 },
  },
  {
    id: 'bezel', level: 1.068, name: 'Bezel', category: 'Navigation',
    character: 'Watch-crown detent: two micro ticks, very precise.',
    use: 'Steppers, carousels, scroll snapping',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 3400, q: 3, gain: 0.7, decay: 0.004, lp: 9000 },
      { type: 'modal', partials: [[3520, 0.24, 0.012], [6430, 0.09, 0.008]] },
      { type: 'noise', filter: 'bandpass', freq: 2600, q: 3, gain: 0.42, decay: 0.003, at: 0.011, offset: 0.1, lp: 9000 },
    ],
    master: { drive: 1.3 },
  },
  {
    id: 'leather', level: 0.434, name: 'Leather', category: 'Actions',
    character: 'Padded double press with a soft leather creak.',
    use: 'Secondary buttons, form controls',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 950, q: 3, gain: 0.9, decay: 0.03, attack: 0.003 },
      { type: 'tone', freq: 190, to: 120, gain: 0.35, decay: 0.05 },
      { type: 'noise', filter: 'bandpass', freq: 700, q: 3, gain: 0.35, decay: 0.02, at: 0.018, offset: 0.12 },
    ],
    master: { drive: 1.4, lowpass: 3500 },
  },
  {
    id: 'brass', level: 0.308, name: 'Brass', category: 'Feedback',
    character: 'Warm metallic ping with an inharmonic ring.',
    use: 'Confirming a choice, completing a step',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 4000, q: 2, gain: 0.22, decay: 0.004, lp: 9000 },
      { type: 'modal', partials: [[880, 0.42, 0.17], [2343, 0.18, 0.09], [4127, 0.07, 0.05]] },
    ],
    master: { drive: 1.2, room: 0.1 },
  },
  {
    id: 'walnut', level: 0.299, name: 'Walnut', category: 'Actions',
    character: 'Hollow wooden knock. Organic, fast decay.',
    use: 'General buttons, tool palettes',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 1800, q: 1.5, gain: 0.35, decay: 0.005 },
      { type: 'modal', partials: [[493.88, 0.6, 0.05], [1356.2, 0.3, 0.028], [2465.5, 0.13, 0.014]] },
    ],
    master: { drive: 1.3 },
  },
  {
    id: 'porcelain', level: 0.361, name: 'Porcelain', category: 'Selection',
    character: 'Bright ceramic "tink". Delicate but clear.',
    use: 'Tags, chips, small selections',
    layers: [
      { type: 'modal', partials: [[1760, 0.46, 0.07], [4184.7, 0.22, 0.04], [6750, 0.06, 0.02]] },
      { type: 'noise', filter: 'highpass', freq: 4500, q: 0.7, gain: 0.14, decay: 0.003, lp: 11000 },
    ],
    master: { drive: 1.1 },
  },
  {
    id: 'velvet', level: 0.978, name: 'Velvet', category: 'Actions',
    character: 'Two-stage soft switch: press, then a gentler release.',
    use: 'Press-and-hold controls, toggles',
    layers: [
      { type: 'noise', filter: 'lowpass', freq: 2200, q: 0.8, gain: 0.6, decay: 0.012 },
      { type: 'tone', freq: 420, to: 300, gain: 0.25, decay: 0.02 },
      { type: 'noise', filter: 'lowpass', freq: 1600, q: 0.8, gain: 0.3, decay: 0.01, at: 0.065, offset: 0.2 },
      { type: 'tone', freq: 360, to: 280, gain: 0.12, decay: 0.015, at: 0.065 },
    ],
    master: { drive: 1.2, lowpass: 6000 },
  },
  {
    id: 'shutter', level: 0.8, name: 'Shutter', category: 'Actions',
    character: 'Leaf shutter: crisp double snap, airy.',
    use: 'Capture, save, export, screenshot',
    layers: [
      { type: 'noise', filter: 'highpass', freq: 2500, q: 0.7, gain: 0.7, decay: 0.008, lp: 10000 },
      { type: 'noise', filter: 'bandpass', freq: 3800, q: 1.5, gain: 0.5, decay: 0.012, at: 0.028, offset: 0.15, lp: 10000 },
      { type: 'tone', freq: 1900, to: 1200, gain: 0.08, decay: 0.01, at: 0.028 },
    ],
    master: { drive: 1.3, room: 0.08 },
  },
  {
    id: 'lacquer', level: 0.361, name: 'Lacquer', category: 'Feedback',
    character: 'Glossy, round pop with a quick downward pitch.',
    use: 'Likes, adds, saves to collection',
    layers: [
      { type: 'tone', freq: 1174.66, to: 369.99, glide: 0.022, gain: 0.55, decay: 0.04, attack: 0.0015 },
      { type: 'noise', filter: 'bandpass', freq: 3000, q: 1, gain: 0.15, decay: 0.004 },
    ],
    master: { drive: 1.25 },
  },
  {
    id: 'titanium', level: 0.832, name: 'Titanium', category: 'Actions',
    character: 'Dry, tight, engineered. A machined switch.',
    use: 'Pro tools, developer UIs, keyboard actions',
    layers: [
      { type: 'noise', filter: 'highpass', freq: 4200, q: 0.9, gain: 0.6, decay: 0.006, lp: 11000 },
      { type: 'modal', partials: [[5630, 0.18, 0.012], [8240, 0.08, 0.008]] },
      { type: 'tone', freq: 261.63, gain: 0.12, decay: 0.01 },
    ],
    master: { drive: 1.3, lowpass: 12000 },
  },
  {
    id: 'marble', level: 0.276, name: 'Marble', category: 'Actions',
    character: 'Cold, heavy tap. Stone with a touch of ring.',
    use: 'Destructive or final actions (delete, publish)',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 2800, q: 1.3, gain: 0.35, decay: 0.005 },
      { type: 'modal', partials: [[246.94, 0.5, 0.07], [649.7, 0.3, 0.05], [1259.2, 0.16, 0.035], [2075, 0.06, 0.02]] },
      { type: 'tone', freq: 73.42, gain: 0.3, decay: 0.08 },
    ],
    master: { drive: 1.4, room: 0.06 },
  },
  {
    id: 'pearl', level: 0.437, name: 'Pearl', category: 'Selection',
    character: 'Smooth, upward-rising droplet. Gentle and bright.',
    use: 'Opening menus, revealing content',
    layers: [
      { type: 'tone', freq: 1174.66, to: 1760, glide: 0.03, gain: 0.45, decay: 0.05, attack: 0.002 },
      { type: 'tone', freq: 2349.32, to: 3520, glide: 0.03, gain: 0.05, decay: 0.03, attack: 0.002 },
    ],
    master: { drive: 1.0 },
  },
  {
    id: 'detent', level: 3.102, name: 'Detent', category: 'Navigation',
    character: 'Rotary knob notch. Tiny, granular, repeatable.',
    use: 'Sliders, dials, value scrubbing (fires often)',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 2500, q: 2.5, gain: 0.6, decay: 0.0025, lp: 8000 },
      { type: 'tone', freq: 1174.66, gain: 0.08, decay: 0.006 },
    ],
    master: { drive: 1.2 },
  },
  {
    id: 'satin', level: 0.856, name: 'Satin', category: 'Navigation',
    character: 'Breathy air puff. More texture than tone.',
    use: 'Tabs, segmented controls, page switches',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 3100, q: 0.6, gain: 0.5, decay: 0.03, attack: 0.006, lp: 7500 },
      { type: 'noise', filter: 'lowpass', freq: 900, q: 0.7, gain: 0.2, decay: 0.02, attack: 0.004, offset: 0.3 },
    ],
    master: { drive: 1.0 },
  },
  {
    id: 'clasp', level: 0.406, name: 'Gold Clasp', category: 'Feedback',
    character: 'Jewellery-box clasp: metal latch, then a soft wooden seat.',
    use: 'Checkout, purchase confirmed, locking something in',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 5200, q: 2.5, gain: 0.42, decay: 0.004, lp: 11000 },
      { type: 'modal', partials: [[3520, 0.2, 0.03], [5658.5, 0.08, 0.02]] },
      { type: 'modal', at: 0.055, partials: [[293.66, 0.45, 0.045], [800.5, 0.2, 0.025]] },
      { type: 'noise', filter: 'lowpass', freq: 1200, q: 0.7, gain: 0.3, decay: 0.015, at: 0.055, offset: 0.25 },
    ],
    master: { drive: 1.3, room: 0.06 },
  },
  {
    id: 'ivory', level: 0.403, name: 'Ivory', category: 'Actions',
    character: 'Piano-key press: felt thump with a faint note behind it.',
    use: 'Keyboard-like inputs, PIN pads, typing',
    layers: [
      { type: 'tone', freq: 140, to: 100, gain: 0.45, decay: 0.035 },
      { type: 'noise', filter: 'lowpass', freq: 1800, q: 0.7, gain: 0.4, decay: 0.015 },
      { type: 'modal', at: 0.004, partials: [[1174.66, 0.2, 0.16], [2349.32, 0.055, 0.09], [3523.98, 0.018, 0.05]] },
    ],
    master: { drive: 1.2, lowpass: 7000 },
  },
  {
    id: 'carbon', level: 0.557, name: 'Carbon', category: 'Actions',
    character: 'Stiff, modern, broadband snap. Short and confident.',
    use: 'Default primary click, CTAs',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 3200, q: 0.8, gain: 0.62, decay: 0.007, lp: 9000 },
      { type: 'tone', wave: 'triangle', freq: 2050, to: 1500, gain: 0.18, decay: 0.014 },
      { type: 'tone', freq: 369.99, to: 277.18, gain: 0.32, decay: 0.026 },
    ],
    master: { drive: 1.5 },
  },
  {
    id: 'obsidian', level: 0.285, name: 'Obsidian', category: 'Feedback',
    character: 'Deep volcanic glass. The signature sound: low weight, long glassy tail.',
    use: 'Hero moments: onboarding done, plan upgraded',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 3500, q: 1.5, gain: 0.3, decay: 0.005 },
      { type: 'modal', partials: [[987.77, 0.36, 0.22], [2724.3, 0.16, 0.14], [5321.9, 0.06, 0.08]] },
      { type: 'tone', freq: 92.5, gain: 0.3, decay: 0.09 },
    ],
    master: { drive: 1.2, room: 0.14, roomSize: 0.25 },
  },
  {
    id: 'teaspoon', level: 0.35, name: 'Teaspoon', category: 'Selection',
    character: 'A spoon tapped once on a porcelain cup. Small, round and bright, with a soft cup hum underneath.',
    use: 'Checkboxes, toggles, picking an option',
    layers: [
      // metal-on-ceramic contact, rounded off so it never ticks hard
      { type: 'noise', filter: 'bandpass', freq: 5200, q: 1.8, gain: 0.12, attack: 0.0012, decay: 0.004, lp: 9000 },
      { type: 'modal', attack: 0.0015, partials: [[1479.98, 0.4, 0.16], [3433.6, 0.12, 0.07], [6290, 0.035, 0.035], [739.99, 0.06, 0.09]] },
    ],
    master: { drive: 1.0, lowpass: 11000, room: 0.1, roomSize: 0.16 },
  },
  {
    id: 'cheers', level: 0.241, name: 'Cheers', category: 'Actions',
    character: 'Two glasses touching. A pure E6 ring with a slow shimmer from the two glasses being a hair apart in pitch.',
    use: 'Confirm, like, add to favourites',
    layers: [
      { type: 'noise', filter: 'highpass', freq: 4200, q: 0.7, gain: 0.1, attack: 0.001, decay: 0.003, lp: 10000 },
      // two glasses ~6 Hz apart: the beating gives the clink its shimmer
      { type: 'modal', attack: 0.0015, partials: [[1318.51, 0.3, 0.3], [3639.1, 0.08, 0.11], [7120, 0.02, 0.05]] },
      { type: 'modal', attack: 0.0015, partials: [[1324.6, 0.24, 0.26], [3655.8, 0.06, 0.09]] },
    ],
    master: { drive: 1.0, lowpass: 11000, room: 0.12, roomSize: 0.2 },
  },
  {
    id: 'coin', level: 0.441, name: 'Coin', category: 'Actions',
    character: 'One coin set down on another: a clean B6 clink, then a tiny settling touch.',
    use: 'Add to cart, redeem, save to wallet',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 6000, q: 2, gain: 0.12, attack: 0.001, decay: 0.003, lp: 10000 },
      { type: 'modal', attack: 0.0012, partials: [[1975.53, 0.34, 0.11], [3417.7, 0.16, 0.06], [4603, 0.06, 0.035]] },
      // the coin settles: same ring, much quieter, 22 ms later
      { type: 'modal', at: 0.022, attack: 0.0012, partials: [[1975.53, 0.1, 0.08], [3417.7, 0.04, 0.04]] },
    ],
    master: { drive: 1.0, lowpass: 11500, room: 0.08, roomSize: 0.16 },
  },
];
