// The map: 44 by 34 tiles, the same seen from both towns. Turning it half around gives the same land again.
import { Rng } from '../../../shared/engine';
import { UNITS, worth, type ExtId, type KeyId, type Res, type Stat, type UnitId } from './data';

export const W = 44, H = 34, TILES = W * H;
export const tile = (x: number, y: number) => y * W + x;
export const xOf = (t: number) => t % W;
export const yOf = (t: number) => Math.floor(t / W);
export const other = (t: number) => TILES - 1 - t;
export const GRASS = 0, ROAD = 1, DARK = 2, WATER = 3, BRIDGE = 4;
/** What a step onto such ground takes. */
export const STEP = [10, 7, 14, 0, 8];
export const TREE = 1, ROCK = 2, BUSH = 3, BODY = 4;

/** Something on the map that one can walk to. `for` lists the heroes that were here. */
export type Node = { id: number; at: number } & (
  | { k: 'mine'; res: Res; side: -1 | 0 | 1 } | { k: 'camp'; unit: UnitId; stock: number; side: -1 | 0 | 1 }
  | { k: 'pile'; res: Res; n: number } | { k: 'zip'; n: number } | { k: 'ext'; ext: ExtId }
  | { k: 'shrine'; key: KeyId; for: string[] } | { k: 'gym'; stat: Stat; for: string[] } | { k: 'well'; for: string[] }
  | { k: 'foe'; unit: UnitId; n: number; up: boolean });
export interface World { ground: number[]; block: number[]; towns: [number, number]; nodes: Node[] }

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export function around(t: number): number[] {
  const x = xOf(t), y = yOf(t), out: number[] = [];
  for (const [a, b] of DIRS) if (x + a >= 0 && x + a < W && y + b >= 0 && y + b < H) out.push(tile(x + a, y + b));
  return out;
}
export const apart = (a: number, b: number) => Math.max(Math.abs(xOf(a) - xOf(b)), Math.abs(yOf(a) - yOf(b)));
export const straight = (a: number, b: number) => xOf(a) === xOf(b) || yOf(a) === yOf(b);

/** The cheapest ways from one tile. `cost` below zero shuts a tile; `end` lets one stop there but not go on;
 *  what has a `toll` is gone around if there is another way, without counting as farther. */
export function ways(from: number, cost: (t: number) => number, end: (t: number) => boolean = () => false, toll: (t: number) => number = () => 0): { far: Float64Array; back: Int32Array } {
  const far = new Float64Array(TILES).fill(Infinity), rank = new Float64Array(TILES).fill(Infinity), back = new Int32Array(TILES).fill(-1), heap: [number, number][] = [[0, from]];
  far[from] = rank[from] = 0;
  const push = (v: [number, number]) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
  const pop = () => { const top = heap[0], v = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= v[0]) break; heap[i] = heap[c]; i = c; } heap[i] = v; } return top; };
  while (heap.length) {
    const [d, t] = pop();
    if (d > rank[t] || (t !== from && end(t))) continue;
    for (const n of around(t)) { const c = cost(n); if (c < 0) continue; const step = straight(t, n) ? c : Math.round(c * 1.41), v = d + step + toll(n); if (v < rank[n]) { rank[n] = v; far[n] = far[t] + step; back[n] = t; push([v, n]); } }
  }
  return { far, back };
}
export function route(back: Int32Array, to: number): number[] { const out: number[] = []; for (let t = to; back[t] >= 0; t = back[t]) out.unshift(t); return out; }

