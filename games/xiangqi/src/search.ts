// The computer player of Chinese chess. It looks at so many positions and never at the clock, so the same question has the same answer.
import { Rng } from '../../../shared/engine';
import { known } from './book';
import { Mind, PRICE } from './mind';
import { C, CELLS, Game, HOUSE, N, R, fromOf, toOf } from './rules';


const MATE = 20000, DEEP = 64, WIDE = 140;
const BITS = 19, TABLE = 1 << BITS;
const tLock = new Int32Array(TABLE), tMove = new Int32Array(TABLE), tScore = new Int16Array(TABLE), tDepth = new Int8Array(TABLE), tFlag = new Uint8Array(TABLE);
/** How much less far one looks at a move the later it stands in the list. */
const LESS = new Uint8Array(64 * 64);
for (let d = 1; d < 64; d++) for (let n = 1; n < 64; n++) LESS[d * 64 + n] = Math.max(0, Math.floor(0.6 + (Math.log(d) * Math.log(n)) / 2.1));
class Enough extends Error {}

export class Search {
  nodes = 0;
  private b = new Mind();
  private most = Infinity;
  /** The names of all positions up to here, and whether the side to move was in check there. They go back to where something was taken. */
  private keys: number[] = [];
  private checks: boolean[] = [];
  private lists = Array.from({ length: DEEP + 40 }, () => new Int32Array(WIDE));
  private ranks = Array.from({ length: DEEP + 40 }, () => new Int32Array(WIDE));
  private killers = new Int32Array((DEEP + 40) * 2);
  /** What was good: by the piece that moved and where it went, and what was the best answer to that. */
  private history = new Int32Array(15 * CELLS);
  private reply = new Int32Array(15 * CELLS);
  private moved = new Int32Array(DEEP + 41);
  private stands = new Int32Array(DEEP + 41);
  private tried = new Int32Array((DEEP + 41) * 64);
  constructor(g: Game) {
    g.board.b.forEach((p, c) => { if (p) this.b.put(c, p); });
    if (g.turn) this.b.pass();
    for (const p of g.past) { this.keys.push(p.key); this.checks.push(p.check); }
  }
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
  /** Does a move. False, and nothing has changed, if it leaves the own king open. */
  private go(m: number): boolean {
    const { b } = this, side = b.turn, from = (m / CELLS) | 0, to = m % CELLS, risky = this.checks[this.checks.length - 1] || b.opens(from, to), took = b.make(from, to);
    if (risky && b.check(side)) { b.unmake(from, to, took); return false; }
    this.took[this.keys.length] = took; this.keys.push(b.key); this.checks.push(b.check(b.turn));
    return true;
  }
  private took: number[] = [];
  private back(m: number): void { this.keys.pop(); this.checks.pop(); this.b.unmake((m / CELLS) | 0, m % CELLS, this.took[this.keys.length]); }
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
    const { b } = this, check = this.checks[this.checks.length - 1];
    if (ply > DEEP + 30) return b.value();
    let best = ply - MATE, now = 0;
    if (!check) { best = now = b.value(); if (best >= beta) return best; if (best > alpha) alpha = best; }
    else { const a = this.again(ply); if (a !== null) return a; }
    const list = this.lists[ply], rank = this.ranks[ply], n = b.list(list, 0, !check), at = b.b;
    for (let i = 0; i < n; i++) { const m = list[i], took = Math.abs(at[m % CELLS]), p = at[(m / CELLS) | 0]; rank[i] = took ? (1 << 20) + PRICE[took] * 8 - PRICE[Math.abs(p)] : this.history[(p + 7) * CELLS + (m % CELLS)] >> 4; }
    for (let i = 0; i < n; i++) {
      const m = this.next(list, rank, i, n), from = (m / CELLS) | 0, to = m % CELLS;
      if (!check) { const t = PRICE[Math.abs(at[to])]; if (now + t + 200 < alpha) continue; if (t < PRICE[Math.abs(at[from])] && b.trade(from, to) < 0) continue; }
      if (!this.go(m)) continue;
      const v = -this.calm(-beta, -alpha, ply + 1);
      this.back(m);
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
    const { b } = this, at = (b.a ^ (b.a >>> 13)) & (TABLE - 1), lock = b.z, narrow = beta - alpha === 1, met = tLock[at] === lock && tFlag[at] > 0;
    let first = 0;
    if (met) {
      first = tMove[at];
      if (narrow && tDepth[at] >= depth) { let v = tScore[at]; if (v > MATE - 1000) v -= ply; else if (v < 1000 - MATE) v += ply; const f = tFlag[at]; if (f === 3 || (f === 1 && v >= beta) || (f === 2 && v <= alpha)) return v; }
    }
    const now = check ? -MATE : b.value(), plain = Math.abs(beta) < MATE - 1000, better = !check && ply > 1 && now > this.stands[ply - 2];
    this.stands[ply] = now;
    if (narrow && !check && plain) {
      // So far ahead that a few quiet moves will not change it.
      if (depth < 7 && now - (better ? 70 : 95) * depth >= beta) return now;
      // So far behind that only taking something could help.
      if (depth < 3 && now + 240 * depth < alpha) { const v = this.calm(alpha, beta, ply); if (v <= alpha) return v; }
      // Whoever is so far ahead that even passing would do need not look closely. Not where there is little left, for there passing would often be best.
      if (may && depth > 2 && now >= beta && this.strong(b.turn)) {
        b.pass(); this.keys.push(b.key); this.checks.push(false); this.moved[ply] = 0;
        const v = -this.look(depth - 3 - (depth >> 2) - Math.min(2, Math.floor((now - beta) / 200)), -beta, 1 - beta, ply + 1, false);
        b.pass(); this.keys.pop(); this.checks.pop();
        if (v >= beta) return v > MATE - 1000 ? beta : v;
      }
    }
    if (!first && depth > 3) depth--;
    const list = this.lists[ply], rank = this.ranks[ply], n = b.list(list), k = ply * 2, cells = b.b, start = alpha, last = ply ? this.moved[ply - 1] : 0, answer = this.reply[last], g0 = this.killers[k], g1 = this.killers[k + 1];
    for (let i = 0; i < n; i++) {
      const m = list[i], from = (m / CELLS) | 0, to = m % CELLS, took = Math.abs(cells[to]), p = cells[from];
      rank[i] = m === first ? 1 << 30 : took ? (PRICE[took] >= PRICE[Math.abs(p)] || b.trade(from, to) >= 0 ? 1 << 28 : -(1 << 28)) + PRICE[took] * 8 - PRICE[Math.abs(p)] : m === g0 ? (1 << 27) + 2 : m === g1 ? (1 << 27) + 1 : m === answer ? 1 << 27 : this.history[(p + 7) * CELLS + to];
    }
    let best = ply - MATE, move = first, seen = 0, done = 0;
    for (let i = 0; i < n; i++) {
      const m = this.next(list, rank, i, n), from = (m / CELLS) | 0, to = m % CELLS, quiet = !cells[to], r = rank[i], who = (cells[from] + 7) * CELLS + to;
      // Late and quiet with little left to look: hardly ever the best.
      if (narrow && !check && plain && seen && best > 1000 - MATE) {
        if (quiet && r < 1 << 26 && depth < 8) { if (seen > (better ? 5 : 3) + depth * depth || (depth < 6 && now + 100 + 100 * depth < alpha)) continue; if (depth < 4 && b.trade(from, to) < -50 * depth) continue; } else if (!quiet && r < 0 && depth < 5 && b.trade(from, to) < -110 * depth) continue;
      }
      if (!this.go(m)) continue;
      seen++;
      this.moved[ply] = who;
      let v: number;
      if (seen === 1) v = -this.look(depth - 1, -beta, -alpha, ply + 1);
      else {
        let less = 0;
        // What comes late in the list is seldom good: first a shorter look, with nothing to prove but that it is no better.
        if (depth > 2 && seen > 2 && !check && (quiet || r < 0)) { less = LESS[Math.min(63, depth) * 64 + Math.min(63, seen)] + +narrow - +better - +this.checks[this.checks.length - 1]; if (r >= 1 << 26) less--; else if (quiet) less -= Math.max(-2, Math.min(2, Math.trunc(r / 6000))); less = Math.max(0, Math.min(depth - 2, less)); }
        v = -this.look(depth - 1 - less, -alpha - 1, -alpha, ply + 1);
        if (v > alpha && less) v = -this.look(depth - 1, -alpha - 1, -alpha, ply + 1);
        if (v > alpha && v < beta) v = -this.look(depth - 1, -beta, -alpha, ply + 1);
      }
      this.back(m);
      if (v > best) { best = v; if (v > alpha || !move) move = m; if (v > alpha) alpha = v; }
      if (alpha >= beta) {
        if (quiet) {
          if (g0 !== m) { this.killers[k + 1] = g0; this.killers[k] = m; }
          this.reply[last] = m;
          const gain = Math.min(1600, depth * depth * 16), h = this.history;
          h[who] += gain - Math.trunc((h[who] * gain) / 16384);
          // And what was tried before it was not good.
          for (let q = 0; q < done; q++) { const o = this.tried[ply * 64 + q]; h[o] -= gain + Math.trunc((h[o] * gain) / 16384); }
        }
        break;
      }
      if (quiet && done < 64) this.tried[ply * 64 + done++] = who;
    }
    if (seen && (!met || tDepth[at] <= depth + 3 || best > start)) { tLock[at] = lock; tMove[at] = move; tDepth[at] = depth; tFlag[at] = best >= beta ? 1 : best <= start ? 2 : 3; tScore[at] = best > MATE - 1000 ? best + ply : best < 1000 - MATE ? best - ply : best; }
    return best;
  }
  private strong(side: number): boolean { const { many } = this.b, f = side ? -1 : 1; return many[f * N + 7] + many[f * R + 7] + many[f * C + 7] > 1; }
  /**
   * The best of these moves. `most` is how many positions to look at, `depth` how many moves ahead at the most. `odd` gives every move
   * something at random, so that not every match is the same and a weaker player is wrong now and then.
   */
  best(all: number[], most: number, depth: number, odd: (m: number) => number): { m: number; v: number; depth: number } {
    // What is left from another question would change the answer.
    tLock.fill(0); tMove.fill(0); tDepth.fill(-1); tFlag.fill(0);
    this.stands[0] = this.checks[this.checks.length - 1] ? -MATE : this.b.value();
    let order = [...all], done = { m: order[0], v: 0, depth: 0 };
    const plus = new Map(all.map((m) => [m, Math.round(odd(m))])), size = [this.keys.length, this.checks.length], keep = [...this.b.b], turn = this.b.turn;
    this.most = most;
    try {
      for (let d = 1; d <= depth; d++) {
        let best = -Infinity, m0 = order[0];
        for (const m of order) {
          const o = plus.get(m)!;
          this.moved[0] = (this.b.b[fromOf(m)] + 7) * CELLS + toOf(m); this.go(m);
          const top = best === -Infinity ? -MATE * 2 : best - o;
          let v = best === -Infinity ? -this.look(d - 1, -MATE * 2, MATE * 2, 1) : -this.look(d - 1, -top - 1, -top, 1);
          if (best !== -Infinity && v > top) v = -this.look(d - 1, -MATE * 2, -top, 1);
          this.back(m);
          v += o;
          if (v > best) { best = v; m0 = m; done = { m, v, depth: d }; }
        }
        order = [m0, ...order.filter((m) => m !== m0)];
        done = { m: m0, v: best, depth: d };
        // It has seen the end, and there is no quicker one.
        if (order.length === 1 || (Math.abs(best) > MATE - 1000 && d >= MATE - Math.abs(best))) break;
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
export interface Skill {
  /** How many positions it looks at, and how many moves ahead at the most. */
  most: number; depth: number;
  /** By how much it may be wrong, in hundredths of a soldier. */
  odd: number;
  /** Whether it knows how matches usually begin. */
  book: boolean;
}
/** Easy, normal, hard and expert. */
export const SKILLS: Skill[] = [{ most: 6000, depth: 2, odd: 130, book: false }, { most: 60000, depth: 6, odd: 12, book: true }, { most: 400000, depth: 40, odd: 0, book: true }, { most: 1200000, depth: 40, odd: 0, book: true }];
export function think(g: Game, level: number, seed: number, share: number): number {
  const all = g.moves();
  if (all.length < 2) return all[0];
  const { most, depth, odd, book } = SKILLS[level], rng = new Rng(seed), wide = Math.max(odd, g.log.length < 8 ? 10 : 0);
  if (book) { const k = known(g); if (k.length) return k[rng.int(k.length)]; }
  return new Search(g).best(all, Math.max(2000, most * share), depth, () => rng.next() * wide).m;
}
/** How far that side is ahead, in soldiers. */
export function ahead(g: Game, side: number): number {
  const m = new Mind();
  g.board.b.forEach((p, c) => { if (p) m.put(c, p); });
  m.sum();
  return Math.round((((m.e + m.l) / 2) * (side ? -1 : 1)) / 100);
}
