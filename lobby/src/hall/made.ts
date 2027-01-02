// What a mod brings into the hall: decor out of boxes and tubes, sets of carpets, and lights. All of it is numbers and colours,
// so that a seed can carry it and whoever gets the seed needs no mod. Nothing in it is believed: `sound` looks at everything
// before it is used, no matter whether it comes from a mod, out of a seed or from what the browser kept.
// Nothing in here draws on the page.

/** A box, one that shines, something round, or a bow that shines. */
export const SHAPES = ['box', 'glow', 'tube', 'bow'] as const;
/**
 * One part of it, in whole numbers: twentieths of a step, for a bow also its two ends in steps of five degrees. `size` is width,
 * height and depth, for a tube how wide it is below, its height and how wide it is above, for a bow how far it goes to the side
 * and up, how thick and how deep it is. `ink` and `top` are numbers in the list of colours, -1 is a little lighter than the rest.
 */
export interface Part { s: number; at: number[]; size: number[]; ink: number[]; top: number; /** The same on the other side. */ twin: boolean; /** A bow that gets thinner towards its ends. */ thin: boolean; /** How many of it in every direction, and how far apart. */ grid: number[] | null; ends: number[] | null }
export interface Made { name: string; paint: string[]; parts: Part[] }
/** Ground, pattern and line of every part of the floor: what is below, the front row, the back row, the small games and the sports. */
export interface Weave { name: string; yarns: string[][] }
export interface Glow { name: string; air: string; sky: string; ground: string; sun: string; /** In twentieths. */ soft: number; hard: number }

/** The most there can be: in one piece, and of different ones in one hall. `drawn` is how many boxes and tubes all of them come to. */
export const MOST_MADE = { parts: 40, paint: 12, kinds: 16, pieces: 150, drawn: 6000, name: 24, side: 7, high: 12 };
export const UNIT = 20;
const whole = (v: unknown, a: number, b: number): boolean => Number.isInteger(v) && (v as number) >= a && (v as number) <= b;
const colour = (v: unknown): boolean => typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v);
/** A name as it can be shown: nothing in it that turns a line around or cannot be seen. */
export const tidy = (s: string): string => [...s.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].reduce((a, c) => (a.length + c.length > MOST_MADE.name ? a : a + c), '');
const named = (v: unknown): boolean => typeof v === 'string' && !!v && tidy(v) === v;