type Plan = { x: number; y: number; guard?: number } & ({ k: 'mine'; res: Res } | { k: 'camp'; unit: UnitId } | { k: 'pile'; res: Res; n: number } | { k: 'zip'; n: number } | { k: 'ext'; rank: 1 | 2 | 3 } | { k: 'shrine' } | { k: 'gym'; stat: Stat } | { k: 'well' });
/** One half of the map. `guard` is how strong the ones beside it are. */
const HALF: Plan[] = [
  { x: 13, y: 30, k: 'mine', res: 'code', guard: 130 }, { x: 3, y: 19, k: 'mine', res: 'pixel', guard: 150 }, { x: 11, y: 20, k: 'mine', res: 'bytes', guard: 420 }, { x: 19, y: 28, k: 'mine', res: 'key', guard: 900 },
  { x: 8, y: 31, k: 'camp', unit: 'cookie', guard: 170 }, { x: 16, y: 23, k: 'camp', unit: 'dropMenu', guard: 480 }, { x: 13, y: 15, k: 'camp', unit: 'nightMode', guard: 1100 },
  { x: 2, y: 30, k: 'shrine' }, { x: 25, y: 31, k: 'shrine', guard: 350 }, { x: 7, y: 12, k: 'shrine', guard: 500 },
  { x: 15, y: 18, k: 'gym', stat: 'atk', guard: 380 }, { x: 29, y: 31, k: 'gym', stat: 'def', guard: 420 }, { x: 3, y: 13, k: 'gym', stat: 'pow', guard: 360 }, { x: 21, y: 23, k: 'gym', stat: 'mem', guard: 400 },
  { x: 12, y: 25, k: 'well' }, { x: 27, y: 27, k: 'well' },
  { x: 6, y: 21, k: 'ext', rank: 1, guard: 260 }, { x: 22, y: 27, k: 'ext', rank: 1, guard: 450 }, { x: 8, y: 16, k: 'ext', rank: 1, guard: 480 }, { x: 33, y: 30, k: 'ext', rank: 2, guard: 1000 }, { x: 18, y: 20, k: 'ext', rank: 2, guard: 1300 }, { x: 2, y: 9, k: 'ext', rank: 3, guard: 2600 },
  { x: 9, y: 23, k: 'zip', n: 1000 }, { x: 16, y: 27, k: 'zip', n: 1500, guard: 200 }, { x: 2, y: 23, k: 'zip', n: 1000 }, { x: 24, y: 24, k: 'zip', n: 1500, guard: 420 }, { x: 5, y: 16, k: 'zip', n: 1500, guard: 300 }, { x: 31, y: 27, k: 'zip', n: 2000, guard: 520 }, { x: 22, y: 31, k: 'zip', n: 1500 }, { x: 10, y: 13, k: 'zip', n: 2000 },
  { x: 9, y: 27, k: 'pile', res: 'code', n: 5 }, { x: 4, y: 28, k: 'pile', res: 'pixel', n: 5 }, { x: 10, y: 29, k: 'pile', res: 'bytes', n: 600 }, { x: 3, y: 26, k: 'pile', res: 'bytes', n: 500 },
  { x: 14, y: 27, k: 'pile', res: 'pixel', n: 4 }, { x: 5, y: 31, k: 'pile', res: 'code', n: 4 }, { x: 8, y: 19, k: 'pile', res: 'key', n: 2 }, { x: 17, y: 30, k: 'pile', res: 'bytes', n: 900 }, { x: 13, y: 22, k: 'pile', res: 'code', n: 6 },
  { x: 24, y: 28, k: 'pile', res: 'key', n: 2 }, { x: 19, y: 25, k: 'pile', res: 'pixel', n: 5 }, { x: 5, y: 10, k: 'pile', res: 'key', n: 3 }, { x: 28, y: 29, k: 'pile', res: 'code', n: 6 }, { x: 12, y: 17, k: 'pile', res: 'bytes', n: 1200 },
];
const TOWN = tile(6, 26), RIVER = (x: number) => 16.5 + (x - 21.5) * 0.55 + Math.sin((x - 21.5) * 0.45) * 1.6;
const BRIDGES: { x: number; guard: number }[] = [{ x: 9, guard: 1500 }, { x: 21, guard: 1900 }];
const SHRINES: KeyId[][] = [['zoom', 'save', 'fresh', 'find', 'shrink'], ['quit', 'undo', 'cut'], ['lock', 'wipe', 'copy', 'paste']];
const RANKS: Record<1 | 2 | 3, ExtId[]> = { 1: ['blocker', 'macro', 'zoomTool', 'passBox', 'bookmarks', 'coupon', 'darkSkin', 'translator'], 2: ['mouseWheel', 'backup', 'vpn'], 3: ['admin'] };

