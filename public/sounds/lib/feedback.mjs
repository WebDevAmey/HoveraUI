// Feedback pack — longer, tonal "moment" sounds (0.3–0.8 s).
// Notes are bell-like: a fundamental plus quiet 2nd/3rd harmonics that die faster,
// with a soft (3–5 ms) attack so they bloom instead of beeping.
const bell = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.004,
  partials: [[freq, gain, decay], [freq * 2, gain * 0.18, decay * 0.45], [freq * 3, gain * 0.05, decay * 0.25]],
});

// Wooden bar (marimba): the 4th-ish overtone gives the soft "tok"; it dies almost at once.
const wood = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.003,
  partials: [[freq, gain, decay], [freq * 3.93, gain * 0.1, decay * 0.14], [freq * 2, gain * 0.06, decay * 0.3]],
});
// Struck glass: inharmonic overtones (2.76x, 5.4x) for shimmer, plus a quiet
// sub-octave body so the chime has weight instead of sounding thin.
const glass = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.003,
  partials: [
    [freq, gain, decay], [freq * 2.76, gain * 0.16, decay * 0.32],
    [freq * 5.4, gain * 0.045, decay * 0.16], [freq / 2, gain * 0.1, decay * 0.55],
  ],
});


// Handpan note: a steel dome tuned so the octave and the fifth above ring with
// the fundamental; struck softly with the hand, so it blooms rather than pings.
const handpan = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.008,
  partials: [[freq, gain, decay], [freq * 2, gain * 0.3, decay * 0.7], [freq * 3, gain * 0.1, decay * 0.45]],
});
// Music box tine: a near-pure comb note with a faint high overtone; a pair
// tuned a hair apart gives the gentle shimmer of a real comb.
const musicbox = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.0015,
  partials: [[freq, gain * 0.6, decay], [freq + 2.5, gain * 0.4, decay * 0.9], [freq * 5.9, gain * 0.05, decay * 0.12]],
});

// Electric piano (Rhodes): a round fundamental, a soft octave and a quick
// fifth-above overtone for the bark. Only whole-number harmonics, so it stays in tune.
const rhodes = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.005,
  partials: [[freq, gain, decay], [freq * 2, gain * 0.2, decay * 0.5], [freq * 3, gain * 0.04, decay * 0.12]],
});
// Vibraphone bar: tuned so the 4th harmonic rings with the fundamental; long and mellow.
const vibes = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.003,
  partials: [[freq, gain, decay], [freq * 4, gain * 0.1, decay * 0.35]],
});
// Harp string: a pluck with octave harmonics that fade from the top down; the
// third harmonic is kept faint so a run of notes stays clean.
const harp = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.002,
  partials: [[freq, gain, decay], [freq * 2, gain * 0.28, decay * 0.5], [freq * 3, gain * 0.04, decay * 0.25], [freq * 4, gain * 0.04, decay * 0.18]],
});
// Celesta: little hammers on steel plates in a wooden box; sweet, pure and short-lived on top.
const celesta = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.002,
  partials: [[freq, gain, decay], [freq * 3, gain * 0.06, decay * 0.18], [freq / 2, gain * 0.06, decay * 0.4]],
});

