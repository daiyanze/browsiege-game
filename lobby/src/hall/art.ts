// Small pictures for the things in the hall, and its floor. All drawn here, once.
import { FIELDS } from '../goods';
import { icon } from '../wear/dress';
import { REPEAT, YARNS, carpet, type Yarn } from '../../../shared/content/carpet';
import { drawCoin } from '../../../shared/content/coin-words';
import { ATRIUM, CUT, D, END, MID, MIDZ, PLACES, RINGS, SAYS, ROOM, VACANT, W, brink, upright, type Zone, LOOK } from './plan';
import { OWN, WEAVES } from './made';

type Ctx = CanvasRenderingContext2D;
export const FONT = 'Poster, system-ui, sans-serif';
/** A piece of the floor: from where, and how large. */
export type Area = [x: number, z: number, w: number, d: number];
export function canvas(w: number, h: number, draw?: (g: Ctx) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  draw?.(c.getContext('2d')!);
  return c;
}
/** Always the same number from 0 to 1 for the same place. */
export const chance = (a: number, b: number, c = 0): number => {
  let h = Math.imul(a + 17, 374761393) ^ Math.imul(b + 31, 668265263) ^ Math.imul(c + 7, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** A colour made lighter, or darker with less than 0. */
export function shade(c: string, k: number): string {
  return `#${[1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0'); }).join('')}`;
}
const write = (g: Ctx, s: string, x: number, y: number, size: number, color: string, most = 9999): void => {
  g.font = `${size}px ${FONT}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(s, x, y, most);
};

/** The sign over a place: its name in lights. */
export const nameSign = (name: string, paint: string, ink: string): HTMLCanvasElement => canvas(384, 71, (g) => {
  g.scale(384 / 420, 71 / 78);
  g.fillStyle = shade(paint, -0.35); g.fillRect(0, 0, 420, 78);
  g.fillStyle = paint; g.fillRect(7, 7, 406, 64);
  write(g, name, 210, 41, 52, ink, 380);
});
/** A name for the floor in front of a game: letters with a dark edge, and nothing around them. */
export const inlay = (name: string, paint: string): HTMLCanvasElement => canvas(420, 84, (g) => {
  g.font = `60px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = shade(paint, -0.6);
  g.strokeText(name, 210, 45, 396); g.fillStyle = '#fff3d0'; g.fillText(name, 210, 45, 396);
});
export const words = (s: string, w: number, h: number, size: number, ink: string, ground = ''): HTMLCanvasElement => canvas(w, h, (g) => {
  if (ground) { g.fillStyle = ground; g.fillRect(0, 0, w, h); }
  write(g, s, w / 2, h / 2 + size * 0.05, size, ink, w - 12);
});
export const popup = (n: number): HTMLCanvasElement => canvas(120, 92, (g) => {
  const bar = ['#2f7de1', '#e8483f', '#8a5bd0', '#2f9e77'][n % 4];
  g.fillStyle = '#1b1420'; g.fillRect(0, 0, 120, 92);
  g.fillStyle = '#fffdf5'; g.fillRect(4, 4, 112, 84);
  g.fillStyle = bar; g.fillRect(4, 4, 112, 20);
  g.fillStyle = '#ff5b5b'; g.fillRect(96, 7, 15, 14);
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(100, 10); g.lineTo(107, 18); g.moveTo(107, 10); g.lineTo(100, 18); g.stroke();
  if (n % 2) { g.fillStyle = '#ffd447'; g.beginPath(); g.moveTo(60, 30); g.lineTo(84, 72); g.lineTo(36, 72); g.fill(); write(g, '!', 60, 58, 32, '#1b1420'); }
  else { g.fillStyle = '#d9cdbb'; for (const [y, w] of [[34, 88], [44, 70], [54, 80]]) g.fillRect(14, y, w, 5); g.fillStyle = bar; g.fillRect(38, 66, 44, 15); }
});
/** What one can drink here: soda, coffee and something that wakes one up. */
export const cup = (n: number): HTMLCanvasElement => canvas(96, 128, (g) => {
  const [body, ink] = [['#ffffff', '#ff8a3c'], ['#fff6e2', '#7b4a2e'], ['#2b1a4a', '#5fe08a']][n - 1];
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = '#2b1a20'; g.lineWidth = 7;
  if (n < 3) { g.strokeStyle = '#2b1a20'; g.lineWidth = 12; g.beginPath(); g.moveTo(54, 40); g.lineTo(66, 8); g.stroke(); g.strokeStyle = n === 1 ? '#e8483f' : '#4f9cff'; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#2b1a20'; g.lineWidth = 7; }
  g.beginPath(); if (n < 3) { g.moveTo(16, 38); g.lineTo(80, 38); g.lineTo(70, 122); g.lineTo(26, 122); } else g.roundRect(22, 18, 52, 104, 10);
  g.closePath(); g.fillStyle = body; g.fill(); g.stroke();
  g.fillStyle = ink;
  if (n === 1) { g.beginPath(); g.moveTo(21, 52); g.lineTo(75, 52); g.lineTo(67, 118); g.lineTo(29, 118); g.fill(); g.fillStyle = '#fff'; for (const [x, y, r] of [[40, 70, 5], [56, 86, 6], [42, 102, 4], [60, 64, 3]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
  if (n === 2) { g.fillRect(12, 30, 72, 14); g.strokeRect(12, 30, 72, 14); g.beginPath(); g.moveTo(23, 66); g.lineTo(73, 66); g.lineTo(69, 98); g.lineTo(27, 98); g.fill(); }
  if (n === 3) { g.beginPath(); g.moveTo(54, 34); g.lineTo(32, 74); g.lineTo(46, 74); g.lineTo(40, 106); g.lineTo(65, 62); g.lineTo(50, 62); g.fill(); g.fillStyle = '#d8e2f0'; g.fillRect(26, 20, 44, 8); }
});
/** The scoreboard: three numbers, and the last rounds below. */
export const scoreboard = (title: string, big: [number, string][], rows: { name: string; how: string; end: string; ink: string }[], none: string): HTMLCanvasElement => canvas(900, 560, (g) => {
  g.fillStyle = '#17101f'; g.fillRect(0, 0, 900, 560);
  g.fillStyle = '#93424a'; g.fillRect(0, 0, 900, 92); write(g, title, 450, 50, 68, '#ffe9c7', 820);
  big.forEach(([n, what], i) => { const x = 160 + i * 290; g.fillStyle = '#2b1a30'; g.fillRect(x - 130, 108, 260, 146); write(g, String(n), x, 168, 100, '#ffd447', 240); write(g, what, x, 231, 34, '#e3c9b4', 240); });
  if (!rows.length) { const at = none.search(/[。.] ?/) + 1; write(g, none.slice(0, at), 450, 370, 46, '#ffe9c7', 840); write(g, none.slice(at).trim(), 450, 440, 38, '#cdb9d6', 840); }
  rows.forEach((r, i) => {
    const y = 302 + i * 70;
    if (i) { g.fillStyle = '#3a2542'; g.fillRect(30, y - 36, 840, 3); }
    for (const [s, x, ink, side, most] of [[r.name, 34, '#ffe9c7', 'left', 380], [r.how, 640, '#e3c9b4', 'right', 220], [r.end, 866, r.ink, 'right', 210]] as [string, number, string, CanvasTextAlign, number][]) { g.font = `46px ${FONT}`; g.textAlign = side; g.textBaseline = 'middle'; g.fillStyle = ink; g.fillText(s, x, y, most); }
  });
});
/** What hangs at the exchange. */
const board = (g: Ctx): void => { g.fillStyle = '#e0a94e'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffe9c7'; g.fillRect(8, 8, 112, 112); };
export const coin = (): HTMLCanvasElement => canvas(128, 128, (g) => { board(g); drawCoin(g, 64, 64, 48); });
export const cookie = (): HTMLCanvasElement => canvas(128, 128, (g) => {
  board(g); g.translate(64, 64); g.scale(0.78, 0.78); g.translate(-64, -64);
  for (const [r, c] of [[62, '#2b1a20'], [54, '#a9652f'], [48, '#d8995e']] as [number, string][]) { g.fillStyle = c; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); }
  g.fillStyle = '#4b2a22'; for (const [x, y, r] of [[44, 42, 9], [80, 38, 7], [66, 66, 10], [38, 78, 7], [92, 70, 8], [70, 94, 8]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
});
/** What stands on a reel of a slot machine. */
export const reel = (n: string): HTMLCanvasElement => canvas(64, 144, (g) => {
  g.fillStyle = '#1b1420'; g.fillRect(0, 0, 64, 144); g.fillStyle = '#fffaf0'; g.fillRect(3, 3, 58, 138); g.fillStyle = '#d8c8b4'; g.fillRect(3, 3, 58, 14); g.fillRect(3, 127, 58, 14);
  if (n === 'cookie') { g.drawImage(cookie(), 6, 46, 52, 52); return; }
  if (n === 'seven') { write(g, '7', 32, 74, 78, '#e8483f', 54); return; }
  g.fillStyle = '#8a5a12'; g.beginPath(); g.arc(32, 66, 22, Math.PI, 0); g.lineTo(58, 94); g.lineTo(6, 94); g.fill(); g.fillStyle = '#ffc83d'; g.beginPath(); g.arc(32, 66, 18, Math.PI, 0); g.lineTo(52, 90); g.lineTo(12, 90); g.fill(); g.fillStyle = '#8a5a12'; g.fillRect(26, 94, 12, 9);
});
export const letter = (): HTMLCanvasElement => canvas(100, 70, (g) => {
  g.fillStyle = '#1b1420'; g.fillRect(0, 0, 100, 70); g.fillStyle = '#fffdf5'; g.fillRect(4, 4, 92, 62);
  g.strokeStyle = '#1b1420'; g.lineWidth = 4; g.beginPath(); g.moveTo(5, 6); g.lineTo(50, 42); g.lineTo(95, 6); g.stroke();
  g.fillStyle = '#e8483f'; g.beginPath(); g.arc(50, 44, 10, 0, 7); g.fill();
});
export const key = (s: string, color: string): HTMLCanvasElement => canvas(128, 128, (g) => {
  g.fillStyle = shade(color, -0.12); g.fillRect(0, 0, 128, 128);
  g.fillStyle = color; g.beginPath(); g.roundRect(9, 6, 110, 108, 14); g.fill();
  write(g, s, 64, 62, s.length > 2 ? 46 : 72, color === '#fffdf5' ? '#2b2238' : '#fff', 100);
});
/** The field of a pinball table, seen from above. */
export const pinfield = (ground: string, ray: string, hot: string): HTMLCanvasElement => canvas(144, 208, (g) => {
  g.fillStyle = ground; g.fillRect(0, 0, 144, 208);
  g.fillStyle = ray; for (let i = 0; i < 12; i += 2) { const a = (i * Math.PI) / 6; g.beginPath(); g.moveTo(72, 150); g.lineTo(72 + Math.cos(a) * 260, 150 + Math.sin(a) * 260); g.lineTo(72 + Math.cos(a + 0.4) * 260, 150 + Math.sin(a + 0.4) * 260); g.fill(); }
  g.strokeStyle = '#fff5dc'; g.lineWidth = 5; g.lineCap = 'round';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(72 + s * 58, 140); g.lineTo(72 + s * 58, 166); g.lineTo(72 + s * 36, 182); g.stroke(); g.fillStyle = hot; g.beginPath(); g.moveTo(72 + s * 46, 134); g.lineTo(72 + s * 46, 158); g.lineTo(72 + s * 32, 166); g.fill(); }
  // A ramp round the top, and lights.
  g.lineWidth = 3; for (const r of [50, 60]) { g.beginPath(); g.moveTo(72 - r, 112); g.lineTo(72 - r, 66); g.arc(72, 66, r, Math.PI, 0); g.lineTo(72 + r, 84); g.stroke(); }
  for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#ffd447' : hot; const a = (i / 10) * Math.PI * 2; g.beginPath(); g.arc(72 + Math.cos(a) * 17, 134 + Math.sin(a) * 17, 3.4, 0, 7); g.fill(); }
});
/** Boards to play on, seen from above: one with a river in the middle, one of squares, and one of lines. */
export const river = (): HTMLCanvasElement => canvas(144, 168, (g) => {
  const X = (c: number): number => 16 + c * 14, Y = (r: number): number => 21 + r * 14;
  g.fillStyle = '#f0dcb0'; g.fillRect(0, 0, 144, 168); g.fillStyle = '#7fb6c9'; g.fillRect(0, Y(4) + 2, 144, 10);
  g.strokeStyle = '#6b4a2c'; g.lineWidth = 1.6; g.beginPath();
  for (let r = 0; r < 10; r++) { g.moveTo(X(0), Y(r)); g.lineTo(X(8), Y(r)); }
  for (let c = 0; c < 9; c++) for (const r of [0, 5]) { g.moveTo(X(c), Y(r)); g.lineTo(X(c), Y(r + 4)); }
  for (const r of [0, 7]) { g.moveTo(X(3), Y(r)); g.lineTo(X(5), Y(r + 2)); g.moveTo(X(5), Y(r)); g.lineTo(X(3), Y(r + 2)); }
  g.stroke();
});
export const squares = (light: string, dark: string): HTMLCanvasElement => canvas(128, 128, (g) => { for (let i = 0; i < 64; i++) { g.fillStyle = (i + (i >> 3)) % 2 ? dark : light; g.fillRect((i % 8) * 16, (i >> 3) * 16, 16, 16); } });
export const lines = (ground: string, line: string, n: number): HTMLCanvasElement => canvas(144, 144, (g) => {
  const at = (i: number): number => 10 + (i * 124) / (n - 1);
  g.fillStyle = ground; g.fillRect(0, 0, 144, 144); g.strokeStyle = line; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < n; i++) { g.moveTo(at(0), at(i)); g.lineTo(at(n - 1), at(i)); g.moveTo(at(i), at(0)); g.lineTo(at(i), at(n - 1)); } g.stroke();
});
/** A sign on a light ground, for what lies or stands there: a piece or a tile. */
export const mark = (s: string, color: string, ground: string): HTMLCanvasElement => canvas(64, 64, (g) => { g.fillStyle = ground; g.fillRect(0, 0, 64, 64); write(g, s, 32, 33, 50, color, 58); });
/** A cut stone in its cell: the side to the light is bright, and the middle mirrors a window. */
export const gem = (n: number): HTMLCanvasElement => canvas(80, 80, (g) => {
  const [dark, mid, light, high] = [['#7a0022', '#e81040', '#ff5a70', '#ffd0cc'], ['#b04a00', '#ffb000', '#ffe040', '#fffbc4'], ['#00563a', '#00b455', '#4df090', '#d6ffe2'], ['#0a2a9c', '#1a70f5', '#5cbcff', '#d2f1ff'], ['#4a0fa3', '#9a3cff', '#cc84ff', '#f6e2ff']][n];
  const ring = (k: number, far: (i: number) => number): [number, number][] => Array.from({ length: k }, (_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / k; return [Math.cos(a) * far(i), Math.sin(a) * far(i)]; });
  const p = [[[0, -15], [9, -27], [22, -27], [30, -17], [30, -4], [0, 27], [-30, -4], [-30, -17], [-22, -27], [-9, -27]], ring(10, (i) => (i % 2 ? 17 : 32)), [[-18, -26], [18, -26], [26, -18], [26, 18], [18, 26], [-18, 26], [-26, 18], [-26, -18]], [[-22, -26], [22, -26], [30, -18], [30, 8], [22, 16], [0, 16], [-16, 29], [-16, 16], [-22, 16], [-30, 8], [-30, -18]], [[-17, -26], [17, -26], [31, -8], [0, 28], [-31, -8]]][n] as [number, number][];
  const way = (f: number, x = 0, y = 0): void => { g.beginPath(); for (const [a, b] of p) g.lineTo(x + a * f, y - 2 + (b + 2) * f); g.closePath(); };
  g.fillStyle = '#3c1a5a'; g.fillRect(0, 0, 80, 80); g.fillStyle = '#6a2f95'; g.fillRect(3, 3, 74, 74); g.fillStyle = '#552b78'; g.fillRect(6, 6, 71, 71);
  g.translate(40, 39); g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = '#1a0b24'; g.lineWidth = 6; way(1, 0, 4); g.fill(); g.stroke(); way(1); g.stroke(); g.fillStyle = dark; way(1, 0, 4); g.fill();
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], x = b[1] - a[1], y = a[0] - b[0], lit = (-x * 0.55 - y * 0.83) / Math.hypot(x, y); g.fillStyle = lit > 0.6 ? high : lit > 0.1 ? light : lit > -0.4 ? mid : dark; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(b[0] * 0.7, b[1] * 0.7); g.lineTo(a[0] * 0.7, a[1] * 0.7); g.fill(); });
  g.fillStyle = mid; way(0.72); g.fill(); g.save(); way(0.72); g.clip(); g.fillStyle = light; g.beginPath(); g.moveTo(-26, 16); g.lineTo(0, -30); g.lineTo(14, -30); g.lineTo(-12, 16); g.fill(); g.restore();
});
/** A tab with a plain shape on it. */
export const tab = (n: number): HTMLCanvasElement => canvas(72, 72, (g) => {
  g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 72, 72); g.fillStyle = ['#e8483f', '#2f9e77', '#4f6fe0', '#f0a020', '#8a5bd0'][n]; g.beginPath();
  if (n === 0) g.arc(36, 36, 21, 0, 7); else if (n === 1) { g.moveTo(36, 12); g.lineTo(60, 56); g.lineTo(12, 56); } else if (n === 2) g.rect(16, 16, 40, 40); else if (n === 3) { g.moveTo(36, 9); g.lineTo(61, 36); g.lineTo(36, 63); g.lineTo(11, 36); } else { g.rect(28, 12, 16, 48); g.rect(12, 28, 48, 16); }
  g.fill();
});
export const cross = (): HTMLCanvasElement => canvas(96, 96, (g) => {
  g.fillStyle = '#e8483f'; g.fillRect(0, 0, 96, 96);
  g.strokeStyle = '#fff'; g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.moveTo(26, 26); g.lineTo(70, 70); g.moveTo(70, 26); g.lineTo(26, 70); g.stroke();
});
const PIPS = ['♥', '♠', '♦', '♣'];
export const card = (sign: string, suit: number): HTMLCanvasElement => canvas(64, 90, (g) => {
  g.fillStyle = '#fffdf5'; g.fillRect(0, 0, 64, 90); g.strokeStyle = '#c9bda8'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 61, 87);
  const c = suit % 2 ? '#2b2238' : '#e02c3f';
  write(g, sign, 32, 28, 40, c, 54);
  g.font = '40px system-ui, sans-serif'; g.fillText(`${PIPS[suit]}\uFE0E`, 32, 66);
});
export const cardBack = (color: string): HTMLCanvasElement => canvas(64, 90, (g) => {
  g.fillStyle = '#fffdf5'; g.fillRect(0, 0, 64, 90); g.fillStyle = color; g.fillRect(5, 5, 54, 80);
  g.fillStyle = '#fff5'; for (let i = 0; i < 40; i++) if ((i + Math.floor(i / 5)) % 2) g.fillRect(8 + (i % 5) * 10, 8 + Math.floor(i / 5) * 9.5, 9, 8);
});
/** The prize wheel, with its first field to the right of the top. Each field is as wide as its chance, and says what is there. */
export const wheel = (size = 384): HTMLCanvasElement => canvas(size, size, (g) => {
  const R = size / 2, pics: Record<string, HTMLCanvasElement> = { coins: coin(), cookies: cookie(), drink: cup(1), tool: icon('confetti'), wear: icon('shirt'), jackpot: icon('crown') };
  g.translate(R, R);
  g.fillStyle = '#2b1626'; g.beginPath(); g.arc(0, 0, R * 0.99, 0, 7); g.fill();
  g.fillStyle = '#e0a94e'; g.beginPath(); g.arc(0, 0, R * 0.965, 0, 7); g.fill();
  let from = 0;
  for (const f of FIELDS) {
    const a = (from / 100) * Math.PI * 2 - Math.PI / 2, b = ((from += f.share) / 100) * Math.PI * 2 - Math.PI / 2, m = (a + b) / 2;
    g.fillStyle = f.paint; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.87, a, b); g.closePath(); g.fill();
    g.strokeStyle = '#2b1626'; g.lineWidth = R * 0.018; g.stroke();
    g.save(); g.rotate(m + Math.PI / 2);
    const wide = Math.min(R * 0.27, (b - a) * R * 0.68 * 0.86), p = pics[f.kind], k = Math.min(wide / p.width, (R * 0.27) / p.height), num = f.kind === 'coins' || f.kind === 'cookies';
    g.imageSmoothingEnabled = p.width > 60;
    g.drawImage(p, (-p.width * k) / 2, -R * (num ? 0.7 : 0.66) - (p.height * k) / 2, p.width * k, p.height * k);
    if (num) write(g, String(f.n), 0, -R * 0.44, R * 0.15, '#fff', wide * 1.2);
    g.restore();
  }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.fillStyle = i % 2 ? '#fff3cf' : '#ff8f5a'; g.beginPath(); g.arc(Math.cos(a) * R * 0.918, Math.sin(a) * R * 0.918, R * 0.026, 0, 7); g.fill(); }
  g.fillStyle = '#2b1626'; g.beginPath(); g.arc(0, 0, R * 0.2, 0, 7); g.fill();
  g.fillStyle = '#ffe9c7'; g.beginPath(); g.arc(0, 0, R * 0.165, 0, 7); g.fill();
  g.imageSmoothingEnabled = false; const t = icon('ticket'), k = (R * 0.22) / t.width; g.drawImage(t, -R * 0.11, (-t.height * k) / 2, R * 0.22, t.height * k);
});
/** A soap bubble. */
export const soap = (): HTMLCanvasElement => canvas(64, 64, (g) => {
  g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 27, 0, 7); g.stroke(); g.strokeStyle = '#7fd8f0'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 26, 0.3, 2.6); g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(22, 20, 7, 4, -0.8, 0, 7); g.fill();
});
export const bubble = (): HTMLCanvasElement => canvas(96, 96, (g) => {
  g.fillStyle = '#1b3d7a'; g.beginPath(); g.arc(48, 46, 44, 0, 7); g.fill(); g.beginPath(); g.moveTo(14, 66); g.lineTo(10, 94); g.lineTo(44, 84); g.fill();
  g.fillStyle = '#4f9cff'; g.beginPath(); g.arc(48, 46, 37, 0, 7); g.fill();
  g.fillStyle = '#fff'; for (const x of [30, 48, 66]) { g.beginPath(); g.arc(x, 47, 6, 0, 7); g.fill(); }
});
export const ball = (kind: 'hoop' | 'foot'): HTMLCanvasElement => canvas(64, 64, (g) => {
  g.fillStyle = '#2b1a20'; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill();
  g.fillStyle = kind === 'hoop' ? '#f08a2c' : '#fff'; g.beginPath(); g.arc(32, 32, 27, 0, 7); g.fill();
  g.strokeStyle = g.fillStyle = '#2b1a20'; g.lineWidth = 3.5;
  if (kind === 'hoop') { g.beginPath(); g.moveTo(5, 32); g.lineTo(59, 32); g.moveTo(32, 5); g.lineTo(32, 59); g.stroke(); g.beginPath(); g.arc(4, 32, 19, -1, 1); g.stroke(); g.beginPath(); g.arc(60, 32, 19, 2.1, 4.2); g.stroke(); }
  else { g.beginPath(); g.arc(32, 32, 9, 0, 7); g.fill(); for (let i = 0; i < 5; i++) { const a = i * 1.257 - 1.57; g.beginPath(); g.arc(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24, 5, 0, 7); g.fill(); } }
});
export const glow = (color: string): HTMLCanvasElement => canvas(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 63);
  r.addColorStop(0, color); r.addColorStop(1, `${color.slice(0, 7)}00`);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
