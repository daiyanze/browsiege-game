// How the gifts of the heroes look: what flies, what flashes up for a moment, what lies about.
import { chance } from './art';
import type { HeroId } from './heroes';
import type { FireWall, Pal } from './sim';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const INK = '#2b1a30';
const box = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

/** A fishing net: `n` meshes to each side of its middle, a rope round it, and floats on the rope. */
function net(g: Ctx, x: number, y: number, a: number, b: number, n: number, float: number): void {
  g.strokeStyle = '#d9f6f2'; g.lineWidth = 2; g.beginPath();
  for (let i = -n + 1; i < n; i++) { const q = i / n, h = Math.sqrt(1 - q * q); g.moveTo(x + q * a, y - h * b); g.lineTo(x + q * a, y + h * b); g.moveTo(x - h * a, y + q * b); g.lineTo(x + h * a, y + q * b); }
  g.moveTo(x + a, y); g.ellipse(x, y, a, b, 0, 0, TAU); g.stroke();
  for (let i = 0; i < 6; i++) { const c = (i / 6) * TAU; box(g, '#ff9a3d', x + Math.cos(c) * a - float / 2, y + Math.sin(c) * b - float / 2, float, float); }
}

/** Things that are thrown, drawn around 0, 0 and pointing to the right. */
export function missile(g: Ctx, look: string): void {
  if (look === 'close') { box(g, INK, -10, -10, 20, 20); box(g, '#ff4d55', -8, -8, 16, 16); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(-4, -4); g.lineTo(4, 4); g.moveTo(4, -4); g.lineTo(-4, 4); g.stroke(); }
  else if (look === 'heart') { box(g, '#ff4f8b', -7, -6, 6, 6); box(g, '#ff4f8b', 1, -6, 6, 6); box(g, '#ff4f8b', -7, -2, 14, 4); box(g, '#ff4f8b', -4, 2, 8, 3); box(g, '#ff4f8b', -2, 5, 4, 2); box(g, '#ffc4d8', -5, -4, 3, 2); }
  else if (look === 'cookie') { g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.fillStyle = '#e0a052'; g.beginPath(); g.arc(0, 0, 5.4, 0, TAU); g.fill(); box(g, '#5a2f1a', -3, -2, 2, 2); box(g, '#5a2f1a', 1, 1, 2, 2); }
  else if (look === 'trash') { g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill(); g.fillStyle = '#3f8fd6'; g.beginPath(); g.arc(0, 1, 9.5, 0, TAU); g.fill(); box(g, INK, -3, -15, 6, 6); }
  else if (look === 'feather') { box(g, '#0e6b63', -13, -2, 22, 4); g.fillStyle = '#18b39a'; g.beginPath(); g.ellipse(6, 0, 9, 5.5, 0, 0, TAU); g.fill(); g.fillStyle = '#2b3fb0'; g.beginPath(); g.arc(8, 0, 3, 0, TAU); g.fill(); }
  else if (look === 'pin') { box(g, INK, -12, -2, 24, 4); box(g, INK, -14, -8, 12, 16); box(g, '#ff4d55', -12, -6, 8, 12); }
  else if (look === 'net') { net(g, 0, 0, 12, 12, 2, 2.5); }
  else if (look === 'lens') { g.strokeStyle = '#7a4a24'; g.lineWidth = 5; g.beginPath(); g.moveTo(-14, 0); g.lineTo(-6, 0); g.stroke(); g.strokeStyle = '#ffd447'; g.lineWidth = 3.5; g.beginPath(); g.arc(3, 0, 9, 0, TAU); g.stroke(); }
  else { box(g, '#eaffff', -10, -1.5, 20, 3); }
}

