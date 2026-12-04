// Draws the dawn valley, bamboo gates, gusts, lanterns and the paper kite.
import { GATE_W, GROUND, H, KITE_R, type World } from './engine';

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; r: number; }

export class Renderer {
  ctx: CanvasRenderingContext2D;
  w = 0; h = 0; dpr = 1;
  scale = 1; oy = 0; kiteX = 0;
  parts: Particle[] = [];
  tail: { x: number; y: number }[] = [];
  shake = 0;

  constructor(public canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d')!; }

  resize(w: number, h: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = w; this.h = h;
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`; this.canvas.style.height = `${h}px`;
    // always show at least ~540 world units ahead and the whole height
    this.scale = Math.min(h / H, w / 560);
    this.oy = (h - H * this.scale) / 2;
    this.kiteX = Math.min(w * 0.28, 260 * this.scale);
  }

  /** world → screen */
  sx(x: number, camX: number) { return this.kiteX + (x - camX) * this.scale; }
  sy(y: number) { return this.oy + y * this.scale; }

  burst(x: number, y: number, color: string, n = 12) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 160;
      this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.4 + Math.random() * 0.5, c: color, r: 1.5 + Math.random() * 2.5 });
    }
  }

  draw(wd: World, t: number, dt: number, finishX: number) {
    const c = this.ctx, { w, h, scale: s } = this;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    let shx = 0, shy = 0;
    if (this.shake > 0) { this.shake -= dt; shx = (Math.random() - 0.5) * 12 * this.shake; shy = (Math.random() - 0.5) * 12 * this.shake; }
    c.save(); c.translate(shx, shy);
    const cam = wd.x;
    // sky
    const sky = c.createLinearGradient(0, 0, 0, this.sy(GROUND));
    sky.addColorStop(0, '#6fa8dc'); sky.addColorStop(0.55, '#f9d3b0'); sky.addColorStop(1, '#ffb48a');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const sunX = w * 0.72, sunY = this.sy(GROUND - 150);
    const sg = c.createRadialGradient(sunX, sunY, 0, sunX, sunY, 220 * s);
    sg.addColorStop(0, 'rgba(255,245,210,0.95)'); sg.addColorStop(0.15, 'rgba(255,230,170,0.8)'); sg.addColorStop(1, 'rgba(255,200,150,0)');
    c.fillStyle = sg; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(sunX, sunY, 34 * s, 0, 7); c.fill();
    // soft clouds
    c.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 6; i++) {
      const x = ((i * 300 - cam * 0.08 * s) % (w + 400) + w + 400) % (w + 400) - 200;
      const y = this.sy(60 + (i % 3) * 55);
      c.beginPath(); c.ellipse(x, y, 70 * s, 16 * s, 0, 0, 7); c.ellipse(x + 40 * s, y - 8 * s, 40 * s, 14 * s, 0, 0, 7); c.fill();
    }
    // mountains and terraces in layers
    this.ridge(cam, 0.12, GROUND - 170, 90, '#9bb3c9', 0.004, 1);
    this.ridge(cam, 0.25, GROUND - 110, 70, '#86a98c', 0.007, 2, '#9cc39f');
    this.ridge(cam, 0.5, GROUND - 55, 45, '#5f9a5f', 0.011, 3, '#79b271');
    // mist
    const mist = c.createLinearGradient(0, this.sy(GROUND - 120), 0, this.sy(GROUND));
    mist.addColorStop(0, 'rgba(255,240,230,0)'); mist.addColorStop(1, 'rgba(255,240,230,0.45)');
    c.fillStyle = mist; c.fillRect(0, this.sy(GROUND - 120), w, 120 * s);
    // near ground: flooded rice paddies with terrace lines
    const gy = this.sy(GROUND);
    c.fillStyle = '#4f8d4a'; c.fillRect(0, gy, w, h - gy);
    c.strokeStyle = 'rgba(200,235,170,0.55)'; c.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const yy = gy + 6 + i * 10 * s;
      c.beginPath();
      for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, yy + Math.sin((x + cam * s) * 0.01 + i) * 3);
      c.stroke();
    }
    // gusts
    for (const g of wd.gusts) {
      const x0 = this.sx(g.x0, cam), x1 = this.sx(g.x1, cam);
      if (x1 < -20 || x0 > w + 20) continue;
      const up = g.force < 0;
      c.fillStyle = up ? 'rgba(255,255,255,0.10)' : 'rgba(80,90,160,0.10)';
      c.fillRect(x0, this.sy(0), x1 - x0, this.sy(GROUND) - this.sy(0));
      c.strokeStyle = up ? 'rgba(255,255,255,0.7)' : 'rgba(70,80,150,0.6)'; c.lineWidth = 2;
      for (let k = 0; k < 10; k++) {
        const x = x0 + ((k * 37) % Math.max(1, x1 - x0));
        const base = ((k * 113 + (up ? -1 : 1) * t * 220) % GROUND + GROUND) % GROUND;
        const y = this.sy(base);
        c.beginPath(); c.moveTo(x - 6 * s, y + (up ? 8 : -8) * s); c.lineTo(x, y); c.lineTo(x + 6 * s, y + (up ? 8 : -8) * s); c.stroke();
      }
    }
    // gates
    for (const g of wd.gates) {
      const x = this.sx(g.x, cam); if (x > w + 60 || x < -GATE_W * s - 20) continue;
      const cy = wd.gapY(g);
      this.bamboo(x, -10, this.sy(cy - g.gap / 2), g.passed);
      this.bamboo(x, this.sy(cy + g.gap / 2), this.sy(GROUND + 10), g.passed);
    }
    // finish banner
    if (isFinite(finishX)) {
      const fx = this.sx(finishX, cam);
      if (fx < w + 80) {
        c.fillStyle = '#7a5a3a'; c.fillRect(fx - 4 * s, this.sy(60), 8 * s, this.sy(GROUND) - this.sy(60));
        for (let k = 0; k < 8; k++) {
          c.fillStyle = k % 2 ? '#ff5d5d' : '#ffd25a';
          const y = this.sy(70 + k * 60);
          c.beginPath(); c.moveTo(fx, y); c.lineTo(fx + 26 * s + Math.sin(t * 6 + k) * 4, y + 10 * s); c.lineTo(fx, y + 20 * s); c.fill();
        }
      }
    }
    // lanterns
    for (const l of wd.lanterns) {
      if (l.got) continue;
      const x = this.sx(l.x, cam), y = this.sy(l.y) + Math.sin(t * 2 + l.x) * 4 * s;
      if (x < -30 || x > w + 30) continue;
      const lg = c.createRadialGradient(x, y, 0, x, y, 30 * s);
      lg.addColorStop(0, 'rgba(255,190,90,0.7)'); lg.addColorStop(1, 'rgba(255,160,60,0)');
      c.fillStyle = lg; c.fillRect(x - 30 * s, y - 30 * s, 60 * s, 60 * s);
      c.fillStyle = '#ff6a3a'; c.beginPath(); c.ellipse(x, y, 10 * s, 13 * s, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(140,40,20,0.6)'; c.lineWidth = 1;
      for (const dx of [-5, 0, 5]) { c.beginPath(); c.ellipse(x, y, Math.abs(dx) * s + 0.5, 13 * s, 0, 0, 7); c.stroke(); }
      c.fillStyle = '#3a2a20'; c.fillRect(x - 5 * s, y - 15 * s, 10 * s, 3 * s); c.fillRect(x - 5 * s, y + 12 * s, 10 * s, 3 * s);
      c.fillStyle = '#ffd25a'; c.fillRect(x - 1, y + 15 * s, 2, 7 * s);
    }
    this.kite(wd, t);
    for (const p of this.parts) {
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt;
      c.globalAlpha = Math.max(0, 1 - p.life / p.max); c.fillStyle = p.c;
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    this.parts = this.parts.filter(p => p.life < p.max);
    c.restore();
  }

  private ridge(cam: number, par: number, base: number, amp: number, col: string, freq: number, seed: number, stripe?: string) {
    const c = this.ctx, s = this.scale;
    const off = cam * par;
    const yAt = (wx: number) => base - amp * (0.55 + 0.3 * Math.sin(wx * freq + seed) + 0.15 * Math.sin(wx * freq * 2.7 + seed * 3));
    c.fillStyle = col; c.beginPath(); c.moveTo(0, this.h);
    for (let x = 0; x <= this.w + 10; x += 10) c.lineTo(x, this.sy(yAt(x / s + off)));
    c.lineTo(this.w, this.h); c.fill();
    if (stripe) {
      c.strokeStyle = stripe; c.lineWidth = 1.5; c.globalAlpha = 0.6;
      for (let k = 1; k <= 4; k++) {
        c.beginPath();
        for (let x = 0; x <= this.w + 10; x += 10) { const top = yAt(x / s + off); const y = top + k * 9; c.lineTo(x, this.sy(Math.min(GROUND, y))); }
        c.stroke();
      }
      c.globalAlpha = 1;
    }
  }

  private bamboo(x: number, y0: number, y1: number, passed: boolean) {
    const c = this.ctx, s = this.scale, w = GATE_W * s;
    if (y1 <= y0) return;
    const gr = c.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, passed ? '#6f9a52' : '#5e9a3a'); gr.addColorStop(0.45, passed ? '#b8d89a' : '#a6d86e'); gr.addColorStop(1, passed ? '#5a7d44' : '#3f7a2a');
    // two stalks side by side
    for (const [ox, ww] of [[0, 0.55], [0.5, 0.5]]) {
      c.fillStyle = gr; c.beginPath(); c.roundRect(x + ox * w, y0, w * ww, y1 - y0, 4 * s); c.fill();
      c.fillStyle = 'rgba(40,80,20,0.55)';
      for (let y = y0 + 30 * s * (ox ? 0.6 : 1); y < y1 - 6; y += 46 * s) c.fillRect(x + ox * w, y, w * ww, 3 * s);
    }
    // red ribbon at the open end
    c.fillStyle = '#e8453c';
    const endY = y0 < this.sy(0) ? y1 : y0;
    c.fillRect(x - 2, endY - 4 * s, w + 4, 8 * s);
  }

  private kite(wd: World, t: number) {
    const c = this.ctx, s = this.scale;
    const x = this.kiteX, y = this.sy(wd.ky);
    // tail trails behind using recent positions
    this.tail.unshift({ x, y });
    if (this.tail.length > 26) this.tail.pop();
    c.strokeStyle = '#7a4a2a'; c.lineWidth = 1.5; c.beginPath();
    this.tail.forEach((p, i) => c.lineTo(p.x - i * 5 * s, p.y + 18 * s + Math.sin(t * 8 - i * 0.6) * 3 * s));
    c.stroke();
    for (let i = 5; i < this.tail.length; i += 5) {
      const p = this.tail[i]; const bx = p.x - i * 5 * s, by = p.y + 18 * s + Math.sin(t * 8 - i * 0.6) * 3 * s;
      c.fillStyle = i % 10 ? '#ffd25a' : '#4fb3ff';
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - 6 * s, by - 4 * s); c.lineTo(bx - 6 * s, by + 4 * s); c.fill();
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + 6 * s, by - 4 * s); c.lineTo(bx + 6 * s, by + 4 * s); c.fill();
    }
    const tilt = Math.max(-0.5, Math.min(0.5, wd.vy / 900)) + (wd.alive ? 0 : 1.2);
    c.save(); c.translate(x, y); c.rotate(tilt + 0.25);
    const r = KITE_R * s * 1.5;
    const quads: [number, number, number, number, string][] = [[0, -r, -r * 0.75, 0, '#ff5d5d'], [0, -r, r * 0.75, 0, '#ffd25a'], [0, r * 1.3, -r * 0.75, 0, '#ffd25a'], [0, r * 1.3, r * 0.75, 0, '#ff5d5d']];
    for (const [ax, ay, bx, by, col] of quads) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.lineTo(ax, ay); c.lineTo(bx, by); c.fill(); }
    c.strokeStyle = '#6b3d1e'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -r); c.lineTo(0, r * 1.3); c.moveTo(-r * 0.75, 0); c.lineTo(r * 0.75, 0); c.stroke();
    c.strokeStyle = 'rgba(80,30,10,0.5)'; c.beginPath(); c.moveTo(0, -r); c.lineTo(-r * 0.75, 0); c.lineTo(0, r * 1.3); c.lineTo(r * 0.75, 0); c.closePath(); c.stroke();
    // a little face on the kite
    c.fillStyle = '#3a2020'; c.beginPath(); c.arc(-r * 0.22, -r * 0.2, 2 * s, 0, 7); c.fill(); c.beginPath(); c.arc(r * 0.22, -r * 0.2, 2 * s, 0, 7); c.fill();
    c.strokeStyle = '#3a2020'; c.lineWidth = 1.5; c.beginPath();
    if (wd.alive) c.arc(0, -r * 0.05, 4 * s, 0.2, Math.PI - 0.2); else c.arc(0, r * 0.1, 4 * s, Math.PI + 0.2, -0.2);
    c.stroke();
    c.restore();
  }
}
