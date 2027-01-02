// The computer that plays chess. It counts positions, never seconds: the same position, skill and seed give the same move on every
// device, which playing together and `bun run auto` need.
import { Mind, PRICE } from './mind';
import { Board, Game, HILL, HOUSE, PLAIN, bare, type Move, type Side } from './rules';

export interface Skill {
  /** How many moves it looks ahead at most, and how many positions it looks at. */
  deep: number; nodes: number;
  /** By how many hundredths of a pawn it may misjudge a move. */
  blur: number;
  /** How often it does not look properly at all and takes the first good looking move. */
  slip: number;
  /** Whether it knows a few openings. */
  book: boolean;
}
export const SKILLS: readonly Skill[] = [
  { deep: 1, nodes: 3000, blur: 130, slip: 0.25, book: false },
  { deep: 5, nodes: 40000, blur: 10, slip: 0, book: true },
  { deep: 40, nodes: 250000, blur: 0, slip: 0, book: true },
  { deep: 40, nodes: 1000000, blur: 0, slip: 0, book: true },
];

// ---- looking ahead --------------------------------------------------------------------------------------
const MATE = 30000, FAR = 64, BITS = 19, WIDE = 256;
/** What has been found out about positions: which move was best, and how good it was at least, at most or exactly. */
const table = { low: new Int32Array(1 << BITS), high: new Int32Array(1 << BITS), move: new Int32Array(1 << BITS), score: new Int16Array(1 << BITS), kind: new Int8Array(1 << BITS), deep: new Int8Array(1 << BITS) };
/** How much less far one looks at a move the later it stands in the list. */
const LESS = new Uint8Array(64 * 64);
for (let d = 1; d < 64; d++) for (let n = 1; n < 64; n++) LESS[d * 64 + n] = Math.max(0, Math.floor(0.6 + (Math.log(d) * Math.log(n)) / 2.1));
const lists = Array.from({ length: FAR + 40 }, () => new Int32Array(WIDE)), ranks = Array.from({ length: FAR + 40 }, () => new Int32Array(WIDE));

