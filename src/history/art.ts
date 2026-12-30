// The pictures of the island: dinosaurs, plants, stones and buildings. Everything is drawn once,
// with shapes, onto a small canvas, and then turned into hard pixels with a dark edge, so that it
// sits next to the pixel animals of the other games.

type Ctx = CanvasRenderingContext2D;
export interface Pic { img: HTMLCanvasElement; w: number; h: number; ax: number; ay: number }

const INK = '#1d1230';

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

/** Draws with `draw`, keeps only full pixels and puts a dark edge around them. (ax, ay) is where it stands. */
export function pix(w: number, h: number, ax: number, ay: number, draw: (g: Ctx) => void, edge = INK): Pic {
  const [src, g] = canvas(w, h);
  draw(g);
  const from = g.getImageData(0, 0, w, h);
  const [img, o] = canvas(w, h);
  const to = o.createImageData(w, h);
  const ink = [1, 3, 5].map((i) => parseInt(edge.slice(i, i + 2), 16));
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && from.data[(y * w + x) * 4 + 3] > 127;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (solid(x, y)) {
      // Eight steps per colour, so that the soft edges between two shapes do not look blurred.
      for (let k = 0; k < 3; k++) to.data[i + k] = Math.min(255, Math.round(from.data[i + k] / 12) * 12);
      to.data[i + 3] = 255;
    } else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
      for (let k = 0; k < 3; k++) to.data[i + k] = ink[k];
      to.data[i + 3] = 255;
    }
  }
  o.putImageData(to, 0, 0);
  void src;
  return { img, w, h, ax, ay };
}

export function flip(p: Pic): Pic {
  const [img, g] = canvas(p.w, p.h);
  g.translate(p.w, 0);
  g.scale(-1, 1);
  g.drawImage(p.img, 0, 0);
  return { ...p, img, ax: p.w - p.ax };
}

const poly = (g: Ctx, color: string, ...pts: number[]) => {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.fill();
};
const oval = (g: Ctx, color: string, x: number, y: number, rx: number, ry: number, turn = 0) => {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  g.fill();
};
const box = (g: Ctx, color: string, x: number, y: number, w: number, h: number) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
/** A thick bent line that gets thinner: necks and tails. */
const limb = (g: Ctx, color: string, pts: number[], from: number, to: number) => {
  const n = 26;
  const [x0, y0, x1, y1, x2, y2] = pts;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = (1 - t) * (1 - t);
    const b = 2 * t * (1 - t);
    const r = from + (to - from) * t;
    oval(g, color, a * x0 + b * x1 + t * t * x2, a * y0 + b * y1 + t * t * y2, r, r);
  }
};
const eye = (g: Ctx, x: number, y: number, iris: string, big = 3) => { box(g, '#fff6df', x, y, big + 1, big); box(g, iris, x + 1, y, big, big); box(g, INK, x + 2, y, big - 1, big); };

// step: 0 stands, 1 and 2 are the two ends of a stride. bite: the mouth is open.
export type Dino = 'scroll' | 'quick' | 'horn' | 'cache';

/** Small, runs in packs. An arrow for a crest, stripes that point forward. */
function quick(g: Ctx, step: number, bite: boolean) {
  const s = [0, 5, -5][step];
  limb(g, '#d9682f', [30, 27, 14, 28, 3, 15 + step], 6, 1.5);
  poly(g, '#a94a22', 36 - s, 30, 42 - s, 30, 41 - s * 1.4, 40, 45 - s * 1.4, 43, 37 - s * 1.4, 43);
  oval(g, '#ef8a3c', 34, 26, 12, 8, -0.2);
  oval(g, '#ffd58a', 37, 30, 9, 4, -0.2);
  limb(g, '#ef8a3c', [42, 23, 49, 20, 48, 12], 6, 4);
  poly(g, '#ef8a3c', 30 + s, 29, 38 + s, 29, 37 + s * 1.4, 39, 42 + s * 1.4, 43, 33 + s * 1.4, 43);
  for (const x of [24, 30, 36]) poly(g, '#7a4fd0', x, 19, x + 4, 23, x, 28, x - 2, 28, x + 1, 23, x - 2, 19);
  oval(g, '#ef8a3c', 51, 11, 8, 6);
  poly(g, '#ef8a3c', 52, 7, 65, bite ? 7 : 10, 65, 13, 52, 14);
  if (bite) { poly(g, '#d9682f', 50, 15, 62, 19, 61, 22, 49, 18); poly(g, '#fff6df', 56, 13, 58, 17, 60, 13, 62, 16, 64, 13); } else { poly(g, '#d9682f', 51, 14, 63, 14, 62, 17, 50, 17); box(g, '#fff6df', 58, 14, 2, 2); box(g, '#fff6df', 62, 14, 1, 2); }
  poly(g, '#7a4fd0', 50, 6, 40, 1, 43, 7, 38, 11, 48, 12);
  eye(g, 51, 8, '#ffe14a');
  poly(g, '#a94a22', 44, 27, 50, 30, 53, 28, 51, 33, 43, 31);
}

