// All sound is synthesised with Web Audio: no audio files.
// Music: an original, gentle plucked-string and breathy-flute tune over a dawn pad.

let ctx: AudioContext | null = null;
let master: GainNode, sfxBus: GainNode, musicBus: GainNode, verb: ConvolverNode;
const KEY = 'kiteflight';
const prefs = { music: localStorage.getItem(`${KEY}.music`) !== '0', sfx: localStorage.getItem(`${KEY}.sfx`) !== '0' };
const MUSIC_VOL = 0.32;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
  verb = ctx.createConvolver();
  const len = ctx.sampleRate * 2.5, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5); }
  verb.buffer = buf;
  const wet = ctx.createGain(); wet.gain.value = 0.4; verb.connect(wet).connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = prefs.sfx ? 0.8 : 0; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = prefs.music ? MUSIC_VOL : 0; musicBus.connect(master); musicBus.connect(verb);
  return ctx;
}
export function unlock() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
  if (c && !timer) startMusic();
}
export const getPrefs = () => ({ ...prefs });
export function setMusic(on: boolean) {
  prefs.music = on; localStorage.setItem(`${KEY}.music`, on ? '1' : '0');
  if (ctx) musicBus.gain.setTargetAtTime(on ? MUSIC_VOL : 0, ctx.currentTime, 0.1);
}
export function setSfx(on: boolean) {
  prefs.sfx = on; localStorage.setItem(`${KEY}.sfx`, on ? '1' : '0');
  if (ctx) sfxBus.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05);
}

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
function tone(bus: AudioNode, t: number, f: number, vol: number, dur: number, type: OscillatorType = 'sine', f2?: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
// music-box tine: sine plus a bright, fast-decaying overtone
function tine(bus: AudioNode, t: number, f: number, vol: number) {
  tone(bus, t, f, vol, 1.4, 'sine');
  tone(bus, t, f * 4.02, vol * 0.25, 0.25, 'sine');
}
function noiseHit(t: number, vol: number, dur: number, freq: number) {
  const c = ctx!;
  const b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = c.createBufferSource(); n.buffer = b;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(sfxBus); n.start(t);
}

export type Sfx = 'lift' | 'gate' | 'lantern' | 'crash' | 'finish' | 'gust' | 'click' | 'best';
function pluck(bus: AudioNode, t: number, f: number, vol: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.01, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
  const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(f * 6, t); fl.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.6);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
  o.connect(fl).connect(g).connect(bus); o.start(t); o.stop(t + 1.2);
}
function flute(bus: AudioNode, t: number, f: number, vol: number, dur: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
  const vib = c.createOscillator(); vib.frequency.value = 5; const vg = c.createGain(); vg.gain.value = f * 0.006; vib.connect(vg).connect(o.frequency);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.08); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05); vib.start(t); vib.stop(t + dur + 0.05);
  noiseHit(t, vol * 0.25, 0.08, f * 2);
}
let gateStep = 0;
export function resetSteps() { gateStep = 0; }
export function sfx(kind: Sfx) {
  const c = ensure(); if (!c || !prefs.sfx) return;
  const t = c.currentTime + 0.005;
  switch (kind) {
    case 'lift': noiseHit(t, 0.06, 0.12, 1400); tone(sfxBus, t, 300, 0.035, 0.1, 'sine', 520); break;
    case 'gate': { const sc = [62, 65, 67, 69, 72, 74, 77, 79]; pluck(sfxBus, t, mtof(sc[gateStep++ % sc.length] + 12), 0.08); break; }
    case 'lantern': [81, 86, 88].forEach((m, i) => tine(sfxBus, t + i * 0.06, mtof(m), 0.07)); break;
    case 'gust': noiseHit(t, 0.08, 0.6, 600); break;
    case 'crash': noiseHit(t, 0.25, 0.35, 900); tone(sfxBus, t + 0.05, 200, 0.14, 0.4, 'triangle', 60); break;
    case 'finish': [62, 65, 69, 74, 77, 81].forEach((m, i) => pluck(sfxBus, t + i * 0.1, mtof(m + 12), 0.1)); break;
    case 'best': [74, 79, 86].forEach((m, i) => tine(sfxBus, t + i * 0.1, mtof(m), 0.08)); break;
    case 'click': pluck(sfxBus, t, mtof(79), 0.06); break;
  }
}

// ---- music: 4/4 at 84 BPM, eighth notes, D minor pentatonic ----
let timer = 0, step = 0, next = 0;
const E8 = 60 / 84 / 2;
// Dm – Bb – F – C (as open fifths for a calm feel)
const ROOTS = [50, 46, 41, 48];
const MEL = [
  [74, -1, 72, 69, -1, 67, 69, -1], [65, -1, -1, 67, 69, -1, 72, -1],
  [74, -1, 77, -1, 76, 74, 72, -1], [69, -1, -1, -1, 67, -1, -1, -1],
];
const PLUCK = [0, 7, 12, 7, 14, 7, 12, 19];
function scheduleStep(t: number, s: number) {
  const bar = Math.floor(s / 8) % 4, pos = s % 8, cycle = Math.floor(s / 32);
  const r = ROOTS[bar];
  pluck(musicBus, t, mtof(r + PLUCK[pos]), pos === 0 ? 0.07 : 0.04);
  if (pos === 0) {
    const c = ctx!;
    for (const m of [r - 12, r - 5]) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(m);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.6); g.gain.linearRampToValueAtTime(0.0001, t + E8 * 8);
      o.connect(g).connect(musicBus); o.start(t); o.stop(t + E8 * 8 + 0.05);
    }
  }
  const n = MEL[bar][pos];
  if (cycle % 3 !== 0 && n > 0) {
    let len = 1; while (pos + len < 8 && MEL[bar][pos + len] === -1) len++;
    flute(musicBus, t, mtof(n), 0.05, Math.min(len, 3) * E8);
  }
}
function startMusic() {
  const c = ctx!;
  next = c.currentTime + 0.1;
  timer = window.setInterval(() => {
    if (c.state !== 'running') return;
    while (next < c.currentTime + 0.25) { scheduleStep(next, step++); next += E8; }
  }, 40);
}
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else { ctx.resume(); next = ctx.currentTime + 0.1; }
});
