// The computer. It looks for a row it can fill, then for a chain of fours that cannot be stopped, then some moves ahead.
// It goes by a number of positions and not by the clock: the same game and the same seed give the same move on every device.
import { Rng } from '../../../shared/engine';
import { LEVELS, type Mind } from './data';
import { FIVE, FOUR, Lines, OPEN_FOUR } from './lines';
import { Rows, type Ground } from './rules';

const WIN = 1e6;
/** Below these worths no place can make a full row, or an open four. See `WORTH` in lines.ts. */
const [HAS_FIVE, HAS_OPEN, HAS_FOUR] = [1500, 340, 1];

class Search {
  readonly lines: Lines;
  nodes = 0;
  private judge: Rows;
  private order: Int32Array;
  constructor(private s: Ground, private mind: Mind) {
    this.lines = new Lines(s);
    this.judge = new Rows('renju');
    this.judge.board = this.lines.board;
    this.order = new Int32Array(s.size * s.size);
  }
  /** Whether the strict rules let `who` go there. */
  may(who: number, p: number): boolean { return who === 1 || this.s.rule !== 'renju' || !this.lines.risky(p) || !this.judge.foul(p); }
  /** The places where `who` fills a row. */
  fives(who: number): number[] { const w = this.lines.worth[who], out: number[] = []; for (let p = 0; p < w.length; p++) if (w[p] > HAS_FIVE && this.lines.best(who, p) === FIVE) out.push(p); return out; }

  /** A win by nothing but fours, which the other one has to answer every time: its first move, or -1. */
  chain(who: number, deep: number, most: { n: number }): number {
    const { lines } = this, mine = this.fives(who);
    if (mine.length) return mine[0];
    if (deep <= 0 || most.n-- <= 0) return -1;
    const theirs = this.fives(1 - who);
    if (theirs.length > 1) return -1;
    const w = lines.worth[who], all: number[] = [];
    for (let p = 0; p < w.length; p++) if (w[p] > HAS_FOUR && (!theirs.length || p === theirs[0])) { const b = lines.best(who, p); if ((b === FOUR || b === OPEN_FOUR) && this.may(who, p)) all.push(p); }
    all.sort((a, b) => w[b] - w[a] || a - b);
    for (const p of all) {
      lines.put(p);
      const ends = this.fives(who), answer = ends[0];
      let won = false;
      if (ends.length && !this.fives(1 - who).length) {
        if (ends.length > 1 || !this.may(1 - who, answer)) won = true;
        else { lines.put(answer); won = this.chain(who, deep - 1, most) >= 0; lines.back(answer); }
      }
      lines.back(p);
      if (won) return p;
    }
    return -1;
  }

  /** What to think about, the likeliest first, or what comes of it when that is plain to see. */
  places(ply: number, width: number): number[] | number {
    const { lines, order } = this, me = lines.turn, you = 1 - me, a = lines.worth[me], b = lines.worth[you], all: number[] = [];
    let must = -1, two = false, open = false, danger = false;
    // Looks over the board once. The worths tell where it may pay to look closely.
    for (let p = 0; p < a.length; p++) {
      const x = a[p], y = b[p];
      if (x + y <= 0) continue;
      if (x > HAS_OPEN) { const m = lines.best(me, p); if (m === FIVE) return WIN - ply; if (m === OPEN_FOUR && !open) open = this.may(me, p); }
      if (y > HAS_OPEN) { const m = lines.best(you, p); if (m === FIVE) { if (must >= 0) two = true; must = p; } else if (m === OPEN_FOUR && !danger) danger = this.may(you, p); }
      order[p] = x * 9 + y * 8;
      all.push(p);
    }
    if (must >= 0) return two || !this.may(me, must) ? -(WIN - ply - 1) : [must];
    if (open) return WIN - ply - 2;
    // An open three has to be stopped where it could go on, or answered with a four.
    if (danger) { let n = 0; for (const p of all) { const x = lines.best(me, p), y = lines.best(you, p); if (x === FOUR || y === FOUR || y === OPEN_FOUR) all[n++] = p; } all.length = n; }
    all.sort((p, q) => order[q] - order[p] || p - q);
    const out: number[] = [];
    for (const p of all) { if (out.length >= width) break; if (this.may(me, p)) out.push(p); }
    return out;
  }
  worth(): number { const { sum, turn } = this.lines; return sum[turn] * 1.2 - sum[1 - turn]; }
  /** How good it is for whoever has to move. */
  look(depth: number, low: number, high: number, ply: number): number {
    if (++this.nodes > this.mind.nodes) return this.worth();
    const all = this.places(ply, this.mind.width);
    if (typeof all === 'number') return all;
    if (!all.length) return 0;
    // A forced answer costs nothing, so that a threat cannot push the end out of sight.
    const forced = all.length === 1;
    if ((depth <= 0 && !forced) || ply > 30) return this.worth();
    let best = -Infinity;
    for (const p of all) {
      this.lines.put(p);
      const v = best === -Infinity ? -this.look(depth - +!forced, -high, -low, ply + 1) : this.narrow(depth - 1, low, high, ply + 1);
      this.lines.back(p);
      if (v > best) best = v;
      if (v > low) low = v;
      if (low >= high || this.nodes > this.mind.nodes) break;
    }
    return best;
  }
  /** Only asks whether it is better than what there is, and looks closely if so. */
  narrow(depth: number, low: number, high: number, ply: number): number { const v = -this.look(depth, -low - 1, -low, ply); return v > low && v < high ? -this.look(depth, -high, -low, ply) : v; }
}