/** Tall and harmless. Its back is a page to scroll, with a slider on the neck. */
function scroll(g: Ctx, step: number, bite: boolean) {
  const s = [0, 4, -4][step];
  limb(g, '#3f9e8f', [32, 74, 12, 76, 3, 90], 11, 2);
  for (const [x, d] of [[40, -s], [72, s]]) box(g, '#2f7d74', x + d, 82, 9, 25);
  oval(g, '#57bfa9', 54, 72, 30, 18);
  oval(g, '#c9f0cf', 56, 81, 22, 9);
  limb(g, '#57bfa9', [76, 66, 96, 56, 90, bite ? 34 : 20], 12, 6);
  for (const [x, d] of [[33, s], [64, -s]]) { box(g, '#57bfa9', x + d, 80, 10, 27); box(g, '#c9f0cf', x + d, 104, 10, 3); }
  const y = bite ? 32 : 18;
  oval(g, '#57bfa9', 95, y, 10, 7);
  oval(g, '#8adbc2', 102, y + 2, 7, 5);
  box(g, '#2f7d74', 99, y + 4, 9, 1);
  eye(g, 94, y - 4, '#6b3fc0');
  oval(g, '#ffb35c', 88, y - 6, 4, 3);
  for (const [x, w] of [[36, 22], [33, 30], [38, 18]].entries()) box(g, '#7a4fd0', w[0], 60 + x * 5, w[1], 3);
}

/** Heavy, minds its own business until it is hit. Its frill is a row of bookmarks. */
function horn(g: Ctx, step: number, bite: boolean) {
  const s = [0, 4, -4][step];
  const d = bite ? 5 : 0;
  limb(g, '#4a62b8', [22, 34, 10, 34, 3, 44], 9, 2);
  for (const [x, k] of [[22, -s], [48, s]]) box(g, '#38488f', x + k, 44, 9, 15);
  oval(g, '#6a86dd', 38, 34, 25, 17);
  oval(g, '#b9c9ff', 38, 44, 18, 6);
  for (const [x, k] of [[17, s], [43, -s]]) { box(g, '#6a86dd', x + k, 42, 10, 17); box(g, '#b9c9ff', x + k, 57, 10, 2); }
  const flags = ['#e8506a', '#ffc94d', '#7a4fd0'];
  flags.forEach((c, i) => { g.save(); g.translate(60, 30 + d); g.rotate(-1.15 + i * 0.62); poly(g, c, -6, -8, -6, -28, 0, -23, 6, -28, 6, -8); g.restore(); });
  oval(g, '#6a86dd', 66, 34 + d, 13, 11);
  poly(g, '#8ea6f0', 70, 30 + d, 82, 38 + d, 78, 45 + d, 66, 45 + d);
  poly(g, '#fff6df', 68, 26 + d, 74, 29 + d, 85, 14 + d);
  poly(g, '#fff6df', 78, 33 + d, 82, 37 + d, 87, 28 + d);
  eye(g, 67, 32 + d, '#e8506a');
}

