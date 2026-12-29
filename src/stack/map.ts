// The site map of a layer: eight rows of stations from the bottom up, and the boss above them.
import { Rng } from '../engine';

export type Stop = 'fight' | 'elite' | 'event' | 'shop' | 'rest' | 'load';
export interface Spot { x: number; kind: Stop; /** Which spots of the next row it leads to. */ to: number[] }
export const ROWS = 8;
/** What a row is made of, in any order. Rows have three and four spots in turn. */
const MIX: string[] = ['fff', 'ffee', 'fes', 'xffr', 'lxl', 'feef', 'xfs', 'rers'];
const KEY: Record<string, Stop> = { f: 'fight', e: 'event', s: 'shop', x: 'elite', r: 'rest', l: 'load' };

export function layMap(seed: number): Spot[][] {
  const r = new Rng(seed ^ 0x5eed);
  const rows = MIX.map((mix, y): Spot[] => {
    // On the last row every way leads past a restart point.
    const kinds = y === ROWS - 1 ? (r.next() < 0.5 ? [...'rsre'] : [...'erse'].map((k, i) => (i === 3 ? 'r' : k))) : r.shuffle([...mix]);
    return kinds.map((k, i) => ({ x: y % 2 ? i * 2 : i * 2 + 1, kind: KEY[k], to: [] }));
  });
  for (let y = 0; y < ROWS - 1; y++) {
    const [now, next] = [rows[y], rows[y + 1]];
    now.forEach((a, i) => { a.to = next.map((b, j) => (Math.abs(b.x - a.x) === 1 ? j : -1)).filter((j) => j >= 0); void i; });
    // Some of the ways are missing, but never the last one out of a spot or into one.
    const into = (j: number) => now.filter((a) => a.to.includes(j)).length;
    for (const a of r.shuffle([...now])) if (a.to.length > 1 && r.next() < 0.45) { const j = r.pick(a.to); if (into(j) > 1) a.to = a.to.filter((k) => k !== j); }
  }
  for (const a of rows[ROWS - 1]) a.to = [0];
  return rows;
}