/** The next move of whoever's turn it is. `share` is how much of its usual work it may do. */
export function decide(s: Ground, level: number, seed: number, share = 1): number {
  const usual = LEVELS[level], mind = { ...usual, nodes: usual.nodes * share }, there = [...s.board.keys()].filter((p) => s.board[p] >= 0), rng = new Rng((seed ^ (there.length * 7919 + 13)) | 0), n = s.size, mid = Math.floor(n / 2);
  if (!there.length) return mid * n + mid;
  const find = new Search(s, mind), { lines } = find, me = lines.turn, you = 1 - me, free = (p: number) => lines.board[p] === -1 && find.may(me, p);
  if (there.length === 1) {
    // Next to the first one, towards the middle where there is more room.
    const [x, y] = [there[0] % n, Math.floor(there[0] / n)], near: number[] = [];
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) if ((dx || dy) && Math.abs(x + dx - mid) <= Math.max(1, Math.abs(x - mid)) && Math.abs(y + dy - mid) <= Math.max(1, Math.abs(y - mid)) && x + dx >= 0 && y + dy >= 0 && x + dx < n && y + dy < n) near.push((y + dy) * n + x + dx);
    if (near.length) return near[rng.int(near.length)];
  }
  const mine = find.fives(me);
  if (mine.length) return mine[0];
  const must = find.fives(you).filter(free);
  if (must.length && rng.next() >= mind.slip * 0.3) return must[0];
  if (mind.fours) {
    const p = find.chain(me, mind.fours, { n: mind.nodes / 4 });
    if (p >= 0) return p;
  }
  const seen = find.places(0, mind.width + 4);
  let all = Array.isArray(seen) ? seen : seen > 0 ? [...lines.board.keys()].filter((p) => lines.best(me, p) === OPEN_FOUR && free(p)) : [];
  if (seen === WIN - 2 && all.length) return all[0];
  if (!all.length || rng.next() < mind.slip) {
    // Nothing can be done, or it does not look at what the other one is up to.
    const w = lines.worth[me], o = lines.worth[you];
    all = [...lines.board.keys()].filter(free).sort((p, q) => w[q] * 2 + o[q] * 0.5 - w[p] * 2 - o[p] * 0.5 || p - q).slice(0, mind.width);
  }
  if (all.length < 2) return all[0] ?? [...lines.board.keys()].find(free) ?? -1;
  // Whoever lets the other one begin a chain of fours has lost, so these places come last.
  const lost = new Set<number>();
  if (mind.fours > 5) for (const p of all) {
    lines.put(p);
    if (find.chain(you, mind.fours, { n: mind.nodes / 40 }) >= 0) lost.add(p);
    lines.back(p);
  }
  const safe = all.filter((p) => !lost.has(p));
  if (safe.length) all = safe;
  const off = new Map(all.map((p) => [p, (rng.next() - 0.5) * mind.off * 160]));
  let choice = all[0];
  for (let depth = 1; depth <= mind.depth; depth++) {
    let low = -Infinity, best = all[0];
    const worth = new Map<number, number>();
    for (const p of all) {
      lines.put(p);
      const nudge = off.get(p)!, floor = low - nudge;
      const v = (low === -Infinity ? -find.look(depth - 1, -Infinity, Infinity, 1) : find.narrow(depth - 1, floor, Infinity, 1)) + nudge;
      lines.back(p);
      // What was cut short says nothing. The best of the last round was looked at first, so the round still counts as far as it went.
      if (find.nodes > mind.nodes && depth > 1) break;
      worth.set(p, v);
      if (v > low) { low = v; best = p; }
    }
    if (worth.size) choice = best;
    if (find.nodes > mind.nodes || Math.abs(low) > WIN / 2) break;
    all.sort((p, q) => (worth.get(q) ?? -Infinity) - (worth.get(p) ?? -Infinity) || p - q);
  }
  return choice;
}
/** How far a side is ahead, about in open threes. */
export function ahead(s: Ground, side: number): number { const { sum } = new Lines(s); return Math.round((sum[side] - sum[1 - side]) / 60); }
