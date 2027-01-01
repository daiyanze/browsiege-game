// The pictures on the reels: four of the animals, and four things of our own. A dot of ours is as large as a dot of theirs, and
// they share the thin dark outline, so that nothing on a reel looks coarser than the rest.
import FACES from 'virtual:faces';
import { image } from '../../../shared/content/image';
import { SIZE, STRIPS, type Sym } from './rules';
import { hyp } from '../../../shared/content/hyp';

/** The dots of a thing of ours, and of an animal's picture, which has some air around it. */
const OWN = 44, WIDE = 58, HIGH = 68;
/** How many real dots one becomes, so that it stays sharp at any size on the page. */
const FINE = 4;
const INK = '#0b0f1a';
type Dot = (x: number, y: number) => string | undefined;

/** Where the chips are, how large, and the crumbs. */
const CHIPS = [[14, 11, 3], [27, 9, 2.6], [33, 19, 3.2], [21, 20, 3.4], [9, 22, 2.6], [15, 31, 3.2], [27, 30, 3], [34, 29, 2], [23, 38, 2.2]];
const CRUMBS = [[20, 6], [8, 15], [22, 13], [28, 15], [15, 18], [27, 23], [15, 25], [9, 29], [21, 28], [21, 33], [32, 34], [38, 23], [33, 13]];
const cookie: Dot = (x, y) => {
  const a = x - 21.5, b = y - 21.5, d = hyp(a, b), turn = Math.atan2(b, a);
  if (d > 20 + 0.55 * Math.sin(turn * 7 + 1)) return undefined;
  for (const [u, v, r] of CHIPS) {
    const e = hyp(x - u, (y - v) * 1.12);
    if (e <= r) return x - u + (y - v) < -r * 0.75 ? '#9a5a28' : x - u + (y - v) > r * 0.8 ? '#4a240c' : '#6b3a12';
    // The dough casts a little shade around it.
    if (e <= r + 1 && y > v) return '#c98434';
  }
  if (CRUMBS.some(([u, v]) => u === x && v === y)) return '#c07a2c';
  const lit = a + b;
  return d > 17.5 && lit > 6 ? '#b36d24' : lit > 17 ? '#cf8b3a' : d > 17.5 && lit < -8 ? '#ffdf9f' : lit < -15 ? '#f6c67c' : '#e8a94f';
};