export const ring = (color: string): HTMLCanvasElement => canvas(128, 128, (g) => { for (const [c, w] of [['#2b1a30', 19], [color, 11]] as [string, number][]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(64, 64, 53, 0, 7); g.stroke(); } });
export const arrow = (): HTMLCanvasElement => canvas(96, 96, (g) => {
  g.beginPath(); for (const [x, y] of [[48, 88], [10, 44], [32, 44], [32, 8], [64, 8], [64, 44], [86, 44]]) g.lineTo(x, y); g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#2b1a30'; g.stroke(); g.fillStyle = '#ffd447'; g.fill();
});

// ---- the floor ------------------------------------------------------------------------------------
export interface Look { paint: string; name?: string }
/** What the parts of the hall are called, in large letters on the floor where one goes to them. */
export type Zones = Record<Zone, string>;
/** `px` is how many pixels go to one unit. */
export function floor(px: number, looks: Record<string, Look>, zones: Zones, [left, top, wide, deep]: Area = [0, 0, W, D]): HTMLCanvasElement {
  return canvas(wide * px, deep * px, (g) => {
    g.scale(px, px); g.translate(-left, -top);
    const inside = (n: 0 | 1 | 2, fn: () => void) => { g.save(); g.beginPath(); region(g, n); g.clip('evenodd'); fn(); g.restore(); };
    /** Slabs of polished marble with a gold joint. */
    const marble = (x: number, z: number, w: number, d: number, size: number, tones: string[], vein: string) => {
      for (let r = 0; r * size < d; r++) for (let c = 0; c * size < w; c++) {
        const [sx, sz] = [x + c * size, z + r * size]; if (sx > left + wide || sx + size < left || sz > top + deep || sz + size < top) continue;
        g.fillStyle = tones[Math.floor(chance(c, r, 4) * tones.length)]; g.fillRect(sx, sz, size + 0.02, size + 0.02);
        g.strokeStyle = vein; g.lineWidth = 0.05;
        for (let n = 0; n < 2; n++) { const u = chance(c, r, n) * size, v = chance(c, r, n + 5) * size; g.beginPath(); g.moveTo(sx + u, sz); g.quadraticCurveTo(sx + v, sz + size * 0.4, sx + (u + v) / 2, sz + size); g.stroke(); }
        g.strokeStyle = '#c9a25a66'; g.lineWidth = 0.05; g.strokeRect(sx, sz, size, size);
      }
    };
    const GOLD = '#e3b45c', DARK = '#3b1a26', WINE = '#7d2436', LIGHT = ['#f1e5d0', '#ecdec5', '#f5ebda', '#e8d8bd'];
    const yarns = carpets(LOOK.carpet);
    g.fillStyle = '#1d0f22'; g.fillRect(left, top, wide, deep);
    // Every part has its own carpet, with two lines of gold along its edges.
    ((ROOM ? [[0, yarns.east]] : [[2, yarns.west], [1, yarns.middle], [0, yarns.east]]) as [0 | 1 | 2, Yarn][]).forEach(([n, yarn]) => inside(n, () => {
      const z = Math.max(0, Math.floor(top / REPEAT) * REPEAT), x = Math.max(0, Math.floor(left / REPEAT) * REPEAT);
      carpet(g, x, z, left + wide - x, top + deep - z, yarn);
      if (n === 1) for (const [s, other] of [[-1, yarns.puzzle], [1, yarns.sport]] as [number, Yarn][]) {
        // From where its first bay begins to the near end of the front row.
        const edge = (from: number): [number, number] => { const a = CUT[+(s > 0)]; return [MID + s * Math.sin(a) * from, MIDZ - Math.cos(a) * from]; };
        g.save(); g.beginPath(); g.moveTo(...edge(20)); g.lineTo(...edge(70)); g.lineTo(MID + s * 70, MIDZ - 30); g.lineTo(MID + s * 70, MIDZ + END + 1); g.lineTo(MID, MIDZ + END + 1); g.closePath(); g.clip();
        carpet(g, x, z, left + wide - x, top + deep - z, other); g.restore();
        for (const [c, l] of [[DARK, 0.9], [GOLD, 0.5], [other[0], 0.2]] as [string, number][]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(...edge(20)); g.lineTo(...edge(70)); g.stroke(); }
      }
      for (const [c, l] of [[DARK, 3.4], [GOLD, 2.3], [yarn[0], 2], [GOLD, 1.3], [DARK, 1.1]] as [string, number][]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); region(g, n); g.stroke(); }
    }));
    const { x: ax, z: az, r: ar } = ATRIUM, oval = (c: string, a: number, b: number) => { g.fillStyle = c; g.beginPath(); g.ellipse(ax, az, a, b, 0, 0, 7); g.fill(); };
    if (ROOM) { // A mat of marble behind the door.
      const w = 3.4, z = D - 4.6; g.fillStyle = DARK; g.fillRect(MID - w - 0.4, z - 0.4, w * 2 + 0.8, 5); g.fillStyle = GOLD; g.fillRect(MID - w - 0.2, z - 0.2, w * 2 + 0.4, 5);
      g.save(); g.beginPath(); g.rect(MID - w, z, w * 2, 5); g.clip(); marble(MID - w, z, w * 2, 5, 1.7, LIGHT, '#cdb48a55'); g.restore();
      g.fillStyle = WINE; g.fillRect(MID - 2.4, z, 4.8, 5); g.fillStyle = '#b72c44'; g.fillRect(MID - 2.15, z, 4.3, 5);
    } else {
    // The walk from the door, and the marble around the fountain.
    const walk = 4.7, from = az + 9, to = D;
    oval(DARK, 17.4, 12.3); oval(GOLD, 17, 11.9); oval(WINE, 16.6, 11.5); oval(GOLD, 16.2, 11.1);
    g.fillStyle = DARK; g.fillRect(MID - walk - 0.5, from, walk * 2 + 1, to - from); g.fillStyle = GOLD; g.fillRect(MID - walk - 0.3, from, walk * 2 + 0.6, to - from);
    g.save(); g.beginPath(); g.ellipse(ax, az, 16, 10.9, 0, 0, 7); g.rect(MID - walk, from, walk * 2, to - from); g.clip();
    marble(ax - 16, az - 11, 32, to - az + 11, 2, LIGHT, '#cdb48a55');
    g.restore();
    g.fillStyle = GOLD; g.fillRect(MID - 2.9, az + 10.2, 5.8, to); g.fillStyle = WINE; g.fillRect(MID - 2.72, az + 10.2, 5.44, to); g.fillStyle = '#b72c44'; g.fillRect(MID - 2.4, az + 10.2, 4.8, to);
    // A star of two colours around the water.
    for (const [r, c] of [[ar + 0.5, DARK], [ar + 0.25, GOLD], [ar, WINE]] as [number, string][]) oval(c, r, r * 0.86);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, b = ((i + 1) / 24) * Math.PI * 2; g.fillStyle = i % 2 ? '#b72c44' : '#e3b45c'; g.beginPath(); g.ellipse(ax, az, ar - 0.2, (ar - 0.2) * 0.86, 0, a, b); g.ellipse(ax, az, 5, 4.6, 0, b, a, true); g.fill(); }
    oval(DARK, 5.1, 4.7); oval(GOLD, 4.9, 4.5); oval('#ecdec5', 4.6, 4.2);
    // Whose house it is, let into the floor behind the door, as wide as the walk.
    { const [w, d] = [walk * 2 + 1.6, 3.7], x = MID - w / 2, z = az + 20.6;
      for (const [n, c] of [[0, DARK], [0.18, GOLD], [0.38, WINE], [0.54, GOLD], [0.62, WINE]] as [number, string][]) { g.fillStyle = c; g.beginPath(); g.roundRect(x + n, z + n, w - n * 2, d - n * 2, d / 2); g.fill(); }
      g.save(); g.translate(MID, z + d / 2 + 0.1); g.scale(1 / 40, 1 / 40); write(g, 'Browsiege', 0, 5, 92, '#5a2630', (w - 2) * 40); write(g, 'Browsiege', 0, 0, 92, '#ffe09a', (w - 2) * 40); g.restore(); }
    }
    // A rug for every game, in its own colour.
    const seen = (p: { x: number; z: number; w: number; d: number }) => p.x + p.w > left && p.x - p.w < left + wide && p.z + p.d > top && p.z - p.d < top + deep;
    for (const p of PLACES) {
      const paint = looks[p.of]?.paint ?? '#35203a', [x, z] = [p.x - p.w / 2, p.z - p.d / 2];
      if (p.of === 'exit' || !seen(p)) continue;
      const box = (n: number, c: string) => { g.fillStyle = c; g.beginPath(); g.roundRect(x + n, z + n, p.w - n * 2, p.d - n * 2, 0.35); g.fill(); };
      g.fillStyle = '#0003'; g.beginPath(); g.roundRect(x + 0.08, z + 0.12, p.w, p.d, 0.35); g.fill();
      if (p.of === 'hoops' || p.of === 'football') { const u = upright(p); g.save(); g.translate(p.x, p.z); g.rotate((-p.turn * Math.PI) / 2); court(g, p.of, -u.w / 2, -u.d / 2, u.w, u.d); g.restore(); }
      else {
        box(0, DARK); box(0.14, GOLD); box(0.34, shade(paint, -0.25)); box(0.5, paint);
        g.save(); g.beginPath(); g.rect(x + 0.5, z + 0.5, p.w - 1, p.d - 1); g.clip();
        g.fillStyle = shade(paint, 0.07); for (let i = -8; i < 16; i += 1.1) { g.beginPath(); g.moveTo(x + i, z); g.lineTo(x + i + 0.5, z); g.lineTo(x + i + 0.5 + p.d, z + p.d); g.lineTo(x + i + p.d, z + p.d); g.fill(); }
        g.restore();
      }
    }
    for (const p of VACANT) { const [x, z] = [p.x - p.w / 2, p.z - p.d / 2]; for (const [n, c] of [[0, DARK], [0.14, GOLD], [0.34, '#4a2a36'], [0.7, GOLD], [0.78, '#4a2a36']] as [number, string][]) { g.fillStyle = c; g.beginPath(); g.roundRect(x + n, z + n, p.w - n * 2, p.d - n * 2, 0.35); g.fill(); } }
    for (const { zone, x, z, w } of SAYS) { if (!seen({ x, z, w, d: 3 })) continue; g.save(); g.translate(x, z); g.scale(1 / 40, 1 / 40); write(g, zones[zone], 0, 3, 74, '#4a1524', w * 40); write(g, zones[zone], 0, 0, 74, '#ffe09a', w * 40); g.restore(); }
    // Pools of light, and dusk along the far wall.
    g.globalCompositeOperation = 'soft-light';
    for (const p of [...PLACES, ...(ar ? [{ x: ax, z: az, w: 20, d: 20 }] : [])]) { if (!seen({ ...p, d: p.w })) continue; const l = g.createRadialGradient(p.x, p.z, 0.5, p.x, p.z, p.w * 0.8); l.addColorStop(0, '#fff8'); l.addColorStop(1, '#fff0'); g.fillStyle = l; g.fillRect(p.x - p.w, p.z - p.w, p.w * 2, p.w * 2); }
    g.globalCompositeOperation = 'source-over';
    inside(2, () => { g.strokeStyle = '#1b0d2226'; for (const l of [1.5, 3, 4.5]) { g.lineWidth = l; g.beginPath(); outline(g, 2); g.stroke(); } });
  });
}
/** The sets of carpets one can choose from: the back row, the front row, the floor, and the corners of the small games and of the sports. The first is that of the house. */
export const CARPETS: Record<'west' | 'middle' | 'east' | 'puzzle' | 'sport', Yarn>[] = [
  { west: YARNS.west, middle: ['#4b2045', '#6d3762', '#dcae5c'], east: YARNS.east, puzzle: YARNS.puzzle, sport: YARNS.sport },
  { west: ['#123352', '#24567f', '#9fd8ef'], middle: ['#15506b', '#2b7490', '#a5e3ee'], east: ['#1b3f7a', '#3763a6', '#b8d6f5'], puzzle: ['#0f5f66', '#26868c', '#a8ece0'], sport: ['#2f3b85', '#5261ad', '#c5cdf8'] },
  { west: ['#1e3d2b', '#356247', '#d8c36a'], middle: ['#3d4a1f', '#637334', '#e0cc74'], east: ['#1f5138', '#3a7a56', '#e3c86a'], puzzle: ['#17494a', '#2f7070', '#dcc870'], sport: ['#5a4318', '#83662d', '#f0d27a'] },
  { west: ['#6b2f5e', '#96508a', '#ffd6ea'], middle: ['#8a3a5e', '#b55f86', '#ffdfe9'], east: ['#a8456a', '#cf6f92', '#ffe6d9'], puzzle: ['#5a4390', '#8067b8', '#e9dcff'], sport: ['#a85a3c', '#cf8160', '#ffe7c9'] },
  { west: ['#17141f', '#2c2738', '#c9a552'], middle: ['#231b2b', '#3b3047', '#c9a552'], east: ['#1b1b22', '#33333d', '#d8b45c'], puzzle: ['#14202c', '#263848', '#c9a552'], sport: ['#2a2018', '#44362a', '#d8b45c'] },
  { west: ['#8a6a48', '#a98a63', '#fff0cf'], middle: ['#9a7350', '#ba9470', '#fff0cf'], east: ['#b08a5c', '#cda97c', '#fff6df'], puzzle: ['#6f8a86', '#8faaa5', '#fff6df'], sport: ['#a5683f', '#c68a60', '#fff0cf'] },
];
/** Those with this number, also out of a mod. */
export function carpets(n: number): (typeof CARPETS)[number] { const own = WEAVES[n - OWN]; if (!own) return CARPETS[n] ?? CARPETS[0]; const [east, middle, west, puzzle, sport] = own.yarns as unknown as Yarn[]; return { west, middle, east, puzzle, sport }; }
/** The edge of one of the parts, from its near end on the left around to the right. */
function outline(g: Ctx, n: 0 | 1 | 2): void { if (ROOM) { g.rect(0, 0, W, D - 0.6); return; } const r = RINGS[n]; g.moveTo(MID - r.x, MIDZ + END); g.lineTo(MID - r.x, MIDZ); g.ellipse(MID, MIDZ, r.x, r.z, 0, Math.PI, Math.PI * 2); g.lineTo(MID + r.x, MIDZ + END); }
/** A part by itself, for `evenodd`: a row without what is inside of it, or the floor of the hall. */
export function region(g: Ctx, n: 0 | 1 | 2): void {
  outline(g, n); if (ROOM) return;
  if (n) { g.closePath(); outline(g, (n - 1) as 0 | 1); g.closePath(); return; }
  const r = RINGS[2].x; g.lineTo(MID + r, MIDZ + END);
  for (let i = 1; i < 60; i++) { const c = Math.cos((i / 60) * Math.PI), u = Math.sign(c) * Math.sqrt(Math.abs(c)) * r; g.lineTo(MID + u, MIDZ + brink(u)); }
  g.lineTo(MID - r, MIDZ + END); g.closePath();
}
function court(g: Ctx, id: string, x: number, z: number, w: number, d: number): void {
  const green = id === 'football';
  g.fillStyle = '#ffe9c7'; g.fillRect(x, z, w, d);
  for (let i = 0; i < 10; i++) { g.fillStyle = green ? (i % 2 ? '#4a9c4e' : '#55aa57') : i % 2 ? '#d99a5b' : '#e0a569'; g.fillRect(x + 0.12 + (i * (w - 0.24)) / 10, z + 0.12, (w - 0.24) / 10 + 0.02, d - 0.24); }
  g.strokeStyle = '#fff'; g.lineWidth = 0.1;
  const [cx, cz] = [x + w / 2, z + d / 2 + 0.4];
  g.strokeRect(x + 0.5, z + 0.9, w - 1, d - 1.4);
  g.beginPath(); g.moveTo(cx, z + 0.9); g.lineTo(cx, z + d - 0.5); g.stroke();
  g.beginPath(); g.arc(cx, cz, 1, 0, 7); g.stroke();
  for (const s of [-1, 1]) {
    const e = cx + s * (w / 2 - 0.5);
    if (green) g.strokeRect(Math.min(e, e - s * 1.3), cz - 1.3, 1.3, 2.6);
    else { g.fillStyle = '#7a3fb0'; g.fillRect(Math.min(e, e - s * 1.9), cz - 0.9, 1.9, 1.8); g.strokeRect(Math.min(e, e - s * 1.9), cz - 0.9, 1.9, 1.8); g.beginPath(); g.arc(e, cz, 2.5, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); }
  }
}
