// The stones and what lies on the board, drawn dot by dot: no picture files. One cell is 30 dots.
import { ALL, COL, COLOURS, FILE, LOCK, POP, ROW, kind, special } from './data';

type P = [number, number][];
type Ctx = CanvasRenderingContext2D;
export const INK = '#0b0f1a', CELL = 30;
const ring = (n: number, far: (i: number) => number): P => Array.from({ length: n }, (_, i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [Math.cos(t) * far(i), Math.sin(t) * far(i)]; });
/** Five shades from dark to light, and an outline of which every edge can be seen from the middle: lit by where the edge looks, it has facets. */
export const STONES: { c: string[]; p: P }[] = [
  { c: ['#8e1438', '#c81f4b', '#f03c63', '#ff7a93', '#ffc4cf'], p: [[0, -6.5], [4, -11], [9, -11], [12.5, -7], [12.5, -1.5], [0, 12.5], [-12.5, -1.5], [-12.5, -7], [-9, -11], [-4, -11]] },
  { c: ['#a35a00', '#dd8a00', '#ffb80f', '#ffd95a', '#fff3b8'], p: ring(10, (i) => (i % 2 ? 7.6 : 13.4)) },
  { c: ['#0b5a3a', '#0f8a55', '#22b873', '#6fe0a5', '#c9f8de'], p: [[0, -12.5], [5, -9.5], [11.5, -8.5], [11, 2], [7, 8.5], [0, 12.5], [-7, 8.5], [-11, 2], [-11.5, -8.5], [-5, -9.5]] },
  { c: ['#123f94', '#1f62cf', '#3f8cf5', '#86bbff', '#d2e6ff'], p: [[-9, -11], [9, -11], [12.5, -7.5], [12.5, 3.5], [9, 7], [-1, 7], [-8, 12.5], [-7.5, 7], [-9, 7], [-12.5, 3.5], [-12.5, -7.5]] },
  { c: ['#4a1f8f', '#6d35c2', '#9a5cf0', '#c29bff', '#eadcff'], p: [[-7, -11.5], [7, -11.5], [12.8, -4], [0, 12.8], [-12.8, -4]] },
  { c: ['#67738f', '#96a3bd', '#c5cfe0', '#e6ecf5', '#ffffff'], p: [[-9, -12.5], [11.5, 3], [3.5, 4.2], [7.5, 11.2], [3, 13], [-1.2, 6], [-9, 11]] },
];
const inside = (p: P, x: number, y: number): boolean => p.reduce((on, [a, b], i) => { const [c, d] = p[(i + p.length - 1) % p.length]; return b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a ? !on : on; }, false);
export function sheet(w: number, h: number): [HTMLCanvasElement, Ctx] { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')!]; }
function stone(k: number, size = 27): HTMLCanvasElement {
  const z = size / 27, { c: col } = STONES[k], p = STONES[k].p.map(([x, y]) => [x * z, y * z]) as P, [c, g] = sheet(size, size), m = (size - 1) / 2, cy = k === 5 ? z : 0, cx = k === 5 ? -2.5 * z : 0;
  const table = p.map(([x, y]) => [cx + (x - cx) * 0.56, cy + (y - cy) * 0.56]) as P;
  const at = (x: number, y: number): string | undefined => {
    if (!inside(p, x, y)) return;
    if (inside(table, x, y)) return x + y < -5 ? col[4] : x + y < 2 ? col[3] : col[2];
    for (let i = 0; i < p.length; i++) {
      const [a, b] = p[i], [u, v] = p[(i + 1) % p.length];
      if (!inside([[cx, cy], [cx + (a - cx) * 3, cy + (b - cy) * 3], [cx + (u - cx) * 3, cy + (v - cy) * 3]], x, y)) continue;
      const nx = v - b, ny = a - u, lit = (-nx * 0.55 - ny * 0.83) / Math.hypot(nx, ny);
      return col[lit > 0.6 ? 4 : lit > 0.15 ? 3 : lit > -0.35 ? 2 : lit > -0.75 ? 1 : 0];
    }
    return col[2];
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const X = x - m, Y = y - m, q = at(X, Y) ?? (at(X - 1, Y) || at(X + 1, Y) || at(X, Y - 1) || at(X, Y + 1) ? INK : ''); if (q) { g.fillStyle = q; g.fillRect(x, y, 1, 1); } }
  return c;
}
/** One cell with what is in it, as large as it was thought up. */
function tile(v: number): HTMLCanvasElement {
  const [c, g] = sheet(CELL, CELL), k = kind(v), s = special(v), r = (x: number, y: number, w: number, h: number, q: string): void => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  if (k === FILE) {
    r(5, 2, 20, 26, INK); r(6, 3, 18, 24, '#fff6e0'); g.clearRect(20, 2, 5, 5); r(19, 2, 1, 6, INK); r(20, 7, 5, 1, INK); for (let i = 0; i < 5; i++) { r(20 + i, 3 + i, 1, 1, INK); if (i) r(20, 3 + i, i, 1, '#e2cfa4'); }
    r(14, 10, 3, 8, '#e0811c'); for (let i = 0; i < 5; i++) r(11 + i, 16 + i, 9 - 2 * i, 1, '#e0811c'); r(9, 23, 12, 2, '#e0811c');
  } else if (k === ALL) {
    r(3, 3, 24, 24, INK); r(5, 5, 20, 20, '#fffdf4');
    for (let i = 0; i < COLOURS; i++) r(8 + (i % 3) * 5, 8 + ((i / 3) | 0) * 8, 4, 6, STONES[i].c[i === 5 ? 1 : 2]);
    for (let i = 0; i < 24; i += 4) for (const [x, y] of [[3 + i, 3], [3 + i, 25], [3, 3 + i], [25, 3 + i]]) r(x, y, 2, 2, '#fff');
    for (const [x, y] of [[1, 1], [25, 1], [1, 25], [25, 25]]) { r(x, y, 4, 4, INK); r(x + 1, y + 1, 2, 2, '#ffd22e'); }
  } else if (s === POP) {
    r(0, 0, 30, 30, INK); r(1, 1, 28, 28, '#fff'); r(2, 7, 26, 21, '#24304a'); r(2, 2, 26, 5, '#3f7be0'); r(22, 2, 5, 5, '#f03c63');
    for (const [x, y] of [[23, 3], [25, 3], [24, 4], [23, 5], [25, 5]]) r(x, y, 1, 1, '#fff');
    g.drawImage(stone(k, 19), 6, 8);
  } else {
    g.drawImage(stone(k), 1, 2);
    if (s === ROW || s === COL) {
      g.save(); g.translate(15, 15); if (s === COL) g.rotate(Math.PI / 2); g.translate(-15, -15);
      r(3, 12, 24, 7, INK); r(4, 13, 22, 5, '#fff');
      for (const d of [0, 1]) for (let i = 0; i < 6; i++) { const x = d ? 29 - i : i; r(x, 15 - i, 1, 1 + 2 * i, INK); if (i) r(x, 16 - i, 1, 2 * i - 1, '#fff'); }
      for (let i = 0; i < 3; i++) r(9 + i * 5, 14, 2, 3, '#ff8a1f');
      g.restore();
    }
  }
  if (v & LOCK) {
    for (let i = 0; i < 30; i++) for (const y of [i, 29 - i]) r(i - 1, y - 1, 3, 3, INK);
    for (let i = 0; i < 30; i++) for (const y of [i, 29 - i]) r(i, y, 1, 1, i % 4 < 2 ? '#dfe6f2' : '#8591ab');
    r(8, 12, 14, 12, INK); r(9, 13, 12, 10, '#ffb80f'); r(9, 21, 12, 2, '#dd8a00'); r(11, 6, 8, 7, INK); r(12, 7, 6, 6, '#dfe6f2'); r(13, 9, 4, 4, INK); r(14, 16, 2, 4, INK);
  }
  return c;
}
/** Without its colours, and darker. Done by hand: a canvas in Safari knows no `filter`. */
function grey(c: HTMLCanvasElement): HTMLCanvasElement {
  const g = c.getContext('2d')!, d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) { const v = (d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11) * 0.62; d.data[i] = v * 0.94; d.data[i + 1] = v; d.data[i + 2] = v * 1.12; }
  g.putImageData(d, 0, 0);
  return c;
}
function dust(thick: boolean): HTMLCanvasElement {
  const [c, g] = sheet(CELL, CELL);
  let q = 71;
  const rnd = (): number => (q = (q * 16807) % 2147483647) / 2147483647;
  g.fillStyle = thick ? '#6f6857' : '#8d8573'; g.fillRect(0, 0, CELL, CELL);
  for (let n = 0; n < (thick ? 90 : 46); n++) { g.fillStyle = n % 3 ? (thick ? '#8d8573' : '#aaa18b') : thick ? '#4f493c' : '#6d6657'; g.fillRect((rnd() * 29) | 0, (rnd() * 30) | 0, n % 3 === 1 ? 2 : 1, 1); }
  return c;
}
function wall(): HTMLCanvasElement {
  const [c, g] = sheet(CELL, CELL), r = (x: number, y: number, w: number, h: number, q: string): void => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  r(0, 0, 30, 30, INK); r(1, 1, 28, 28, '#5d6c88'); r(1, 1, 28, 2, '#8fa0bd'); r(1, 26, 28, 3, '#3d4b63');
  for (const y of [5, 12, 19]) { r(4, y, 22, 5, '#27324a'); for (let i = 0; i < 4; i++) r(6 + i * 3, y + 2, 2, 1, '#4b5b7a'); r(22, y + 2, 2, 1, y === 12 ? '#ffb80f' : '#6fe0a5'); }
  return c;
}
const plain = new Map<string, HTMLCanvasElement>(), sized = new Map<string, HTMLCanvasElement>();
/** What a cell can show: a number as in the rules, or what lies under it. With `off` it is grey. */
export type What = number | 'dust' | 'thick' | 'wall';
/** As large as it is wanted, in pixels of the canvas. Doubled first, so that the dots stay sharp, then brought to the size. */
export function pic(what: What, size: number, off = false): HTMLCanvasElement {
  const s = Math.max(4, Math.round(size)), id = `${what}${off ? 'x' : ''}`, key = `${id} ${s}`;
  let c = sized.get(key);
  if (c) return c;
  let p = plain.get(id);
  if (!p) { p = what === 'dust' || what === 'thick' ? dust(what === 'thick') : what === 'wall' ? wall() : tile(what); if (off) grey(p); plain.set(id, p); }
  const k = Math.max(1, Math.ceil(s / CELL)), [big, b] = sheet(CELL * k, CELL * k), [out, g] = sheet(s, s);
  b.imageSmoothingEnabled = false; b.drawImage(p, 0, 0, big.width, big.height);
  g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, s, s);
  // Each turn of a phone and each size of a window makes some more.
  if (sized.size > 900) sized.clear();
  sized.set(key, (c = out));
  return c;
}
/** What is behind everything: a room full of servers, dark and calm. Each zone has its own. */
export const ROOMS = [
  { base: '#3d4b63', brick: ['#46556f', '#42506a', '#3f4c65'], top: '#566684', low: '#344058', rack: '#27324a', off: '#4b5b7a', on: '#6fe0a5' },
  { base: '#3b5a5a', brick: ['#456768', '#416163', '#3d5c5d'], top: '#557a7a', low: '#2f4a4b', rack: '#223838', off: '#466a69', on: '#ffd95a' },
];
export function room(g: Ctx, w: number, h: number, dot: number, zone: number): void {
  const t = ROOMS[zone] ?? ROOMS[0], r = (x: number, y: number, a: number, b: number, q: string): void => { g.fillStyle = q; g.fillRect(x * dot, y * dot, a * dot, b * dot); };
  let s = 9;
  const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = t.base; g.fillRect(0, 0, w, h);
  for (let y = 0; y * dot < h; y += 15) for (let x = ((y / 15) % 2) * -14; x * dot < w; x += 28) {
    const c = rnd();
    r(x, y, 27, 14, t.brick[c < 0.3 ? 0 : c < 0.6 ? 1 : 2]); r(x, y, 27, 1, t.top); r(x, y + 13, 27, 1, t.low);
    if (c > 0.86) { r(x + 4, y + 4, 19, 6, t.rack); for (let i = 0; i < 5; i++) r(x + 6 + i * 3, y + 6, 2, 2, rnd() < 0.5 ? t.on : t.off); }
  }
}
