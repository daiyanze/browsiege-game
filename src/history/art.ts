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
export type Dino = 'scroll' | 'quick' | 'horn' | 'crumb' | 'plate' | 'dome' | 'flip' | 'spit' | 'tank' | 'cache';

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

/** Tiny, in swarms: crumbs that a biscuit left behind. Spotted like one, with a bite out of its crest. */
function crumb(g: Ctx, step: number, bite: boolean) {
  const s = [0, 3, -3][step];
  limb(g, '#a86a3a', [17, 15, 8, 15, 2, 8 + step], 3, 1);
  for (const [x, k] of [[16, -s], [21, s]]) box(g, '#a86a3a', x + k, 20, 3, 6);
  oval(g, '#e0a55e', 19, 16, 8, 6);
  limb(g, '#e0a55e', [24, 14, 28, 12, 28, 8], 4, 3);
  oval(g, '#e0a55e', 30, 8, 6, 5);
  if (bite) poly(g, '#8e1f4a', 31, 9, 37, 6, 37, 13);
  for (const [x, y] of [[14, 14], [19, 18], [21, 12], [25, 16]]) box(g, '#5b3425', x, y, 2, 2);
  oval(g, '#7a4fd0', 26, 4, 3, 3);
  eye(g, 29, 5, '#e8506a', 2);
}

/** Grazes. Its back carries a row of open tabs. */
function plate(g: Ctx, step: number, bite: boolean) {
  const s = [0, 4, -4][step], d = bite ? 4 : 0;
  limb(g, '#a83f63', [26, 42, 12, 42, 3, 32], 10, 2);
  for (const [x, y] of [[4, 30], [10, 35]]) poly(g, '#fff6df', x, y, x - 3, y - 9, x + 4, y - 2);
  for (const [x, k] of [[28, -s], [56, s]]) box(g, '#8c3252', x + k, 48, 8, 15);
  for (const [i, [x, y]] of [[18, 22], [30, 14], [43, 12], [56, 19]].entries()) { const c = ['#7a4fd0', '#3f8fe0', '#ffc94d', '#5cf08a'][i]; poly(g, c, x, y + 16, x + 2, y, x + 11, y, x + 13, y + 16); box(g, '#fff6df', x + 4, y + 3, 5, 2); }
  oval(g, '#d9587f', 44, 40, 26, 14);
  oval(g, '#ffc0cf', 46, 48, 20, 5);
  for (const [x, k] of [[24, s], [51, -s]]) { box(g, '#d9587f', x + k, 46, 9, 17); box(g, '#ffc0cf', x + k, 61, 9, 2); }
  limb(g, '#d9587f', [66, 42, 74, 44, 79, 45 + d], 8, 5);
  oval(g, '#d9587f', 81, 45 + d, 8, 6);
  poly(g, '#ffc0cf', 84, 42 + d, 91, 45 + d, 88, 50 + d, 82, 50 + d);
  eye(g, 79, 41 + d, '#7a4fd0', 2);
}

/** Runs into things until they load. A round grey button for a skull, with an arrow going round on it. */
function dome(g: Ctx, step: number, bite: boolean) {
  const s = [0, 5, -5][step], d = bite ? 7 : 0;
  limb(g, '#3c7a3a', [24, 32, 10, 30, 3, 22], 7, 2);
  poly(g, '#3c7a3a', 28 - s, 34, 35 - s, 34, 34 - s, 48, 39 - s, 51, 28 - s, 51);
  oval(g, '#6cbb4f', 30, 31, 14, 10, -0.3);
  oval(g, '#d8f0a0', 34, 35, 9, 6, -0.3);
  poly(g, '#6cbb4f', 24 + s, 34, 33 + s, 35, 31 + s, 47, 37 + s, 51, 25 + s, 51);
  limb(g, '#6cbb4f', [38, 27, 45, 24, 47 + d, 18 + d], 7, 5);
  oval(g, '#6cbb4f', 50 + d, 19 + d, 9, 7);
  oval(g, '#e9e6f7', 48 + d, 11 + d, 11, 8);
  oval(g, '#7a4fd0', 48 + d, 11 + d, 6, 5); oval(g, '#e9e6f7', 48 + d, 11 + d, 3.5, 2.6); poly(g, '#7a4fd0', 51 + d, 7 + d, 58 + d, 9 + d, 52 + d, 13 + d);
  eye(g, 51 + d, 17 + d, '#ffb43a', 2);
}

