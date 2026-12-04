import './style.css';
import { ENDLESS, FLIGHTS, World, lanternsIn, type Flight } from './engine';
import { Renderer } from './render';
import { getPrefs, resetSteps, setMusic, setSfx, sfx, unlock } from './audio';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
type Mode = { kind: 'endless' } | { kind: 'flight'; index: number };

const store = {
  get best() { return Number(localStorage.getItem('kiteflight.best') || 0); },
  set best(v: number) { localStorage.setItem('kiteflight.best', String(v)); },
  get stars(): number[] { try { return JSON.parse(localStorage.getItem('kiteflight.stars') || '[]'); } catch { return []; } },
  set stars(v: number[]) { localStorage.setItem('kiteflight.stars', JSON.stringify(v)); },
};
const LANTERNS = FLIGHTS.map(lanternsIn);

const canvas = $<HTMLCanvasElement>('scene');
const view = new Renderer(canvas);
let mode: Mode = { kind: 'endless' };
let world = new World(ENDLESS, 1);
let running = false, paused = false, over = false, startedBest = 0;

function resize() { view.resize(window.innerWidth, window.innerHeight); }
window.addEventListener('resize', resize);
resize();

const flight = (): Flight => mode.kind === 'endless' ? ENDLESS : FLIGHTS[mode.index];
const score = () => world.passed + world.got * 3;