export const feedback = [
  {
    id: 'paid', level: 0.27, name: 'Paid', category: 'Feedback',
    character: 'Two bright bell notes rising a fifth (E5 → B5), with a fine sparkle on top. Clean and tonal, no noise.',
    use: 'Payment succeeded, order confirmed',
    layers: [
      bell(659.25, 0, 0.42, 0.5),
      bell(987.77, 0.085, 0.42, 0.78),
      // sparkle: two quiet high partials just after the second note
      { type: 'modal', at: 0.1, attack: 0.002, partials: [[2637.0, 0.07, 0.3], [3951.1, 0.04, 0.2]] },
    ],
    master: { drive: 1.05, lowpass: 12000, room: 0.12, roomSize: 0.22 },
  },
  {
    id: 'landed', level: 0.301, name: 'Landed', category: 'Feedback',
    character: 'A soft rising swish, then three notes climbing from the mid range to a bright top (D5 → A5 → F♯6).',
    use: 'Upload complete, saved, delivered',
    layers: [
      // swish: band-passed noise sweeping up, swelling in then fading
      { type: 'noise', filter: 'bandpass', freq: 700, sweepTo: 4200, q: 1.1, gain: 0.16, attack: 0.07, decay: 0.09 },
      bell(587.33, 0.13, 0.38, 0.4),
      bell(880.0, 0.2, 0.38, 0.45),
      bell(1479.98, 0.27, 0.36, 0.86),
      { type: 'modal', at: 0.285, attack: 0.002, partials: [[2959.96, 0.05, 0.3]] },
    ],
    master: { drive: 1.05, lowpass: 12000, room: 0.12, roomSize: 0.22 },
  },
  {
    id: 'sent', level: 0.283, name: 'Sent', category: 'Feedback',
    character: 'A short airy swoosh that lifts away, landing on one clear D6 bell with a faint fifth above.',
    use: 'Message sent, form submitted, invite sent',
    layers: [
      // swoosh: fast upward sweep, darkened at the top so it stays airy not hissy
      { type: 'noise', filter: 'bandpass', freq: 900, sweepTo: 5200, q: 0.9, lp: 7000, gain: 0.2, attack: 0.05, decay: 0.07 },
      bell(1174.66, 0.1, 0.4, 0.62),
      { type: 'modal', at: 0.1, attack: 0.004, partials: [[1760.0, 0.06, 0.32], [587.33, 0.07, 0.22]] },
    ],
    master: { drive: 1.05, lowpass: 11000, room: 0.12, roomSize: 0.22 },
  },
  {
    id: 'done', level: 0.279, name: 'Done', category: 'Feedback',
    character: 'Two soft marimba notes rising a fourth (A4 → D5). Warm, quick and quiet, made to be heard often.',
    use: 'Saved, copied, setting updated',
    layers: [
      { type: 'noise', filter: 'lowpass', freq: 2200, q: 0.7, gain: 0.05, attack: 0.0006, decay: 0.008 },
      wood(440.0, 0, 0.45, 0.22),
      { type: 'noise', filter: 'lowpass', freq: 2600, q: 0.7, gain: 0.05, attack: 0.0006, decay: 0.008, at: 0.075 },
      wood(587.33, 0.075, 0.45, 0.34),
    ],
    master: { drive: 1.0, lowpass: 9000, room: 0.1, roomSize: 0.18 },
  },
  {
    id: 'declined', level: 0.268, name: 'Declined', category: 'Feedback',
    character: 'A gentle two-note fall (B4 → F♯4), rounded and low-passed. Says "not quite" without a buzzer.',
    use: 'Error, payment declined, invalid input',
    layers: [
      { type: 'modal', at: 0, attack: 0.005, partials: [[493.88, 0.42, 0.18], [987.77, 0.05, 0.08], [246.94, 0.08, 0.12]] },
      { type: 'modal', at: 0.11, attack: 0.005, partials: [[369.99, 0.46, 0.32], [739.99, 0.05, 0.12], [185.0, 0.1, 0.2]] },
    ],
    master: { drive: 1.0, lowpass: 5200, room: 0.08, roomSize: 0.16 },
  },
  {
    id: 'arrived', level: 0.29, name: 'Arrived', category: 'Feedback',
    character: 'A glassy two-note chime (B5 → E6) over a warm low body, with a long, soft tail. Polite enough for every notification.',
    use: 'New notification, new message, reminder',
    layers: [
      glass(987.77, 0, 0.36, 0.7),
      glass(1318.51, 0.12, 0.38, 1.05),
      // low body under the first note, felt more than heard
      { type: 'tone', freq: 246.94, gain: 0.12, attack: 0.006, decay: 0.3 },
    ],
    master: { drive: 1.02, lowpass: 10500, room: 0.16, roomSize: 0.3 },
  },
  {
    id: 'received', level: 0.291, name: 'Received', category: 'Feedback',
    character: 'A soft shaker swish, then two steel pan notes (D5 → A5) that bend in warmly. Sunny and generous.',
    use: 'Money received, cashback, refund issued',
    layers: [
      // shaker: bright noise that swells and fades
      { type: 'noise', filter: 'bandpass', freq: 6500, q: 1.4, lp: 10000, gain: 0.1, attack: 0.03, decay: 0.06 },
      { type: 'tone', at: 0.07, freq: 600, to: 587.33, glide: 0.03, gain: 0.36, attack: 0.003, decay: 0.42 },
      { type: 'modal', at: 0.07, attack: 0.003, partials: [[1174.66, 0.12, 0.2], [1771, 0.05, 0.09]] },
      { type: 'tone', at: 0.19, freq: 898, to: 880, glide: 0.03, gain: 0.38, attack: 0.003, decay: 0.62 },
      { type: 'modal', at: 0.19, attack: 0.003, partials: [[1760, 0.13, 0.26], [2650, 0.05, 0.11]] },
      { type: 'tone', at: 0.07, freq: 146.83, gain: 0.08, attack: 0.008, decay: 0.28 },
    ],
    master: { drive: 1.04, lowpass: 9000, room: 0.12, roomSize: 0.22 },
  },
  {
    id: 'tapped', level: 0.338, name: 'Tapped', category: 'Feedback',
    character: 'A quick synth sweep that locks onto a pure D6, over a soft low thump. Modern, precise, done.',
    use: 'Tap to pay, card added, purchase confirmed',
    layers: [
      { type: 'tone', freq: 110, to: 70, glide: 0.05, gain: 0.3, attack: 0.002, decay: 0.07 },
      { type: 'tone', freq: 587.33, to: 1174.66, glide: 0.045, gain: 0.16, attack: 0.004, decay: 0.05 },
      { type: 'tone', at: 0.045, freq: 1174.66, gain: 0.36, attack: 0.004, decay: 0.34 },
      { type: 'tone', at: 0.045, freq: 1761.0, gain: 0.05, attack: 0.004, decay: 0.16 },
    ],
    master: { drive: 1.0, lowpass: 9000, room: 0.08, roomSize: 0.18 },
  },
  {
    id: 'welcome', level: 0.32, name: 'Welcome', category: 'Feedback',
    character: 'A soft handpan: the low centre note (D3) under two warm notes, A4 then D5. Calm, open and friendly.',
    use: 'Signed in, onboarding start, welcome back',
    layers: [
      // the hand: a soft, low skin-on-steel touch
      { type: 'noise', filter: 'lowpass', freq: 900, q: 0.7, gain: 0.08, attack: 0.002, decay: 0.02 },
      handpan(146.83, 0, 0.22, 0.6),
      handpan(440.0, 0.02, 0.3, 0.6),
      handpan(587.33, 0.2, 0.34, 0.85),
    ],
    master: { drive: 1.0, lowpass: 8000, room: 0.14, roomSize: 0.28 },
  },
  {
    id: 'bookmarked', level: 0.295, name: 'Bookmarked', category: 'Feedback',
    character: 'Two music box notes stepping down (A6 → D6), delicate and shimmering, like setting something aside for later.',
    use: 'Saved to wishlist, favourite, read later',
    layers: [
      // the pin plucking the comb: tiny and bright, kept soft
      { type: 'noise', filter: 'highpass', freq: 5000, q: 0.7, gain: 0.05, attack: 0.0008, decay: 0.003, lp: 10000 },
      musicbox(1760.0, 0, 0.36, 0.38),
      { type: 'noise', filter: 'highpass', freq: 5000, q: 0.7, gain: 0.04, attack: 0.0008, decay: 0.003, lp: 10000, at: 0.11 },
      musicbox(1174.66, 0.11, 0.4, 0.62),
      { type: 'tone', at: 0.11, freq: 293.66, gain: 0.05, attack: 0.006, decay: 0.2 },
    ],
    master: { drive: 1.0, lowpass: 10000, room: 0.12, roomSize: 0.22 },
  },
  {
    id: 'encore', level: 0.383, name: 'Encore', category: 'Feedback',
    character: 'A short hook on electric piano, F♯5 → A5 → D6 with a soft A5 answer, over a round bass D and a vibraphone D5. Every note sits in one D major chord.',
    use: 'Milestone reached, streak kept, goal complete',
    layers: [
      // the chord root, felt underneath the whole phrase
      { type: 'tone', freq: 73.42, gain: 0.24, attack: 0.012, decay: 0.7 },
      { type: 'tone', freq: 146.83, gain: 0.06, attack: 0.012, decay: 0.35 },
      // short pick-up notes so they never pile up, then a long landing note
      rhodes(739.99, 0, 0.28, 0.22),
      rhodes(880.0, 0.1, 0.3, 0.24),
      rhodes(1174.66, 0.2, 0.34, 0.9),
      vibes(587.33, 0.2, 0.14, 1.0),
      // the answer: a quiet fifth below, ringing with the D6
      rhodes(880.0, 0.42, 0.14, 0.5),
    ],
    master: { drive: 0.3, lowpass: 9000, room: 0.16, roomSize: 0.3 },
  },
  {
    id: 'upgraded', level: 0.335, name: 'Upgraded', category: 'Feedback',
    character: 'A harp arpeggio up the D major chord (D5, F♯5, A5) that blooms into a celesta D6 over a soft string pad. Lavish but light.',
    use: 'Plan upgraded, premium unlocked, VIP access',
    layers: [
      // string pad: a slow-swelling open fifth (D4 + A4), pure sines so it adds no stray overtones
      { type: 'tone', freq: 293.66, gain: 0.08, attack: 0.16, decay: 0.8 },
      { type: 'tone', freq: 440.0, gain: 0.05, attack: 0.18, decay: 0.75 },
      // the run: chord tones only, so every overlap is consonant
      harp(587.33, 0, 0.22, 0.4),
      harp(739.99, 0.06, 0.22, 0.4),
      harp(880.0, 0.12, 0.24, 0.45),
      // the landing: celesta on the octave, a harp D5 underneath for body
      celesta(1174.66, 0.2, 0.36, 0.95),
      harp(587.33, 0.2, 0.12, 0.7),
    ],
    master: { drive: 0.3, lowpass: 10000, room: 0.16, roomSize: 0.3 },
  },
];