/** Flies over every wall. Its wings are two pages being turned. */
function flyer(g: Ctx, step: number, bite: boolean) {
  const up = step === 1 ? -1 : 1, y = 34;
  const wing = (c: string, x: number, k: number) => { poly(g, c, x, y, x - 24 * k, y - 20 * up, x - 6 * k, y - 23 * up, x + 12 * k, y); g.fillStyle = '#7a4fd0'; for (const q of [0.35, 0.6]) g.fillRect(x - 17 * k * q - 4, y - 20 * up * q - 1, 9, 2); };
  wing('#b9d7ef', 40, -0.9);
  limb(g, '#3f8fc0', [28, y, 18, y + 2, 10, y + 5], 4, 1);
  oval(g, '#5fb4e0', 36, y, 11, 6);
  wing('#f4fbff', 34, 1);
  limb(g, '#5fb4e0', [44, y - 2, 50, y - 4, 53, y - 7], 4, 4);
  oval(g, '#5fb4e0', 54, y - 8, 6, 5);
  poly(g, '#ffb35c', 57, y - 11, 72, bite ? y - 11 : y - 7, 57, y - 5);
  if (bite) poly(g, '#e08a35', 57, y - 6, 69, y - 1, 56, y - 3);
  poly(g, '#7a4fd0', 52, y - 12, 41, y - 17, 50, y - 7);
  eye(g, 53, y - 11, '#e8506a', 2);
}

/** Keeps away and forwards what it has: a frill like an envelope, and ink. */
function spit(g: Ctx, step: number, bite: boolean) {
  const s = [0, 5, -5][step];
  limb(g, '#1f7f86', [26, 38, 12, 40, 3, 30], 7, 2);
  poly(g, '#1f7f86', 30 - s, 40, 37 - s, 40, 36 - s, 54, 41 - s, 57, 30 - s, 57);
  oval(g, '#35b3b0', 32, 36, 13, 9, -0.35);
  oval(g, '#d5fff0', 36, 40, 8, 5, -0.35);
  poly(g, '#35b3b0', 25 + s, 40, 34 + s, 40, 32 + s, 53, 38 + s, 57, 26 + s, 57);
  const w = bite ? 15 : 10;
  poly(g, '#fff0cf', 44 - w, 6, 44 + w, 6, 44 + w, 30, 44 - w, 30); poly(g, '#e8506a', 44 - w, 6, 44 + w, 6, 44, 19);
  limb(g, '#35b3b0', [40, 32, 46, 28, 46, 20], 6, 4);
  oval(g, '#35b3b0', 49, 17, 8, 6);
  poly(g, '#35b3b0', 52, 13, 63, bite ? 13 : 16, 62, 21, 51, 22);
  if (bite) oval(g, '#7a4fd0', 62, 19, 4, 4);
  eye(g, 49, 13, '#ffe14a', 2);
}

