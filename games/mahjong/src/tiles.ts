// The tiles. A tile is a number of its own: four of each kind from 0 to 135, and the eight flowers after them. -1 is one that is face down.
/** Characters 0 to 8, dots 9 to 17, bamboo 18 to 26, winds 27 to 30 (east, south, west, north), dragons 31 to 33 (red, green, white), flowers 34 to 41. */
export type Tile = number;
export type Kind = number;
export const KINDS = 34, CHARS = 0, DOTS = 1, BAMBOO = 2, HONOR = 3, FLOWER = 4;
export const kindOf = (c: Tile): Kind => (c < 0 ? -1 : c < 136 ? c >> 2 : c - 102);
export const suitOf = (k: Kind): number => (k < 27 ? Math.floor(k / 9) : k < KINDS ? HONOR : FLOWER);
/** From 0 to 8, for a tile with a number. */
export const rankOf = (k: Kind): number => k % 9;
export const isEnd = (k: Kind): boolean => k >= 27 || k % 9 === 0 || k % 9 === 8;
export function count(kinds: readonly Kind[]): number[] { const n: number[] = Array(KINDS).fill(0); for (const k of kinds) if (k >= 0 && k < KINDS) n[k]++; return n; }
/** "123m 45p 9s 1z": characters, dots, bamboo, and honors in the order above. For the tests, the rules page and the title. */
export function parse(t: string): Kind[] {
  const out: Kind[] = [];
  let held: number[] = [];
  for (const x of t.replace(/\s/g, '')) if (x >= '1' && x <= '9') held.push(+x - 1); else { const at = 'mpsz'.indexOf(x) * 9; out.push(...held.map((n) => n + at)); held = []; }
  return out;
}
/** Tiles of these kinds, each a different one. */
export function tilesOf(kinds: readonly Kind[], used = new Map<Kind, number>()): Tile[] { return kinds.map((k) => { const n = used.get(k) ?? 0; used.set(k, n + 1); return k * 4 + n; }); }
