import { schedule, duration, strikes, render, toWav } from '../lib/engine.mjs';
import { clicks } from '../lib/clicks.mjs';
import { feedback } from '../lib/feedback.mjs';

const SOUNDS = [
  ...clicks.map((s) => ({ ...s, pack: 'clicks' })),
  ...feedback.map((s) => ({ ...s, pack: 'feedback' })),
];
const CATEGORIES = ['Actions', 'Selection', 'Navigation', 'Feedback'];
const NOTES = {
  cashmere: 'Unpitched · felt', onyx: 'D4 · stone', crystal: 'D7 · glass', bezel: 'A7 · steel tick',
  leather: 'Unpitched · padded', brass: 'A5 · metal', walnut: 'B4 · wood', porcelain: 'A6 · ceramic',
  velvet: 'Unpitched · soft switch', shutter: 'Unpitched · air', lacquer: 'D6 → F♯4 pop',
  titanium: 'Unpitched · machined', marble: 'B3 · stone, D2 weight', pearl: 'D6 → A6 rise',
  detent: 'D6 · tick', satin: 'Unpitched · air', clasp: 'A7 latch, D4 seat', ivory: 'D6 · felt key',
  carbon: 'F♯4 · thock', obsidian: 'B5 · glass, F♯2 weight', paid: 'E5 → B5', landed: 'D5 → A5 → F♯6',
};
// Keycap colour per material: [colour, lift, light key?, glow].
// The keycap art is near-black; a `color` blend layer gives it the hue and a
// `screen` layer (opacity = lift) raises it toward pale materials like ivory.
const KEYS = {
  cashmere: ['#dcc6a6', 0.62, 1],
  onyx: ['#2a2a2e', 0, 0, '#9aa0ad'],
  crystal: ['#9ccbff', 0.4, 0, '#a9d4ff'],
  bezel: ['#c3c8d0', 0.46, 0, '#d8dde6'],
  leather: ['#a0592f', 0.12, 0, '#d08a5b'],
  brass: ['#e8b24a', 0.5, 1, '#f2c661'],
  walnut: ['#8a5530', 0.14, 0, '#c48a57'],
  porcelain: ['#eef2f9', 0.72, 1],
  velvet: ['#b0183f', 0.06, 0, '#e0507a'],
  shutter: ['#3a3d44', 0.04, 0, '#b8c4d6'],
  lacquer: ['#e02a1e', 0.18, 0, '#ff6a55'],
  titanium: ['#8691a2', 0.26, 0, '#a9b8cf'],
  marble: ['#f1f2f5', 0.76, 1, '#e6e8f0'],
  pearl: ['#f3e6f7', 0.68, 1],
  detent: ['#2b3a4d', 0.05, 0, '#9bd0ff'],
  satin: ['#e8d5bb', 0.6, 1],
  clasp: ['#f5c04e', 0.56, 1, '#ffd36e'],
  ivory: ['#f5ecd3', 0.72, 1],
  carbon: ['#1c1d20', 0, 0, '#c9ced8'],
  obsidian: ['#5b3fd6', 0.04, 0, '#a58cff'],
  paid: ['#22c55e', 0.2, 0, '#6ff2a8'],
  landed: ['#3b82f6', 0.16, 0, '#8cc8ff'],
};
const TOP_PATH = 'M165.675 45.467C175.026 44.5675 185.116 47.156 197.282 51.1232C232.426 62.5832 267.932 74.4187 307.642 86.6369C312.212 88.0431 315.403 89.8794 317.44 92.1486C318.511 93.341 319.241 94.6327 319.691 96.0011C319.738 96.0238 319.777 96.0473 319.808 96.0734C323.933 99.6423 327.485 108.542 328.746 112.546C333.559 127.417 343.667 158.667 345.593 164.707C347.829 171.722 351.843 177.846 347.437 185.285C347.318 185.578 347.187 185.873 347.042 186.169L346.987 186.005C346.768 186.338 346.534 186.675 346.28 187.013C340.092 195.249 293.679 246.724 273.395 270.745C253.112 294.767 245.626 307.362 209.871 297.41C174.117 287.459 88.3902 254.694 68.1503 244.665C49.7396 235.543 50.9605 229.908 53.7108 219.613C55.9113 211.377 69.9838 160.36 76.745 135.881C76.8387 135.864 76.9324 135.846 77.0263 135.828C77.2577 135.071 77.5382 134.315 77.8554 133.559C78.637 130.76 80.1703 127.902 81.913 124.901C87.4843 115.306 101.154 100.903 107.267 94.9152L112.901 88.7316C117.228 83.8274 124.233 75.8678 138.572 60.5568C147.707 50.8031 156.252 46.3734 165.675 45.467Z';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

