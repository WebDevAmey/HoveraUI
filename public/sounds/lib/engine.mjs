// Hovera Sounds — synthesis engine (framework-agnostic).
// Works with any BaseAudioContext: AudioContext in the browser for playback,
// OfflineAudioContext for WAV export and golden-file renders.
//
// v0.1.1 clarity pass:
//  - master DC/rumble highpass (35 Hz) so sub thumps stay tight, never muddy
//  - optional per-noise-layer `lp` (second lowpass) to tame fizz above the band
//  - noise layers start on a zero-crossing-friendly short fade (no edge clicks)
//  - room IR darkens over time (high frequencies die first, like a real room)
//    and is stereo-decorrelated so it adds width instead of smear
//  - polish lowpass defaults to 14 kHz (earbud-safe top end)

const noiseCache = new WeakMap();

// Deterministic noise so renders are reproducible (golden files, snapshots).
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noiseBuffer(ctx) {
  let buf = noiseCache.get(ctx);
  if (buf) return buf;
  const len = Math.floor(ctx.sampleRate * 0.5);
  buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  const rnd = mulberry32(1337);
  for (let i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
  noiseCache.set(ctx, buf);
  return buf;
}

const roomCache = new WeakMap();
function roomBuffer(ctx, seconds = 0.18) {
  const key = Math.round(seconds * 1000);
  let byCtx = roomCache.get(ctx);
  if (!byCtx) roomCache.set(ctx, (byCtx = new Map()));
  if (byCtx.has(key)) return byCtx.get(key);
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const rnd = mulberry32(7 + ch * 101);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const p = i / len;
      // one-pole lowpass whose cutoff falls over time: bright early reflections, dark tail
      const a = 0.15 + 0.8 * p;
      lp = lp * a + (rnd() * 2 - 1) * (1 - a);
      // 2 ms pre-delay feel + smooth decay
      const env = (i < ctx.sampleRate * 0.002 ? i / (ctx.sampleRate * 0.002) : 1) * Math.pow(1 - p, 3.2);
      d[i] = lp * env * 2.2;
    }
  }
  byCtx.set(key, buf);
  return buf;
}

// Attack/decay envelope on a GainNode. Exponential decay reads as "natural".
function envelope(param, t, peak, attack, decay) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  param.setValueAtTime(0, t + attack + decay + 0.001);
}

const curveCache = new Map();
function softClip(ctx, drive) {
  const ws = ctx.createWaveShaper();
  let curve = curveCache.get(drive);
  if (!curve) {
    const n = 2048;
    curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
    }
    curveCache.set(drive, curve);
  }
  ws.curve = curve;
  ws.oversample = '4x';
  return ws;
}

const layerBuilders = {
  // Filtered noise burst: the "contact" of a click (felt, plastic, air, metal grit).
  noise(ctx, L, t, out) {
    const attack = Math.max(L.attack ?? 0.0008, 0.0004);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const f = ctx.createBiquadFilter();
    f.type = L.filter ?? 'bandpass';
    f.frequency.setValueAtTime(L.freq, t);
    // Optional filter sweep: turns a static burst into a swish/whoosh.
    if (L.sweepTo) f.frequency.exponentialRampToValueAtTime(L.sweepTo, t + attack + L.decay);
    f.Q.value = L.q ?? 1;
    let node = src.connect(f);
    // Optional second lowpass: keeps bright contacts crisp but never fizzy.
    if (L.lp) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = L.lp;
      lp.Q.value = 0.6;
      node = node.connect(lp);
    }
    const g = ctx.createGain();
    envelope(g.gain, t, L.gain, attack, L.decay);
    node.connect(g).connect(out);
    src.start(t, (L.offset ?? 0) % 0.4);
    src.stop(t + attack + L.decay + 0.02);
  },
  // Pitched body: optional glide gives the "pop" / "thock" character.
  tone(ctx, L, t, out) {
    const attack = L.attack ?? 0.001;
    const o = ctx.createOscillator();
    o.type = L.wave ?? 'sine';
    o.frequency.setValueAtTime(L.freq, t);
    if (L.to) o.frequency.exponentialRampToValueAtTime(L.to, t + (L.glide ?? L.decay));
    const g = ctx.createGain();
    envelope(g.gain, t, L.gain, attack, L.decay);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + attack + L.decay + 0.02);
  },
  // Modal resonator: inharmonic partials with independent decays = material identity
  // (wood, glass, stone, brass). Each partial is [freq, gain, decay].
  modal(ctx, L, t, out) {
    for (const [freq, gain, decay] of L.partials) {
      layerBuilders.tone(ctx, { freq, gain: gain * (L.gain ?? 1), decay, attack: L.attack ?? 0.0008 }, t, out);
    }
  },
};

