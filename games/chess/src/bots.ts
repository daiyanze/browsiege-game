// The computer that plays chess. It counts positions, never seconds: the same position, skill and seed give the same move on every
// device, which playing together and `bun run auto` need.
import { BISHOP, BITES, Board, Game, HILL, HOPS, HOUSE, KING, KNIGHT, NEXT, PAWN, QUEEN, ROOK, PLAIN, ROWS, SLOPES, bare, file, from, row, to, turns, type Move, type Side } from './rules';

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
  { deep: 1, nodes: 3000, blur: 90, slip: 0.25, book: false },
  { deep: 3, nodes: 20000, blur: 30, slip: 0, book: true },
  { deep: 24, nodes: 250000, blur: 0, slip: 0, book: true },
];

// ---- what a position is worth, in hundredths of a pawn --------------------------------------------------
/** In the opening and in the endgame, by piece. */
const WORTH = [[0, 90, 325, 340, 480, 960, 0], [0, 115, 300, 325, 530, 970, 0]];
/** How much of the opening each piece stands for. All of them together are 24. */
const PHASE = [0, 0, 1, 1, 2, 4, 0];
/** What it is worth to stand on a square, seen by white: worked out from how central and how far forward it is. */
const PLACE = [0, 1].map((late) => Array.from({ length: 7 }, (_, p) => Int16Array.from({ length: 64 }, (_, s) => {
  const x = file(s), y = row(s), side = Math.min(x, 7 - x), mid = side + Math.min(y, 7 - y), core = side === 3 && (y === 3 || y === 4);
  switch (p) {
    case PAWN: return late ? [0, 0, 4, 12, 28, 55, 95, 0][y] : [0, 0, 2, 6, 14, 26, 50, 0][y] + (side === 3 ? [0, -16, 6, 20, 22, 14, 0, 0][y] : side === 2 ? [0, -4, 2, 8, 8, 4, 0, 0][y] : y === 1 && side < 2 ? 6 : 0);
    case KNIGHT: return mid * 11 - 38 + (y > 3 && y < 6 && !late ? 8 : 0) - (side === 0 ? 10 : 0);
    case BISHOP: return mid * 5 - 14 + (y === 0 && !late ? -10 : 0) + (!late && y === 1 && side === 1 ? 12 : 0);
    case ROOK: return (y === 6 ? 18 : 0) + (late ? 0 : y === 0 ? side * 3 : -2);
    case QUEEN: return late ? mid * 6 - 14 : y === 0 ? 2 : mid * 2 - 8;
    case KING: return late ? mid * 13 - 40 : (y === 0 ? (side === 1 ? 32 : side === 0 ? 20 : side === 2 && x < 4 ? 8 : -6) : -22 * y) + (core ? -30 : 0);
  }
  return 0;
})));
const FREE = [0, 6, 12, 22, 42, 75, 120, 0];

/** Numbers with which a position gets a short sum of its own. */
const SUMS = (() => { let s = 0x2545f491; const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s; }; return Int32Array.from({ length: 2 * (13 * 64 + 16 + 65 + 2 + 32) }, next); })();
const RIGHTS = 13 * 64, OVER = RIGHTS + 16, TURN = OVER + 65, CHECKS = TURN + 2;

/** A board that knows its worth and its sum at any time. */
class Mind extends Board {
  early = 0; late = 0; phase = 0;
  lo = 0; hi = 0;
  override set(s: number, p: number): void { const q = this.at[s]; if (q) this.count1(s, q, -1); if (p) this.count1(s, p, 1); super.set(s, p); }
  private count1(s: number, p: number, n: number): void {
    const a = p < 0 ? -p : p, k = p < 0 ? -n : n, z = p < 0 ? s ^ 56 : s, i = 2 * ((p + 6) * 64 + s);
    this.early += k * (WORTH[0][a] + PLACE[0][a][z]);
    this.late += k * (WORTH[1][a] + PLACE[1][a][z]);
    this.phase += n * PHASE[a];
    this.lo ^= SUMS[i]; this.hi ^= SUMS[i + 1];
  }
  take(b: Board): this { this.early = this.late = this.phase = this.lo = this.hi = 0; this.at.fill(0); for (let s = 0; s < 64; s++) if (b.at[s]) this.set(s, b.at[s]); this.turn = b.turn; this.rights = b.rights; this.over = b.over; this.quiet = b.quiet; this.count = b.count; this.checks = [...b.checks]; this.kings = [...b.kings]; return this; }
  like(b: Mind): this { this.copy(b); this.early = b.early; this.late = b.late; this.phase = b.phase; this.lo = b.lo; this.hi = b.hi; return this; }
  private extra(i: number): number { return SUMS[2 * (RIGHTS + this.rights) + i] ^ SUMS[2 * (OVER + 1 + this.over) + i] ^ SUMS[2 * (TURN + this.turn) + i] ^ (HOUSE.checks ? SUMS[2 * (CHECKS + Math.min(15, this.checks[0])) + i] ^ SUMS[2 * (CHECKS + 16 + Math.min(15, this.checks[1])) + i] : 0); }
  get low(): number { return (this.lo ^ this.extra(0)) | 0; }
  get high(): number { return (this.hi ^ this.extra(1)) | 0; }

