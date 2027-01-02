// The computer player of Chinese chess. It looks at so many positions and never at the clock, so the same question has the same answer.
import { Core } from 'syndroo/wasm';
import { Rng } from '../../../shared/engine';
import { known } from './book';
import * as plain from './mind';
import { WASM } from './mind.wasm';
import { BISHOP, CELLS, GUARD, type Game, HIT, HOUSE, KING, KNIGHT, PAWN, PRICK } from './rules';
import { PHASE, PLACES, W } from './weights';

const MATE = 20000;
/** mind.ts, as WebAssembly or as it stands. */
export const mind = new Core(WASM, plain, (f) => {
  PLACES.forEach((v, i) => f.places(i, v)); W.forEach((v, i) => f.weigh(i, v)); PHASE.forEach((v, p) => f.phases(p, v));
  // How much less far one looks at a move the later it stands in the list.
  for (let d = 1; d < 64; d++) for (let n = 1; n < 64; n++) f.less(d * 64 + n, Math.max(0, Math.floor(0.6 + (Math.log(d) * Math.log(n)) / 2.1)));
  f.init();
});
/** In the order that mind.ts counts them in. */
const LISTS = [KING[0], KING[1], GUARD[0], GUARD[1], PAWN[0], PAWN[1], BISHOP[0], BISHOP[1], PRICK[0], PRICK[1], KNIGHT, HIT];
/** Its functions, with the rules as they are now and this position on the board. */
export function set(g: Game): typeof mind.f {
  const { f } = mind;
  f.house(+HOUSE.swim, HOUSE.slow);
  f.blank();
  LISTS.forEach((of, kind) => of.forEach((to, c) => { for (const v of to) f.reach(kind, c, v); }));
  f.clear();
  g.board.b.forEach((p, c) => { if (p) f.put(c, p); });
  if (g.turn) f.pass();
  // The name of a position is one number there and two here.
  for (const p of g.past) f.before(Math.floor(p.key / 4294967296), p.key | 0, +p.check);
  return f;
}

/**
 * The best of these moves. `most` is how many positions to look at, `depth` how many moves ahead at the most. `odd` gives every move
 * something at random, so that not every match is the same and a weaker player is wrong now and then.
 */
export function best(g: Game, all: readonly number[], most: number, depth: number, odd: () => number): { m: number; v: number; depth: number; nodes: number } {
  const f = set(g), plus = new Map(all.map((m) => [m, Math.round(odd())]));
  f.fresh(most);
  let order = [...all], done = { m: order[0], v: 0, depth: 0 };
  search: for (let d = 1; d <= depth; d++) {
    let best = -Infinity, m0 = order[0];
    for (const m of order) {
      const o = plus.get(m)!, first = best === -Infinity, top = first ? -MATE * 2 : best - o;
      f.first(m);
      let v = first ? -f.look(d - 1, -MATE * 2, MATE * 2, 1, 1) : -f.look(d - 1, -top - 1, -top, 1, 1);
      if (!first && v > top && !f.enough()) v = -f.look(d - 1, -MATE * 2, -top, 1, 1);
      f.back(m);
      if (f.enough()) break search;
      v += o;
      if (v > best) { best = v; m0 = m; done = { m, v, depth: d }; }
    }
    order = [m0, ...order.filter((m) => m !== m0)];
    done = { m: m0, v: best, depth: d };
    // It has seen the end, and there is no quicker one.
    if (order.length === 1 || (Math.abs(best) > MATE - 1000 && d >= MATE - Math.abs(best))) break;
  }
  return { ...done, nodes: f.seen() };
}
export interface Skill {
  /** How many positions it looks at, and how many moves ahead at the most. */
  most: number; depth: number;
  /** By how much it may be wrong, in hundredths of a soldier. */
  odd: number;
  /** Whether it knows how matches usually begin. */
  book: boolean;
}
/** Easy, normal, hard and expert. */
export const SKILLS: Skill[] = [{ most: 6000, depth: 2, odd: 220, book: false }, { most: 60000, depth: 6, odd: 12, book: true }, { most: 400000, depth: 40, odd: 0, book: true }, { most: 2200000, depth: 40, odd: 0, book: true }];
export function think(g: Game, level: number, seed: number, share: number): number {
  const all = g.moves();
  if (all.length < 2) return all[0];
  const { most, depth, odd, book } = SKILLS[level], rng = new Rng(seed), wide = Math.max(odd, g.log.length < 8 ? 10 : 0);
  if (book) { const k = known(g); if (k.length) return k[rng.int(k.length)]; }
  return best(g, all, Math.max(2000, most * share), depth, () => rng.next() * wide).m;
}
/** How far that side is ahead, in soldiers. */
export function ahead(g: Game, side: number): number { const f = set(g); f.sum(); return Math.round((((f.part(0) + f.part(1)) / 2) * (side ? -1 : 1)) / 100); }