/** Circles that a gift clears around its hero, and slices of them: reach, half the angle, colour. */
const BLASTS: Partial<Record<HeroId, [number, number, string]>> = {
  puffer: [125, 4, '#4fe0cc'], capybara: [120, 4, '#7fc4ff'], opossum: [170, 4, '#ff9ec4'], elephant: [150, 4, '#bff4ff'],
  frog: [78, 4, '#8ce05a'], duck: [95, 4, '#ffd447'], panda: [80, 4, '#ffffff'], rooster: [175, 4, '#ff8a3c'],
  bat: [165, 0.8, '#c79bff'], sloth: [170, 1.25, '#58a8ff'], gorilla: [135, 1.1, '#fff5dc'],
};
export const FLASH = 0.42;
/** The moment a gift goes off. `t` runs from 0 to 1. */
export function flash(g: Ctx, hero: HeroId, a: number, t: number, end: boolean): void {
  const out = 1 - (1 - t) ** 3;
  g.globalAlpha = Math.min(1, (1 - t) * 1.8);
  const blast = BLASTS[hero];
  if ((hero === 'opossum' || hero === 'elephant' || hero === 'frog' || hero === 'duck') && !end) { g.globalAlpha = 1; return; }
  if (blast) {
    const [r, half, color] = blast;
    const [from, to] = half > 3 ? [0, TAU] : [a - half, a + half];
    g.strokeStyle = color;
    g.lineWidth = 8 * (1 - t) + 2;
    for (let i = 0; i < (half > 3 ? 1 : 3); i++) { g.beginPath(); g.ellipse(0, -10, Math.max(1, r * out - i * 26), Math.max(1, (r * out - i * 26) * 0.88), 0, from, to); g.stroke(); }
    if (hero === 'puffer' || hero === 'duck') for (let i = 0; i < 16; i++) {
      const q = (i / 16) * TAU;
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(Math.cos(q) * r * out * 0.55, -10 + Math.sin(q) * r * out * 0.5); g.lineTo(Math.cos(q) * r * out, -10 + Math.sin(q) * r * out * 0.88); g.stroke();
    }
    if (hero === 'gorilla') { box(g, INK, Math.cos(a) * 46 - 19, Math.sin(a) * 40 - 17, 38, 30); box(g, '#fff', Math.cos(a) * 46 - 16, Math.sin(a) * 40 - 14, 32, 21); box(g, '#e8483f', Math.cos(a) * 46 + 4, Math.sin(a) * 40 - 9, 4, 9); box(g, '#e8483f', Math.cos(a) * 46 - 8, Math.sin(a) * 40 - 3, 14, 4); }
    if (hero === 'rooster') for (let i = -1; i < 2; i++) { box(g, '#fff', i * 34 - 3, -92 - out * 14 - (i ? 0 : 8), 7, 17); box(g, '#fff', i * 34 - 3, -70 - out * 14 - (i ? 0 : 8), 7, 6); }
  } else if (hero === 'croc') {
    const gap = 20 * (1 - Math.min(1, t * 3));
    g.translate(Math.cos(a) * 42, Math.sin(a) * 38 - 16);
    for (let i = -2; i < 3; i++) for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(i * 9 - 5, s * (gap + 13)); g.lineTo(i * 9 + 5, s * (gap + 13)); g.lineTo(i * 9, s * gap); g.fill(); }
  } else if (hero === 'crab') {
    g.strokeStyle = '#fff'; g.lineWidth = 6 * (1 - t) + 1;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 26, -36); g.lineTo(s * (30 + 50 * out), 8); g.moveTo(s * 26, 8); g.lineTo(s * (30 + 50 * out), -36); g.stroke(); }
  } else {
    g.strokeStyle = '#fff5dc'; g.lineWidth = 4;
    for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU; g.beginPath(); g.moveTo(Math.cos(q) * 34 * out, -18 + Math.sin(q) * 30 * out); g.lineTo(Math.cos(q) * 46 * out, -18 + Math.sin(q) * 40 * out); g.stroke(); }
  }
  g.globalAlpha = 1;
}