  /** For the side to move. */
  worth(): number {
    const at = this.at, tall = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], low = [8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8], many = new Array<number>(16).fill(0);
    let e = this.early, l = this.late;
    // The pawn of each side that is furthest forward and furthest back in every file, as rows seen by that side.
    for (let s = 8; s < 56; s++) { const p = at[s]; if (p !== PAWN && p !== -PAWN) continue; const w = p < 0 ? 8 : 0, i = w + file(s), y = w ? 7 - row(s) : row(s); many[i]++; if (y > tall[i]) tall[i] = y; if (y < low[i]) low[i] = y; }
    const pairs = [0, 0];
    for (let s = 0; s < 64; s++) {
      const p = at[s];
      if (!p) continue;
      const w = p < 0 ? 1 : 0, k = w ? -1 : 1, a = p * k, x = file(s), y = w ? 7 - row(s) : row(s), own = w * 8 + x, foe = (w ^ 1) * 8 + x;
      let n = 0;
      if (a === PAWN) {
        const left = x > 0, right = x < 7;
        if (!(left && many[own - 1]) && !(right && many[own + 1])) { e -= 10 * k; l -= 14 * k; }
        if (many[own] > 1 && y < tall[own]) { e -= 8 * k; l -= 18 * k; }
        // Nobody can stop it any more but pieces.
        const back = (i: number) => (many[i] ? 7 - low[i] : 0);
        if (y === tall[own] && back(foe) <= y && !(left && back(foe - 1) > y) && !(right && back(foe + 1) > y)) { e += (FREE[y] * k) >> 1; l += (FREE[y] + (Math.abs(file(this.kings[w ^ 1]) - x) > 2 ? y * 5 : 0)) * k; }
      } else if (a === KNIGHT) { for (const b of HOPS[s]) if (at[b] * k <= 0) n++; e += (n - 4) * 4 * k; l += (n - 4) * 4 * k; } else if (a === BISHOP) {
        if (++pairs[w] === 2) { e += 28 * k; l += 45 * k; }
        for (const r of SLOPES[s]) for (const b of r) { const q = at[b] * k; if (q <= 0) n++; if (q) break; }
        e += (n - 6) * 4 * k; l += (n - 6) * 4 * k;
      } else if (a === ROOK) {
        for (const r of ROWS[s]) for (const b of r) { const q = at[b] * k; if (q <= 0) n++; if (q) break; }
        e += ((n - 7) * 2 + (many[own] ? 0 : many[foe] ? 12 : 24)) * k; l += ((n - 7) * 4 + (many[own] ? 0 : 10)) * k;
      } else if (a === KING) {
        // Pawns in front of a king who has castled, and pieces that aim next to him.
        if (y < 2) for (let i = Math.max(0, x - 1); i <= Math.min(7, x + 1); i++) { const z = low[w * 8 + i]; e += (z <= 2 ? 10 : z === 3 ? 3 : many[w * 8 + i] ? -8 : -20) * k; }
        let near = 0;
        for (const b of NEXT[s]) if (this.hit(b, (w ^ 1) as Side)) near++;
        e -= near * near * 3 * k;
        if (HOUSE.hill) { const d = Math.min(...HILL.map((h) => Math.max(Math.abs(file(h) - x), Math.abs(row(h) - row(s))))); e -= d * 45 * k; l -= d * 60 * k; }
      }
    }
    if (HOUSE.checks) { const n = this.checks, d = [0, 1].map((w) => (n[w] * n[w] * 260) / (HOUSE.checks * HOUSE.checks)); e += d[0] * 2 - d[1] * 2; l += d[0] * 2 - d[1] * 2; }
    const f = Math.min(24, this.phase);
    let v = (e * f + l * (24 - f)) / 24;
    // With pieces only and far ahead, drive the other king to the edge and come closer with one's own.
    if (this.phase < 9 && Math.abs(l) > 350) { const w = l > 0 ? 0 : 1, a = this.kings[w], b = this.kings[w ^ 1], edge = Math.max(3 - file(b), file(b) - 4) + Math.max(3 - row(b), row(b) - 4), far = Math.abs(file(a) - file(b)) + Math.abs(row(a) - row(b)); v += (edge * 12 + (14 - far) * 5) * (w ? -1 : 1); }
    v = Math.trunc(v * (100 - Math.min(80, this.quiet)) / 100);
    return (this.turn ? -v : v) + 8;
  }
}