const store = {
  get(k, d) { try { const v = localStorage.getItem('hovera:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hovera:' + k, JSON.stringify(v)); } catch {} },
};

/* ------------------------------------------------------------------ audio */

const audio = {
  ctx: null, master: null, volume: store.get('volume', 0.6), muted: store.get('muted', false),
  voices: [], last: new Map(),

  ensure() {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx({ latencyHint: 'interactive' });
    // Safety limiter: overlapping voices never clip, single voices never touch it.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20;
    limiter.attack.value = 0.001; limiter.release.value = 0.06;
    this.master = ctx.createGain();
    this.master.connect(limiter).connect(ctx.destination);
    this.ctx = ctx;
    this.applyVolume();
    return ctx;
  },
  applyVolume() {
    if (!this.master) return;
    // perceptual curve: slider position squared
    const g = this.muted ? 0 : this.volume * this.volume * 1.6;
    this.master.gain.setTargetAtTime(g, this.ctx.currentTime, 0.015);
  },
  play(sound) {
    if (this.muted || this.volume === 0) return false;
    const ctx = this.ensure();
    const now = performance.now();
    if (now - (this.last.get(sound.id) ?? -1e9) < 25) return false; // throttle machine-gunning
    this.last.set(sound.id, now);
    const go = () => {
      const voice = ctx.createGain();
      voice.connect(this.master);
      const end = schedule(ctx, sound, { when: ctx.currentTime + 0.004, destination: voice });
      this.voices.push({ voice, end });
      this.voices = this.voices.filter((v) => v.end > ctx.currentTime);
      while (this.voices.length > 8) {
        const old = this.voices.shift();
        old.voice.gain.setTargetAtTime(0, ctx.currentTime, 0.004);
      }
    };
    if (ctx.state !== 'running') ctx.resume().then(go); else go();
    return true;
  },
};

/* ------------------------------------------------------- spring physics */

// One loop drives every cap that is moving; it sleeps when everything settles.
const active = new Set();
let rafId = 0, lastT = 0;
function loop(t) {
  const dt = Math.min(0.032, (t - lastT) / 1000 || 0.016);
  lastT = t;
  for (const cap of active) if (cap.step(dt)) active.delete(cap);
  rafId = active.size ? requestAnimationFrame(loop) : 0;
}
function wake(cap) {
  active.add(cap);
  if (!rafId) { lastT = performance.now(); rafId = requestAnimationFrame(loop); }
}

// The keycap top travels down into its base. x = press depth (0 rest, 1 bottomed out).
class Cap {
  constructor(el) {
    this.el = el;
    this.x = 0; this.v = 0; this.target = 0;
    this.hover = 0; this.thover = 0;
  }
  press() { this.target = 0.85; this.v += 4; wake(this); }
  release() { this.target = 0; wake(this); }
  kick(weight) { this.v += (reduceMotion ? 0 : 11) * (0.4 + 0.6 * weight); wake(this); }
  setHover(on) { this.thover = on ? 1 : 0; wake(this); }
  step(dt) {
    // underdamped spring: k 900, c 20 -> a springy rebound that settles in ~350 ms
    const k = 900, c = reduceMotion ? 60 : 20;
    const n = 4, h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -k * (this.x - this.target) - c * this.v;
      this.v += a * h; this.x += this.v * h;
    }
    this.hover += (this.thover - this.hover) * (1 - Math.exp(-dt * 18));
    // rebound may lift the cap slightly above rest; it can never sink through the base
    const x = Math.max(-0.35, Math.min(1, this.x)) + this.hover * 0.07;
    this.el.style.setProperty('--p', x.toFixed(4));
    return Math.abs(this.x - this.target) < 0.001 && Math.abs(this.v) < 0.01 &&
      Math.abs(this.thover - this.hover) < 0.002;
  }
}

