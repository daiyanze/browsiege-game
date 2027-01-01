// The stones and what lies on the board: blocks with sharp edges, as they stand around in Exit 404, in strong colours and cut into many
// faces, lit from the upper left. Light goes through them: they are bright again on the far side and throw their colour on the floor. Each
// has a dark outline, a front below its top and a hard shadow. No picture files. One cell is 30 wide, and everything is drawn in the size
// it is wanted in, so nothing but the animals is made of dots.
import { ALL, COL, COLOURS, FILE, LOCK, POP, ROW, kind, special } from './data';
import { hyp } from '../../../shared/content/hyp';

type P = [number, number][];
type Ctx = CanvasRenderingContext2D;
export const INK = '#1a0b24', CELL = 30;
const SUN = '#ffd447';
const ring = (n: number, far: (i: number) => number): P => Array.from({ length: n }, (_, i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [Math.cos(t) * far(i), Math.sin(t) * far(i)]; });
/** Six shades from dark to light, and an outline of which every edge can be seen from the middle. */
export const STONES: { c: string[]; p: P; mid?: [number, number] }[] = [
  { c: ['#5e0026', '#a80030', '#f0103e', '#ff2f4a', '#ff6878', '#ffd0cc'], p: [[0, -6.5], [3.6, -11], [8.6, -11], [12.2, -7], [12.2, -1.6], [0, 10.6], [-12.2, -1.6], [-12.2, -7], [-8.6, -11], [-3.6, -11]], mid: [0, -1.5] },
  { c: ['#8a2f00', '#d96a00', '#ffa200', '#ffc800', '#ffe330', '#fffbc4'], p: ring(10, (i) => (i % 2 ? 6.6 : 12.8)) },
  { c: ['#003f33', '#00804a', '#00b455', '#0fdc66', '#55f594', '#d6ffe2'], p: [[-7.4, -10], [0, -10], [7.4, -10], [9.8, -7.6], [9.8, 0], [9.8, 6.8], [7.4, 9.2], [0, 9.2], [-7.4, 9.2], [-9.8, 6.8], [-9.8, 0], [-9.8, -7.6]], mid: [0, -0.4] },
  { c: ['#08206e', '#0b3fc4', '#1168f5', '#2590ff', '#5cbcff', '#d2f1ff'], p: [[-9, -10.4], [9, -10.4], [12, -7.4], [12, 3], [9, 6], [-0.5, 6], [-7, 11], [-6.6, 6], [-9, 6], [-12, 3], [-12, -7.4]], mid: [0, -2.2] },
  { c: ['#360a80', '#6415c8', '#8f2bff', '#ab4dff', '#cc84ff', '#f6e2ff'], p: [[-7, -10.4], [7, -10.4], [12.4, -3.2], [0, 11], [-12.4, -3.2]], mid: [0, -3] },
  { c: ['#14466e', '#2c8fbe', '#74cdec', '#bdeeff', '#ecfbff', '#ffffff'], p: [[-8.5, -12], [11, 2.6], [3.4, 4], [6.8, 10.2], [2.2, 12], [-1.2, 5.8], [-8.5, 10.6]], mid: [-3, 0.5] },
];
export function sheet(w: number, h: number): [HTMLCanvasElement, Ctx] { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')!]; }
const shape = (p: P) => (g: Ctx): void => { p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const plate = (w: number, h: number, r: number) => (g: Ctx): void => shape([[-w / 2 + r, -h / 2], [w / 2 - r, -h / 2], [w / 2, -h / 2 + r], [w / 2, h / 2 - r], [w / 2 - r, h / 2], [-w / 2 + r, h / 2], [-w / 2, h / 2 - r], [-w / 2, -h / 2 + r]])(g);
function poly(g: Ctx, p: P, c: string): void { g.fillStyle = g.strokeStyle = c; g.lineWidth = 0.25; g.lineJoin = 'miter'; g.beginPath(); shape(p)(g); g.fill(); g.stroke(); }
/** The hard shadow of a block, its dark outline and its front, which goes `tall` down. */
function stand(g: Ctx, way: (g: Ctx) => void, front: string, tall: number, line = 2): void {
  const draw = (x: number, y: number, c: string, w: number): void => { g.save(); g.translate(x, y); g.fillStyle = g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'miter'; g.miterLimit = 3; g.beginPath(); way(g); g.fill(); if (w) g.stroke(); g.restore(); };
  draw(1.8, tall + 1, '#1a0b2466', 1);
  for (let y = tall; y >= 0; y -= 0.2) draw(0, y, INK, line);
  for (let y = tall; y > 0; y -= 0.2) draw(0, y, front, 0);
}
/** A block with a plain top, its upper edges in the light and its lower ones in the dark. */
function block(g: Ctx, way: (g: Ctx) => void, [front, top, rim]: readonly string[], tall = 3): void {
  stand(g, way, front, tall);
  g.save(); g.beginPath(); way(g); g.clip(); g.fillStyle = rim; g.fill(); g.translate(1, 1.2); g.fillStyle = front; g.beginPath(); way(g); g.fill(); g.translate(-0.3, -0.5); g.fillStyle = top; g.beginPath(); way(g); g.fill(); g.restore();
}
/** A shade between those of a stone: 0 is the darkest, 5 the lightest. */
function shade(c: readonly string[], f: number): string {
  const v = Math.max(0, Math.min(c.length - 1.001, f)), i = Math.floor(v), t = v - i, hex = (q: string): number[] => [1, 3, 5].map((n) => parseInt(q.slice(n, n + 2), 16)), a = hex(c[i]), b = hex(c[i + 1]);
  return `rgb(${a.map((n, j) => Math.round(n + (b[j] - n) * t)).join()})`;
}
/** A face that gets darker, or lighter, from one of its sides to the other. */
function face(g: Ctx, p: P, [x0, y0]: [number, number], [x1, y1]: [number, number], a: string, b: string): void {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  f.addColorStop(0, a); f.addColorStop(1, b);
  g.fillStyle = g.strokeStyle = f; g.lineWidth = 0.2; g.lineJoin = 'miter'; g.beginPath(); shape(p)(g); g.fill(); g.stroke();
}
/** A star of light with four long points. */
export function glint(g: Ctx, x: number, y: number, r: number): void {
  g.fillStyle = '#fff'; g.beginPath();
  for (let i = 0; i < 8; i++) { const t = (i * Math.PI) / 4, f = i % 2 ? r * 0.16 : i % 4 ? r * 0.8 : r; g.lineTo(x + Math.sin(t) * f, y - Math.cos(t) * f); }
  g.fill();
}
const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
function stone(g: Ctx, k: number, z = 1, tall = 3.4): void {
  const { c, p, mid: [mx, my] = [0, 0] } = STONES[k], n = p.length, deep = tall / z, at = (q: [number, number], f: number): [number, number] => [mx + (q[0] - mx) * f, my + (q[1] - my) * f], rect = (x: number, y: number, w: number, h: number): P => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  g.save(); g.scale(z, z);
  // Its colour on the floor.
  const glow = g.createRadialGradient(1.5, 7.5, 2, 1.5, 7.5, 9.3);
  glow.addColorStop(0, c[3]); glow.addColorStop(1, `${c[3]}00`); g.globalAlpha = 0.6; g.fillStyle = glow; g.fillRect(-14, -7, 30, 24); g.globalAlpha = 1;
  // A chip stands on golden legs. (It was a shield with a tick once, which is the sign of a program that blocks advertisements.)
  if (k === 2) for (const x of [-12.9, 9.4]) for (const y of [-7, -1.9, 3.2]) { stand(g, shape(rect(x, y, 3.5, 2.6)), '#8f4600', 1.6, 1.4); face(g, rect(x, y, 3.5, 2.6), [x, y], [x, y + 2.6], '#fff3a0', '#f08a00'); }
  stand(g, shape(p), c[0], deep, 1.7);
  // The front has a face for each edge that looks down.
  p.forEach((a, i) => { const b = p[(i + 1) % n], nx = b[1] - a[1], ny = a[0] - b[0]; if (ny < 0) return; face(g, [a, b, [b[0], b[1] + deep], [a[0], a[1] + deep]], [0, Math.min(a[1], b[1])], [0, Math.max(a[1], b[1]) + deep], shade(c, nx < 0 ? 1.7 : 1), shade(c, nx < 0 ? 0.6 : 0)); });
  const OUT = k === 1 ? 0.8 : 0.77, IN = k === 1 ? 0.52 : 0.5, outer = p.map((q) => at(q, OUT)) as P, table = p.map((q) => at(q, IN)) as P;
  p.forEach((a, i) => {
    const j = (i + 1) % n, b = p[j], nx = b[1] - a[1], ny = a[0] - b[0], lit = (-nx * 0.55 - ny * 0.835) / hyp(nx, ny), rim = 2.2 + lit * 2.2, m = mid(outer[i], outer[j]), e = mid(a, b);
    // The slope along the rim. Inside of it the light is the other way round, as it is in a stone that one can see into.
    face(g, [a, b, outer[j], outer[i]], e, m, shade(c, rim + 0.5), shade(c, rim - 0.5));
    const f = 2.25 + lit * 0.85, far = mid(table[i], table[j]);
    face(g, [m, table[j], table[i]], m, far, shade(c, f - 1.2), shade(c, f + 0.3));
    face(g, [outer[i], m, table[i]], outer[i], table[i], shade(c, f + 1.2), shade(c, f - 0.1));
    face(g, [m, outer[j], table[j]], outer[j], table[j], shade(c, f - 0.2), shade(c, f - 1.3));
  });
  // The top, which mirrors a window.
  const ys = table.map((q) => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
  face(g, table, [mx - 4, y0], [mx + 3, y1], shade(c, 3.4), shade(c, 1.8));
  g.save(); g.beginPath(); shape(table)(g); g.clip(); g.fillStyle = '#fff';
  for (const [x, w, o] of [[-5.4, 3.4, 0.3], [-0.8, 1.2, 0.22]]) { g.globalAlpha = o; g.beginPath(); for (const [a, b] of [[x, 9], [x + 9, -9], [x + 9 + w, -9], [x + w, 9]]) g.lineTo(mx + a, my + b); g.fill(); }
  g.restore();
  // On the side away from the light it comes out again.
  g.save(); g.beginPath(); shape(p)(g); g.clip();
  const out = g.createRadialGradient(mx + 4.5, my + 7.5, 0.5, mx + 4.5, my + 7.5, 9);
  out.addColorStop(0, c[3]); out.addColorStop(1, `${c[3]}00`); g.globalAlpha = 0.6; g.fillStyle = out; g.fillRect(-15, -15, 30, 30); g.restore();
  // Edges catch the light where they look at it.
  g.lineCap = 'round';
  for (const [q, w, o] of [[p, 0.8, 0.95], [outer, 0.35, 0.6], [table, 0.45, 0.8]] as const) q.forEach((a, i) => { const b = q[(i + 1) % n], nx = b[1] - a[1], ny = a[0] - b[0], lit = (-nx * 0.55 - ny * 0.835) / hyp(nx, ny); if (q === p && lit < 0.1) return; g.globalAlpha = o * (lit > 0 ? 0.35 + lit * 0.65 : 0.3); g.strokeStyle = lit > -0.2 ? c[5] : c[0]; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); });
  g.globalAlpha = 1;
  // What is set into the top: three points of a message, the core of a chip.
  const inlay = (q: P): void => { g.save(); g.translate(0.35, 0.6); poly(g, q, c[0]); g.restore(); const y = q[0][1]; face(g, q, [0, y], [0, q[2][1]], '#ffffff', c[4]); };
  if (k === 3) for (const x of [-5.9, -1.5, 2.9]) inlay(rect(x, my - 1.5, 3, 3));
  if (k === 2) { for (const [x, y] of [[-3.9, -4.3], [1.9, -4.3], [-3.9, 1.5], [1.9, 1.5]]) poly(g, rect(x, y, 2, 2), c[1]); inlay(rect(-2.3, my - 2.3, 4.6, 4.6)); poly(g, rect(-1, my - 1, 2, 2), c[1]); }
  const [gx, gy] = at(p[k === 1 ? 8 : k === 0 ? 8 : k === 2 ? 11 : 0], k === 5 ? 0.62 : 0.82); glint(g, gx, gy, 2.7);
  g.restore();
}
/** A band of light that runs over a stone in a cell of `c` at x, y: `t` from 0 to 1. */
export function gleam(g: Ctx, v: number, x: number, y: number, c: number, t: number): void {
  const k = kind(v);
  if (k < 0 || k >= COLOURS || special(v) === POP) return;
  g.save(); g.translate(x + c / 2, y + (c * 13) / CELL); g.scale(c / CELL, c / CELL); g.beginPath(); shape(STONES[k].p)(g); g.clip();
  const q = -26 + t * 44; g.fillStyle = '#fff';
  for (const [a, w, o] of [[0, 5, 0.5], [6.5, 1.6, 0.4]]) { g.globalAlpha = o; g.beginPath(); g.moveTo(q + a, 14); g.lineTo(q + a + 12, -14); g.lineTo(q + a + 12 + w, -14); g.lineTo(q + a + w, 14); g.fill(); }
  g.restore();
}
/** One cell with what is in it. */
function tile(v: number, size: number): HTMLCanvasElement {
  const [c, g] = sheet(size, size), k = kind(v), s = special(v), r = (x: number, y: number, w: number, h: number, q: string): void => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  g.scale(size / CELL, size / CELL); g.translate(15, 13);
  if (k === FILE) {
    block(g, shape([[-8, -10.5], [3.5, -10.5], [8.5, -5.5], [8.5, 9.5], [-8, 9.5]]), ['#b0702a', '#fff3cf', '#ffffff']);
    g.fillStyle = '#d9bd98'; g.beginPath(); g.moveTo(3.5, -10.8); g.lineTo(8.8, -5.5); g.lineTo(3.5, -5.5); g.fill();
    r(-5.2, -6.6, 6, 1.8, '#d9bd98');
    g.fillStyle = '#ff7a00'; g.beginPath(); for (const [x, y] of [[-1.7, -2.6], [1.9, -2.6], [1.9, 1.6], [5.4, 1.6], [0.1, 6.9], [-5.2, 1.6], [-1.7, 1.6]]) g.lineTo(x, y); g.fill();
  } else if (k === ALL) {
    // All six of them on one plate, under the yellow frame of what is selected.
    block(g, plate(24, 22, 2.5), ['#3a0f5c', '#4b1b78', '#b06cff']);
    for (let i = 0; i < COLOURS; i++) { const x = -8.5 + (i % 3) * 5.9, y = -6.9 + ((i / 3) | 0) * 7.3, c = STONES[i].c; poly(g, [[x, y], [x + 5.2, y], [x + 3.9, y + 1.4], [x + 1.3, y + 1.4]], c[5]); poly(g, [[x, y], [x + 1.3, y + 1.4], [x + 1.3, y + 5], [x, y + 6.4]], c[4]); poly(g, [[x + 5.2, y], [x + 5.2, y + 6.4], [x + 3.9, y + 5], [x + 3.9, y + 1.4]], c[1]); poly(g, [[x, y + 6.4], [x + 1.3, y + 5], [x + 3.9, y + 5], [x + 5.2, y + 6.4]], c[0]); face(g, [[x + 1.3, y + 1.4], [x + 3.9, y + 1.4], [x + 3.9, y + 5], [x + 1.3, y + 5]], [x, y], [x + 4, y + 6], c[4], c[2]); }
    g.strokeStyle = SUN; g.lineWidth = 2; g.setLineDash([4, 2.4]); g.strokeRect(-10.8, -9.8, 21.6, 19.6); g.setLineDash([]);
  } else if (s === POP) {
    block(g, plate(26, 23, 0), ['#5b6fb0', '#131c46', '#8fb4ff'], 2.6);
    r(-12.2, -10.7, 24.4, 5, '#1168f5'); r(-12.2, -10.7, 24.4, 1, '#74c8ff'); r(8, -9.6, 3.4, 3, '#ff3048'); r(4, -9.6, 3, 3, '#ffc90a'); r(-10.8, -9, 8, 1.4, '#d2f1ff');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) r(-12.2 + j * 3.5, -5.7 + i * 4, 3.5, 4, '#1d2a66');
    g.save(); g.translate(0, 2); stone(g, k, 0.68, 1.6); g.restore();
  } else {
    stone(g, k);
    if (s === ROW || s === COL) {
      // A scroll bar across it, with an arrow at each end.
      g.save(); if (s === COL) g.rotate(Math.PI / 2);
      const bar = (x: number, y: number, w: number, h: number): P => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
      poly(g, bar(-11, -2.2, 22, 6.2), '#1a0b2477'); poly(g, bar(-10, -3.1, 20, 6.2), INK); face(g, bar(-9.5, -2.3, 19, 4.6), [0, -2.3], [0, 2.3], '#ffffff', '#b9a8d8');
      for (const d of [-1, 1]) { const t: P = [[d * 14.8, 0], [d * 7.6, -6.8], [d * 7.6, 6.8]], u: P = [[d * 12.9, 0], [d * 8.7, -4.2], [d * 8.7, 4.2]]; poly(g, t, INK); face(g, u, [0, -4.2], [0, 4.2], '#fff6a8', '#ff9a00'); poly(g, [[d * 12.9, 0], [d * 8.7, 0], [d * 8.7, 4.2]], '#f07c00'); }
      poly(g, bar(-4.4, -1.5, 8.8, 3), '#8a0028'); face(g, bar(-4, -1.2, 8, 2.4), [0, -1.2], [0, 1.2], '#ff8a96', '#e0002f');
      g.restore();
    }
  }
  if (v & LOCK) {
    // Boarded up, as the doors are.
    for (const a of [-0.62, 0.62]) { g.save(); g.translate(0, 1.5); g.rotate(a); r(-16.5, -1, 33, 4.6, '#1a0b2466'); r(-16.5, -2.2, 33, 4.4, '#8a3f10'); r(-16.5, -2.2, 33, 2.9, '#f09a3e'); r(-16.5, -2.2, 33, 0.8, '#ffc67a'); r(-11, -0.9, 4, 0.8, '#b0601c'); r(6, -0.6, 5, 0.8, '#b0601c'); r(-13.4, -1.2, 1.2, 1.2, INK); r(12.2, -1.2, 1.2, 1.2, INK); g.restore(); }
    g.strokeStyle = '#dfe5ee'; g.lineWidth = 1.9; g.beginPath(); g.arc(0, -0.8, 2.7, Math.PI, 0); g.lineTo(2.7, 1); g.moveTo(-2.7, -0.8); g.lineTo(-2.7, 1); g.stroke();
    g.save(); g.translate(0, 3.6); block(g, plate(9, 6.2, 1), ['#b35a00', '#ffb800', '#fff08a'], 1.6); r(-0.8, -1.5, 1.6, 3.1, INK); g.restore();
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
/** Cracked plates of old data, one or two deep. */
function dust(thick: boolean, size: number): HTMLCanvasElement {
  const [c, g] = sheet(size, size), r = (x: number, y: number, w: number, h: number, q: string): void => { g.fillStyle = q; g.fillRect(x, y, w, h); }, [low, base, mid, high] = thick ? ['#6e5330', '#b08a4e', '#c9a566', '#ecd096'] : ['#4b4560', '#77708f', '#8b84a3', '#aba5c0'];
  g.scale(size / CELL, size / CELL);
  r(0, 0, 30, 30, low); r(0.6, 0.6, 28.2, 28, high); r(1.8, 1.8, 27, 26.8, base);
  // A mosaic in which pieces are missing.
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { const q = chance(x, y, thick ? 5 : 9); if (q < 0.55) { r(2.4 + x * 4.3, 2.4 + y * 4.3, 3.7, 3.7, q < 0.13 ? low : mid); if (q >= 0.13) r(2.4 + x * 4.3, 2.4 + y * 4.3, 3.7, 0.8, high); } }
  return c;
}
/** A piece of wall, with its front towards us and lights in it. */
function wall(size: number): HTMLCanvasElement {
  const [c, g] = sheet(size, size), r = (x: number, y: number, w: number, h: number, q: string): void => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  g.scale(size / CELL, size / CELL);
  r(0, 0, 30, 30, INK); r(1, 1, 28, 16, '#7b39a8'); r(2.2, 2.2, 26.8, 14.8, '#4b1f6e'); r(5, 5, 20, 8.6, '#35124f'); for (let i = 0; i < 5; i++) r(6.5 + i * 3.6, 6.4, 1.8, 5.8, i % 2 ? '#7b39a8' : '#5f2b88');
  for (const x of [2.8, 25.6]) for (const y of [3, 14]) r(x, y, 1.4, 1.4, '#c98cf5');
  r(1, 18, 28, 11, '#270c3c'); for (let i = 0; i < 4; i++) { r(3.4 + i * 6.2, 20, 4.6, 6.6, INK); r(4.1 + i * 6.2, 20.7, 3.2, 5.2, ['#ffb02e', '#ff6a1f', '#8a3f2a', '#ffb02e'][i]); r(4.1 + i * 6.2, 22.8, 3.2, 0.7, INK); }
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
  { ground: '#5a2f7e', mark: '#6c3d93', edge: '#3c1a5a', top: '#34124f', rim: '#6a2f95', face: '#220a35', lit: '#ffb02e' },
  { ground: '#7c2450', mark: '#933362', edge: '#561334', top: '#6e142e', rim: '#b02c46', face: '#420a1e', lit: '#ffd23a' },
];
export const look = (zone: number): (typeof LOOKS)[number] => LOOKS[zone] ?? LOOKS[0];
/** What is behind everything: a wall of blocks with sharp edges, each with something else on it, dark towards the corners. */
export function room(g: Ctx, w: number, h: number, dot: number, zone: number): void {
  const t = look(zone), line = Math.round(h * 0.3), u = dot, r = (x: number, y: number, a: number, b: number, c: string): void => { g.fillStyle = c; g.fillRect(x, y, a, b); };
  // Higher up the page the light is another one, and the two meet in a hard line.
  for (const [q, y0, tall] of [[look(1 - zone), 0, line], [t, line, h - line]] as const) {
    g.save(); g.beginPath(); g.rect(0, y0, w, tall); g.clip(); r(0, y0, w, tall, q.face);
    for (let y = 0; y * 22 * u < h; y++) for (let x = -1, at = -Math.floor(chance(1, y) * 20) * u; at < w; x++) {
      const wide = (20 + Math.floor(chance(x, y, 1) * 4) * 10) * u, top = y * 22 * u, in0 = at + 4 * u, kind = Math.floor(chance(x, y, 2) * 9);
      r(at + u, top + u, wide - u, 21 * u, q.top);
      const sheen = g.createLinearGradient(0, top, 0, top + 22 * u); sheen.addColorStop(0, `${q.rim}66`); sheen.addColorStop(0.6, `${q.rim}00`); g.fillStyle = sheen; g.fillRect(at + u, top + u, wide - u, 21 * u); g.globalAlpha = 0.5; r(at + u, top + 20 * u, wide - u, 2 * u, q.face); g.globalAlpha = 1;
      g.globalAlpha = 0.5; r(at + u, top + u, wide - u, u, q.rim); r(at + u, top + u, u, 21 * u, q.rim); g.globalAlpha = 1;
      const a = (x: number, y: number, w: number, h: number, c: string, o = 0.6): void => { g.globalAlpha = o; r(in0 + x * u, top + (4 + y) * u, w * u, h * u, c); g.globalAlpha = 1; }, room = wide / u - 8;
      if (kind === 0) for (let i = 0; i * 5 < room - 3; i++) { a(i * 5, 3, 3, 8, q.face, 1); const on = chance(x, y, 3 + i) < 0.4; a(i * 5, 3, 3, 4, q.lit, on ? 0.95 : 0.12); if (on) { const X = in0 + (i * 5 + 1.5) * u, Y = top + 9 * u, glow = g.createRadialGradient(X, Y, u, X, Y, 15 * u); glow.addColorStop(0, `${q.lit}55`); glow.addColorStop(1, `${q.lit}00`); g.fillStyle = glow; g.fillRect(X - 15 * u, Y - 15 * u, 30 * u, 30 * u); } }
      else if (kind === 1) { a(0, 1, room, 2, q.rim); a(0, 5, room * 0.6, 2, q.rim); a(0, 9, room * 0.8, 2, q.rim, 0.4); }
      else if (kind === 2) { a(0, 0, room, 13, q.face, 1); a(0, 0, room, 3, q.rim); a(room - 3, 1, 2, 1, q.lit, 0.8); a(2, 5, room * 0.4, 1, q.rim, 0.5); a(2, 8, room * 0.6, 1, q.rim, 0.5); }
      else if (kind === 3) for (let i = 0; i * 4 < room; i++) for (let j = 0; j < 3; j++) { if ((i + j) % 2) a(i * 4, j * 4, 4, 4, q.face, 0.8); }
      else if (kind === 4) for (let i = 0; i < 5; i++) { a(i * 2, i * 2, 2, 2, q.rim); a(8 - i * 2, i * 2, 2, 2, q.rim); }
      at += wide;
    }
    g.restore();
  }
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, hyp(w, h) * 0.54);
  v.addColorStop(0, '#12041f30'); v.addColorStop(1, '#12041fb8');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
}
const shadeOf = (c: string): string => shade(['#000000', c, '#ffffff'], 0.82);
/** The floor of a board, `cols` by `rows` cells of `c` pixels each: plates with a cut edge, and a stud where four of them meet. */
export function floor(cols: number, rows: number, c: number, zone: number): HTMLCanvasElement {
  const t = look(zone), [el, g] = sheet(cols * c, rows * c), u = c / 30, r = (x: number, y: number, w: number, h: number, q: string): void => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  r(0, 0, el.width, el.height, t.face);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    // A plate with cut corners: its edges in and out of the light, a hollow in the middle, and what years have done to it.
    const X = x * c, Y = y * c, odd = (x + y) % 2;
    g.save(); g.translate(X + c / 2, Y + c / 2); g.scale(u, u);
    const big: P = [[-12, -14.5], [12, -14.5], [14.5, -12], [14.5, 12], [12, 14.5], [-12, 14.5], [-14.5, 12], [-14.5, -12]], of = (f: number): P => big.map(([a, b]) => [a * f, b * f]);
    face(g, big, [-10, -14], [10, 14], t.rim, t.edge); face(g, of(0.93), [0, -14], [0, 14], odd ? t.edge : t.ground, odd ? t.ground : t.mark);
    g.globalAlpha = 0.5; face(g, of(0.74), [-6, -10], [6, 10], t.face, t.rim); g.globalAlpha = 1; face(g, of(0.7), [0, -10], [0, 10], odd ? t.edge : shadeOf(t.ground), t.ground);
    g.globalAlpha = 0.3; for (let i = 0; i < 9; i++) { const a = chance(x, y, 20 + i) * 26 - 13, b = chance(x, y, 40 + i) * 26 - 13, w = 0.5 + chance(x, y, 60 + i) * 2.6; g.fillStyle = i % 2 ? t.rim : t.face; g.fillRect(a, b, w, 0.45); }
    g.globalAlpha = 1; g.restore();
  }
  for (let y = 1; y < rows; y++) for (let x = 1; x < cols; x++) { const d = (a: number, q: string, o = 0): void => { g.fillStyle = q; g.beginPath(); for (const [m, n] of [[0, -a], [a, 0], [0, a], [-a, 0]]) g.lineTo(x * c + (m + o) * u, y * c + (n + o) * u); g.fill(); }; d(2.6, t.face); d(1.7, t.lit); d(1.1, '#00000055', 0.45); d(0.9, '#ffffffaa', -0.35); }
  // The wall above and at the left keeps the light away.
  const top = g.createLinearGradient(0, 0, 0, c * 0.55), side = g.createLinearGradient(0, 0, c * 0.3, 0);
  for (const f of [top, side]) { f.addColorStop(0, '#12041f99'); f.addColorStop(1, '#12041f00'); g.fillStyle = f; g.fillRect(0, 0, el.width, el.height); }
  return el;
}
