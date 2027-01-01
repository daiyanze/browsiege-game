// The computer player of Chinese chess. It looks at so many positions and never at the clock, so the same question has the same answer.
import { Rng } from '../../../shared/engine';
import { A, B, Board, C, CELLS, Game, HOUSE, K, N, P, R, fromOf, toOf } from './rules';

/** What a piece is worth in hundredths of a soldier at home. */
export const VALUE = [0, 0, 210, 210, 420, 940, 460, 90];
/**
 * What a cell adds to a piece of red, from black's side down, for the left half and the middle: the board is the same on both sides.
 * Soldiers are worth most beside the other king, horses in the middle of the other half, chariots on open lines.
 */
const PLACE: Record<number, number[][]> = {
  [P]: [[10, 14, 20, 40, 55], [70, 95, 115, 135, 145], [68, 90, 110, 125, 135], [60, 80, 95, 105, 110], [40, 55, 65, 75, 78], [6, 0, 10, 0, 12], [0, 0, 0, 0, 14], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]],
  [N]: [[-10, 0, 10, 14, 8], [0, 22, 48, 30, 10], [10, 34, 40, 50, 36], [20, 50, 36, 54, 40], [10, 36, 44, 50, 52], [8, 30, 36, 44, 46], [0, 18, 28, 26, 32], [-6, 8, 22, 14, 10], [-14, -6, 4, 6, -34], [-30, -14, -6, -10, -20]],
  [R]: [[14, 18, 16, 28, 30], [18, 26, 22, 40, 52], [14, 20, 18, 32, 34], [16, 28, 26, 36, 38], [16, 24, 24, 34, 36], [18, 26, 24, 34, 36], [10, 18, 14, 28, 30], [2, 16, 10, 26, 26], [-4, 12, 8, 24, 8], [-14, 10, 4, 22, 6]],
  [C]: [[16, 14, 4, -10, -14], [10, 10, 4, -8, -10], [8, 8, 2, -8, -4], [2, 12, 12, 6, 16], [2, 6, 6, 8, 22], [2, 4, 12, 8, 18], [0, 2, 8, 4, 16], [4, 6, 14, 10, 24], [2, 6, 10, 10, 10], [2, 2, 4, 10, 8]],
  [K]: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, -40, -40], [0, 0, 0, -20, -16], [0, 0, 0, 2, 16]],
  [A]: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, -6, 0], [0, 0, 0, 0, 12], [0, 0, 0, 4, 0]],
  [B]: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, -4, 0, 0], [0, 0, 0, 0, 0], [-8, 0, 0, 0, 16], [0, 0, 0, 0, 0], [0, 0, 4, 0, 0]],
};
let worth: Int16Array | null = null;
function values(): Int16Array {
  if (worth) return worth;
  worth = new Int16Array(15 * CELLS);
  for (let p = K; p <= P; p++) for (let c = 0; c < CELLS; c++) {
    const x = c % 9, y = Math.floor(c / 9), v = VALUE[p] + PLACE[p][y][Math.min(x, 8 - x)];
    worth[(p + 7) * CELLS + c] = v; worth[(-p + 7) * CELLS + CELLS - 1 - c] = -v;
  }
  return worth;
}
const MATE = 20000, DEEP = 48;
const BITS = 18, SIZE = 1 << BITS;
const tLock = new Int32Array(SIZE), tMove = new Int32Array(SIZE), tScore = new Int16Array(SIZE), tDepth = new Int8Array(SIZE), tFlag = new Uint8Array(SIZE);
class Enough extends Error {}