/* --------------------------------------------------------- tile builder */

const lengths = new Map(); // id -> audible length (s), measured from an offline render

function buildStage(sound) {
  const [color, lift, light] = KEYS[sound.id] ?? ['#3b82f6', 0, 0];
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="stage" aria-hidden="true">
      <div class="key${light ? ' light' : ''}" style="--color:${color};--lift:${lift}">
        <img class="k-base" src="/sounds/app/button/base.svg" alt="" draggable="false" />
        <div class="k-top"><div class="k-paint">
          <img src="/sounds/app/button/button.svg" alt="" draggable="false" />
          <svg viewBox="0 0 400 400" class="k-tint"><path d="${TOP_PATH}" fill="currentColor" /></svg>
          <svg viewBox="0 0 400 400" class="k-tint k-lift"><path d="${TOP_PATH}" fill="currentColor" /></svg>
        </div></div>
        <img class="k-cover" src="/sounds/app/button/cover.svg" alt="" draggable="false" />
        <div class="k-labelwrap"><p class="k-label">${sound.name}</p></div>
      </div>
    </div>
    <button class="hit" aria-label="Play ${sound.name}"></button>`;
  return wrap;
}

// Wires a stage (tile or sheet) so pressing it plays the sound with synced motion.
function wireStage(host, sound) {
  const capEl = host.querySelector('.key');
  const stage = host.querySelector('.stage');
  const hit = host.querySelector('.hit');
  const cap = new Cap(capEl);
  const k = KEYS[sound.id] ?? ['#3b82f6'];
  host.style.setProperty('--glow', k[3] ?? k[0]);
  let down = false, downAt = 0, upTimer = 0;

  const trigger = (fromPointer) => {
    if (!audio.play(sound)) { if (!fromPointer) cap.kick(0.4); return; }
    animatePlay(host, stage, cap, capEl, sound, fromPointer);
  };

  hit.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    down = true;
    downAt = performance.now();
    clearTimeout(upTimer);
    try { hit.setPointerCapture(e.pointerId); } catch {}
    cap.press();
    trigger(true);
  });
  // quick taps still get a full-depth press: hold at least 110 ms before releasing
  const up = () => {
    if (!down) return;
    down = false;
    const wait = 110 - (performance.now() - downAt);
    if (wait > 0) upTimer = setTimeout(() => cap.release(), wait); else cap.release();
  };
  hit.addEventListener('pointerup', up);
  hit.addEventListener('pointercancel', up);
  hit.addEventListener('lostpointercapture', up);
  // keyboard (Enter/Space) activates via click with detail 0
  hit.addEventListener('click', (e) => { if (e.detail === 0) trigger(false); });

  if (finePointer) {
    hit.addEventListener('pointerenter', () => cap.setHover(true));
    hit.addEventListener('pointerleave', () => cap.setHover(false));
  }
  hit.addEventListener('contextmenu', (e) => e.preventDefault());
  return { trigger, hit };
}

function animatePlay(host, stage, cap, capEl, sound, fromPointer) {
  // every onset in the sound (press, release, second note...) bounces the key in time
  strikes(sound).forEach(({ at, weight }, i) => {
    const fire = () => { if (!(fromPointer && i === 0)) cap.kick(weight); };
    at === 0 ? fire() : setTimeout(fire, at * 1000);
  });
  const len = lengths.get(sound.id) ?? duration(sound);
  host.classList.add('lit');
  clearTimeout(host._lit);
  host._lit = setTimeout(() => host.classList.remove('lit'), Math.max(140, len * 1000));
}

/* ------------------------------------------------------------- the grid */

const grid = document.getElementById('grid');
const tiles = [];

for (const sound of SOUNDS) {
  const tile = document.createElement('article');
  tile.className = 'tile';
  tile.dataset.id = sound.id;
  tile.append(...buildStage(sound).childNodes);
  tile.insertAdjacentHTML('beforeend', `
    <div class="meta"><span class="name">${sound.name}</span><span class="cat">${sound.category}</span><span class="len"></span></div>
    <button class="info" aria-label="${sound.name} details"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5h10M3 11h10" /><circle cx="6" cy="5" r="1.6" fill="#141416"/><circle cx="10" cy="11" r="1.6" fill="#141416"/></svg></button>`);
  grid.appendChild(tile);
  const { trigger, hit } = wireStage(tile, sound);
  tile.querySelector('.info').addEventListener('click', () => openSheet(sound, tile.querySelector('.info')));
  tiles.push({ sound, tile, trigger, hit });
}

