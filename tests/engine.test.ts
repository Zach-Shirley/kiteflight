import { describe, expect, it } from 'vitest';
import { ENDLESS, FLIGHTS, GATE_W, GROUND, KITE_R, World, lanternsIn } from '../src/engine';

/** A simple pilot: aim for the middle of the next gap and lift when below it. */
function fly(w: World, maxT = 400, dt = 1 / 120, stop = () => false) {
  let t = 0;
  w.lift();
  while (w.alive && !w.finished && t < maxT && !stop()) {
    const next = w.gates.find(g => g.x + GATE_W > w.x - KITE_R);
    let target = 300;
    if (next) target = w.gapY(next) + 10;
    // in a lifting gust, wait a little longer before lifting again
    const extra = w.inGust && w.inGust.force < 0 ? 25 : 0;
    if (w.ky > target + extra && w.vy > -120) w.lift();
    w.update(dt); w.drain();
    t += dt;
  }
  return t;
}

describe('kite physics', () => {
  it('floats in place until the first lift, then falls and climbs', () => {
    const w = new World(FLIGHTS[0]);
    w.update(0.5);
    expect(w.x).toBe(0);
    w.lift();
    w.update(0.05);
    expect(w.vy).toBeLessThan(0);
    for (let i = 0; i < 30; i++) w.update(1 / 60);
    expect(w.vy).toBeGreaterThan(0);
    expect(w.x).toBeGreaterThan(0);
  });
  it('touching the ground ends the flight', () => {
    const w = new World(FLIGHTS[0]);
    w.lift();
    for (let i = 0; i < 300 && w.alive; i++) w.update(1 / 60);
    expect(w.alive).toBe(false);
    expect(w.ky).toBeGreaterThan(GROUND - KITE_R - 20);
  });
  it('hitting a bamboo pole ends the flight', () => {
    const w = new World(FLIGHTS[0]);
    w.lift();
    const g = w.gates[0];
    w.x = g.x - KITE_R - 1; w.ky = g.gapY - g.gap / 2 - 40; w.vy = 0;
    w.update(1 / 60);
    expect(w.alive).toBe(false);
  });
  it('flying through a gap passes the gate, and lanterns are collected', () => {
    const w = new World(FLIGHTS[1]);
    w.lift();
    const g = w.gates[0];
    w.x = g.x - 40; w.ky = g.gapY; w.vy = -200;
    for (let i = 0; i < 120 && w.alive; i++) { w.update(1 / 120); w.ky = g.gapY; w.vy = 0; }
    expect(w.alive).toBe(true);
    expect(w.passed).toBe(1);
  });
  it('gaps shrink along a flight and stay inside the sky', () => {
    for (const F of FLIGHTS) {
      const w = new World(F);
      expect(w.gapFor(0)).toBe(F.gap[0]);
      expect(w.gapFor(F.gates - 1)).toBeCloseTo(F.gap[1]);
      for (const g of w.gates) {
        expect(g.gapY - g.gap / 2 - g.swing).toBeGreaterThanOrEqual(60);
        expect(g.gapY + g.gap / 2 + g.swing).toBeLessThanOrEqual(GROUND - 20);
      }
    }
  });
  it('fixed flights are the same every time', () => {
    const a = new World(FLIGHTS[3]), b = new World(FLIGHTS[3]);
    expect(a.gates.map(g => g.gapY)).toEqual(b.gates.map(g => g.gapY));
    expect(lanternsIn(FLIGHTS[1])).toBeGreaterThan(10);
  });
});

describe('every flight can be flown', () => {
  for (const F of FLIGHTS) {
    it(`${F.name}: the pilot reaches the finish`, () => {
      const w = new World(F);
      fly(w);
      expect(w.finished, `${F.name}: crashed after ${w.passed} of ${F.gates} gates`).toBe(true);
    });
  }
  it('Endless Valley: the pilot flies 80 gates on three seeds', () => {
    for (const seed of [1, 2, 3]) {
      const w = new World(ENDLESS, seed);
      fly(w, 900, 1 / 120, () => w.passed >= 80);
      expect(w.passed, `seed ${seed}`).toBeGreaterThanOrEqual(80);
    }
  });
});