/** The big one. Pages it has swallowed are stacked on its back. */
function cache(g: Ctx, step: number, bite: boolean) {
  const s = [0, 8, -8][step];
  limb(g, '#4b2d86', [58, 74, 28, 74, 4, 50 + step * 3], 20, 3);
  poly(g, '#38206a', 74 - s, 84, 92 - s, 82, 88 - s, 108, 100 - s, 118, 74 - s, 118);
  oval(g, '#6b43b8', 72, 66, 33, 25, -0.25);
  oval(g, '#e7b8f2', 82, 78, 22, 13, -0.35);
  limb(g, '#6b43b8', [92, 54, 108, 48, 110, 34], 20, 15);
  poly(g, '#6b43b8', 54 + s, 74, 80 + s, 78, 76 + s, 106, 90 + s, 118, 60 + s, 118, 62 + s, 100);
  for (const k of [0, 6, 12]) box(g, '#fff6df', 74 + s + k, 115, 4, 3);
  for (const [i, [x, y, w]] of [[38, 46, 22], [52, 36, 26], [70, 28, 22]].entries()) {
    g.save(); g.translate(x, y); g.rotate(-0.4 + i * 0.12);
    box(g, '#f4ecff', 0, 0, w, 17); box(g, ['#e8506a', '#3f8fe0', '#ffc94d'][i], 0, 0, w, 5); box(g, '#b9a5dc', 3, 8, w - 8, 2); box(g, '#b9a5dc', 3, 12, w - 12, 2);
    g.restore();
  }
  oval(g, '#6b43b8', 118, 28, 19, 15);
  poly(g, '#6b43b8', 116, 14, 134, bite ? 10 : 16, 153, bite ? 14 : 20, 155, bite ? 24 : 31, 116, bite ? 31 : 34);
  const y = bite ? 29 : 32;
  if (bite) { poly(g, '#8e1f4a', 116, 28, 152, 23, 146, 45, 114, 42); poly(g, '#4b2d86', 108, 38, 118, 42, 147, 44, 144, 51, 114, 50); for (let x = 126; x < 146; x += 7) poly(g, '#fff6df', x, 45, x + 2, 38, x + 5, 45); } else poly(g, '#4b2d86', 108, 34, 152, 32, 147, 40, 114, 43);
  for (let x = 122; x < 151; x += 7) poly(g, '#fff6df', x, y - (bite ? (x - 116) / 7 : 1), x + 3, y + 6 - (bite ? (x - 116) / 7 : 1), x + 6, y - (bite ? (x - 116) / 7 : 1));
  poly(g, '#4b2d86', 116, 14, 132, 16, 131, 20, 116, 18);
  eye(g, 122, 19, '#ff5a4a', 4);
  box(g, '#38206a', 148, bite ? 16 : 23, 3, 2);
  poly(g, '#4b2d86', 102, 62, 112, 66, 116, 62, 114, 71, 100, 70);
}

const MAKE: Record<Dino, [number, number, number, number, (g: Ctx, s: number, b: boolean) => void]> = {
  quick: [68, 46, 36, 43, quick], scroll: [112, 110, 54, 107, scroll], horn: [92, 62, 40, 59, horn], cache: [160, 121, 78, 118, cache],
};
/** Four pictures of each, facing right: standing, two steps, biting. */
export function dino(kind: Dino): Pic[] {
  const [w, h, ax, ay, draw] = MAKE[kind];
  return [[0, false], [1, false], [2, false], [0, true]].map(([s, b]) => pix(w, h, ax, ay, (g) => draw(g, s as number, b as boolean)));
}

