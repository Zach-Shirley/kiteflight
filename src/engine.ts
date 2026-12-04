// Kiteflight rules: a paper kite, bamboo gates, lanterns and gusts. Kept apart from drawing.
export const H = 600;            // world height; the ground line is at GROUND
export const GROUND = 560;
export const KITE_R = 15;
export const GATE_W = 58;
export const GRAVITY = 1250;
export const LIFT = -390;
export const MAX_FALL = 620;

export interface Gate { x: number; gapY: number; gap: number; swing: number; phase: number; passed: boolean; }
export interface Lantern { x: number; y: number; got: boolean; }
export interface Gust { x0: number; x1: number; force: number; }   // force > 0 pushes down, < 0 lifts
export interface Flight {
  name: string; brief: string;
  seed: number; gates: number;          // 0 = endless
  gap: [number, number];                // gap size at the start and at the end (or at gate 80 in endless)
  spacing: number; speed: number;
  swing: number;                        // chance of a swaying gate (0..1)
  gusts: number;                        // chance of a gust between two gates (0..1)
  lanterns: number;                     // chance of a lantern in each gap (0..1)
}
export type Event = 'lift' | 'gate' | 'lantern' | 'crash' | 'finish' | 'gust';

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** The highest the kite can climb, and how far it can drop, while crossing one gate spacing. */
export function reach(spacing: number, speed: number) {
  const t = spacing / speed;
  // repeated lifts: average climb rate about 60% of the lift speed
  return { up: Math.min(260, t * -LIFT * 0.55), down: Math.min(320, 0.5 * GRAVITY * t * t * 0.8) };
}

export class World {
  x = 0;                 // distance flown
  ky = 280; vy = 0;      // kite height and vertical speed
  gates: Gate[] = [];
  lanterns: Lantern[] = [];
  gusts: Gust[] = [];
  passed = 0;
  got = 0;
  alive = true;
  finished = false;
  started = false;
  time = 0;
  events: Event[] = [];
  private r: () => number;
  private nextX: number;
  private lastY = 300;
  private made = 0;
  inGust: Gust | null = null;

  constructor(public F: Flight, seed = F.seed) {
    this.r = rng(seed);
    this.nextX = 520;
    this.fill();
  }

  get done() { return this.F.gates > 0 && this.made >= this.F.gates; }
  get finishX() { return this.F.gates > 0 ? this.gates[this.gates.length - 1]?.x + 260 : Infinity; }
  /** Gate i's gap size: shrinks from gap[0] to gap[1]. */
  gapFor(i: number) {
    const n = this.F.gates || 80;
    const k = Math.min(1, i / Math.max(1, n - 1));
    return this.F.gap[0] + (this.F.gap[1] - this.F.gap[0]) * k;
  }
  /** Where a gate's gap centre is right now (swaying gates move). */
  gapY(g: Gate, t = this.time) { return g.gapY + Math.sin(t * 1.6 + g.phase) * g.swing; }

  fill() {
    while (this.nextX < this.x + 1400 && !this.done) {
      const i = this.made;
      const gap = this.gapFor(i);
      const { up, down } = reach(this.F.spacing, this.F.speed);
      const swing = this.r() < this.F.swing ? 30 : 0;
      const half = gap / 2 + swing;
      const lo = 70 + half, hi = GROUND - 30 - half;
      // keep each gap within reach of the last one
      // the next gap moves at most `step` from the last one: gentle early, bolder later
      const k = Math.min(1, i / Math.max(1, (this.F.gates || 80) - 1));
      const step = Math.min(up, down, 100 + 70 * k);
      let y = this.lastY + (this.r() * 2 - 1) * step;
      y = Math.max(Math.max(lo, this.lastY - step), Math.min(Math.min(hi, this.lastY + step), y));
      y = Math.max(lo, Math.min(hi, y));
      const g: Gate = { x: this.nextX, gapY: y, gap, swing, phase: this.r() * 6.28, passed: false };
      this.gates.push(g);
      if (this.r() < this.F.lanterns) this.lanterns.push({ x: g.x + GATE_W / 2, y, got: false });
      // a gust in the open air after this gate, never right before a big climb or drop
      if (i > 2 && this.r() < this.F.gusts) {
        const dir = this.r() < 0.5 ? -1 : 1;
        this.gusts.push({ x0: g.x + GATE_W + 40, x1: g.x + this.F.spacing - 50, force: dir * 420 });
      }
      this.lastY = y;
      this.nextX += this.F.spacing;
      this.made++;
    }
    // forget what's far behind
    while (this.gates.length && this.gates[0].x < this.x - 600) this.gates.shift();
    while (this.lanterns.length && this.lanterns[0].x < this.x - 600) this.lanterns.shift();
    while (this.gusts.length && this.gusts[0].x1 < this.x - 600) this.gusts.shift();
  }