export class Search {
  nodes = 0;
  private b = new Mind();
  /** Sums of the positions before this one. */
  private way = new Int32Array(1 << 12);
  private gone = 0;
  private good = new Int32Array(2 * (FAR + 40));
  /** What was good after a move: by the piece that moved and where it went. */
  private reply = new Int32Array(13 * 64);
  private moved = new Int32Array(FAR + 41);
  private stands = new Int32Array(FAR + 41);
  private past = new Int32Array(13 * 64);
  constructor(private most: number, before: readonly string[]) {
    for (const f of before.slice(-200)) this.way[this.gone++] = this.b.take(Board.read(f)).low32;
    table.kind.fill(0);
  }
  /** Puts the best of the rest next. */
  private next(list: Int32Array, rank: Int32Array, i: number, n: number): number {
    let j = i;
    for (let k = i + 1; k < n; k++) if (rank[k] > rank[j]) j = k;
    const m = list[j], r = rank[j];
    list[j] = list[i]; rank[j] = rank[i]; list[i] = m; rank[i] = r;
    return m;
  }
  private won(): boolean { const { b } = this, w = b.turn ^ 1; return (HOUSE.hill && HILL.includes(b.kings[w])) || (HOUSE.checks > 0 && b.checks[w] >= HOUSE.checks); }
  /** Only what takes, until it is quiet. Out of a check everything. */
  private calm(low: number, high: number, ply: number, check: boolean): number {
    this.nodes++;
    const { b } = this;
    if ((HOUSE.hill || HOUSE.checks) && this.won()) return ply - MATE;
    if (ply >= FAR + 30) return b.value();
    let top = ply - MATE, now = 0;
    if (!check) { top = now = b.value(); if (now >= high) return now; if (now > low) low = now; }
    const list = lists[ply], rank = ranks[ply], n = b.list(list, !check), { at } = b;
    for (let i = 0; i < n; i++) { const m = list[i], t = Math.abs(at[(m >> 6) & 63]), p = at[m & 63]; rank[i] = t || m >> 12 ? (1 << 20) + PRICE[t] * 8 + (m >> 12) * 800 - Math.abs(p) : this.past[(p + 6) * 64 + ((m >> 6) & 63)] >> 4; }
    for (let i = 0; i < n; i++) {
      const m = this.next(list, rank, i, n), t = Math.abs(at[(m >> 6) & 63]);
      if (!check) { if (now + PRICE[t] + (m >> 12 ? 900 : 0) + 180 < low && b.phase > 4) continue; if (t < Math.abs(at[m & 63]) && b.trade(m) < 0) continue; }
      if (!b.make(m, check)) continue;
      const c = b.hit(b.kings[b.turn], (b.turn ^ 1) as Side);
      if (c && HOUSE.checks) b.checks[b.turn ^ 1]++;
      const v = -this.calm(-high, -low, ply + 1, c);
      b.undo(m);
      if (v > top) { top = v; if (v > low) { low = v; if (v >= high) return v; } }
    }
    return top;
  }
  private look(deep: number, low: number, high: number, ply: number, check: boolean, still = true): number {
    if (this.nodes > this.most) return 0;
    const { b, way } = this;
    if ((HOUSE.hill || HOUSE.checks) && this.won()) return ply - MATE;
    const key = b.low32;
    if (b.quiet >= HOUSE.fifty * 2 || (!HOUSE.hill && !HOUSE.checks && b.phase < 3 && bare(b))) return 0;
    // Once before is enough: who can repeat it once can do it again.
    for (let i = this.gone - 2, n = b.quiet; i >= 0 && n > 0; i -= 2, n -= 2) if (way[i] === key) return 0;
    // Nobody wins faster than right now.
    if (low < ply - MATE) low = ply - MATE;
    if (high > MATE - ply - 1) high = MATE - ply - 1;
    if (low >= high) return low;
    if (check) deep++;
    if (deep <= 0 || ply >= FAR) return this.calm(low, high, ply, check);
    this.nodes++;
    const i = key & ((1 << BITS) - 1), high2 = b.high32, met = table.kind[i] && table.low[i] === key && table.high[i] === high2, narrow = high - low === 1;
    let best = 0, top = -MATE * 2;
    if (met) {
      best = table.move[i];
      let v = table.score[i];
      if (v > MATE - 500) v -= ply; else if (v < 500 - MATE) v += ply;
      if (narrow && table.deep[i] >= deep && (table.kind[i] === 3 || (table.kind[i] === 1 ? v >= high : v <= low))) return v;
    }
    const now = check ? -MATE : b.value(), plain = Math.abs(high) < MATE - 500, better = !check && ply > 1 && now > this.stands[ply - 2];
    this.stands[ply] = now;
    if (narrow && !check && plain && !HOUSE.hill) {
      // So far ahead that a few quiet moves will not change it.
      if (deep < 7 && now - (better ? 65 : 85) * deep >= high) return now;
      // So far behind that only taking something could help.
      if (deep < 3 && now + 220 * deep < low) { const v = this.calm(low, high, ply, false); if (v <= low) return v; }
      // To let the other side move twice and still be better means that this is good enough. Not where only pawns are left.
      if (still && deep > 2 && b.phase > 2 && now >= high) {
        b.pass(); way[this.gone++] = key; this.moved[ply] = 0;
        const v = -this.look(deep - 3 - (deep >> 2) - Math.min(2, Math.floor((now - high) / 200)), -high, 1 - high, ply + 1, false, false);
        this.gone--; b.unpass();
        if (this.nodes > this.most) return 0;
        if (v >= high) return v > MATE - 500 ? high : v;
      }
    }
    if (!best && deep > 3) deep--;
    const list = lists[ply], rank = ranks[ply], n = b.list(list, false), start = low, { at } = b, last = ply ? this.moved[ply - 1] : 0, answer = this.reply[last], g0 = this.good[ply * 2], g1 = this.good[ply * 2 + 1];
    for (let j = 0; j < n; j++) {
      const m = list[j], t = Math.abs(at[(m >> 6) & 63]), p = at[m & 63];
      rank[j] = m === best ? 1 << 30 : t || m >> 12 ? (t >= Math.abs(p) || b.trade(m) >= 0 ? 1 << 28 : -(1 << 28)) + PRICE[t] * 8 + (m >> 12) * 800 - Math.abs(p) : m === g0 ? (1 << 27) + 2 : m === g1 ? (1 << 27) + 1 : m === answer ? 1 << 27 : this.past[(p + 6) * 64 + ((m >> 6) & 63)];
    }
    way[this.gone++] = key;
    let seen = 0, done = 0;
    for (let j = 0; j < n; j++) {
      const m = this.next(list, rank, j, n), quiet = !at[(m >> 6) & 63] && !(m >> 12), r = rank[j], who = (at[m & 63] + 6) * 64 + ((m >> 6) & 63);
      // Late and quiet with little left to look: hardly ever the best.
      if (narrow && !check && plain && seen && top > 500 - MATE) {
        if (quiet && r < 1 << 26 && deep < 8) { if (seen > (better ? 4 : 2) + deep * deep || (deep < 6 && now + 90 + 90 * deep < low)) continue; if (deep < 4 && b.trade(m) < -40 * deep) continue; } else if (!quiet && r < 0 && deep < 5 && b.trade(m) < -100 * deep) continue;
      }
      if (!b.make(m, check)) continue;
      seen++;
      const c = b.hit(b.kings[b.turn], (b.turn ^ 1) as Side);
      if (c && HOUSE.checks) b.checks[b.turn ^ 1]++;
      this.moved[ply] = who;
      let v: number;
      if (seen === 1) v = -this.look(deep - 1, -high, -low, ply + 1, c);
      else {
        let less = 0;
        if (deep > 2 && seen > 2 && !check && (quiet || r < 0)) { less = LESS[Math.min(63, deep) * 64 + Math.min(63, seen)] + +narrow - +better - +c; if (r >= 1 << 26) less--; else if (quiet) less -= Math.max(-2, Math.min(2, Math.trunc(r / 6000))); less = Math.max(0, Math.min(deep - 2, less)); }
        v = -this.look(deep - 1 - less, -low - 1, -low, ply + 1, c);
        if (less && v > low) v = -this.look(deep - 1, -low - 1, -low, ply + 1, c);
        if (v > low && v < high) v = -this.look(deep - 1, -high, -low, ply + 1, c);
      }
      b.undo(m);
      if (this.nodes > this.most) { this.gone--; return 0; }
      if (v > top) { top = v; if (v > low || !best) best = m; }
      if (v > low) low = v;
      if (low >= high) {
        if (quiet) {
          if (g0 !== m) { this.good[ply * 2 + 1] = g0; this.good[ply * 2] = m; }
          this.reply[last] = m;
          const gain = Math.min(1600, deep * deep * 16), { past } = this;
          past[who] += gain - Math.trunc((past[who] * gain) / 16384);
          // And what was tried before it was not good.
          for (let q = 0; q < done; q++) { const o = this.tried[ply * 64 + q]; past[o] -= gain + Math.trunc((past[o] * gain) / 16384); }
        }
        break;
      }
      if (quiet && done < 64) this.tried[ply * 64 + done++] = who;
    }
    this.gone--;
    if (!seen) return check ? ply - MATE : 0;
    if (!met || table.deep[i] <= deep + 3 || top > start) {
      table.low[i] = key; table.high[i] = high2; table.move[i] = best; table.deep[i] = deep;
      table.score[i] = top > MATE - 500 ? top + ply : top < 500 - MATE ? top - ply : top;
      table.kind[i] = top >= high ? 1 : top <= start ? 2 : 3;
    }
    return top;
  }
  private tried = new Int32Array((FAR + 41) * 64);
  /** Every move with what it is worth, the best first. Looks one move further each time until it has seen enough. */
  root(g: Game, deep: number, wide: number): { m: Move; v: number }[] {
    const b = this.b.take(g.board), check = b.check();
    let list = g.moves().map((m) => ({ m, v: 0 }));
    this.stands[0] = check ? -MATE : b.value();
    for (let d = 1; d <= deep; d++) {
      const next: { m: Move; v: number }[] = [];
      let top = -MATE * 2;
      this.way[this.gone++] = b.low32;
      for (const { m } of list) {
        this.moved[0] = (b.at[m & 63] + 6) * 64 + ((m >> 6) & 63);
        b.make(m, true);
        const c = b.check(), floor = Math.max(-MATE * 2, top - wide);
        if (c && HOUSE.checks) b.checks[b.turn ^ 1]++;
        // Worse than the best by more than `wide` is all one needs to know of most of them.
        let v = next.length ? -this.look(d - 1, -floor - 1, -floor, 1, c) : -this.look(d - 1, -MATE * 2, MATE * 2, 1, c);
        if (next.length && v > floor) v = -this.look(d - 1, -MATE * 2, -floor, 1, c);
        b.undo(m);
        if (this.nodes > this.most) break;
        next.push({ m, v });
        if (v > top) top = v;
      }
      this.gone--;
      // What was not finished counts only if it found something better than the best of before, which was looked at first.
      if (this.nodes > this.most) { if (next.length) { const done = new Map(next.map((x) => [x.m, x])), first = next.reduce((a, x) => (x.v > a.v ? x : a)); list = [first, ...list.filter((x) => x.m !== first.m).map((x) => done.get(x.m) ?? { m: x.m, v: Math.min(x.v, first.v - wide - 1) })]; } break; }
      this.depth = d;
      list = next.sort((x, y) => y.v - x.v);
      if (Math.abs(top) > MATE - 500 && d > MATE - Math.abs(top)) break;
    }
    return list;
  }
  depth = 0;
}

