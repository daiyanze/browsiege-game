// The page at night, behind the way: a sky, a town of windows, glowing cards and a wet floor that mirrors them.
// Glow and blur are slow, and Safari cannot blur a canvas, so everything is drawn once and kept as pictures.
import { FONT } from '../../../shared/engine';
import { BACK, DEPTH, STRETCHES, WIDE, GAP, left } from './data';
import type { View } from './view';
import { T } from './words';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Two lights for each stretch. */
export const LIGHTS: readonly (readonly [string, string])[] = [['#38c8ff', '#5b7bff'], ['#ff5fa2', '#ff9d5c'], ['#a77bff', '#4fd8ff'], ['#3be8b0', '#8fd84a'], ['#ff4d63', '#ff9a3d']];
const WARM = '#ffd98a';
/** Where the way meets the page. */
const TOP = BACK - 62;
/** Room for the glow around a card. */
const M = 30;
const CARD = 368;
const HIGH = [318, 238, 278, 210];
const HOUSE = 190;
const HOUSES = 9;
const TOWN = 560;
const rnd = (n: number): number => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
export const see = (hex: string, a: number): string => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
/** Which stretch a place belongs to, with how far it is through it. */
const place = (x: number): [number, number] => { const p = Math.max(0, Math.min(STRETCHES.length - 0.001, (x - left(0) + GAP / 2) / (WIDE + GAP))); return [Math.floor(p), p % 1]; };

/** The largest font up to `size` in which something is no wider than `most`. */
export function fit(g: G, word: string, size: number, most: number): void {
  g.font = `900 ${size}px ${FONT}`;
  const w = g.measureText(word).width;
  if (w > most) g.font = `900 ${Math.floor((size * most) / w)}px ${FONT}`;
}
function canvas(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}

const glows = new Map<string, HTMLCanvasElement>();
/** Light that lies on whatever is there. `flat` below 1 lays it on the ground. */
export function glow(g: G, x: number, y: number, r: number, color: string, a = 1, flat = 1): void {
  let c = glows.get(color);
  if (!c) {
    let q: G;
    [c, q] = canvas(128, 128);
    const f = q.createRadialGradient(64, 64, 0, 64, 64, 64);
    f.addColorStop(0, see(color, 1)); f.addColorStop(0.4, see(color, 0.35)); f.addColorStop(1, see(color, 0));
    q.fillStyle = f; q.fillRect(0, 0, 128, 128);
    glows.set(color, c);
  }
  const [had, how] = [g.globalAlpha, g.globalCompositeOperation];
  g.globalAlpha = had * a;
  g.globalCompositeOperation = 'lighter';
  g.drawImage(c, x - r, y - r * flat, r * 2, r * 2 * flat);
  g.globalAlpha = had;
  g.globalCompositeOperation = how;
}

export class Night {
  private kept = new Map<string, HTMLCanvasElement>();
  private scale = 1;
  /** For a machine that cannot keep up: without the town and what the floor mirrors. */
  plain = false;

  /** Call when the canvas has another size: `scale` is its pixels for each unit. */
  fit(scale: number): void {
    this.scale = Math.min(2, scale);
    this.kept.clear();
  }
  private keep(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
    let c = this.kept.get(key);
    if (!c) this.kept.set(key, (c = make()));
    return c;
  }
  /** Draws one picture of the next stretch ahead of time, so that walking on never has to wait. Call once a frame. */
  ahead(at: number): void {
    if (at >= STRETCHES.length) return;
    for (let k = 0; k < 4; k++) if (!this.kept.has(`mirror${at}${k}`)) { this.mirror(at, k); return; }
    if (!this.kept.has(`town${at}`)) this.town(at);
    // Two stretches at a time are enough to keep.
    for (const key of this.kept.keys()) if (/\d/.test(key) && Number(/\d/.exec(key)![0]) < at - 2) this.kept.delete(key);
  }