  lift() {
    if (!this.alive || this.finished) return;
    this.started = true;
    this.vy = LIFT;
    this.events.push('lift');
  }

  /** The kite's screen-independent x is this.x (the camera follows it). */
  update(dt: number) {
    if (!this.alive || this.finished) return;
    if (!this.started) { this.ky = 280 + Math.sin(this.time * 3) * 8; this.time += dt; return; }
    this.time += dt;
    this.x += this.F.speed * dt;
    const gust = this.gusts.find(g => this.x >= g.x0 && this.x <= g.x1) ?? null;
    if (gust && gust !== this.inGust) this.events.push('gust');
    this.inGust = gust;
    this.vy = Math.min(MAX_FALL, this.vy + (GRAVITY + (gust ? gust.force : 0)) * dt);
    this.ky += this.vy * dt;
    if (this.ky < KITE_R) { this.ky = KITE_R; this.vy = Math.max(0, this.vy); }
    if (this.ky > GROUND - KITE_R) { this.crash(); return; }
    for (const g of this.gates) {
      if (g.x > this.x + KITE_R || g.x + GATE_W < this.x - KITE_R) {
        if (!g.passed && g.x + GATE_W < this.x - KITE_R) { g.passed = true; this.passed++; this.events.push('gate'); }
        continue;
      }
      const cy = this.gapY(g);
      const top = cy - g.gap / 2, bot = cy + g.gap / 2;
      // circle vs the two poles (rectangles above and below the gap)
      const nx = Math.max(g.x, Math.min(this.x, g.x + GATE_W));
      const hitTop = this.ky - top < KITE_R && Math.hypot(this.x - nx, this.ky - Math.min(this.ky, top)) < KITE_R;
      const hitBot = bot - this.ky < KITE_R && Math.hypot(this.x - nx, this.ky - Math.max(this.ky, bot)) < KITE_R;
      if (hitTop || hitBot) { this.crash(); return; }
    }
    for (const l of this.lanterns) {
      if (!l.got && Math.hypot(l.x - this.x, l.y - this.ky) < KITE_R + 14) { l.got = true; this.got++; this.events.push('lantern'); }
    }
    if (this.F.gates > 0 && this.done && this.x > this.finishX) { this.finished = true; this.events.push('finish'); return; }
    this.fill();
  }

  private crash() { this.alive = false; this.events.push('crash'); }
  drain() { const e = this.events; this.events = []; return e; }
}

export const ENDLESS: Flight = { name: 'Endless Valley', brief: 'Fly as far as you can.', seed: 0, gates: 0, gap: [205, 160], spacing: 255, speed: 175, swing: 0.25, gusts: 0.2, lanterns: 0.35 };

export const FLIGHTS: Flight[] = [
  { name: 'First Breeze', brief: 'Wide gates and a gentle wind. Tap to rise.', seed: 101, gates: 15, gap: [230, 205], spacing: 270, speed: 160, swing: 0, gusts: 0, lanterns: 0.5 },
  { name: 'Lantern Path', brief: 'A lantern in almost every gate.', seed: 202, gates: 20, gap: [215, 190], spacing: 260, speed: 165, swing: 0, gusts: 0, lanterns: 0.9 },
  { name: 'Swaying Bamboo', brief: 'Some gates sway up and down. Time it.', seed: 303, gates: 22, gap: [210, 185], spacing: 260, speed: 170, swing: 0.5, gusts: 0, lanterns: 0.5 },
  { name: 'Gusty Terraces', brief: 'Streaks of wind push you up or down.', seed: 404, gates: 24, gap: [205, 180], spacing: 265, speed: 170, swing: 0.2, gusts: 0.5, lanterns: 0.5 },
  { name: 'Narrow Pass', brief: 'The gates close in.', seed: 505, gates: 26, gap: [190, 160], spacing: 255, speed: 178, swing: 0.25, gusts: 0.25, lanterns: 0.5 },
  { name: 'Summit Winds', brief: 'Everything at once, all the way to the top.', seed: 606, gates: 32, gap: [185, 150], spacing: 250, speed: 185, swing: 0.4, gusts: 0.4, lanterns: 0.5 },
];

/** Total lanterns placed in a fixed flight (built once from its seed). */
export function lanternsIn(F: Flight) {
  const w = new World(F);
  // fill() only builds 1400 units ahead: walk the whole course
  let n = 0; const seen = new Set<number>();
  while (true) {
    for (const l of w.lanterns) if (!seen.has(l.x)) { seen.add(l.x); n++; }
    if (w.done) break;
    w.x += 1000; w.fill();
  }
  return n;
}