/* measure each sound's audible length (to -40 dB) from an offline render */
(async () => {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  for (const t of tiles) {
    const buf = await render(OAC, t.sound, 24000);
    const d = buf.getChannelData(0);
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v));
    let last = 0;
    for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > peak * 0.01) last = i;
    const length = last / buf.sampleRate;
    lengths.set(t.sound.id, length);
    t.tile.querySelector('.len').textContent = `${Math.round(length * 1000)} ms`;
  }
})();

/* ---------------------------------------------------- filters + search */

const chipsEl = document.getElementById('chips');
const q = document.getElementById('q');
const emptyEl = document.getElementById('empty');
let category = store.get('category', 'All');
if (category !== 'All' && !CATEGORIES.includes(category)) category = 'All';

function renderChips() {
  const counts = { All: SOUNDS.length };
  for (const c of CATEGORIES) counts[c] = SOUNDS.filter((s) => s.category === c).length;
  chipsEl.innerHTML = ['All', ...CATEGORIES]
    .map((c) => `<button class="chip" data-c="${c}" aria-pressed="${c === category}">${c}<span class="n">${counts[c]}</span></button>`)
    .join('');
}
function applyFilter() {
  const term = q.value.trim().toLowerCase();
  let shown = 0;
  for (const { sound, tile } of tiles) {
    const okCat = category === 'All' || sound.category === category;
    const hay = `${sound.name} ${sound.category} ${sound.character} ${sound.use}`.toLowerCase();
    const ok = okCat && (!term || hay.includes(term));
    tile.hidden = !ok;
    if (ok) shown++;
  }
  emptyEl.hidden = shown > 0;
}
chipsEl.addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b) return;
  category = b.dataset.c;
  store.set('category', category);
  chipsEl.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
  applyFilter();
});
q.addEventListener('input', applyFilter);
renderChips();
applyFilter();

/* ------------------------------------------------------------ keyboard */