/**
 * Schedule a recipe on a context.
 * @param {BaseAudioContext} ctx
 * @param {object} recipe  { layers, master }
 * @param {{ when?: number, volume?: number, destination?: AudioNode }} opts
 */
export function schedule(ctx, recipe, opts = {}) {
  const t0 = opts.when ?? ctx.currentTime;
  const m = recipe.master ?? {};

  // Chain: layers -> bus -> drive -> highpass -> polish -> level -> (dry + room) -> destination
  const bus = ctx.createGain();
  const drive = softClip(ctx, m.drive ?? 1.2);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = m.highpass ?? 35;
  hp.Q.value = 0.6;
  const polish = ctx.createBiquadFilter();
  polish.type = 'lowpass';
  polish.frequency.value = m.lowpass ?? 14000;
  polish.Q.value = 0.5;
  const level = ctx.createGain();
  level.gain.value = (recipe.level ?? 1) * (opts.volume ?? 1);
  const dest = opts.destination ?? ctx.destination;

  bus.connect(drive).connect(hp).connect(polish).connect(level).connect(dest);

  if (m.room) {
    const conv = ctx.createConvolver();
    conv.buffer = roomBuffer(ctx, m.roomSize ?? 0.18);
    const wet = ctx.createGain();
    wet.gain.value = m.room;
    level.connect(conv).connect(wet).connect(dest);
  }

  for (const L of recipe.layers) layerBuilders[L.type](ctx, L, t0 + (L.at ?? 0), bus);
  return t0 + duration(recipe);
}

/** Total length in seconds, including tails. */
export function duration(recipe) {
  let end = 0;
  for (const L of recipe.layers) {
    const decays = L.type === 'modal' ? L.partials.map((p) => p[2]) : [L.decay];
    end = Math.max(end, (L.at ?? 0) + (L.attack ?? 0.001) + Math.max(...decays));
  }
  return end + (recipe.master?.room ? (recipe.master.roomSize ?? 0.18) : 0) + 0.02;
}

/**
 * Hit times for visuals: one entry per distinct onset (`at`), weighted by how
 * loud that moment is. Used to sync press/bounce animation to the audio.
 */
export function strikes(recipe) {
  const map = new Map();
  for (const L of recipe.layers) {
    const at = Math.round((L.at ?? 0) * 1000) / 1000;
    const g = L.type === 'modal' ? L.partials.reduce((s, p) => s + p[1], 0) * (L.gain ?? 1) : L.gain;
    map.set(at, (map.get(at) ?? 0) + g);
  }
  const list = [...map].sort((a, b) => a[0] - b[0]);
  const max = Math.max(...list.map((x) => x[1]));
  return list.map(([at, g]) => ({ at, weight: g / max }));
}

/** Offline render -> AudioBuffer (used for WAV export + golden files). */
export async function render(OfflineCtx, recipe, sampleRate = 48000, channels = 1) {
  const len = Math.ceil(duration(recipe) * sampleRate);
  const ctx = new OfflineCtx(channels, len, sampleRate);
  schedule(ctx, recipe, { when: 0 });
  return ctx.startRendering();
}

/** 16-bit PCM WAV encoder (mono or stereo). */
export function toWav(buffer) {
  const chs = buffer.numberOfChannels;
  const data = Array.from({ length: chs }, (_, c) => buffer.getChannelData(c));
  const frames = data[0].length;
  const sr = buffer.sampleRate;
  const bytes = frames * chs * 2;
  const out = new DataView(new ArrayBuffer(44 + bytes));
  const str = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); out.setUint32(4, 36 + bytes, true); str(8, 'WAVE');
  str(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, chs, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * 2 * chs, true); out.setUint16(32, 2 * chs, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, bytes, true);
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < chs; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i]));
      out.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return out.buffer;
}