// ---- looking ahead --------------------------------------------------------------------------------------
const MATE = 30000, FAR = 48, BITS = 17;
/** What has been found out about positions: which move was best, and how good it was at least, at most or exactly. */
const table = { low: new Int32Array(1 << BITS), high: new Int32Array(1 << BITS), move: new Int32Array(1 << BITS), score: new Int16Array(1 << BITS), kind: new Int8Array(1 << BITS), deep: new Int8Array(1 << BITS) };
const boards = Array.from({ length: FAR + 40 }, () => new Mind());

class Search {
  nodes = 0;
  /** Sums of the positions before this one. */
  private way: number[] = [];
  private good = new Int32Array(2 * (FAR + 40));
  private past = new Int32Array(2 * 7 * 64);
  constructor(private most: number, before: readonly string[]) {
    for (const f of before) { const m = new Mind().take(Board.read(f)); this.way.push(m.low); }
    table.kind.fill(0);
  }
  /** A move that takes the dearest with the cheapest first, then what was good elsewhere. */
  private sort(b: Mind, moves: Move[], best: Move, ply: number): void {
    const at = b.at, rank = moves.map((m) => {
      if (m === best) return 1e9;
      const t = Math.abs(at[to(m)]), p = Math.abs(at[from(m)]);
      if (t || turns(m)) return 1e7 + (t + (turns(m) === QUEEN ? QUEEN : 0)) * 100 - p;
      return m === this.good[ply * 2] ? 9e6 : m === this.good[ply * 2 + 1] ? 8e6 : this.past[(b.turn * 7 + p) * 64 + to(m)];
    });
    for (let i = 1; i < moves.length; i++) { const m = moves[i], r = rank[i]; let j = i - 1; while (j >= 0 && rank[j] < r) { moves[j + 1] = moves[j]; rank[j + 1] = rank[j]; j--; } moves[j + 1] = m; rank[j + 1] = r; }
  }
  /** Does a move on the next board. False if it leaves the own king open. */
  private step(b: Mind, m: Move, ply: number): Mind | null { const n = boards[ply + 1].like(b); n.go(m); if (n.check(b.turn)) return null; if (HOUSE.checks && n.check()) n.checks[b.turn]++; return n; }
  private won(b: Mind): boolean { const w = b.turn ^ 1; return (HOUSE.hill && HILL.includes(b.kings[w])) || (HOUSE.checks > 0 && b.checks[w] >= HOUSE.checks); }
  /** Only what takes, until it is quiet. */
  private calm(b: Mind, low: number, high: number, ply: number): number {
    this.nodes++;
    if (this.won(b)) return ply - MATE;
    const now = b.worth();
    if (now >= high || ply >= FAR + 30) return now;
    if (now > low) low = now;
    const moves = b.tries(true);
    this.sort(b, moves, 0, ply);
    for (const m of moves) {
      if (now + WORTH[1][Math.abs(b.at[to(m)])] + (turns(m) ? 900 : 0) + 160 < low && b.phase > 4) continue;
      const n = this.step(b, m, ply);
      if (!n) continue;
      const v = -this.calm(n, -high, -low, ply + 1);
      if (v >= high) return v;
      if (v > low) low = v;
    }
    return low;
  }
  look(b: Mind, deep: number, low: number, high: number, ply: number, still = true): number {
    if (this.nodes > this.most) return 0;
    if (ply && this.won(b)) return ply - MATE;
    const key = b.low;
    if (ply) {
      if (b.quiet >= HOUSE.fifty * 2 || (!HOUSE.hill && !HOUSE.checks && b.phase < 3 && bare(b))) return 0;
      // Once before is enough: who can repeat it once can do it again.
      for (let i = this.way.length - 2, n = b.quiet; i >= 0 && n > 0; i -= 2, n -= 2) if (this.way[i] === key) return 0;
    }
    const check = b.check();
    if (check) deep++;
    if (deep <= 0 || ply >= FAR) return this.calm(b, low, high, ply);
    this.nodes++;
    const i = key & ((1 << BITS) - 1), high2 = b.high, met = table.kind[i] && table.low[i] === key && table.high[i] === high2, narrow = high - low === 1;
    let best = 0, top = -MATE * 2;
    if (met) {
      best = table.move[i];
      let v = table.score[i];
      if (v > MATE - 500) v -= ply; else if (v < 500 - MATE) v += ply;
      if (ply && narrow && table.deep[i] >= deep && (table.kind[i] === 3 || (table.kind[i] === 1 ? v >= high : v <= low))) return v;
    }
    // To let the other side move twice and still be better means that this is good enough. Not where only pawns are left.
    if (still && narrow && !check && deep > 2 && b.phase > 2 && ply && !HOUSE.hill && Math.abs(high) < MATE - 500 && b.worth() >= high) {
      const n = boards[ply + 1].like(b);
      n.turn = (n.turn ^ 1) as Side; n.over = -1; n.quiet = 0;
      this.way.push(key);
      const v = -this.look(n, deep - 3 - (deep >> 3), -high, 1 - high, ply + 1, false);
      this.way.pop();
      if (v >= high && this.nodes <= this.most) return high;
    }
    const moves = b.tries(), start = low;
    this.sort(b, moves, best, ply);
    this.way.push(key);
    let n = 0;
    for (const m of moves) {
      const c = this.step(b, m, ply);
      if (!c) continue;
      n++;
      const plain = !b.at[to(m)] && !turns(m);
      let v: number;
      if (n === 1) v = -this.look(c, deep - 1, -high, -low, ply + 1);
      else {
        const less = plain && !check && deep > 2 && n > 3 && !c.check() ? 1 + +(n > 10) + +(deep > 6) : 0;
        v = -this.look(c, deep - 1 - less, -low - 1, -low, ply + 1);
        if (less && v > low) v = -this.look(c, deep - 1, -low - 1, -low, ply + 1);
        if (v > low && v < high) v = -this.look(c, deep - 1, -high, -low, ply + 1);
      }
      if (this.nodes > this.most) { this.way.pop(); return 0; }
      if (v > top) { top = v; best = m; }
      if (v > low) low = v;
      if (low >= high) {
        if (plain) { if (this.good[ply * 2] !== m) { this.good[ply * 2 + 1] = this.good[ply * 2]; this.good[ply * 2] = m; } const h = (b.turn * 7 + Math.abs(b.at[from(m)])) * 64 + to(m); this.past[h] = Math.min(7e6, this.past[h] + deep * deep); }
        break;
      }
    }
    this.way.pop();
    if (!n) return check ? ply - MATE : 0;
    table.low[i] = key; table.high[i] = high2; table.move[i] = best; table.deep[i] = deep;
    table.score[i] = top > MATE - 500 ? top + ply : top < 500 - MATE ? top - ply : top;
    table.kind[i] = top >= high ? 1 : top <= start ? 2 : 3;
    return top;
  }
  /** Every move with what it is worth, the best first. Looks one move further each time until it has seen enough. */
  root(g: Game, deep: number, wide: number): { m: Move; v: number }[] {
    const b = boards[0].take(g.board);
    let list = g.moves().map((m) => ({ m, v: 0 }));
    for (let d = 1; d <= deep; d++) {
      const next: { m: Move; v: number }[] = [];
      let top = -MATE * 2;
      this.way.push(b.low);
      for (const { m } of list) {
        const c = this.step(b, m, 0)!, floor = Math.max(-MATE * 2, top - wide);
        // Worse than the best by more than `wide` is all one needs to know of most of them.
        let v = next.length ? -this.look(c, d - 1, -floor - 1, -floor, 1) : -this.look(c, d - 1, -MATE * 2, MATE * 2, 1);
        if (next.length && v > floor) v = -this.look(c, d - 1, -MATE * 2, -floor, 1);
        if (this.nodes > this.most) break;
        next.push({ m, v });
        if (v > top) top = v;
      }
      this.way.pop();
      // What was not finished counts only if it found something better than the best of before, which was looked at first.
      if (this.nodes > this.most) { if (next.length) { const done = new Set(next.map((x) => x.m)), first = next.reduce((a, x) => (x.v > a.v ? x : a)); list = [first, ...list.filter((x) => x.m !== first.m).map((x) => (done.has(x.m) ? next.find((y) => y.m === x.m)! : { m: x.m, v: Math.min(x.v, first.v - wide - 1) }))]; } break; }
      list = next.sort((x, y) => y.v - x.v);
      if (Math.abs(top) > MATE - 500 && d > MATE - Math.abs(top)) break;
    }
    return list;
  }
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
export function lead(g: Game): number { const m = new Mind().take(g.board), v = m.worth() / 100; return g.turn ? -v : v; }