const visible = () => tiles.filter((t) => !t.tile.hidden);
grid.addEventListener('keydown', (e) => {
  if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
  const list = visible();
  const i = list.findIndex((t) => t.hit === document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  const cols = Math.max(1, Math.round(grid.clientWidth / list[0].tile.offsetWidth));
  const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
  const next = list[Math.max(0, Math.min(list.length - 1, i + delta))];
  if (next && next !== list[i]) { next.hit.focus(); next.trigger(false); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && document.activeElement !== q && sheet.hidden) { e.preventDefault(); q.focus(); }
  if (e.key === 'Escape' && !sheet.hidden) closeSheet();
});

/* --------------------------------------------------------------- volume */

const vol = document.getElementById('volume');
const mute = document.getElementById('mute');
const syncVol = () => {
  vol.value = audio.volume;
  vol.style.setProperty('--p', `${audio.volume * 100}%`);
  mute.setAttribute('aria-pressed', String(audio.muted));
  mute.setAttribute('aria-label', audio.muted ? 'Unmute' : 'Mute');
};
vol.addEventListener('input', () => {
  audio.volume = +vol.value;
  if (audio.volume > 0 && audio.muted) audio.muted = false;
  store.set('volume', audio.volume); store.set('muted', audio.muted);
  audio.applyVolume(); syncVol();
});
mute.addEventListener('click', () => {
  audio.muted = !audio.muted; store.set('muted', audio.muted);
  audio.applyVolume(); syncVol();
});
syncVol();

/* ------------------------------------------------------------- play all */

const playAll = document.getElementById('playAll');
let playAllRun = 0;
playAll.addEventListener('click', async () => {
  const run = ++playAllRun;
  if (playAll.dataset.playing) { stopAll(); return; }
  playAll.dataset.playing = '1';
  playAll.querySelector('span').textContent = 'Stop';
  playAll.querySelector('svg').innerHTML = '<rect x="4.5" y="4.5" width="7" height="7" rx="1.5" fill="currentColor" stroke="none"/>';
  for (const t of visible()) {
    if (run !== playAllRun) return;
    t.tile.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    t.trigger(false);
    const len = lengths.get(t.sound.id) ?? duration(t.sound);
    await new Promise((r) => setTimeout(r, Math.max(420, len * 1000 + 220)));
  }
  if (run === playAllRun) stopAll();
});
function stopAll() {
  playAllRun++;
  delete playAll.dataset.playing;
  playAll.querySelector('span').textContent = 'Play all';
  playAll.querySelector('svg').innerHTML = '<path d="M5 3.5v9l7-4.5z" />';
}

/* ---------------------------------------------------------------- sheet */

const sheet = document.getElementById('sheet');
const backdrop = document.getElementById('backdrop');
const $ = (id) => document.getElementById(id);
let sheetSound = null, sheetReturn = null, sheetTrigger = null;

function recipeJson(s) {
  const { pack, ...r } = s;
  return JSON.stringify(r, null, 2)
    .replace(/\[\s+([-\d.e]+),\s+([-\d.e]+),\s+([-\d.e]+)\s+\]/g, '[$1, $2, $3]');
}
const usage = (s) => {
  const v = s.id.replace(/-./g, (m) => m[1].toUpperCase());
  return `import { play } from '@hovera/sounds';\nimport { ${v} } from '@hovera/sounds/${s.pack}';\n\nbutton.addEventListener('click', () => play(${v}));\n\n// React\nconst click = useSound('${s.id}');\n<button onClick={click}>…</button>`;
};

function openSheet(sound, returnEl) {
  sheetSound = sound; sheetReturn = returnEl;
  const stageHost = $('sheetStage');
  stageHost.replaceChildren(...buildStage(sound).childNodes);
  sheetTrigger = wireStage(stageHost, sound).trigger;
  $('sheetCat').textContent = `${sound.category} · ${sound.pack === 'clicks' ? 'Clicks' : 'Moments'}`;
  $('sheetName').textContent = sound.name;
  $('sheetChar').textContent = sound.character;
  $('sheetUse').textContent = sound.use;
  const len = lengths.get(sound.id);
  $('sheetLen').textContent = len ? `${Math.round(len * 1000)} ms` : '—';
  $('sheetNote').textContent = NOTES[sound.id] ?? '—';
  $('sheetUsage').textContent = usage(sound);
  $('sheetRecipe').textContent = recipeJson(sound);
  sheet.hidden = false; backdrop.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => { sheet.classList.add('open'); backdrop.classList.add('open'); }));
  $('sheetClose').focus({ preventScroll: true });
  setTimeout(() => sheetTrigger(false), 260);
}
function closeSheet() {
  sheet.classList.remove('open'); backdrop.classList.remove('open');
  setTimeout(() => { sheet.hidden = true; backdrop.hidden = true; }, 380);
  sheetReturn?.focus({ preventScroll: true });
}
$('sheetClose').addEventListener('click', closeSheet);
backdrop.addEventListener('click', closeSheet);
$('sheetPlay').addEventListener('click', () => sheetTrigger?.(false));
$('sheetWav').addEventListener('click', async () => {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const buf = await render(OAC, sheetSound, 48000, 2);
  const url = URL.createObjectURL(new Blob([toWav(buf)], { type: 'audio/wav' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `hovera-${sheetSound.id}.wav` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast('WAV saved · 48 kHz stereo');
});
sheet.addEventListener('click', async (e) => {
  const b = e.target.closest('.copy');
  if (!b) return;
  const text = b.dataset.copy === 'usage' ? usage(sheetSound) : recipeJson(sheetSound);
  try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Copy failed'); }
});
// keep focus inside the sheet while open
sheet.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const f = [...sheet.querySelectorAll('button')].filter((b) => b.offsetParent);
  if (!f.length) return;
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
  else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
});

const toastEl = document.getElementById('toast');
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove('show'), 1600);
}