/** Trees are loading bars that grew leaves: a banded trunk and square, stacked crowns. */
export const tree = (v: number): Pic => pix(70, 92, 35, 86, (g) => {
  poly(g, '#8a5836', 30, 86, 32, 40, 40, 40, 42, 86);
  for (let y = 48; y < 84; y += 8) box(g, '#6b4029', 31, y, 11, 2);
  const c = v % 2 ? ['#2f8a5a', '#46ad68', '#7fd07a'] : ['#23786a', '#349a7c', '#6cc794'];
  for (const [x, y, r] of [[18, 40, 15], [52, 38, 15], [35, 28, 21]]) oval(g, c[0], x, y, r, r * 0.8);
  for (const [x, y, r] of [[17, 36, 11], [51, 34, 11], [34, 22, 17]]) oval(g, c[1], x, y, r, r * 0.72);
  for (const [x, y] of [[14, 31], [28, 13], [38, 19], [50, 29], [24, 24]]) box(g, c[2], x, y, 7, 3);
});
export const stump = (): Pic => pix(24, 18, 12, 14, (g) => { box(g, '#6b4029', 5, 7, 14, 8); oval(g, '#d9a468', 12, 7, 7, 4); oval(g, '#a9713f', 12, 7, 3, 2); });
export const rock = (v: number): Pic => pix(50, 40, 25, 35, (g) => {
  poly(g, '#6d6790', 3, 35, 7, 15, 20, 4, 36, 7, 47, 22, 46, 35);
  poly(g, '#948fb8', 7, 15, 20, 4, 36, 7, 30, 18, 14, 22);
  poly(g, '#bcb8d8', 13, 13, 21, 6, 29, 8, 24, 14);
  if (v % 2) { box(g, '#524c74', 30, 24, 9, 2); box(g, '#524c74', 14, 28, 7, 2); }
});
export const bush = (ripe: boolean): Pic => pix(44, 34, 22, 30, (g) => {
  for (const [x, y, r] of [[13, 21, 10], [31, 21, 10], [22, 15, 12]]) oval(g, '#3c8f4c', x, y, r, r * 0.85);
  for (const [x, y, r] of [[12, 18, 7], [30, 18, 7], [21, 11, 9]]) oval(g, '#5cb558', x, y, r, r * 0.7);
  if (ripe) for (const [x, y] of [[9, 19], [17, 12], [25, 21], [33, 17], [26, 10], [16, 23]]) { box(g, '#e8506a', x, y, 4, 4); box(g, '#ffb0ba', x, y, 2, 1); }
});
export const wall = (): Pic => pix(42, 46, 21, 40, (g) => {
  for (const [i, x] of [2, 11, 20, 29].entries()) { poly(g, i % 2 ? '#a9713f' : '#bd844c', x, 40, x, 10, x + 4.5, 3 + (i % 2) * 2, x + 9, 10, x + 9, 40); box(g, '#8a5836', x + 7, 11, 2, 29); }
  for (const y of [15, 29]) box(g, '#e5c48a', 1, y, 38, 4);
});
export const spikes = (): Pic => pix(44, 32, 22, 26, (g) => {
  for (const x of [4, 14, 24, 34]) { poly(g, '#8a5836', x - 2, 26, x + 6, 26, x + 7, 6); poly(g, '#fff0cf', x + 3, 13, x + 7, 13, x + 8, 3); }
  box(g, '#6b4029', 1, 22, 41, 5);
});
export const fire = (n: number): Pic => pix(40, 44, 20, 38, (g) => {
  for (const x of [5, 12, 26, 33]) oval(g, '#7d7899', x, 36, 5, 4);
  poly(g, '#8a5836', 6, 33, 10, 29, 34, 36, 31, 40); poly(g, '#a9713f', 34, 33, 30, 29, 7, 36, 10, 40);
  const k = [0, 3, -2][n];
  poly(g, '#ff6a3a', 9, 31, 12, 19 - k, 17, 22, 20 + k, 4, 25, 17, 29, 14 + k, 31, 31);
  poly(g, '#ffb43a', 13, 31, 16, 24, 20, 13 + k, 25, 24, 27, 31);
  poly(g, '#fff0a0', 17, 31, 20, 22 - k, 23, 31);
}, '#3a1626');
export const turret = (): Pic => pix(50, 74, 25, 67, (g) => {
  poly(g, '#8a5836', 8, 67, 14, 30, 20, 30, 16, 67); poly(g, '#8a5836', 42, 67, 36, 30, 30, 30, 34, 67);
  poly(g, '#a9713f', 12, 54, 37, 44, 38, 48, 13, 58); box(g, '#6b4029', 21, 34, 8, 33);
  box(g, '#bd844c', 6, 26, 38, 8); box(g, '#e5c48a', 6, 26, 38, 2);
  box(g, '#5a4a86', 20, 14, 10, 13); limb(g, '#e5c48a', [38, 3, 46, 14, 38, 25], 2, 2);
  box(g, '#8a5836', 12, 12, 30, 5); poly(g, '#d8e4f5', 41, 10, 48, 14.5, 41, 19);
});
/** The mast on the beach. Every part put in lights one more bar. */
export const mast = (parts: number): Pic => pix(86, 150, 43, 142, (g) => {
  box(g, '#4d4670', 14, 128, 58, 14); box(g, '#6d6790', 14, 128, 58, 4);
  for (const [a, b] of [[22, 40], [64, 46]]) poly(g, '#8f8ab0', a, 128, b, 30, b + 4, 30, a + 5, 128);
  for (let y = 44; y < 126; y += 20) { const k = (y - 30) * 0.19; poly(g, '#bcb8d8', 42 - k, y, 45 + k, y, 45 + k, y + 3, 42 - k, y + 3); }
  box(g, '#bcb8d8', 41, 10, 4, 24);
  oval(g, '#e9e6f7', 43, 36, 14, 9, -0.5); oval(g, '#a9a4c8', 45, 38, 9, 5, -0.5);
  for (let i = 0; i < 3; i++) box(g, i < parts ? '#5cf08a' : '#2b2344', 26 + i * 12, 130 - i * 4 + 4, 8, 6 + i * 3);
  oval(g, parts > 2 ? '#5cf08a' : '#e8506a', 43, 9, 5, 5);
});
export const part = (): Pic => pix(26, 26, 13, 22, (g) => { box(g, '#2e9b6a', 4, 5, 18, 16); for (const p of [6, 11, 16]) { box(g, '#ffd35c', p, 2, 3, 3); box(g, '#ffd35c', p, 21, 3, 3); } box(g, '#1f3a4a', 8, 9, 10, 8); box(g, '#8ff0c0', 10, 11, 3, 2); });
export const raft = (): Pic => pix(110, 60, 55, 48, (g) => {
  for (let i = 0; i < 4; i++) { box(g, i % 2 ? '#a9713f' : '#bd844c', 6, 26 + i * 6, 98, 6); }
  box(g, '#f4ecff', 30, 5, 50, 30); box(g, '#3f8fe0', 30, 5, 50, 8); for (const [i, c] of ['#e8506a', '#ffc94d', '#5cf08a'].entries()) box(g, c, 33 + i * 6, 7, 4, 4);
  box(g, '#8a7fb0', 42, 20, 26, 3); box(g, '#b9a5dc', 46, 26, 18, 3);
});
export type Good = 'wood' | 'stone' | 'food';
export const good = (k: Good): Pic => pix(24, 24, 12, 20, (g) => {
  if (k === 'wood') { box(g, '#8a5836', 3, 12, 16, 7); oval(g, '#e5b47a', 19, 15.5, 3, 4); box(g, '#a9713f', 5, 5, 13, 7); oval(g, '#e5b47a', 18, 8.5, 3, 4); }
  if (k === 'stone') { poly(g, '#7d7899', 3, 20, 5, 9, 13, 4, 20, 10, 21, 20); poly(g, '#bcb8d8', 5, 9, 13, 4, 17, 8, 10, 12); }
  if (k === 'food') { oval(g, '#c8553d', 10, 10, 7, 7); oval(g, '#f08a5c', 9, 8, 4, 3); limb(g, '#fff0cf', [14, 14, 17, 17, 19, 19], 2, 2); oval(g, '#fff0cf', 20, 18, 2.5, 2.5); oval(g, '#fff0cf', 18, 20.5, 2.5, 2.5); }
});
export const gear = (k: 'tool' | 'bow' | 'coat'): Pic => pix(44, 44, 22, 40, (g) => {
  if (k === 'tool') { g.save(); g.translate(22, 22); g.rotate(0.7); box(g, '#a9713f', -3, -16, 6, 36); poly(g, '#d8e4f5', -3, -17, 13, -21, 16, -4, -3, -7); poly(g, '#ffffff', 11, -20, 14, -20, 16, -4, 13, -5); g.restore(); }
  if (k === 'bow') { limb(g, '#bd844c', [12, 4, 40, 20, 14, 40], 3, 3); box(g, '#fff6df', 11, 5, 2, 34); box(g, '#8a5836', 8, 21, 26, 3); poly(g, '#d8e4f5', 32, 17, 41, 22, 32, 27); }
  if (k === 'coat') { poly(g, '#5a86d8', 6, 8, 16, 4, 22, 9, 28, 4, 38, 8, 35, 28, 22, 41, 9, 28); poly(g, '#8fb4f5', 22, 9, 28, 4, 38, 8, 35, 28, 22, 41); box(g, '#ffd35c', 19, 17, 6, 10); }
});
