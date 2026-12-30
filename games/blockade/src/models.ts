// The ships and islands, put together from boxes, prisms and one long hull each. The bow is towards
// -z. All is built in the size that is written down, and the picture makes it BIG. Our ships are web things: the radar is a Wi-Fi sign, the islands are full of stranded windows.
import type { Faces, Shapes, Spot } from '../../../shared/engine/solid';
import { BIG, HULL, TEAM, type Kind, type Plane } from './data';
import { Chart } from './chart';
import { half } from './sim';

const HULL_GREY = '#a9b8c9', PALE = '#e9eef5', DARK = '#4b5870', INK = '#20283a', YELLOW = '#ffd43b', RED = '#7d2f3a', GLASS = '#5cc3f5', ORANGE = '#ff7a1a';
export interface Pictures { planks: Spot; pages: Spot[]; runway: Spot }
type V = [number, number, number];

/** A face whose normal follows from its corners, which go round to the left as seen from the front. */
function quad(m: Faces, a: V, b: V, c: V, d: V, side: string | Spot): void {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
  if (l < 1e-7) { n = [w[1] * v[2] - w[2] * v[1], w[2] * v[0] - w[0] * v[2], w[0] * v[1] - w[1] * v[0]]; l = Math.hypot(...n) || 1; }
  m.face(a, b, c, d, n.map((k) => k / l), side);
}
/** A box by its middle: to the right, up, ahead; as wide, as high, as long. */
function box(m: Faces, r: number, y: number, f: number, w: number, h: number, l: number, c: string, top: string | Spot = c): void { m.box(r - w / 2, y - h / 2, -f - l / 2, w, h, l, c, c, c, c, top); }
/** A prism that stands, wider or narrower at the top, `long` times as long as it is wide. */
function post(m: Faces, r: number, y: number, f: number, r1: number, r2: number, h: number, c: string, n = 12, long = 1): void {
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / n) * Math.PI * 2), p = (t: number, q: number, up: number): V => [r + Math.sin(t) * q, y + up, -f + Math.cos(t) * q * long];
    quad(m, p(a, r1, 0), p(b, r1, 0), p(b, r2, h), p(a, r2, h), c);
    m.face(p(a, r2, h), p(b, r2, h), [r, y + h, -f], [r, y + h, -f], [0, 1, 0], c);
  }
}
/** A prism that lies along the ship. */
function pipe(m: Faces, r: number, y: number, f: number, r1: number, r2: number, l: number, c: string, n = 8): void {
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / n) * Math.PI * 2), p = (t: number, q: number, z: number): V => [r + Math.cos(t) * q, y + Math.sin(t) * q, z];
    quad(m, p(b, r1, -f), p(a, r1, -f), p(a, r2, -f - l), p(b, r2, -f - l), c);
    m.face(p(b, r2, -f - l), p(a, r2, -f - l), [r, y, -f - l], [r, y, -f - l], [0, 0, -1], c);
  }
}
function ribs(kind: Kind): [V, V, V][] {
  const long = HULL[kind].long / BIG, deck = HULL[kind].deck / BIG, n = 26, rows: [V, V, V][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, f = (t - 0.5) * long, b = Math.max(0.03, half(kind, f * BIG) / BIG), flare = t > 0.8 ? (t - 0.8) * 5 : 0, back = flare * flare * long * 0.035, top = deck * (0.92 + 0.36 * t ** 4);
    rows.push([[b * 0.72 * (1 - flare * 0.5), -0.8, -(f - back)], [b * (0.95 - flare * 0.35), 0.14, -(f - back)], [b, top, -f]]);
  }
  return rows;
}
const left = (v: V): V => [-v[0], v[1], v[2]];
function hull(m: Faces, kind: Kind, pic: Pictures): void {
  const rows = ribs(kind), n = rows.length - 1;
  for (let i = 0; i < n; i++) {
    const [a, b] = [rows[i], rows[i + 1]];
    quad(m, a[0], b[0], b[1], a[1], RED); quad(m, left(b[0]), left(a[0]), left(a[1]), left(b[1]), RED);
    const planks = i > n - 3 ? HULL_GREY : pic.planks;
    quad(m, [0, a[2][1], a[2][2]], a[2], b[2], [0, b[2][1], b[2][2]], planks);
    quad(m, left(a[2]), [0, a[2][1], a[2][2]], [0, b[2][1], b[2][2]], left(b[2]), planks);
  }
  const s = rows[0];
  for (const [k, c] of [[0, RED], [1, HULL_GREY]] as const) quad(m, left(s[k]), s[k], s[k + 1], left(s[k + 1]), c);
  // The staff for the ensign.
  const { ahead, up } = STAFFS[kind][1];
  post(m, 0, (HULL[kind].deck / BIG) * 0.6, ahead, 0.06, 0.05, up + 0.1 - (HULL[kind].deck / BIG) * 0.6, DARK, 5);
}
/** The sides above the water, which wear the coat. It runs from the stern to the bow on both. */
export function buildSkin(m: Faces, kind: Kind, coat: Spot): void {
  const rows = ribs(kind), n = rows.length - 1, u = (i: number): number => coat.l + ((coat.r - coat.l) * i) / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = [rows[i], rows[i + 1]];
    quad(m, a[1], b[1], b[2], a[2], { l: u(i), r: u(i + 1), t: coat.t, b: coat.b });
    quad(m, left(b[1]), left(a[1]), left(a[2]), left(b[2]), { l: u(i + 1), r: u(i), t: coat.t, b: coat.b });
  }
}
/** A flag one wide that hangs from its upper corner at the origin and streams astern in waves. Both sides show the picture the right way round. */
export function buildFlag(m: Faces, pic: Spot): void {
  const n = 6, at = (i: number, y: number, o: number): V => [Math.sin(i * 1.15) * 0.06 * Math.min(1, i / 2) + o, y, i / n], h = -0.69, u = (i: number): number => pic.l + ((pic.r - pic.l) * i) / n;
  for (let i = 0; i < n; i++) {
    quad(m, at(i + 1, h, 0.012), at(i, h, 0.012), at(i, 0, 0.012), at(i + 1, 0, 0.012), { l: u(n - i - 1), r: u(n - i), t: pic.t, b: pic.b });
    quad(m, at(i, h, -0.012), at(i + 1, h, -0.012), at(i + 1, 0, -0.012), at(i, 0, -0.012), { l: u(i), r: u(i + 1), t: pic.t, b: pic.b });
  }
}
/** Where the flags fly, at the mast and at the stern, and how large they are. */
export const STAFFS: Record<Kind, { ahead: number; up: number; size: number; side?: number }[]> = {
  dd: [{ ahead: 1.05, up: 4.75, size: 1.6 }, { ahead: -5.6, up: 2.2, size: 1.7 }], ca: [{ ahead: 1.65, up: 6.5, size: 2.1 }, { ahead: -8.9, up: 3, size: 2.4 }], bb: [{ ahead: 1.85, up: 8.6, size: 2.6 }, { ahead: -12.2, up: 3.8, size: 3.1 }],
  cv: [{ ahead: 1.15, up: 8, size: 2.5, side: 1.75 }, { ahead: -13.4, up: 4.6, size: 2.8 }],
};
/** The mouths of the funnels. */
export const FUNNELS: Record<Kind, { ahead: number; up: number; wide: number; side?: number }[]> = {
  dd: [{ ahead: 0.2, up: 2.4, wide: 0.7 }, { ahead: -1.5, up: 2.25, wide: 0.7 }], ca: [{ ahead: 0.1, up: 3.46, wide: 0.95 }, { ahead: -1.9, up: 3.26, wide: 0.95 }], bb: [{ ahead: -0.9, up: 5, wide: 1.5 }],
  cv: [{ ahead: -0.6, up: 5.1, wide: 1.1, side: 1.9 }],
};
/** Storeys with windows all around, each a little smaller. Gives the height of the roof. */
function bridge(m: Faces, f: number, y: number, l: number, w: number, n: number, r = 0): number {
  for (let i = 0; i < n; i++) {
    const k = 1 - i * 0.16, b = f - i * 0.1, u = y + i * 0.9;
    box(m, r, u + 0.42, b, w * k, 0.84, l * k, PALE); box(m, r, u + 0.56, b + 0.02, w * k + 0.03, 0.24, l * k + 0.03, GLASS); box(m, r, u + 0.87, b, w * k + 0.18, 0.07, l * k + 0.2, DARK);
  }
  return y + n * 0.9;
}
function funnel(m: Faces, f: number, y: number, r: number, h: number, c: string, side = 0): void {
  post(m, side, y, f, r, r * 0.86, h * 0.62, PALE, 12, 1.45); post(m, side, y + h * 0.62, f, r * 0.92, r * 0.88, h * 0.24, c, 12, 1.45); post(m, side, y + h * 0.86, f, r * 0.86, r * 0.86, h * 0.14, INK, 12, 1.45);
}
function mast(m: Faces, f: number, y: number, h: number, side = 0): void {
  post(m, side, y, f, 0.09, 0.05, h, DARK, 6); box(m, side, y + h * 0.55, f, 1.5, 0.06, 0.06, DARK); box(m, side, y + h * 0.8, f, 1, 0.06, 0.06, DARK);
  // The Wi-Fi sign.
  for (let i = 0; i < 3; i++) for (let k = -2; k < 2; k++) {
    const r = 0.16 + i * 0.2, p = (a: number, q: number, z: number): V => [side + Math.sin(a * 0.42) * q, y + h + Math.cos(a * 0.42) * q, -f + z];
    quad(m, p(k + 1, r, 0.05), p(k, r, 0.05), p(k, r + 0.11, 0.05), p(k + 1, r + 0.11, 0.05), YELLOW); quad(m, p(k, r, -0.05), p(k + 1, r, -0.05), p(k + 1, r + 0.11, -0.05), p(k, r + 0.11, -0.05), YELLOW);
    quad(m, p(k, r + 0.11, 0.05), p(k + 1, r + 0.11, 0.05), p(k + 1, r + 0.11, -0.05), p(k, r + 0.11, -0.05), YELLOW);
  }
}
export function buildShip(m: Faces, kind: Kind, team: 0 | 1, pic: Pictures): void {
  const c = TEAM[team], light = (r: number, y: number, f: number): void => { post(m, r, y, f, 0.2, 0.16, 0.2, DARK, 8); box(m, r, y + 0.32, f + 0.16, 0.06, 0.06, 0.6, DARK); }, boat = (r: number, y: number, f: number): void => box(m, r, y, f, 0.36, 0.24, 1, YELLOW);
  hull(m, kind, pic);
  if (kind === 'dd') {
    box(m, 0, 0.98, -0.3, 0.96, 0.34, 5.6, PALE);
    mast(m, 1.1, bridge(m, 1.7, 1.1, 1.5, 1, 2), 2.1); funnel(m, 0.2, 1.1, 0.4, 1.3, c); funnel(m, -1.5, 1.1, 0.4, 1.15, c); light(0.3, 1.05, 2.6);
  } else if (kind === 'ca') {
    box(m, 0, 1.42, -0.2, 1.65, 0.5, 8.4, PALE); post(m, 0, 1.1, 4.35, 0.6, 0.55, 0.5, PALE);
    mast(m, 1.7, bridge(m, 2.4, 1.66, 2, 1.5, 3), 2.4); funnel(m, 0.1, 1.66, 0.55, 1.8, c); funnel(m, -1.9, 1.66, 0.55, 1.6, c); bridge(m, -3.6, 1.66, 1.2, 1.1, 1);
    for (const r of [-0.86, 0.86]) for (const f of [1, -0.9, -2.8]) boat(r, 1.75, f);
    for (const r of [-0.66, 0.66]) for (const f of [-0.1, -2.6]) light(r, 1.66, f);
  } else if (kind === 'cv') {
    // The flight deck on its props, the island to the right, and three planes that wait at the stern.
    const L = HULL.cv.long / BIG / 2, y = 2.75, w = (f: number): number => (f > L - 3 ? 1.75 : 2.45), fs = [-L - 0.2, L - 3, L + 0.1];
    box(m, 0, 2.2, -0.8, 2.9, 0.75, 21, HULL_GREY);
    for (const r of [-1.75, 1.75]) for (let f = -11; f < 11; f += 2.4) post(m, r, 1.5, f, 0.1, 0.1, 1.1, DARK, 5);
    for (let i = 0; i < 2; i++) {
      const [a, b] = [fs[i], fs[i + 1]], [p, q] = [2.45, w(b)], v = (f: number): number => pic.runway.b + ((pic.runway.t - pic.runway.b) * (f - fs[0])) / (fs[2] - fs[0]), mid = (pic.runway.l + pic.runway.r) / 2, half = (pic.runway.r - pic.runway.l) / 2, k = q / 2.45;
      quad(m, [-p, y, -a], [p, y, -a], [q, y, -b], [-q, y, -b], { l: mid - half * (i ? k : 1), r: mid + half * (i ? k : 1), t: v(b), b: v(a) });
      quad(m, [p, y - 0.28, -a], [q, y - 0.28, -b], [q, y, -b], [p, y, -a], INK); quad(m, [-q, y - 0.28, -b], [-p, y - 0.28, -a], [-p, y, -a], [-q, y, -b], INK);
      quad(m, [-q, y - 0.28, -b], [q, y - 0.28, -b], [p, y - 0.28, -a], [-p, y - 0.28, -a], DARK);
    }
    quad(m, [2.45, y - 0.28, -fs[0]], [2.45, y, -fs[0]], [-2.45, y, -fs[0]], [-2.45, y - 0.28, -fs[0]], INK); quad(m, [-1.75, y - 0.28, -fs[2]], [-1.75, y, -fs[2]], [1.75, y, -fs[2]], [1.75, y - 0.28, -fs[2]], c);
    box(m, 1.85, y + 0.2, 0.7, 1.15, 0.4, 5.6, PALE); mast(m, 1.3, bridge(m, 2, y + 0.4, 1.9, 1, 3, 1.85), 2.2, 1.75); funnel(m, -0.6, y + 0.4, 0.5, 2, c, 1.9); light(1.75, y + 0.4, -1.9);
    for (const [r, f] of [[-1.3, -8.6], [-1.3, -11], [0.9, -11]] as const) plane(m, r, y + 0.35, f, 0.62);
  } else {
    box(m, 0, 1.8, -0.6, 2.7, 0.7, 11, PALE); box(m, 0, 2.4, -0.6, 2, 0.6, 7, PALE); post(m, 0, 1.4, 5.4, 0.95, 0.9, 0.85, PALE);
    const y = bridge(m, 2.7, 2.7, 2.5, 1.9, 4); post(m, 0, y, 3, 0.6, 0.5, 0.3, YELLOW); mast(m, 1.9, y, 2.6); funnel(m, -0.9, 2.7, 0.85, 2.3, c); mast(m, -3.9, bridge(m, -3.9, 2.7, 1.6, 1.5, 2), 1.6);
    for (const r of [-1.35, 1.35]) for (let f = 2.6; f > -5; f -= 1.8) { post(m, r, 2.15, f, 0.3, 0.28, 0.12, DARK, 8); box(m, r, 2.42, f, 0.5, 0.36, 0.55, PALE); box(m, r + Math.sign(r) * 0.42, 2.5, f, 0.6, 0.07, 0.07, DARK); }
    for (const r of [-0.9, 0.9]) for (const f of [0.6, -2.4]) light(r, 2.7, f);
  }
}
/** A turret by itself. Its barrels are apart, so that they can be raised. */
export function buildTurret(m: Faces, kind: Kind): void {
  const k = SIZE[kind];
  post(m, 0, -0.1, 0, k * 0.66, k * 0.62, k * 0.36, DARK, 12);
  const lo: [number, number][] = [[-0.6, -0.8], [0.6, -0.8], [0.7, 0.35], [0.42, 0.85], [-0.42, 0.85], [-0.7, 0.35]], y = k * 0.24, h = k * 0.58;
  lo.forEach(([r, f], i) => { const [q, g] = lo[(i + 1) % lo.length], p = (a: number, b: number, up: number, s: number): V => [a * k * s, y + up, -b * k * s]; quad(m, p(r, f, 0, 1), p(q, g, 0, 1), p(q, g, h, 0.92), p(r, f, h, 0.92), PALE); m.face(p(r, f, h, 0.92), p(q, g, h, 0.92), [0, y + h, 0], [0, y + h, 0], [0, 1, 0], PALE); });
}
export function buildBarrels(m: Faces, kind: Kind): void {
  const k = SIZE[kind], n = HULL[kind].guns.barrels;
  for (let i = 0; i < n; i++) { const r = (i - (n - 1) / 2) * k * 0.42; pipe(m, r, 0, 0, k * 0.11, k * 0.075, k * 1.9, DARK); pipe(m, r, 0, k * 1.8, k * 0.1, k * 0.1, k * 0.16, YELLOW); }
}
/** How large a turret is, and where its barrels sit on it: ahead and up. */
export const SIZE: Record<Kind, number> = { dd: 0.5, ca: 0.72, bb: 1.15, cv: 0.5 };
export const PIVOT = (kind: Kind): [ahead: number, up: number] => [SIZE[kind] * 0.65, SIZE[kind] * 0.52];
/** A set of tubes. */
export function buildTubes(m: Faces, each: number): void {
  post(m, 0, -0.16, 0, 0.3, 0.3, 0.12, DARK, 8);
  for (let i = 0; i < each; i++) { const r = (i - (each - 1) / 2) * 0.21; pipe(m, r, 0.06, -0.75, 0.1, 0.1, 1.5, DARK, 6); pipe(m, r, 0.06, 0.72, 0.105, 0.105, 0.12, ORANGE, 6); }
}
/** A dart folded from a sheet of paper, nose ahead. */
function plane(m: Faces, r: number, y: number, f: number, k: number): void {
  const p = (a: number, b: number, c: number): V => [r + a * k, y + b * k, -(f + c * k)], nose = p(0, 0, 1.7), both = (a: V, b: V, c: V, col: string): void => { quad(m, a, b, c, c, col); quad(m, b, a, c, c, col); };
  for (const s of [-1, 1]) { both(p(s * 0.1, 0.02, -1.3), p(s * 1.35, 0.28, -1.3), nose, '#f7f9fd'); both(p(s * 0.1, 0.02, -1.3), p(0, -0.5, -1.1), nose, '#c9d3e4'); both(p(s * 0.82, 0.18, -1.31), p(s * 1.36, 0.3, -1.31), p(s * 0.3, 0.1, 1.02), '#dfe6f2'); }
}
export function buildPlane(m: Faces): void { plane(m, 0, 0, 0, 1); }
/** What hangs under them: rockets, a torpedo or a bomb. */
export function buildLoad(m: Faces, what: Plane): void {
  if (what === 'rocket') for (const r of [-0.55, 0.55]) { pipe(m, r, -0.12, -0.5, 0.07, 0.07, 1, '#4ade80', 6); pipe(m, r, -0.12, 0.5, 0.07, 0.01, 0.3, INK, 6); }
  if (what === 'torp') { pipe(m, 0, -0.58, -0.9, 0.13, 0.13, 1.7, ORANGE, 8); pipe(m, 0, -0.58, 0.8, 0.13, 0.03, 0.25, INK, 8); }
  if (what === 'bomb') { pipe(m, 0, -0.62, -0.5, 0.1, 0.24, 0.5, DARK, 8); pipe(m, 0, -0.62, 0, 0.24, 0.05, 0.6, YELLOW, 8); }
}
export function buildTree(m: Faces): void { post(m, 0, 0, 0, 0.12, 0.1, 0.5, '#6b4a34', 5); post(m, 0, 0.4, 0, 0.62, 0.02, 1.9, '#2f7d4a', 6); post(m, 0, 1.2, 0, 0.44, 0.01, 1.5, '#378a53', 6); }

