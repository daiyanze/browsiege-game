// The stones and what lies on the board: solid blocks without any gloss, as they stand around in Exit 404. Each has a flat top, a dark
// front below it and a hard shadow. No picture files. One cell is 30 wide, and everything is drawn in the size it is wanted in.
import { ALL, COL, COLOURS, FILE, LOCK, POP, ROW, kind, special } from './data';

type P = [number, number][];
type Ctx = CanvasRenderingContext2D;
export const INK = '#1a0b24', CELL = 30;
const PAPER = '#fff6e2', SUN = '#ffd447';
const ring = (n: number, far: (i: number) => number): P => Array.from({ length: n }, (_, i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [Math.cos(t) * far(i), Math.sin(t) * far(i)]; });
/** Front, top and the light along the upper rim, and an outline around the middle of the top. */
export const STONES: { c: [string, string, string]; p: P }[] = [
  { c: ['#9c2430', '#ee4a42', '#ff8d78'], p: [[0, -5.5], [3.5, -9.5], [8, -9.5], [11, -6], [11, -1.5], [0, 9.5], [-11, -1.5], [-11, -6], [-8, -9.5], [-3.5, -9.5]] },
  { c: ['#b06f14', '#ffcb2e', '#ffe88c'], p: ring(10, (i) => (i % 2 ? 6 : 11.6)) },
  { c: ['#1d6a4a', '#35ab77', '#7ed6a4'], p: [[0, -10.5], [10, -7.5], [9.5, 1.5], [6, 6.5], [0, 10], [-6, 6.5], [-9.5, 1.5], [-10, -7.5]] },
  { c: ['#1b4a92', '#2f84ea', '#7db8ff'], p: [[-10.5, -9], [10.5, -9], [10.5, 5], [-1, 5], [-6.5, 9.8], [-6.5, 5], [-10.5, 5]] },
  { c: ['#5c3598', '#a877ee', '#d3b4ff'], p: [[-6.5, -9], [6.5, -9], [11, -2.8], [0, 10], [-11, -2.8]] },
  { c: ['#a8957c', '#fffaf0', '#ffffff'], p: [[-7.5, -11], [9.5, 2.5], [2.6, 3.6], [5.6, 9.2], [1.6, 10.8], [-1.2, 5], [-7.5, 9.5]] },
];
export function sheet(w: number, h: number): [HTMLCanvasElement, Ctx] { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')!]; }
const shape = (p: P) => (g: Ctx): void => { p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const plate = (w: number, h: number, r: number) => (g: Ctx): void => g.roundRect(-w / 2, -h / 2, w, h, r);
/** A block around the middle of where it is drawn: `tall` is how far down its front goes, `soft` how round its corners are. */
function block(g: Ctx, way: (g: Ctx) => void, [front, top, rim]: readonly string[], tall = 4, soft = 2.4): void {
  const fill = (x: number, y: number, c: string, s = soft): void => { g.save(); g.translate(x, y); g.fillStyle = g.strokeStyle = c; g.lineWidth = s; g.lineJoin = 'round'; g.beginPath(); way(g); g.fill(); if (s) g.stroke(); g.restore(); };
  // The shadow is one piece, or it would be darker where its parts meet.
  const t = g.getTransform(), [c, q] = sheet(g.canvas.width, g.canvas.height), at = (x: number, y: number): void => { q.save(); q.translate(x, y); q.fillStyle = q.strokeStyle = INK; q.lineWidth = soft; q.lineJoin = 'round'; q.beginPath(); way(q); q.fill(); if (soft) q.stroke(); q.restore(); };
  q.setTransform(t); at(1.9, tall + 0.6); at(1.2, tall * 0.5);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.34; g.drawImage(c, 0, 0); g.restore();
  for (let y = tall; y > 0; y -= 0.5) fill(0, y, front);
  fill(0, 0, rim);
  // The top once more, a little lower and cut to its own outline: what stays above is the light on the rim.
  g.save(); g.beginPath(); way(g); g.clip(); fill(0, 1.5, top, soft); g.restore();
}
/** What is printed on a top. */
function print(g: Ctx, k: number): void {
  const r = (x: number, y: number, w: number, h: number): void => g.fillRect(x, y, w, h);
  g.fillStyle = k === 5 ? '#d9c9ae' : k === 1 ? '#f0ab1f' : '#ffffff';
  g.globalAlpha = k === 1 || k === 5 ? 1 : 0.88;
  if (k === 0) { g.globalAlpha = 0.6; r(-7.4, -5.6, 3.6, 2); r(-7.4, -5.6, 2, 4.4); }
  else if (k === 1) { g.beginPath(); shape(ring(10, (i) => (i % 2 ? 2.9 : 5.6)))(g); g.fill(); }
  else if (k === 2) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-4.4, -0.8); g.lineTo(-1.2, 2.6); g.lineTo(4.8, -4); g.stroke(); }
  else if (k === 3) { for (const x of [-6, -1.4, 3.2]) r(x, -3.2, 2.8, 2.8); }
  else if (k === 4) { g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.lineWidth = 1.3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-10, -2.8); g.lineTo(10, -2.8); g.moveTo(-3.6, -2.8); g.lineTo(0, 8); g.lineTo(3.6, -2.8); g.stroke(); }
  g.globalAlpha = 1;
}
function stone(g: Ctx, k: number, z = 1, tall = 4): void { g.save(); g.scale(z, z); block(g, shape(STONES[k].p), STONES[k].c, tall / z); print(g, k); g.restore(); }
/** One cell with what is in it. */
function tile(v: number, size: number): HTMLCanvasElement {
  const [c, g] = sheet(size, size), k = kind(v), s = special(v), r = (x: number, y: number, w: number, h: number, q: string): void => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  g.scale(size / CELL, size / CELL); g.translate(15, 13);
  if (k === FILE) {
    block(g, shape([[-8, -10.5], [3.5, -10.5], [8.5, -5.5], [8.5, 9.5], [-8, 9.5]]), ['#b98d5c', PAPER, '#ffffff'], 4, 1.6);
    g.fillStyle = '#d9bd98'; g.beginPath(); g.moveTo(3.5, -10.8); g.lineTo(8.8, -5.5); g.lineTo(3.5, -5.5); g.fill();
    r(-5.2, -6.6, 6, 1.8, '#d9bd98');
    g.fillStyle = '#ef9f2f'; g.beginPath(); for (const [x, y] of [[-1.7, -2.6], [1.9, -2.6], [1.9, 1.6], [5.4, 1.6], [0.1, 6.9], [-5.2, 1.6], [-1.7, 1.6]]) g.lineTo(x, y); g.fill();
  } else if (k === ALL) {
    // All six of them on one plate, under the yellow frame of what is selected.
    block(g, plate(23, 21, 3), ['#2b1a30', '#4c3049', '#7d5579']);
    for (let i = 0; i < COLOURS; i++) { g.fillStyle = STONES[i].c[1]; g.beginPath(); g.roundRect(-8.3 + (i % 3) * 5.9, -6.6 + ((i / 3) | 0) * 7.1, 4.8, 6, 1.2); g.fill(); }
    g.strokeStyle = SUN; g.lineWidth = 2; g.setLineDash([4, 2.4]); g.strokeRect(-11, -10, 22, 20); g.setLineDash([]);
  } else if (s === POP) {
    block(g, plate(25, 22, 2), ['#8ba0b8', '#e9eef7', '#ffffff'], 4, 1);
    r(-13, -11.5, 26, 6, '#2f7de1'); r(8.2, -10.2, 3.4, 3.4, '#ff5a5a'); r(-11.2, -9.4, 9, 1.8, '#9cc6ff');
    g.save(); g.translate(0, 2); stone(g, k, 0.66, 2); g.restore();
  } else {
    stone(g, k);
    if (s === ROW || s === COL) {
      // A scroll bar across it, with an arrow at each end.
      g.save(); if (s === COL) g.rotate(Math.PI / 2);
      g.fillStyle = '#1a0b2455'; g.fillRect(-11, -1.6, 22, 5.6);
      g.fillStyle = '#fff6e2'; g.fillRect(-10, -2.5, 20, 5);
      for (const d of [-1, 1]) { g.fillStyle = INK; g.beginPath(); g.moveTo(d * 14.6, 0); g.lineTo(d * 8, -6.4); g.lineTo(d * 8, 6.4); g.fill(); g.fillStyle = SUN; g.beginPath(); g.moveTo(d * 12.9, 0); g.lineTo(d * 9, -4); g.lineTo(d * 9, 4); g.fill(); }
      r(-4, -1.1, 8, 2.2, '#e8483f');
      g.restore();
    }
  }
  if (v & LOCK) {
    // Boarded up, as the doors are.
    for (const a of [-0.62, 0.62]) { g.save(); g.translate(0, 1.5); g.rotate(a); r(-16.5, -1, 33, 4.6, '#1a0b2466'); r(-16.5, -2.2, 33, 4.4, '#94582f'); r(-16.5, -2.2, 33, 2.9, '#d8995e'); r(-10, -1.2, 4, 0.9, '#b97a45'); g.restore(); }
    g.strokeStyle = '#dfe5ee'; g.lineWidth = 1.9; g.beginPath(); g.arc(0, -0.8, 2.7, Math.PI, 0); g.lineTo(2.7, 1); g.moveTo(-2.7, -0.8); g.lineTo(-2.7, 1); g.stroke();
    g.save(); g.translate(0, 3.6); block(g, plate(9, 6.2, 1), ['#a8741a', '#f0b429', '#ffd978'], 2, 0.8); r(-0.8, -1.5, 1.6, 3.1, INK); g.restore();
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
/** Always the same number from 0 to 1 for the same place. */
const chance = (a: number, b: number, c = 0): number => { let h = Math.imul(a + 17, 374761393) ^ Math.imul(b + 31, 668265263) ^ Math.imul(c + 7, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Sheets of paper that lie about, one or two deep. */
function dust(thick: boolean, size: number): HTMLCanvasElement {
  const [c, g] = sheet(size, size), r = (x: number, y: number, w: number, h: number, q: string): void => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  g.scale(size / CELL, size / CELL);
  r(1, 2, 29, 28, '#1a0b2444'); r(0.5, 0.5, 29, 28, thick ? '#a8957c' : '#8d7a80');
  if (thick) r(0.5, 0.5, 29, 24.5, '#c9b595');
  for (let i = 0; i < (thick ? 9 : 7); i++) r(3 + chance(i, 1) * 15, 3 + i * (thick ? 2.5 : 3.5), 4 + chance(i, 2) * 9, 1.4, thick ? (i % 3 ? '#b5a07f' : '#e0cfb0') : i % 3 ? '#7b6870' : '#a5939a');
  return c;
}
/** A piece of wall, with its front towards us and two windows. */
function wall(size: number): HTMLCanvasElement {
  const [c, g] = sheet(size, size), r = (x: number, y: number, w: number, h: number, q: string): void => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  g.scale(size / CELL, size / CELL);
  r(0, 0, 30, 30, LOOKS[0].face); r(0, 0, 30, 17, LOOKS[0].rim); r(0, 1.5, 30, 14, LOOKS[0].top); r(5, 6, 9, 2, LOOKS[0].rim); r(17, 10, 7, 2, LOOKS[0].rim);
  r(7, 20, 4, 5.5, '#f2a65a'); r(19, 20, 4, 5.5, '#9a6646');
  return c;
}
const sized = new Map<string, HTMLCanvasElement>();
/** What a cell can show: a number as in the rules, or what lies under it. With `off` it is grey. */
export type What = number | 'dust' | 'thick' | 'wall';
/** As large as it is wanted, in pixels of the canvas. */
export function pic(what: What, size: number, off = false): HTMLCanvasElement {
  const s = Math.max(4, Math.round(size)), key = `${what}${off ? 'x' : ''} ${s}`;
  let c = sized.get(key);
  if (c) return c;
  c = what === 'dust' || what === 'thick' ? dust(what === 'thick', s) : what === 'wall' ? wall(s) : tile(what, s);
  if (off) grey(c);
  // Each turn of a phone and each size of a window makes some more.
  if (sized.size > 900) sized.clear();
  sized.set(key, c);
  return c;
}
/** The colours of a zone: the floor of the board, what is worn into it, its shaded edge, and the walls around with their lit windows. */
export const LOOKS = [
  { ground: '#6b4668', mark: '#7a5376', edge: '#55344f', top: '#35203a', rim: '#5b3b60', face: '#241529', lit: '#f2a65a' },
  { ground: '#7a4450', mark: '#8a515b', edge: '#5d2f3d', top: '#6d2c33', rim: '#93424a', face: '#4b1c26', lit: '#ffc46b' },
];
export const look = (zone: number): (typeof LOOKS)[number] => LOOKS[zone] ?? LOOKS[0];
/** The small print of the page, worn into what is at hand. `u` is one of its dots. */
function worn(g: Ctx, w: number, h: number, u: number, color: string, much: number): void {
  g.fillStyle = color;
  for (let y = 0; y * 14 * u < h; y++) for (let x = 0; x * 14 * u < w; x++) {
    if (chance(x, y) > much) continue;
    const d = y * 14 + Math.floor(chance(x, y, 2) * 3) * 3;
    g.fillRect(x * 14 * u, d * u, (5 + chance(x, y, 1) * 11) * u, 1.5 * u);
    if (chance(x, y, 3) > 0.5) g.fillRect(x * 14 * u, (d + 3) * u, (3 + chance(x, y, 4) * 7) * u, 1.5 * u);
  }
}
/** What is behind everything: the tops of the walls, dark towards the corners. */
export function room(g: Ctx, w: number, h: number, dot: number, zone: number): void {
  const t = look(zone);
  // Higher up the page the light is another one, and the two meet in a hard line.
  const line = Math.round(h * 0.3), up = look(1 - zone);
  for (const [q, y, d] of [[up, 0, line], [t, line, h - line]] as const) { g.save(); g.beginPath(); g.rect(0, y, w, d); g.clip(); g.fillStyle = q.top; g.fillRect(0, y, w, d); worn(g, w, h, dot * 1.25, q.rim, 0.13); g.restore(); }
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.54);
  v.addColorStop(0, '#1a0b2400'); v.addColorStop(1, '#1a0b24b0');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
}
/** The floor of a board, `cols` by `rows` cells of `c` pixels each. */
export function floor(cols: number, rows: number, c: number, zone: number): HTMLCanvasElement {
  const t = look(zone), [el, g] = sheet(cols * c, rows * c);
  g.fillStyle = t.ground; g.fillRect(0, 0, el.width, el.height);
  worn(g, el.width, el.height, c / 24, t.mark, 0.3);
  g.fillStyle = '#1a0b2422';
  for (let y = 0; y < rows; y++) for (let x = y % 2 ? 0 : 1; x < cols; x += 2) g.fillRect(x * c, y * c, c, c);
  g.fillStyle = t.edge; g.fillRect(0, 0, el.width, c * 0.12); g.fillRect(0, 0, c * 0.08, el.height);
  return el;
}
