// The computer. It looks for a row it can fill, then for a chain of fours that cannot be stopped, then some moves ahead.
// It goes by a number of positions and not by the clock: the same game and the same seed give the same move on every device.
import { Core } from 'syndroo/wasm';
import { Rng } from '../../../shared/engine';
import { LEVELS } from './data';
import * as plain from './mind';
import { WASM } from './mind.wasm';
import type { Ground } from './rules';

const WIN = 1e6, OPEN_FOUR = 6, FIVE = 7;
/** mind.ts, as WebAssembly or as it stands. */
export const mind = new Core(WASM, plain, (f) => f.init());
/** Its functions, with this board in front of them. */
export function set(s: Ground): typeof mind.f {
  const { f } = mind;
  f.clear(s.size, s.need, +(s.rule === 'renju'));
  s.board.forEach((who, p) => { if (who >= 0) { f.turns(who); f.put(p); } });
  f.turns(s.turn);
  return f;
}

/** The next move of whoever's turn it is. `share` is how much of its usual work it may do. */
export function decide(s: Ground, level: number, seed: number, share = 1): number {
  const mind = { ...LEVELS[level], nodes: LEVELS[level].nodes * share }, there = [...s.board.keys()].filter((p) => s.board[p] >= 0), rng = new Rng((seed ^ (there.length * 7919 + 13)) | 0), n = s.size, mid = Math.floor(n / 2);
  if (!there.length) return mid * n + mid;
  const f = set(s), cells = [...s.board.keys()], me = s.turn, you = 1 - me, free = (p: number) => s.board[p] === -1 && !!f.may(me, p);
  f.begin(mind.nodes, mind.width);
  if (there.length === 1) {
    // Next to the first one, towards the middle where there is more room.
    const [x, y] = [there[0] % n, Math.floor(there[0] / n)], near: number[] = [];
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) if ((dx || dy) && Math.abs(x + dx - mid) <= Math.max(1, Math.abs(x - mid)) && Math.abs(y + dy - mid) <= Math.max(1, Math.abs(y - mid)) && x + dx >= 0 && y + dy >= 0 && x + dx < n && y + dy < n) near.push((y + dy) * n + x + dx);
    if (near.length) return near[rng.int(near.length)];
  }
  if (f.fives(me)) return f.which();
  const must = f.fives(you) ? cells.filter((p) => f.best(you, p) === FIVE && free(p)) : [];
  if (must.length && rng.next() >= mind.slip * 0.3) return must[0];
  if (mind.fours) {
    const p = f.chain(me, mind.fours, mind.nodes / 4);
    if (p >= 0) return p;
  }
  const n0 = f.places(0, mind.width + 4), sure = n0 < 0 ? f.outcome() : 0;
  let all = n0 >= 0 ? Array.from({ length: n0 }, (_, i) => f.place(i)) : sure > 0 ? cells.filter((p) => f.best(me, p) === OPEN_FOUR && free(p)) : [];
  if (sure === WIN - 2 && all.length) return all[0];
  if (!all.length || rng.next() < mind.slip) {
    // Nothing can be done, or it does not look at what the other one is up to.
    const w = cells.map((p) => f.worth(me, p) * 2 + f.worth(you, p) * 0.5);
    all = cells.filter(free).sort((p, q) => w[q] - w[p] || p - q).slice(0, mind.width);
  }
  if (all.length < 2) return all[0] ?? cells.find(free) ?? -1;
  // Whoever lets the other one begin a chain of fours has lost, so these places come last.
  const lost = new Set<number>();
  if (mind.fours > 5) for (const p of all) {
    f.put(p);
    if (f.chain(you, mind.fours, mind.nodes / 40) >= 0) lost.add(p);
    f.back(p);
  }
  const safe = all.filter((p) => !lost.has(p));
  if (safe.length) all = safe;
  const off = new Map(all.map((p) => [p, (rng.next() - 0.5) * mind.off * 160]));
  let choice = all[0];
  for (let depth = 1; depth <= mind.depth; depth++) {
    let low = -Infinity, best = all[0];
    const worth = new Map<number, number>();
    for (const p of all) {
      f.put(p);
      const nudge = off.get(p)!, floor = low - nudge;
      const v = (low === -Infinity ? -f.look(depth - 1, -Infinity, Infinity, 1) : f.narrow(depth - 1, floor, Infinity, 1)) + nudge;
      f.back(p);
      // What was cut short says nothing. The best of the last round was looked at first, so the round still counts as far as it went.
      if (f.enough() && depth > 1) break;
      worth.set(p, v);
      if (v > low) { low = v; best = p; }
    }
    if (worth.size) choice = best;
    if (f.enough() || Math.abs(low) > WIN / 2) break;
    all.sort((p, q) => (worth.get(q) ?? -Infinity) - (worth.get(p) ?? -Infinity) || p - q);
  }
  return choice;
}
/** How far a side is ahead, about in open threes. */
export function ahead(s: Ground, side: number): number { const f = set(s); return Math.round((f.sum(side) - f.sum(1 - side)) / 60); }