/** The land is always the same; who guards what and what lies there is drawn anew. */
export function makeWorld(seed: number): World {
  const land = new Rng(20261229), rng = new Rng(seed), ground = new Array(TILES).fill(GRASS), block = new Array(TILES).fill(0), nodes: Node[] = [];
  const both = (t: number, f: (t: number) => void) => { f(t); f(other(t)); };
  // A soft field of hills and holes, odd so that both halves match.
  const bumps = Array.from({ length: 70 }, () => ({ x: land.range(0, W), y: land.range(0, H), r: land.range(1.6, 3.6), v: land.next() < 0.62 ? 1 : -1 }));
  const rough = (x: number, y: number) => bumps.reduce((s, b) => s + b.v * Math.exp(-((x - b.x) ** 2 + (y - b.y) ** 2) / (b.r * b.r)), 0) + (land.next() - 0.5) * 0.5;
  const hill = Array.from({ length: TILES }, (_, t) => rough(xOf(t), yOf(t)));
  const south = (t: number) => yOf(t) > RIVER(xOf(t));
  const half: number[] = [];
  for (let t = 0; t < TILES; t++) if (south(t)) half.push(t);
  for (const t of half) {
    const deep = yOf(t) - RIVER(xOf(t));
    const g = deep < 1.05 ? WATER : deep < 4.2 + Math.sin(xOf(t) * 0.7) * 1.1 ? DARK : GRASS;
    both(t, (t) => { ground[t] = g; });
  }
  const free = new Set<number>();
  for (const b of BRIDGES) for (let y = 0; y < H; y++) if (Math.abs(y - RIVER(b.x)) < 1.6) both(tile(b.x, y), (t) => { if (ground[t] === WATER) ground[t] = BRIDGE; free.add(t); });
  // Every place gets its way from the town, dug through the hills.
  const taken = new Set<number>([TOWN, ...HALF.map((p) => tile(p.x, p.y))]);
  const body = (t: number) => [t - W, t - W - 1, t - W + 1];
  const solid = new Set<number>(body(TOWN).concat(TOWN - 2 * W, TOWN - 2 * W - 1, TOWN - 2 * W + 1));
  for (const p of HALF) if (p.k === 'mine' || p.k === 'camp') solid.add(tile(p.x, p.y) - W);
  const cost = (t: number) => (ground[t] === WATER || !south(t) || solid.has(t) || taken.has(t) ? -1 : ground[t] === ROAD ? 4 : 10 + Math.max(0, hill[t]) * 14);
  const dig = (to: number, road: boolean) => {
    const { back } = ways(TOWN, (t) => (t === to ? 1 : cost(t))), way = route(back, to);
    if (!way.length) throw new Error(`No way to ${xOf(to)},${yOf(to)}`);
    for (const t of way) { free.add(t); if (road && t !== to && ground[t] !== BRIDGE) both(t, (t) => { ground[t] = ROAD; }); }
    return way;
  };
  const gate = (x: number) => { let y = 0; while (!(y > RIVER(x) && ground[tile(x, y)] !== WATER && ground[tile(x, y)] !== BRIDGE)) y++; return tile(x, y); };
  const ends = [gate(9), gate(21), gate(W - 1 - 9)];
  for (const e of ends) { dig(e, true); both(e, (t) => { ground[t] = ROAD; }); }
  const guards: { at: number; power: number }[] = [];
  for (const p of HALF) {
    const at = tile(p.x, p.y), way = dig(at, false);
    if (p.guard) guards.push({ at: way[way.length - 2] ?? way[0], power: p.guard });
  }
  for (const t of around(TOWN)) free.add(t);
  // Hills become trees and rocks where nobody has to walk.
  for (const t of half) {
    if (solid.has(t)) { both(t, (t) => { block[t] = BODY; }); continue; }
    if (free.has(t) || taken.has(t) || ground[t] === WATER || ground[t] === BRIDGE || ground[t] === ROAD) continue;
    if (hill[t] > 0.22) { const k = land.next() < (ground[t] === DARK ? 0.45 : 0.72) ? TREE : land.next() < 0.6 ? ROCK : BUSH; both(t, (t) => { block[t] = k; }); }
  }
  for (const t of free) both(t, (t) => { if (block[t] !== BODY) block[t] = 0; });
  // The halves get the same things, though the ones who guard them differ.
  let id = 1;
  const ranks = { 1: rng.shuffle([...RANKS[1]]), 2: rng.shuffle([...RANKS[2]]), 3: rng.shuffle([...RANKS[3]]) }, lists = SHRINES.map((l) => rng.shuffle([...l]));
  let shrine = 0;
  for (const p of HALF) {
    const at = tile(p.x, p.y), ext = p.k === 'ext' ? ranks[p.rank].shift()! : 'blocker', key = p.k === 'shrine' ? lists[shrine++][0] : 'zoom';
    for (const [h, t] of [at, other(at)].entries()) {
      const b = { id: id++, at: t };
      nodes.push(p.k === 'mine' ? { ...b, k: 'mine', res: p.res, side: -1 } : p.k === 'camp' ? { ...b, k: 'camp', unit: p.unit, stock: UNITS[p.unit].grow, side: -1 } : p.k === 'pile' ? { ...b, k: 'pile', res: p.res, n: p.n } : p.k === 'zip' ? { ...b, k: 'zip', n: p.n } : p.k === 'ext' ? { ...b, k: 'ext', ext } : p.k === 'shrine' ? { ...b, k: 'shrine', key, for: [] } : p.k === 'gym' ? { ...b, k: 'gym', stat: p.stat, for: [] } : { ...b, k: 'well', for: [] });
      void h;
    }
  }
  const foe = (at: number, power: number, unit: UnitId) => { const up = power > 1000 && rng.next() < 0.4; nodes.push({ id: id++, at, k: 'foe', unit, up, n: Math.max(1, Math.round((power * rng.range(0.9, 1.1)) / worth(unit, up))) }); };
  const kinds = (Object.keys(UNITS) as UnitId[]).filter((u) => u !== 'crumb');
  const pick = (power: number) => { const most = power < 230 ? 1 : power < 700 ? 2 : power < 1700 ? 3 : 4, least = power < 450 ? 1 : power < 1000 ? 2 : 3; return rng.pick(kinds.filter((u) => UNITS[u].tier <= most && UNITS[u].tier >= least)); };
  for (const g of guards) { const n = nodes.some((n) => n.at === g.at); if (!n) for (const t of [g.at, other(g.at)]) foe(t, g.power, pick(g.power)); }
  for (const b of BRIDGES) { const c = tile(b.x, Math.round(RIVER(b.x))); for (const t of [c, other(c)]) foe(t, b.guard, pick(b.guard)); }
  return { ground, block, towns: [TOWN, other(TOWN)], nodes };
}