/** What one part comes to, each by its middle and its foot, in steps. For a tube `w` and `d` are how wide it is below and above, from its middle. */
export interface Piece { s: 0 | 1 | 2; c: string; top: string | null; x: number; y: number; z: number; w: number; h: number; d: number }
const bends = (p: Part): number => Math.max(6, Math.min(24, Math.ceil(((Math.abs(p.ends![1] - p.ends![0]) * 5 * Math.PI) / 180) * ((p.size[0] + p.size[1]) / 2 / UNIT) * 2.6)));
const count = (p: Part): number => (p.s === 3 ? bends(p) : 1) * (p.twin ? 2 : 1) * (p.grid ? p.grid[0] * p.grid[1] * p.grid[2] : 1);
export function piecesOf(m: Made, p: Part): Piece[] {
  const out: Piece[] = [], [nx, ny, nz, dx, dy, dz] = p.grid ?? [1, 1, 1, 0, 0, 0], [a, b, c, e] = p.size.map((n) => n / UNIT), top = p.top < 0 ? null : m.paint[p.top];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (const side of p.twin ? [1, -1] : [1]) {
    const x = ((p.at[0] + i * dx) / UNIT) * side, y = (p.at[1] + j * dy) / UNIT, z = (p.at[2] + k * dz) / UNIT, ink = m.paint[p.ink[(i * 2 + j + k * 3) % p.ink.length]];
    if (p.s !== 3) { out.push({ s: p.s as 0 | 1 | 2, c: ink, top, x, y, z, w: a, h: b, d: c }); continue; }
    const n = bends(p), [from, to] = p.ends!.map((v) => (v * 5 * Math.PI) / 180), step = (to - from) / n;
    for (let q = 0; q < n; q++) {
      const t = from + (q + 0.5) * step, thick = c * (p.thin ? 0.3 + 0.7 * Math.sin(((q + 0.5) / n) * Math.PI) : 1), w = Math.abs(Math.sin(t) * a * step) * 1.1 + thick * Math.abs(Math.cos(t)) + 0.02, h = Math.abs(Math.cos(t) * b * step) * 1.1 + thick * Math.abs(Math.sin(t)) + 0.02;
      out.push({ s: 1, c: ink, top: null, x: x + Math.cos(t) * a * side, y: y + Math.sin(t) * b - h / 2, z, w, h, d: e });
    }
  }
  return out;
}
/** How much room it takes: width, depth and height, and from where to where it goes. */
export function reachOf(m: Made): { size: [w: number, d: number, h: number]; low: number; pieces: number } {
  let x = 0, z = 0, h = 0, low = 0, n = 0;
  for (const p of m.parts) for (const q of piecesOf(m, p)) { const [u, v] = q.s === 2 ? [Math.max(q.w, q.d), Math.max(q.w, q.d)] : [q.w / 2, q.d / 2]; n++; x = Math.max(x, Math.abs(q.x) + u); z = Math.max(z, Math.abs(q.z) + v); h = Math.max(h, q.y + q.h); low = Math.min(low, q.y); }
  const up = (v: number): number => Math.ceil(v * 10 - 1e-6) / 10;
  return { size: [Math.max(0.3, up(x * 2)), Math.max(0.3, up(z * 2)), Math.max(0.1, up(h))], low, pieces: n };
}
/** What is wrong with a part, as a word, or ''. */
function wrongPart(p: Part, colours: number): string {
  const list = (v: unknown, n: number, a: number, b: number): boolean => Array.isArray(v) && v.length === n && v.every((i) => whole(i, a, b)), far = MOST_MADE.side * UNIT, high = MOST_MADE.high * UNIT;
  if (!p || typeof p !== 'object' || !whole(p.s, 0, 3)) return 'shape';
  if (!list(p.at, 3, -far, high) || p.at[1] < 0) return 'at';
  if (!list(p.size, p.s === 3 ? 4 : 3, p.s === 2 ? 0 : 1, 2 * far) || (p.s === 2 && (!p.size[1] || !(p.size[0] + p.size[2])))) return 'size';
  if (!Array.isArray(p.ink) || !p.ink.length || p.ink.length > 6 || !p.ink.every((i) => whole(i, 0, colours - 1)) || !whole(p.top, -1, colours - 1)) return 'color';
  if (typeof p.twin !== 'boolean' || typeof p.thin !== 'boolean' || (p.thin && p.s !== 3)) return 'mirror';
  if (p.grid !== null && (!list(p.grid, 6, -2 * far, 2 * far) || p.grid.slice(0, 3).some((n) => n < 1 || n > 12))) return 'repeat';
  if (p.s === 3 ? !list(p.ends, 2, -72, 144) || p.ends![1] <= p.ends![0] || p.ends![1] - p.ends![0] > 72 : p.ends !== null) return 'from';
  return '';
}
/** What is wrong with a piece of decor: where, and what of it. Null if it is as it should be. */
export function wrongMade(m: Made): { at: string; why: 'name' | 'paint' | 'parts' | 'part' | 'pieces' | 'large' } | null {
  if (!m || typeof m !== 'object' || !named(m.name)) return { at: 'name', why: 'name' };
  if (!Array.isArray(m.paint) || !m.paint.length || m.paint.length > MOST_MADE.paint || !m.paint.every(colour)) return { at: 'parts', why: 'paint' };
  if (!Array.isArray(m.parts) || !m.parts.length || m.parts.length > MOST_MADE.parts) return { at: 'parts', why: 'parts' };
  let n = 0;
  for (const [i, p] of m.parts.entries()) { const w = wrongPart(p, m.paint.length); if (w) return { at: `parts[${i}].${w}`, why: 'part' }; if ((n += count(p)) > MOST_MADE.pieces) return { at: 'parts', why: 'pieces' }; }
  const { size: [w, d, h], low } = reachOf(m);
  return w > MOST_MADE.side * 2 || d > MOST_MADE.side * 2 || h > MOST_MADE.high || low < -0.5 ? { at: 'parts', why: 'large' } : null;
}
export const soundWeave = (w: Weave): boolean => !!w && typeof w === 'object' && named(w.name) && Array.isArray(w.yarns) && w.yarns.length === 5 && w.yarns.every((y) => Array.isArray(y) && y.length === 3 && y.every(colour));
export const soundGlow = (g: Glow): boolean => !!g && typeof g === 'object' && named(g.name) && [g.air, g.sky, g.ground, g.sun].every(colour) && whole(g.soft, 10, 70) && whole(g.hard, 0, 60);

// ---- what there is in this hall, and in those that one has looked at ----
/** What something is called by: the same thing out of a mod and out of a seed has the same key, whatever its name is. */
function mark(head: string, what: unknown): string { const s = JSON.stringify(what); let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); b = Math.imul(b ^ s.charCodeAt(i), 0x5bd1e995) ^ (b >>> 13); } return `${head}:${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`; }
export const madeKey = (m: Made): string => mark('made', [m.paint, m.parts]);
export const weaveKey = (w: Weave): string => mark('carpet', w.yarns);
export const glowKey = (g: Glow): string => mark('light', [g.air, g.sky, g.ground, g.sun, g.soft, g.hard]);
export const MADE = new Map<string, Made & { size: [number, number, number]; pieces: number }>();
/** Sets of carpets and lights have numbers in LOOK, and those out of mods count from here. */
export const OWN = 100;
export const WEAVES: Weave[] = [];
export const GLOWS: Glow[] = [];
/**
 * From now on it can stand in a hall. Gives its key, or null if something is wrong with it. With `names` it is called as it is here
 * from now on: a hall keeps the names that it came with, so that its seed stays the same.
 */
export function know(m: Made, names = false): string | null {
  const key = madeKey(m ?? { paint: 0, parts: 0 }), had = MADE.get(key); if (had && !names) return key; if (wrongMade(m)) return null; if (had) { had.name = m.name; return key; }
  const { size, pieces } = reachOf(m); MADE.set(key, { ...m, size, pieces }); return key;
}
const number = <T>(all: T[], key: (v: T) => string, v: T, names: boolean): number => { const k = key(v); let i = all.findIndex((o) => key(o) === k); if (i < 0) i = all.push(v) - 1; else if (names) all[i] = v; return OWN + i; };
export const weaveNo = (w: Weave, names = false): number => (soundWeave(w) ? number(WEAVES, weaveKey, w, names) : 0);
export const glowNo = (g: Glow, names = false): number => (soundGlow(g) ? number(GLOWS, glowKey, g, names) : 0);