/** Whether a point is inside of a shape with corners. */
const inside = (p: number[][], x: number, y: number) => p.reduce((on, [a, b], i) => { const [c, d] = p[(i + p.length - 1) % p.length]; return (b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a ? !on : on; }, false);
const ARROW = [[8, 2], [8, 36], [16.5, 28.5], [22, 41], [28, 38.4], [22.6, 26.5], [33.5, 26.5]];
const pointer: Dot = (x, y) => {
  const at = (u: number, v: number) => inside(ARROW, u + 0.5, v + 0.5);
  if (!at(x, y)) return undefined;
  return !at(x + 3, y) || !at(x + 1, y + 2) ? '#b9c3d6' : !at(x + 5, y) ? '#dfe6f2' : '#ffffff';
};

const folder: Dot = (x, y) => {
  // Rounded off at the corners.
  const box = (l: number, t: number, r: number, b: number, c = 2) => x >= l && x <= r && y >= t && y <= b && Math.min(x - l, r - x) + Math.min(y - t, b - y) >= c;
  if (box(2, 16, 41, 38)) return y === 16 || (y === 17 && x > 2) ? '#c3e1ff' : y > 35 ? '#2f74d6' : x > 38 ? '#3c86e4' : y > 28 ? '#4b97f3' : '#5aa5ff';
  if (x >= 3 && x <= 40 && y === 15) return '#123f86';
  // A sheet of paper looks out.
  if (x >= 8 && x <= 35 && y >= 9 && y <= 14) return y === 9 ? '#ffffff' : y === 12 && x > 10 && x < 28 ? '#a9b6cc' : x > 33 ? '#cfd8e6' : '#f3f6fb';
  if (box(2, 5, 17, 20) || box(2, 8, 41, 20) || (x > 16 && x < 21 && y >= x - 12 && y < 12)) return y === 5 || (y === 8 && x > 19) ? '#5a9cf2' : '#2166c9';
  return undefined;
};

const refresh: Dot = (x, y) => {
  const a = x - 21, b = y - 22.5, d = hyp(a, b), turn = Math.atan2(b, a) * 180 / Math.PI;
  const head = inside([[23.5, 17.5], [40.5, 19.5], [38.5, 2.5]], x + 0.5, y + 0.5), ring = d <= 18.4 && d >= 10.6 && !(turn > -40 && turn < 12);
  if (!head && !ring) return undefined;
  if (head) return y >= x - 19 && y > 14 ? '#0e8a4e' : x > 36 ? '#4fdc97' : '#19b56b';
  return d > 16.8 && a + b < -4 ? '#8ef0bb' : (d > 16.6 && a + b > 4) || (d < 12.2 && a + b < 0) ? '#0e8a4e' : d > 15 && a + b < -8 ? '#4fdc97' : '#19b56b';
};
const DOTS: Partial<Record<Sym, Dot>> = { C: cookie, P: pointer, D: folder, R: refresh };
const HEROES = { W: 'badger', L: 'lion', F: 'fox', G: 'frog' } as Partial<Record<Sym, string>>;

function sheet(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'), k = c.getContext('2d')!;
  c.width = w; c.height = h;
  k.imageSmoothingEnabled = false;
  return [c, k];
}
/** One of ours in its real dots, with the outline that all of them get. */
function draw(dot: Dot): HTMLCanvasElement {
  const [c, k] = sheet(OWN, OWN);
  for (let y = 0; y < OWN; y++) for (let x = 0; x < OWN; x++) {
    const p = dot(x, y) ?? (dot(x - 1, y) || dot(x + 1, y) || dot(x, y - 1) || dot(x, y + 1) ? INK : undefined);
    if (p) { k.fillStyle = p; k.fillRect(x, y, 1, 1); }
  }
  return c;
}
/** An address of it, every dot made larger. `air` puts it on a picture as large as an animal's, where an animal stands. */
function large(from: HTMLCanvasElement | HTMLImageElement, air = false): string {
  const [c, k] = sheet((air ? WIDE : from.width) * FINE, (air ? HIGH : from.height) * FINE);
  k.drawImage(from, air ? (WIDE - from.width) / 2 * FINE : 0, air ? (HIGH - 2 - from.height) * FINE : 0, from.width * FINE, from.height * FINE);
  return c.toDataURL();
}

export interface Art {
  /** What is on the reels, all of a size, and the cookie on its own for sums. */
  symbols: Record<Sym, string>; cookie: string;
  faces: Record<string, string>;
  /** The three reels, each as one long picture. A place on it is 72 by 72 dots. */
  strips: string[];
}
export async function paint(): Promise<Art> {
  const heads = Object.fromEntries(await Promise.all(Object.entries(FACES).map(async ([id, f]) => [id, await image(f[0])] as const)));
  const faces = Object.fromEntries(Object.entries(heads).map(([id, i]) => [id, large(i)]));
  const own = Object.fromEntries(Object.entries(DOTS).map(([s, dot]) => [s, draw(dot)]));
  const symbols = Object.fromEntries([...'WLFGCPDR'].map((s) => [s, HEROES[s as Sym] ? faces[HEROES[s as Sym]!] : large(own[s], true)])) as Record<Sym, string>;
  const strips = STRIPS.map((strip) => {
    const [c, k] = sheet(72 * FINE, 72 * SIZE * FINE);
    // What is seen of an animal is lower than the middle of its picture.
    [...strip].forEach((s, i) => { const p = own[s] ?? heads[HEROES[s as Sym]!]; k.drawImage(p, (72 - p.width) / 2 * FINE, (i * 72 + (own[s] ? (72 - OWN) / 2 : -4)) * FINE, p.width * FINE, p.height * FINE); });
    return c.toDataURL();
  });
  return { symbols, cookie: large(own.C), faces, strips };
}