function start(m: Mode) {
  mode = m;
  world = new World(flight(), m.kind === 'endless' ? (Math.random() * 1e9) | 0 : flight().seed);
  view.tail = [];
  running = true; paused = false; over = false;
  startedBest = store.best;
  resetSteps();
  hideAll();
  $('hud').hidden = false;
  $('hint').hidden = false;
  banner(m.kind === 'endless' ? 'Endless Valley' : `${m.index + 1}. ${flight().name}`);
  hud();
}
function banner(text: string) { const b = $('banner'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

function hud() {
  if (mode.kind === 'endless') {
    $('score').textContent = String(score());
    $('lanterns').textContent = String(world.got);
    $('best').textContent = `Best ${Math.max(store.best, score())}`;
    $('best').classList.remove('dim');
  } else {
    $('score').textContent = `${world.passed}/${world.F.gates}`;
    $('lanterns').textContent = `${world.got}/${LANTERNS[mode.index]}`;
    $('best').textContent = world.F.name;
    $('best').classList.add('dim');
  }
}

function finish() {
  over = true; running = false;
  $('hint').hidden = true;
  if (mode.kind === 'endless') {
    const sc = score();
    const isBest = sc > startedBest && sc > 0;
    store.best = Math.max(store.best, sc);
    $('end-title').textContent = isBest ? 'New best!' : 'Tangled!';
    $('end-stars').innerHTML = '';
    $('end-text').innerHTML = `${world.passed} gates · ${world.got} lanterns (×3)<br>Score <b>${sc}</b> · best ${store.best}`;
    $('end-primary').textContent = 'Fly again'; endPrimary = () => start({ kind: 'endless' });
    $('end-secondary').textContent = 'Menu'; endSecondary = openMenu;
    if (isBest) sfx('best');
  } else {
    const idx = mode.index, F = flight(), total = LANTERNS[idx];
    if (world.finished) {
      const s = 1 + (world.got >= Math.ceil(total * 0.5) ? 1 : 0) + (world.got >= Math.ceil(total * 0.85) ? 1 : 0);
      const all = store.stars; const prev = all[idx] || 0; all[idx] = Math.max(prev, s); store.stars = all;
      $('end-title').textContent = 'Flight complete!';
      $('end-stars').innerHTML = '★'.repeat(s) + '<i>' + '★'.repeat(3 - s) + '</i>';
      $('end-text').innerHTML = `Lanterns ${world.got} of ${total}. ★★ at ${Math.ceil(total * 0.5)}, ★★★ at ${Math.ceil(total * 0.85)}.` + (prev > s ? `<br>Your best is still ${'★'.repeat(prev)}.` : prev && s > prev ? '<br>New best!' : '');
      const next = idx + 1 < FLIGHTS.length;
      $('end-primary').textContent = next ? 'Next flight' : 'Back to flights';
      endPrimary = () => next ? start({ kind: 'flight', index: idx + 1 }) : openFlights();
    } else {
      $('end-title').textContent = 'Tangled!';
      $('end-stars').innerHTML = '';
      $('end-text').textContent = `${F.name}: ${world.passed} of ${F.gates} gates.`;
      $('end-primary').textContent = 'Try again'; endPrimary = () => start({ kind: 'flight', index: idx });
    }
    $('end-secondary').textContent = 'Flights'; endSecondary = openFlights;
  }
  setTimeout(() => show('end'), 900);
}

// ---------- overlays ----------
const OVERLAYS = ['menu', 'flights', 'how', 'paused', 'end'];
const anyOpen = () => OVERLAYS.some(o => !$(o).hidden);
function show(id: string) {
  for (const o of OVERLAYS) $(o).hidden = o !== id;
  $('hint').hidden = true;
  if (id === 'end' || id === 'paused') (document.activeElement as HTMLElement | null)?.blur();
  else ($(id).querySelector('button') as HTMLElement | null)?.focus({ preventScroll: true });
  ($(id).querySelector('.panel') as HTMLElement).scrollTop = 0;
}
function hideAll() { for (const o of OVERLAYS) $(o).hidden = true; }
let endPrimary = () => {}, endSecondary = () => {};

function syncToggles() {
  const p = getPrefs();
  $('music-btn').setAttribute('aria-pressed', String(p.music)); $('music-btn').textContent = `♪ Music: ${p.music ? 'On' : 'Off'}`;
  $('sfx-btn').setAttribute('aria-pressed', String(p.sfx)); $('sfx-btn').textContent = `🔊 Sound: ${p.sfx ? 'On' : 'Off'}`;
}
function openMenu() {
  running = false; paused = false;
  $('hud').hidden = true;
  const st = store.stars;
  $('stars-total').textContent = `★ ${st.reduce((a, x) => a + (x || 0), 0)}/${FLIGHTS.length * 3}`;
  $('records').textContent = store.best ? `Endless best ${store.best}` : '';
  syncToggles();
  show('menu');
}
function openFlights() {
  running = false; $('hud').hidden = true;
  const grid = $('level-grid'); grid.innerHTML = '';
  const st = store.stars;
  FLIGHTS.forEach((F, i) => {
    const b = document.createElement('button');
    b.className = 'level'; b.type = 'button';
    b.disabled = i > 0 && !st[i - 1] && !st[i];
    const s = st[i] || 0;
    const stars = b.disabled ? `<span class="lock">🔒 Finish flight ${i}</span>` : `<span class="st">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span>`;
    b.innerHTML = `<b>${i + 1}</b><span>${F.name}</span><em>${F.gates} gates · ${F.brief}</em>${stars}`;
    if (b.disabled) b.setAttribute('aria-label', `${F.name}, locked`);
    b.addEventListener('click', () => { unlock(); sfx('click'); start({ kind: 'flight', index: i }); });
    grid.appendChild(b);
  });
  show('flights');
}
function pause(on: boolean) {
  if (over || (!running && on)) return;
  paused = on;
  if (on) show('paused'); else { hideAll(); $('hint').hidden = world.started; last = performance.now(); }
}

const click = (id: string, fn: () => void) => $(id).addEventListener('click', () => { unlock(); sfx('click'); fn(); });
click('play-endless', () => start({ kind: 'endless' }));
click('play-flights', openFlights);
click('flights-back', openMenu);
click('how-btn', () => show('how'));
click('how-close', () => { localStorage.setItem('kiteflight.seenHow', '1'); openMenu(); });
click('resume', () => pause(false));
click('restart', () => start(mode));
click('quit', openMenu);
click('pause', () => pause(true));
click('end-primary', () => endPrimary());
click('end-secondary', () => endSecondary());
$('music-btn').addEventListener('click', () => { unlock(); setMusic(!getPrefs().music); syncToggles(); });
$('sfx-btn').addEventListener('click', () => { unlock(); setSfx(!getPrefs().sfx); syncToggles(); sfx('click'); });

// ---------- input ----------
function lift() {
  if (!running || paused || over) return;
  world.lift();
  $('hint').hidden = true;
}
window.addEventListener('keydown', e => {
  unlock();
  const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') {
    if (!$('how').hidden) { localStorage.setItem('kiteflight.seenHow', '1'); return openMenu(); }
    if (!$('flights').hidden) return openMenu();
    if (running || paused) pause(!paused);
    return;
  }
  if (anyOpen()) {
    if (k === 'enter' && document.activeElement === document.body) {
      if (!$('end').hidden) { e.preventDefault(); $('end-primary').click(); }
      else if (!$('paused').hidden) { e.preventDefault(); pause(false); }
    }
    return;
  }
  if ((k === ' ' || k === 'arrowup' || k === 'w') && !e.repeat) { e.preventDefault(); lift(); }
});
window.addEventListener('blur', () => { if (running && !paused) pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pause(true); });
canvas.addEventListener('pointerdown', e => { e.preventDefault(); unlock(); lift(); });

// ---------- loop ----------
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  const t = now / 1000;
  if (running && !paused && !over) {
    const steps = Math.ceil(dt / (1 / 120));
    for (let i = 0; i < steps && running; i++) {
      world.update(dt / steps);
      for (const ev of world.drain()) {
        if (ev === 'lift') sfx('lift');
        else if (ev === 'gate') sfx('gate');
        else if (ev === 'gust') sfx('gust');
        else if (ev === 'lantern') { sfx('lantern'); view.burst(view.kiteX, view.sy(world.ky), '#ffc25a', 14); }
        else if (ev === 'crash') { sfx('crash'); view.shake = 0.4; view.burst(view.kiteX, view.sy(world.ky), '#ff5d5d', 18); finish(); }
        else if (ev === 'finish') { sfx('finish'); view.burst(view.kiteX, view.sy(world.ky), '#ffd25a', 30); finish(); }
      }
    }
    if (mode.kind === 'endless' && score() > store.best) store.best = score();
    hud();
  } else if (!running && !over) {
    // idle valley behind the menus
    world.x += 40 * dt; world.fill();
  }
  view.draw(world, t, dt, world.finishX);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (!localStorage.getItem('kiteflight.seenHow')) show('how'); else openMenu();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}

(window as unknown as Record<string, unknown>).__kite = {
  get world() { return world; },
  get running() { return running; },
  start: (i?: number) => start(i === undefined ? { kind: 'endless' } : { kind: 'flight', index: i }),
};