/** All islands of a sea in one piece, and where the trees go. */
export function buildIslands(m: Shapes, chart: Chart, pic: Pictures): [x: number, y: number, z: number, size: number][] {
  const trees: [number, number, number, number][] = [];
  for (const i of chart.isles) {
    const rings = 12, n = 34, p = (k: number, a: number): V => { const d = (k / rings) * i.r * 1.34, t = (a / n) * Math.PI * 2, x = i.x + Math.cos(t) * d, z = i.z + Math.sin(t) * d; return [x, Math.max(-2.5, chart.height(x, z, false)), z]; };
    for (let k = 0; k < rings; k++) for (let a = 0; a < n; a++) {
      const c: [V, V, V, V] = [p(k, a + 1), p(k + 1, a + 1), p(k + 1, a), p(k, a)], y = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4, steep = Math.max(...c.map((v) => v[1])) - Math.min(...c.map((v) => v[1]));
      if (y < -2.2) continue;
      quad(m, ...c, y < 1.7 ? '#f1dda6' : steep > (i.r * 1.34) / rings * 0.95 ? ['#9a8f86', '#8e847c'][(a + k) % 2] : y > i.h * 0.62 ? ['#4e9a56', '#549f5b'][(a * 7 + k) % 2] : ['#6dbb5c', '#65b456', '#74c162'][(a * 5 + k * 3) % 3]);
    }
    for (let t = 0; t < i.r * 0.6; t++) {
      const a = t * 2.4 + Math.abs(i.seed), d = i.r * 0.72 * Math.sqrt((t + 0.5) / (i.r * 0.6)), [x, z] = [i.x + Math.cos(a) * d * (i.seed < 0 ? -1 : 1), i.z + Math.sin(a) * d * (i.seed < 0 ? -1 : 1)], y = chart.height(x, z, false);
      if (y > 3 && chart.height(x, z) < y + 1) trees.push([x, y - 0.2, z, 1.3 + ((t * 7) % 5) * 0.22]);
    }
    for (const b of i.boards) {
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw), q = (u: number, v: number, y: number): V => [b.x + c * u - s * v, y, b.z + s * u + c * v], w = b.w / 2, y = b.base, Y = b.base + b.h, t = 0.8;
      quad(m, q(-w, t, y), q(w, t, y), q(w, t, Y), q(-w, t, Y), pic.pages[b.look]); quad(m, q(w, -t, y), q(-w, -t, y), q(-w, -t, Y), q(w, -t, Y), pic.pages[b.look]);
      quad(m, q(w, t, y), q(w, -t, y), q(w, -t, Y), q(w, t, Y), INK); quad(m, q(-w, -t, y), q(-w, t, y), q(-w, t, Y), q(-w, -t, Y), INK); quad(m, q(-w, t, Y), q(w, t, Y), q(w, -t, Y), q(-w, -t, Y), INK);
    }
  }
  return trees;
}