export class Search {
  nodes = 0;
  private b = new Board();
  private most = Infinity;
  /** The names of all positions up to here, and whether the side to move was in check there. `quiet` counts back to where something was taken. */
  private keys: number[] = [];
  private checks: boolean[] = [];
  private lists = Array.from({ length: DEEP + 40 }, () => new Int32Array(140));
  private ranks = Array.from({ length: DEEP + 40 }, () => new Int32Array(140));
  private killers = new Int32Array((DEEP + 40) * 2);
  private history = new Int32Array(CELLS * CELLS);
  constructor(g: Game) {
    this.b.worth = values();
    g.board.b.forEach((p, c) => { if (p) this.b.put(c, p); });
    if (g.turn) this.b.pass();
    for (const p of g.past) { this.keys.push(p.key); this.checks.push(p.check); }
  }
  /** How well the side to move stands, with a little for being on the move. */
  private value(): number { return (this.b.turn ? -this.b.score : this.b.score) + 6; }
  /** Whether it was like this before, and what that is worth for the side to move. */
  private again(ply: number): number | null {
    const n = this.keys.length - 1, k = this.keys[n];
    let mine = true, theirs = true;
    for (let i = n; i > 0; i--) {
      if (!this.checks[i]) { if ((n - i) % 2) mine = false; else theirs = false; }
      if ((n - i) % 2 && this.keys[i - 1] === k) return mine === theirs ? 0 : theirs ? MATE - 100 - ply : ply + 100 - MATE;
    }
    return null;
  }
  private go(from: number, to: number): number { const took = this.b.make(from, to); this.keys.push(this.b.key); this.checks.push(this.b.check(this.b.turn)); return took; }
  private back(from: number, to: number, took: number): void { this.b.unmake(from, to, took); this.keys.pop(); this.checks.pop(); }
  /** Puts the best of the rest next. */
  private next(list: Int32Array, rank: Int32Array, i: number, n: number): number {
    let j = i;
    for (let k = i + 1; k < n; k++) if (rank[k] > rank[j]) j = k;
    const m = list[j], r = rank[j];
    list[j] = list[i]; rank[j] = rank[i]; list[i] = m; rank[i] = r;
    return m;
  }
  private count(): void { if (++this.nodes > this.most) throw new Enough(); }
  /** Goes on until nothing more is taken. */
  private calm(alpha: number, beta: number, ply: number): number {
    this.count();
    const { b } = this, check = this.checks[this.checks.length - 1], list = this.lists[ply], rank = this.ranks[ply];
    if (ply > DEEP + 30) return this.value();
    let best = ply - MATE;
    if (!check) { best = this.value(); if (best >= beta) return best; if (best > alpha) alpha = best; }
    else { const a = this.again(ply); if (a !== null) return a; }
    const n = b.list(list, 0, !check), side = b.turn;
    for (let i = 0; i < n; i++) { const m = list[i], took = Math.abs(b.b[m % CELLS]); rank[i] = took ? 10000 + VALUE[took] * 8 + (took === K ? 90000 : 0) - VALUE[Math.abs(b.b[(m / CELLS) | 0])] : this.history[m] >> 8; }
    for (let i = 0; i < n; i++) {
      const m = this.next(list, rank, i, n), from = (m / CELLS) | 0, to = m % CELLS;
      if (!check && best + VALUE[Math.abs(b.b[to])] + 220 < alpha) continue;
      const took = this.go(from, to);
      if (b.check(side)) { this.back(from, to, took); continue; }
      const v = -this.calm(-beta, -alpha, ply + 1);
      this.back(from, to, took);
      if (v > best) { best = v; if (v > alpha) { alpha = v; if (v >= beta) return v; } }
    }
    return best;
  }
  private look(depth: number, alpha: number, beta: number, ply: number, may = true): number {
    const a = this.again(ply);
    if (a !== null) return a;
    if (this.keys.length > HOUSE.slow) return 0;
    const check = this.checks[this.checks.length - 1];
    if (check) depth++;
    if (depth <= 0 || ply >= DEEP) return this.calm(alpha, beta, ply);
    this.count();
    // Nobody wins faster than right now.
    alpha = Math.max(alpha, ply - MATE); beta = Math.min(beta, MATE - ply - 1);
    if (alpha >= beta) return alpha;
    const { b } = this, side = b.turn, at = (b.a ^ (b.a >>> 15)) & (SIZE - 1), lock = b.z;
    let first = 0;
    if (tLock[at] === lock) {
      first = tMove[at];
      if (tDepth[at] >= depth) { let v = tScore[at]; if (v > MATE - 1000) v -= ply; else if (v < 1000 - MATE) v += ply; const f = tFlag[at]; if (f === 3 || (f === 1 && v >= beta) || (f === 2 && v <= alpha)) return v; }
    }
    // Whoever is so far ahead that even passing would do need not look closely. Not where there is little left, for there passing would often be best.
    if (may && !check && depth >= 3 && beta < MATE - 1000 && beta > 1000 - MATE && this.value() >= beta && this.strong(side)) {
      b.pass(); this.keys.push(b.key); this.checks.push(false);
      const v = -this.look(depth - 3, -beta, 1 - beta, ply + 1, false);
      b.pass(); this.keys.pop(); this.checks.pop();
      if (v >= beta) return v > MATE - 1000 ? beta : v;
    }
    const list = this.lists[ply], rank = this.ranks[ply], n = b.list(list), k = ply * 2;
    for (let i = 0; i < n; i++) {
      const m = list[i], took = Math.abs(b.b[m % CELLS]);
      rank[i] = m === first ? 1 << 30 : took ? (1 << 28) + VALUE[took] * 8 - VALUE[Math.abs(b.b[(m / CELLS) | 0])] : m === this.killers[k] ? 1 << 27 : m === this.killers[k + 1] ? (1 << 27) - 1 : this.history[m];
    }
    let best = ply - MATE, move = 0, seen = 0, flag = 2;
    for (let i = 0; i < n; i++) {
      const m = this.next(list, rank, i, n), from = (m / CELLS) | 0, to = m % CELLS, took = this.go(from, to);
      if (b.check(side)) { this.back(from, to, took); continue; }
      seen++;
      let v: number;
      if (seen === 1) v = -this.look(depth - 1, -beta, -alpha, ply + 1);
      else {
        // What comes late in the list is seldom good: first a shorter look, with nothing to prove but that it is no better.
        const less = depth >= 3 && seen > 4 && !took && !check && !this.checks[this.checks.length - 1] ? (seen > 14 ? 2 : 1) : 0;
        v = -this.look(depth - 1 - less, -alpha - 1, -alpha, ply + 1);
        if (v > alpha && less) v = -this.look(depth - 1, -alpha - 1, -alpha, ply + 1);
        if (v > alpha && v < beta) v = -this.look(depth - 1, -beta, -alpha, ply + 1);
      }
      this.back(from, to, took);
      if (v > best) { best = v; move = m; if (v > alpha) { alpha = v; flag = 3; } }
      if (alpha >= beta) {
        flag = 1;
        if (!took) { if (this.killers[k] !== m) { this.killers[k + 1] = this.killers[k]; this.killers[k] = m; } this.history[m] = Math.min(1 << 26, this.history[m] + depth * depth * 64); }
        break;
      }
    }
    if (seen) { tLock[at] = lock; tMove[at] = move; tDepth[at] = depth; tFlag[at] = flag; tScore[at] = best > MATE - 1000 ? best + ply : best < 1000 - MATE ? best - ply : best; }
    return best;
  }
  private strong(side: number): boolean { let n = 0; for (const p of this.b.b) { const q = side ? -p : p; if (q >= N && q <= C) n++; } return n > 1; }
  /**
   * The best of these moves. `most` is how many positions to look at, `depth` how many moves ahead at the most. `odd` gives every move
   * something at random, so that not every match is the same and a weaker player is wrong now and then.
   */
  best(all: number[], most: number, depth: number, odd: (m: number) => number): { m: number; v: number; depth: number } {
    // What is left from another question would change the answer.
    tLock.fill(0); tMove.fill(0); tDepth.fill(-1); tFlag.fill(0);
    let order = [...all], done = { m: order[0], v: 0, depth: 0 };
    const plus = new Map(all.map((m) => [m, Math.round(odd(m))])), size = [this.keys.length, this.checks.length], keep = [...this.b.b], turn = this.b.turn;
    this.most = most;
    try {
      for (let d = 1; d <= depth; d++) {
        let best = -Infinity, m0 = order[0];
        for (const m of order) {
          const from = fromOf(m), to = toOf(m), o = plus.get(m)!, took = this.go(from, to);
          const top = best === -Infinity ? -MATE * 2 : best - o;
          let v = best === -Infinity ? -this.look(d - 1, -MATE * 2, MATE * 2, 1) : -this.look(d - 1, -top - 1, -top, 1);
          if (best !== -Infinity && v > top) v = -this.look(d - 1, -MATE * 2, -top, 1);
          this.back(from, to, took);
          v += o;
          if (v > best) { best = v; m0 = m; done = { m, v, depth: d }; }
        }
        order = [m0, ...order.filter((m) => m !== m0)];
        done = { m: m0, v: best, depth: d };
        if (best > MATE - 1000 || order.length === 1) break;
      }
    } catch (e) {
      if (!(e instanceof Enough)) throw e;
      this.keys.length = size[0]; this.checks.length = size[1];
      keep.forEach((p, c) => { if (this.b.b[c] !== p) this.b.put(c, p); });
      if (this.b.turn !== turn) this.b.pass();
    }
    return done;
  }
}
/** Easy, normal and hard: how many positions, how many moves ahead, and by how much it may be wrong, in hundredths of a soldier. */
export const SKILLS = [{ most: 6000, depth: 2, odd: 130 }, { most: 40000, depth: 4, odd: 24 }, { most: 700000, depth: 24, odd: 0 }];
export function think(g: Game, level: number, seed: number, share: number): number {
  const all = g.moves();
  if (all.length < 2) return all[0];
  const { most, depth, odd } = SKILLS[level], rng = new Rng(seed), wide = Math.max(odd, g.log.length < 8 ? 14 : 0);
  return new Search(g).best(all, Math.max(2000, most * share), depth, () => rng.next() * wide).m;
}
/** How far that side is ahead, in soldiers. */
export function ahead(g: Game, side: number): number {
  const v = values();
  let n = 0;
  g.board.b.forEach((p, c) => { if (p) n += v[(p + 7) * CELLS + c]; });
  return Math.round((side ? -n : n) / 100);
}
