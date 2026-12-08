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

// Kalimba tine: strong fundamental, a short buzzy overtone near 5.6x and a thumb "tick".
const kalimba = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.002,
  partials: [[freq, gain, decay], [freq * 5.62, gain * 0.1, decay * 0.12], [freq * 2, gain * 0.05, decay * 0.3]],
});
// Vibraphone bar: overtones at 4x and 10x, plus a twin fundamental 5 Hz apart
// so the note gently pulses like a vibraphone's motor tremolo.
const vibes = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.004,
  partials: [[freq, gain * 0.6, decay], [freq + 5, gain * 0.45, decay * 0.95], [freq * 4, gain * 0.1, decay * 0.35], [freq * 10, gain * 0.02, decay * 0.1]],
});
// Harp string: harmonic overtones that fade faster the higher they are.
const harp = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.0025,
  partials: [[freq, gain, decay], [freq * 2, gain * 0.32, decay * 0.6], [freq * 3, gain * 0.1, decay * 0.35], [freq * 4, gain * 0.04, decay * 0.2]],
});
// Celesta: hammered steel plate over a wooden resonator, almost a pure tone.
const celesta = (freq, at, gain, decay) => ({
  type: 'modal', at, attack: 0.002,
  partials: [[freq, gain, decay], [freq * 4, gain * 0.08, decay * 0.18], [freq * 2, gain * 0.05, decay * 0.3]],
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
    id: 'nailed', level: 0.297, name: 'Nailed', category: 'Feedback',
    character: 'Kalimba arpeggio climbing D5 → F♯5 → A5 → D6, the last note left to ring. Quick, happy and rewarding.',
    use: 'Correct answer, streak kept, lesson done',
    layers: [
      { type: 'noise', filter: 'bandpass', freq: 3000, q: 1.2, gain: 0.04, attack: 0.0008, decay: 0.006, lp: 8000 },
      kalimba(587.33, 0, 0.34, 0.28),
      kalimba(739.99, 0.055, 0.34, 0.3),
      kalimba(880.0, 0.11, 0.34, 0.34),
      kalimba(1174.66, 0.165, 0.38, 0.72),
      { type: 'tone', freq: 293.66, gain: 0.08, attack: 0.004, decay: 0.2 },
      { type: 'modal', at: 0.17, attack: 0.002, partials: [[3520.0, 0.03, 0.22]] },
    ],
    master: { drive: 1.02, lowpass: 10500, room: 0.12, roomSize: 0.22 },
  },
  {
    id: 'received', level: 0.273, name: 'Received', category: 'Feedback',
    character: 'Vibraphone pickup on A4 into a warm, pulsing D major chord (D5 · F♯5 · A5) over a soft low D.',
    use: 'Money received, cashback, refund issued',
    layers: [
      vibes(440.0, 0, 0.34, 0.4),
      vibes(587.33, 0.13, 0.3, 1.0),
      vibes(739.99, 0.135, 0.24, 0.95),
      vibes(880.0, 0.14, 0.2, 0.9),
      { type: 'tone', freq: 146.83, at: 0.13, gain: 0.08, attack: 0.008, decay: 0.32 },
    ],
    master: { drive: 1.0, lowpass: 9000, room: 0.14, roomSize: 0.26 },
  },
  {
    id: 'unlocked', level: 0.286, name: 'Unlocked', category: 'Feedback',
    character: 'A harp glissando up the scale (D5 → B5), landing on a held D6 with a celesta sparkle on top.',
    use: 'Achievement, reward unlocked, upgrade complete',
    layers: [
      harp(587.33, 0, 0.24, 0.42),
      harp(659.25, 0.028, 0.24, 0.42),
      harp(739.99, 0.056, 0.25, 0.42),
      harp(880.0, 0.084, 0.26, 0.45),
      harp(987.77, 0.112, 0.27, 0.48),
      harp(1174.66, 0.15, 0.34, 0.95),
      celesta(2349.32, 0.155, 0.07, 0.4),
      { type: 'tone', freq: 293.66, at: 0.15, gain: 0.07, attack: 0.006, decay: 0.3 },
    ],
    master: { drive: 1.0, lowpass: 10000, room: 0.14, roomSize: 0.26 },
  },
  {
    id: 'tapped', level: 0.284, name: 'Tapped', category: 'Feedback',
    character: 'Two quick celesta notes, A5 → D6. Short, sweet and certain, like a contactless tap going through.',
    use: 'Tap to pay, card added, purchase confirmed',
    layers: [
      celesta(880.0, 0, 0.4, 0.2),
      celesta(1174.66, 0.065, 0.42, 0.48),
      { type: 'tone', freq: 440.0, at: 0.065, gain: 0.05, attack: 0.004, decay: 0.16 },
    ],
    master: { drive: 1.0, lowpass: 10000, room: 0.1, roomSize: 0.2 },
  },
];