/** What goes on while a gift lasts, drawn at the feet of its hero. */
export function aura(g: Ctx, hero: HeroId, a: number, time: number): void {
  if (hero === 'turtle') {
    for (let i = 0; i < 14; i++) {
      const q = (i / 14) * TAU + time * 2.5;
      const h = 15 + 7 * Math.sin(time * 17 + i * 2);
      const [x, y] = [Math.cos(q) * 56, Math.sin(q) * 46 - 4];
      box(g, '#e8483f', x - 6, y - h, 12, h + 3);
      box(g, '#ffd447', x - 3, y - h * 0.5, 6, h * 0.5 + 2);
    }
  } else if (hero === 'elephant') {
    g.strokeStyle = '#dffaffcc'; g.lineWidth = 3.5;
    for (let i = 0; i < 12; i++) {
      const q = (i / 12) * TAU;
      const r = 185 * (1 - ((time * 2.4 + chance(i, 3)) % 1));
      const [x, y] = [Math.cos(a) * 45, Math.sin(a) * 40 - 14];
      g.beginPath(); g.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r * 0.85); g.lineTo(x + Math.cos(q) * (r + 24), y + Math.sin(q) * (r + 24) * 0.85); g.stroke();
    }
  } else if (hero === 'shark') {
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#fff' : '#7fd4ff'; const r = 6 + chance(i, Math.floor(time * 20)) * 9; g.beginPath(); g.arc(-Math.cos(a) * i * 11 + (chance(i, 2) - 0.5) * 24, -Math.sin(a) * i * 11 + (chance(i, 5) - 0.5) * 16, r * (1 - i / 12), 0, TAU); g.fill(); }
  }
}

export function puddle(g: Ctx, q: { x: number; y: number; t: number; net?: boolean }): void {
  g.globalAlpha = Math.min(1, q.t) * (q.net ? 0.95 : 0.7);
  if (q.net) {
    net(g, q.x, q.y, 66, 56, 3, 6);
  } else {
    g.fillStyle = '#74d9e8'; g.beginPath(); g.ellipse(q.x, q.y, 23, 15, 0, 0, TAU); g.fill();
    g.fillStyle = '#d8fbff'; g.fillRect(q.x - 9, q.y - 6, 7, 3);
  }
  g.globalAlpha = 1;
}

/** The dam is a scroll bar, whichever way it lies. */
export function dam(g: Ctx, w: FireWall): void {
  const h = 24 * Math.min(1, w.t * 3);
  const n = 11;
  for (let i = -n; i <= n; i++) {
    const [x, y] = [w.x - w.dy * (i / n) * w.half, w.y + w.dx * (i / n) * w.half];
    const tip = Math.abs(i) > n - 2;
    box(g, INK, x - 9, y - h - 7, 18, h + 12);
    box(g, tip ? '#7d8799' : Math.abs(i) < 5 ? '#aab4c6' : '#e3e8f0', x - 7, y - h - 5, 14, 9);
    box(g, tip ? '#5d6677' : Math.abs(i) < 5 ? '#7d8799' : '#b7c0cf', x - 7, y - h + 4, 14, h - 1);
  }
}

/** A phishing mail on its hook. The other helpers are small copies of heroes. */
export function mail(g: Ctx, q: Pal, time: number): void {
  const y = -16 + Math.sin(time * 6) * 4;
  g.strokeStyle = '#dfe5ee'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y - 12); g.lineTo(0, y - 58); g.stroke();
  box(g, INK, -19, y - 13, 38, 27); box(g, '#fffdf5', -17, y - 11, 34, 23);
  g.strokeStyle = '#c9a985'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-16, y - 10); g.lineTo(0, y + 3); g.lineTo(16, y - 10); g.stroke();
  g.fillStyle = '#ff3d4d'; g.beginPath(); g.arc(16, y - 12, 7, 0, TAU); g.fill();
  if (q.t < 1 && Math.floor(q.t * 12) % 2) box(g, '#ffffffaa', -19, y - 13, 38, 27);
}

/** Dazed: stars going round. Marked: a red lens. */
export function signs(g: Ctx, x: number, y: number, daze: number, mark: number, time: number): void {
  if (daze > 0.05) for (let i = 0; i < 3; i++) { const a = time * 6 + (i * TAU) / 3; const [u, v] = [x + Math.cos(a) * 15, y + Math.sin(a) * 5]; box(g, INK, u - 4, v - 4, 8, 8); box(g, '#bfefff', u - 2.5, v - 2.5, 5, 5); }
  if (mark) { g.strokeStyle = '#ff3d4d'; g.lineWidth = 3; g.beginPath(); g.arc(x, y + 26, 21, 0, TAU); g.moveTo(x - 27, y + 26); g.lineTo(x - 15, y + 26); g.moveTo(x + 15, y + 26); g.lineTo(x + 27, y + 26); g.stroke(); }
}