  private sky(at: number): HTMLCanvasElement {
    return this.keep(`sky${at}`, () => {
      const [c, g] = canvas(160, 90);
      const [one, two] = LIGHTS[at];
      const f = g.createLinearGradient(0, 0, 0, 90);
      f.addColorStop(0, '#080a22'); f.addColorStop(0.6, '#141445'); f.addColorStop(1, '#33246b');
      g.fillStyle = f; g.fillRect(0, 0, 160, 90);
      glow(g, 99, 84, 76, one, 0.36, 0.7); glow(g, 28, 90, 62, two, 0.3, 0.7);
      return c;
    });
  }
  private town(at: number): HTMLCanvasElement {
    return this.keep(`town${at}`, () => {
      // It is far away, so half as sharp is enough.
      const k = this.scale * 0.6;
      const [c, g] = canvas(HOUSE * HOUSES * k, TOWN * k);
      g.scale(k, k);
      const hue = LIGHTS[at];
      for (let n = -1; n <= HOUSES; n++) {
        const i = (n + HOUSES) % HOUSES;
        const h = 190 + rnd(i) * 330;
        const w = 130 + rnd(i + 9) * 90;
        const [x, y] = [n * HOUSE, TOWN - h];
        g.fillStyle = '#12133d'; g.beginPath(); g.roundRect(x, y, w, h + 20, 10); g.fill();
        g.strokeStyle = see(hue[i & 1], 0.3); g.lineWidth = 2; g.stroke();
        g.fillStyle = see(hue[i & 1], 0.42); g.fillRect(x + 2, y + 2, w - 4, 14);
        const cell = (w - 28) / 4;
        for (let r = 0; r < h / 24 - 2; r++) for (let q = 0; q < 4; q++) if (rnd(i * 31 + r * 7 + q) > 0.55) { g.fillStyle = see(rnd(i + r + q) > 0.8 ? WARM : hue[(i + 1) & 1], 0.13 + rnd(r * q + i) * 0.22); g.fillRect(x + 14 + q * cell, y + 30 + r * 24, cell - 8, 9); }
      }
      return c;
    });
  }
  private card(at: number, kind: number): HTMLCanvasElement {
    return this.keep(`card${at}${kind}`, () => {
      const k = this.scale;
      const h = HIGH[kind];
      const [c, g] = canvas((CARD + M * 2) * k, (h + M) * k);
      g.scale(k, k);
      g.translate(M, M);
      const [one, two] = LIGHTS[at];
      const box = (x: number, y: number, w: number, tall: number, r: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, tall, r); g.fill(); };
      const lit = (color: string, r: number, draw: () => void) => { g.shadowColor = color; g.shadowBlur = r * k; draw(); g.shadowBlur = 0; };
      // Blurring is slow, so light around a box is a few wide lines on top of each other.
      const halo = (x: number, y: number, w: number, tall: number, r: number, color: string, far: number) => { g.strokeStyle = see(color, 0.085); g.beginPath(); g.roundRect(x, y, w, tall, r); for (let i = 1; i <= 8; i++) { g.lineWidth = (far * 2 * i) / 8; g.stroke(); } };
      const across = (x0: number, y0: number, x1: number, y1: number, a: string, b: string) => { const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, a); f.addColorStop(1, b); return f; };
      halo(0, 0, CARD, h + 30, 14, one, 24);
      box(0, 0, CARD, h + 30, 14, one);
      box(3, 3, CARD - 6, h + 30, 12, across(0, 0, 0, h, '#20225c', '#14153f'));
      g.textBaseline = 'middle';
      if (kind === 0) {
        g.textAlign = 'left';
        fit(g, T.signs[at], 48, 316);
        g.fillStyle = one;
        lit(one, 30, () => { g.fillText(T.signs[at], 26, 50); g.fillText(T.signs[at], 26, 50); });
        g.fillStyle = 'rgba(255,255,255,.86)'; g.fillText(T.signs[at], 26, 50);
        for (let i = 0; i < 2; i++) box(26, 92 + i * 22, 300 - i * 70, 9, 4, '#4a4f92');
        [one, two, WARM].forEach((q, i) => { box(26 + i * 108, 144, 98, 120, 9, see(q, 0.5)); box(34 + i * 108, 152, 82, 60, 6, see(q, 0.5)); });
      } else if (kind === 1) {
        box(22, 22, 324, 104, 9, across(22, 0, 346, 0, see(one, 0.8), see(two, 0.8)));
        box(22, 146, 250, 9, 4, '#4a4f92');
        halo(22, 172, 196, 44, 22, two, 18);
        box(22, 172, 196, 44, 22, two);
        g.fillStyle = '#10113a'; g.textAlign = 'center'; fit(g, T.buttons[at], 20, 172); g.fillText(T.buttons[at], 120, 195);
      } else if (kind === 2) {
        g.save(); g.beginPath(); g.roundRect(22, 22, 324, 168, 9); g.clip();
        g.fillStyle = across(0, 22, 0, 190, '#1b1c5c', two); g.fillRect(22, 22, 324, 168);
        g.fillStyle = '#fff3c4'; halo(253, 47, 54, 54, 27, '#fff3c4', 18); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(280, 74, 27, 0, TAU); g.fill();
        const hill = (color: string, a: number, y: number, b: number, d: number) => { g.fillStyle = color; g.beginPath(); g.moveTo(a, 190); g.lineTo(b, y); g.lineTo(d, 190); g.fill(); };
        hill('#17184f', 22, 84, 130, 230); hill('#23246b', 150, 112, 270, 390);
        g.restore();
        for (let i = 0; i < 2; i++) box(22, 210 + i * 24, 310 - i * 90, 9, 4, '#4a4f92');
      } else [one, two, WARM].forEach((q, i) => { g.fillStyle = q; g.beginPath(); g.arc(48, 44 + i * 58, 19, 0, TAU); g.fill(); box(80, 32 + i * 58, 240 - i * 30, 9, 4, '#5a60a8'); box(80, 50 + i * 58, 180 + i * 20, 8, 4, '#3b3f7c'); });
      return c;
    });
  }
  /** A card upside down and out of focus: made tiny in two steps, and drawn large again. */
  private mirror(at: number, kind: number): HTMLCanvasElement {
    return this.keep(`mirror${at}${kind}`, () => {
      const from = this.card(at, kind);
      const [w, h] = [CARD + M * 2, HIGH[kind] + M];
      const [half, q] = canvas(w / 4, h / 4);
      q.drawImage(from, 0, 0, half.width, half.height);
      const [c, g] = canvas(w / 8, h / 8);
      g.translate(0, c.height); g.scale(1, -1);
      for (const [x, y] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) { g.globalAlpha = x || y ? 0.25 : 0.6; g.drawImage(half, x, y, c.width, c.height); }
      return c;
    });
  }

  /** All of it. Sets where the canvas looks, and leaves it looking at the way. */
  draw(g: G, cam: View): void {
    const { x: cx, y: cy, w: cw, h: ch } = cam;
    const [at, through] = place(cx + cw / 2);
    // At the end of a stretch the next one's light comes up.
    const next = at < STRETCHES.length - 1 ? Math.max(0, (through - 0.86) / 0.14) : 0;
    const both = (draw: (n: number) => void) => { draw(at); if (next > 0) { g.globalAlpha = next; draw(at + 1); g.globalAlpha = 1; } };
    cam.look(g, 0);
    both((n) => g.drawImage(this.sky(n), -60, cy - 60, cw + 120, TOP - cy + 90));
    cam.look(g, 0.5);
    const x0 = cx * 0.5;
    const wide = HOUSE * HOUSES;
    if (!this.plain) both((n) => { for (let i = Math.floor((x0 - 60) / wide); i * wide < x0 + cw + 60; i++) g.drawImage(this.town(n), i * wide, TOP - TOWN, wide, TOWN); });
    cam.look(g);
    const cards: [number, number, number][] = [];
    for (let i = Math.floor((cx - 440) / 400); i * 400 < cx + cw + 60; i++) { const n = place(i * 400 + 16)[0]; cards.push([i * 400 + 16, n, (((i * 7 + n) % 4) + 4) % 4]); }
    for (const [x, n, kind] of cards) g.drawImage(this.card(n, kind), x - M, TOP - HIGH[kind] - M, CARD + M * 2, HIGH[kind] + M);

    // The floor.
    const bottom = cy + ch + 60;
    g.fillStyle = '#0b0c2b'; g.fillRect(cx - 60, TOP, cw + 120, bottom - TOP);
    g.globalAlpha = 0.55;
    if (!this.plain) for (const [x, n, kind] of cards) g.drawImage(this.mirror(n, kind), x - M, TOP + 6, CARD + M * 2, (HIGH[kind] + M) * 1.15);
    g.globalAlpha = 1;
    const f = g.createLinearGradient(0, TOP, 0, BACK + DEPTH + 40);
    f.addColorStop(0, 'rgba(24,22,74,.3)'); f.addColorStop(1, 'rgba(12,12,48,.92)');
    g.fillStyle = f; g.fillRect(cx - 60, TOP, cw + 120, bottom - TOP);
    const mid = cx + cw / 2;
    both((n) => {
      const [one] = LIGHTS[n];
      g.strokeStyle = see(one, 0.2); g.lineWidth = 2.5;
      g.beginPath();
      for (const y of [BACK + 20, BACK + 110, BACK + 230]) { g.moveTo(cx - 60, y); g.lineTo(cx + cw + 60, y); }
      // Lines that run towards the viewer lean away from the middle of the picture.
      for (let x = Math.floor((mid - 1700) / 170) * 170; x < mid + 1700; x += 170) { g.moveTo(x, TOP + 6); g.lineTo(mid + (x - mid) * 1.42, BACK + DEPTH + 60); }
      g.stroke();
      g.fillStyle = see(one, 0.22); g.fillRect(cx - 60, TOP - 9, cw + 120, 24);
      g.fillStyle = one; g.fillRect(cx - 60, TOP, cw + 120, 6);
      g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(cx - 60, TOP + 2, cw + 120, 2);
    });
  }
}