// ---- openings -------------------------------------------------------------------------------------------
/** Well known ways to begin, so that not every game is the same. */
const LINES = `e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7
e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6
e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8e7 e1g1 e8g8
e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5
e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6
e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6
e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5
e2e4 c7c5 g1f3 e7e6 d2d4 c5d4 f3d4 b8c6 b1c3 d8c7
e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7 e4e5 f6d7
e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6
e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6 g1f3 c7c6
d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8
d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5
d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8
d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8 f1d3 d7d5
d2d4 g8f6 c2c4 e7e6 g1f3 b7b6 g2g3 c8b7 f1g2 f8e7
d2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 f8d6 f4g3 e8g8
c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5 c4d5 f6d5
g1f3 d7d5 g2g3 g8f6 f1g2 g7g6 e1g1 f8g7 d2d3 e8g8`.split('\n').map((l) => l.split(' ').map((w) => { const at = (i: number) => w.charCodeAt(i) - 97 + (+w[i + 1] - 1) * 8; return at(0) | (at(2) << 6); }));
function known(g: Game): Move[] {
  const n = g.s.moves.length;
  if (HOUSE.setup !== PLAIN || HOUSE.hill || HOUSE.checks || n > 10 || (g.s.past[0] ?? g.s.now).split(' ')[0] !== PLAIN) return [];
  const may = g.moves();
  return LINES.filter((l) => l.length > n && g.s.moves.every((m, i) => l[i] === m)).map((l) => l[n]).filter((m) => may.includes(m));
}

/** Chance that is the same everywhere: from a number, one between 0 and 1. */
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };

/** What the computer does for the side to move. */
export function decide(g: Game, skill: Skill, seed: number): Move {
  const may = g.moves(), rnd = dice(seed);
  if (may.length < 2) return may[0];
  if (skill.book) { const k = known(g); if (k.length) return k[Math.floor(rnd() * k.length)]; }
  const slip = rnd() < skill.slip, young = g.s.moves.length < 8, wide = Math.max(skill.blur * 2, young ? 12 : 0);
  const list = new Search(skill.nodes, g.s.past).root(g, slip ? 1 : skill.deep, wide), best = list[0].v;
  // A mate that it sees it takes.
  if (best > MATE - 500) return list[0].m;
  const blur = slip ? skill.blur * 2 : skill.blur || (young ? 6 : 0);
  let top = -Infinity, pick = list[0].m;
  for (const { m, v } of list) { if (v < best - wide) continue; const x = v + (rnd() * 2 - 1) * blur; if (x > top) { top = x; pick = m; } }
  return pick;
}
/** How far ahead white is by what the pieces are worth and how they stand, in pawns. */
export function lead(g: Game): number { const m = new Mind().take(g.board), v = m.value() / 100; return g.turn ? -v : v; }