/** Slow to load and hard to stop. A shell of grey bricks, and the bar on its tail that never fills. */
function tank(g: Ctx, step: number, bite: boolean) {
  const s = [0, 3, -3][step], d = bite ? 3 : 0;
  limb(g, '#6b5a3c', [28, 36, 16, 38, 8, 30 - d], 8, 4);
  box(g, '#fff6df', 0, 21 - d, 16, 10); box(g, '#7a4fd0', 2, 23 - d, 5, 6);
  for (const [x, k] of [[28, -s], [58, s]]) box(g, '#6b5a3c', x + k, 42, 9, 11);
  oval(g, '#c79d62', 46, 38, 27, 11);
  for (const [x, k] of [[22, s], [52, -s]]) { box(g, '#c79d62', x + k, 42, 10, 11); box(g, '#f0d9a8', x + k, 51, 10, 2); }
  oval(g, '#7d7899', 45, 30, 26, 15); box(g, '#c79d62', 18, 38, 54, 5);
  for (const [y, xs] of [[17, [36, 47]], [24, [27, 38, 49, 60]], [31, [22, 33, 44, 55, 66]]] as [number, number[]][]) for (const x of xs) { box(g, '#bcb8d8', x - 4, y, 8, 5); box(g, '#e9e6f7', x - 4, y, 8, 1); }
  for (const x of [24, 38, 52, 66]) poly(g, '#fff6df', x - 3, 41, x + 3, 41, x, 47);
  oval(g, '#c79d62', 77, 36 + d, 10, 8);
  poly(g, '#f0d9a8', 80, 34 + d, 89, 37 + d, 86, 43 + d, 79, 43 + d);
  eye(g, 76, 32 + d, '#e8506a', 2);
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
  quick: [68, 46, 36, 43, quick], scroll: [112, 110, 54, 107, scroll], horn: [92, 62, 40, 59, horn], crumb: [40, 30, 20, 26, crumb], plate: [96, 68, 44, 63, plate], dome: [70, 56, 32, 51, dome], flip: [76, 68, 36, 62, flyer], spit: [68, 62, 32, 57, spit], tank: [94, 58, 45, 53, tank], cache: [160, 121, 78, 118, cache],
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
// Buildings. Level 2 is trimmed with stone, level 3 with gold and carries a flag.
const TRIM = ['', '#bcb8d8', '#ffd35c'];
const base = (g: Ctx, level: number, x: number, y: number, w: number) => { if (level > 1) { box(g, TRIM[level - 1], x, y - 4, w, 5); for (let k = x + 5; k < x + w - 3; k += 9) box(g, level > 2 ? '#c98f2a' : '#7d7899', k, y - 4, 2, 5); } };
const flag = (g: Ctx, level: number, x: number, y: number) => { if (level > 2) { box(g, '#fff6df', x, y, 2, 15); poly(g, '#e8506a', x + 2, y, x + 12, y + 4, x + 2, y + 8); } };
const wall = (level: number): Pic => pix(42, 46, 21, 40, (g) => {
  if (level === 1) {
    for (const [i, x] of [2, 11, 20, 29].entries()) { poly(g, i % 2 ? '#a9713f' : '#bd844c', x, 40, x, 10, x + 4.5, 3 + (i % 2) * 2, x + 9, 10, x + 9, 40); box(g, '#8a5836', x + 7, 11, 2, 29); }
    for (const y of [15, 29]) box(g, '#e5c48a', 1, y, 38, 4);
    return;
  }
  const [a, b, c] = level === 2 ? ['#948fb8', '#bcb8d8', '#6d6790'] : ['#5a4a86', '#8a78c0', '#3b2c62'];
  box(g, a, 1, 10, 40, 30);
  for (const x of [1, 16, 31]) { box(g, a, x, 4, 10, 8); box(g, b, x, 4, 10, 2); }
  for (let y = 12; y < 40; y += 7) { box(g, c, 1, y + 5, 40, 2); for (let x = (y % 2) * 7 + 7; x < 40; x += 14) box(g, c, x, y, 2, 6); }
  if (level === 3) { box(g, '#ffd35c', 1, 20, 40, 3); for (const x of [8, 20, 32]) poly(g, '#d8e4f5', x - 4, 30, x, 22, x + 4, 30, x, 38); }
});
const spikes = (level: number): Pic => pix(44, 32, 22, 26, (g) => {
  for (const x of level > 1 ? [2, 10, 18, 26, 34] : [4, 14, 24, 34]) { poly(g, level > 1 ? '#7d7899' : '#8a5836', x - 2, 26, x + 6, 26, x + 7, 6); poly(g, level > 2 ? '#ffd35c' : '#fff0cf', x + 3, 13, x + 7, 13, x + 8, 3); }
  box(g, '#6b4029', 1, 22, 41, 5); base(g, level, 1, 26, 41);
});
const fire = (n: number, level: number): Pic => pix(40, 44, 20, 38, (g) => {
  const stones = level > 2 ? '#ffd35c' : level > 1 ? '#bcb8d8' : '#7d7899';
  for (const x of [5, 12, 26, 33]) oval(g, stones, x, 36, 5, 4);
  poly(g, '#8a5836', 6, 33, 10, 29, 34, 36, 31, 40); poly(g, '#a9713f', 34, 33, 30, 29, 7, 36, 10, 40);
  const k = [0, 3, -2][n] + (level - 1) * 3, [out, mid] = level > 2 ? ['#7a4fd0', '#5cc8f0'] : ['#ff6a3a', '#ffb43a'];
  poly(g, out, 9, 31, 12, 19 - k, 17, 22, 20 + [0, 3, -2][n], Math.max(1, 7 - level * 2), 25, 17, 29, 14, 31, 31);
  poly(g, mid, 13, 31, 16, 24, 20, 13 + [0, 3, -2][n], 25, 24, 27, 31);
  poly(g, '#fff0a0', 17, 31, 20, 22, 23, 31);
}, '#3a1626');
const turret = (level: number): Pic => pix(50, 74, 25, 67, (g) => {
  const [leg, brace] = level > 1 ? ['#7d7899', '#bcb8d8'] : ['#8a5836', '#a9713f'];
  poly(g, leg, 8, 67, 14, 30, 20, 30, 16, 67); poly(g, leg, 42, 67, 36, 30, 30, 30, 34, 67);
  poly(g, brace, 12, 54, 37, 44, 38, 48, 13, 58); box(g, '#6b4029', 21, 34, 8, 33);
  box(g, '#bd844c', 6, 26, 38, 8); box(g, level > 1 ? TRIM[level - 1] : '#e5c48a', 6, 26, 38, 3);
  box(g, '#5a4a86', 20, 14, 10, 13); limb(g, level > 2 ? '#ffd35c' : '#e5c48a', [38, 3, 46, 14, 38, 25], 2, 2);
  box(g, '#8a5836', 12, 12, 30, 5); poly(g, '#d8e4f5', 41, 10, 48, 14.5, 41, 19);
  if (level > 1) { box(g, '#8a5836', 12, 19, 28, 4); poly(g, '#d8e4f5', 39, 17, 46, 21, 39, 25); }
  base(g, level, 5, 67, 40); flag(g, level, 9, 2);
});
const garden = (level: number): Pic => pix(44, 40, 22, 34, (g) => {
  box(g, '#a9713f', 2, 16, 40, 18); box(g, '#5b3425', 5, 18, 34, 12);
  for (let i = 0; i < 3 + level; i++) { const x = 8 + i * (28 / (2 + level)), y = i % 2 ? 17 : 21; box(g, '#3c8f4c', x, y - 8, 2, 11); oval(g, '#5cb558', x + 1, y - 9, 4, 3); oval(g, i % 2 ? '#e8506a' : '#ffb43a', x + 1, y - 4, 3, 3); }
  box(g, '#bd844c', 2, 29, 40, 5); base(g, level, 2, 34, 40); flag(g, level, 37, 3);
});
const mill = (level: number): Pic => pix(50, 50, 25, 43, (g) => {
  for (const x of [5, 39]) box(g, '#8a5836', x, 20, 6, 23);
  box(g, '#bd844c', 3, 24, 44, 5); box(g, '#a9713f', 4, 34, 28, 8); oval(g, '#e5b47a', 32, 38, 3, 4);
  g.fillStyle = level > 2 ? '#ffd35c' : '#d8e4f5'; g.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, r = i % 2 ? 11 + level : 15 + level; g.lineTo(25 + Math.cos(a) * r, 21 + Math.sin(a) * r * 0.95); } g.fill();
  oval(g, '#8f8ab0', 25, 21, 7, 7); oval(g, '#e8506a', 25, 21, 3, 3); box(g, '#bd844c', 3, 27, 44, 4);
  base(g, level, 3, 43, 44);
});
const quarry = (level: number): Pic => pix(50, 54, 25, 47, (g) => {
  poly(g, '#6d6790', 3, 47, 7, 33, 18, 28, 30, 31, 34, 47); poly(g, '#948fb8', 7, 33, 18, 28, 30, 31, 22, 37);
  poly(g, '#8a5836', 24, 47, 34, 8, 39, 8, 31, 47); poly(g, '#8a5836', 47, 47, 38, 8, 34, 8, 41, 47); box(g, '#a9713f', 27, 32, 17, 4);
  box(g, level > 1 ? TRIM[level - 1] : '#e5c48a', 28, 5, 17, 5); limb(g, '#d8e4f5', [12, 20, 26, 6, 36, 13], 2, 3); poly(g, '#d8e4f5', 8, 28, 9, 17, 16, 18);
  base(g, level, 3, 47, 44); flag(g, level, 45, 1);
});
const catapult = (level: number): Pic => pix(60, 60, 28, 52, (g) => {
  for (const x of [12, 44]) { oval(g, '#6b4029', x, 46, 7, 7); oval(g, level > 1 ? TRIM[level - 1] : '#bd844c', x, 46, 4, 4); }
  box(g, '#a9713f', 5, 36, 48, 7); box(g, '#bd844c', 5, 36, 48, 2);
  poly(g, '#8a5836', 22, 38, 30, 14, 35, 14, 40, 38, 35, 38, 32, 22, 27, 38);
  poly(g, '#bd844c', 44, 34, 11, 12, 13, 8, 47, 30); oval(g, '#6b4029', 11, 10, 8, 6); oval(g, '#bcb8d8', 11, 6, 6, 5); oval(g, '#e9e6f7', 10, 4, 3, 2);
  if (level > 1) { box(g, TRIM[level - 1], 5, 41, 48, 3); box(g, TRIM[level - 1], 29, 13, 7, 4); } flag(g, level, 50, 20);
});
const fan = (level: number): Pic => pix(48, 66, 24, 59, (g) => {
  poly(g, '#6d6790', 17, 59, 21, 28, 27, 28, 31, 59); box(g, '#4d4670', 12, 53, 24, 6);
  oval(g, level > 1 ? TRIM[level - 1] : '#8f8ab0', 24, 21, 20, 19); oval(g, '#23385c', 24, 21, 16, 15);
  for (let i = 0; i < 2 + level; i++) { const a = (i / (2 + level)) * 6.283 - 0.4; oval(g, '#8ff0ff', 24 + Math.cos(a) * 8, 21 + Math.sin(a) * 8, 7, 3.5, a + 0.5); }
  oval(g, '#fff6df', 24, 21, 4, 4); base(g, level, 11, 59, 26);
});
const mender = (level: number): Pic => pix(50, 56, 25, 49, (g) => {
  box(g, '#fff0cf', 8, 26, 34, 23); box(g, '#d9c493', 8, 44, 34, 5); poly(g, '#2e9b6a', 3, 28, 25, 7, 47, 28); poly(g, '#5cc98f', 9, 26, 25, 11, 29, 14, 15, 27);
  box(g, '#8a5836', 12, 33, 9, 16); box(g, '#23385c', 25, 30, 14, 14); poly(g, '#bcb8d8', 27, 40, 34, 33, 36, 35, 29, 42); box(g, '#bcb8d8', 33, 31, 2, 5); box(g, '#bcb8d8', 34, 34, 4, 2);
  if (level > 1) box(g, TRIM[level - 1], 3, 27, 44, 3); base(g, level, 6, 49, 38); flag(g, level, 25, 0);
});
/** Shut for dinosaurs. It swings open when the player is near. */
const door = (level: number, open = 0): Pic => pix(42, 50, 21, 44, (g) => {
  const [post, cap, leaf, light, band] = level === 1 ? ['#8a5836', '#bd844c', '#c9935a', '#e5b47a', '#6b4530'] : level === 2 ? ['#7d7899', '#bcb8d8', '#bd844c', '#d9a468', '#4d4670'] : ['#4a3570', '#ffd35c', '#6d5aa8', '#9a86d6', '#ffd35c'];
  box(g, post, 1, 6, 7, 40); box(g, post, 34, 6, 7, 40); box(g, cap, 0, 4, 9, 4); box(g, cap, 33, 4, 9, 4); box(g, post, 8, 6, 26, 5); box(g, cap, 8, 6, 26, 2);
  if (open) { box(g, leaf, 8, 13, 5, 33); box(g, band, 8, 19, 5, 3); box(g, band, 8, 37, 5, 3); return; }
  box(g, leaf, 8, 12, 26, 34); for (let x = 9; x < 34; x += 6) box(g, light, x, 12, 2, 34);
  box(g, band, 8, 18, 26, 4); box(g, band, 8, 36, 26, 4); oval(g, '#ffd35c', 29, 29, 2.5, 2.5); box(g, INK, 28, 30, 2, 3);
});
const HOUSES = { wall, door, spikes, turret, garden, mill, quarry, catapult, fan, mender };
/** A building of this level. The fire has three pictures, the door one for shut and one for open. */
export const house = (kind: keyof typeof HOUSES | 'fire', level: number, n = 0): Pic => (kind === 'fire' ? fire(n, level) : kind === 'door' ? door(level, n) : HOUSES[kind](level));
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
