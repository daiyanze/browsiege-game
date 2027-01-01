// The rules. Everybody has a board of their own in the one state, so that friends, the computer and the levels all go the same way.
// The picture needs nothing but the state: it says what moves, from where, and for how long still.
import type { HeroId } from '../../../shared/content/cast';
import { AIMS, ALL, BOTS, COL, COLOURS, EMPTY, FILE, H, HZ, LEVELS, LOCK, N, need, POINTS, POP, PRESS, REST, ROW, TICKS, TIME, W, WALL, colour, kind, locked, movable, skillOf, special, type Mode } from './data';
import { choose } from './bot';

/** What one does. `n` goes up with every new one, so that it counts once however often it is sent. */
export interface Input { n: number; do: 'swap' | 'skill'; a: number; b: number }
export interface Person {
  id: number; hero: HeroId;
  cells: number[]; dust: number[];
  /** What goes on, for how many ticks still, and out of how many. */
  phase: 'idle' | 'swap' | 'back' | 'burst' | 'fall' | 'mix'; wait: number; total: number;
  /** How many rows each stone is falling. */
  from: number[];
  /** The two that change places. */
  a: number; b: number;
  /** What bursts just now. */
  gone: number[];
  chain: number; power: number;
  score: number; charge: number; cleared: number; specials: number; best: number; used: number; moves: number;
  /** The last thing that was taken, and one that waits for the board to be still. */
  n: number; next: Input | null;
  /** -1 for a person, else how well the computer plays. */
  bot: number; think: number;
  /** Rows that are on their way, and in how many ticks. Ticks that one cannot do anything. */
  owe: number; due: number; ice: number;
  /** This turn costs a step. */
  costs: boolean;
}
export interface State {
  mode: Mode; level: number; rng: number; tick: number;
  phase: 'count' | 'play' | 'over'; wait: number;
  /** Ticks that are left, or that have gone by where there is no end. */
  clock: number;
  steps: number; want: number[]; files: number; foe: { hp: number; in: number } | null;
  people: Person[];
  /** Who has won, -1 for nobody. */
  won: number;
}
export interface Setup { seed: number; mode: Mode; level?: number; people: { hero: HeroId; bot?: number }[] }
export type Ev =
  | { e: 'swap' | 'back' | 'land' | 'mix' | 'ready'; p: number }
  | { e: 'clear'; p: number; chain: number; at: [number, number][]; points: number }
  | { e: 'ray'; p: number; i: number; k: number }
  | { e: 'made'; p: number; i: number; k: number }
  | { e: 'open' | 'wiped' | 'file'; p: number; i: number }
  | { e: 'skill'; p: number; i: number }
  | { e: 'hit'; n: number } | { e: 'foe'; act: string; at: number[] } | { e: 'down' }
  | { e: 'press'; p: number; to: number; n: number } | { e: 'fell'; p: number; n: number }
  | { e: 'count'; n: number } | { e: 'over'; won: number };

const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x);
export const beside = (i: number): number[] => { const x = i % W, y = (i / W) | 0; return [at(x, y - 1), at(x + 1, y), at(x, y + 1), at(x - 1, y)].filter((j) => j >= 0); };
const square = (i: number, r: number): number[] => { const x = i % W, y = (i / W) | 0, out: number[] = []; for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++) if (at(a, b) >= 0) out.push(at(a, b)); return out; };
const row = (i: number): number[] => Array.from({ length: W }, (_, x) => ((i / W) | 0) * W + x);
const col = (i: number): number[] => Array.from({ length: H }, (_, y) => y * W + (i % W));

/** Stones that lie together, and what comes of them: `i` is where, 0 for nothing. */
export interface Group { all: number[]; made: number; i: number }
export function groups(c: readonly number[], a = -1, b = -1): Group[] {
  const runs: { all: number[]; down: boolean }[] = [];
  for (const down of [false, true]) for (let r = 0; r < (down ? W : H); r++) for (let k = 0, len = down ? H : W; k < len;) {
    const spot = (q: number) => (down ? q * W + r : r * W + q), v = colour(c[spot(k)]);
    let e = k + 1;
    while (e < len && v >= 0 && colour(c[spot(e)]) === v) e++;
    if (e - k > 2) runs.push({ all: Array.from({ length: e - k }, (_, q) => spot(k + q)), down });
    k = e;
  }
  const out: Group[] = [], used = new Set<number>();
  runs.forEach((run, i) => {
    if (used.has(i)) return;
    used.add(i);
    const part = [run];
    for (let p = 0; p < part.length; p++) runs.forEach((o, j) => { if (!used.has(j) && o.down !== part[p].down && o.all.some((q) => part[p].all.includes(q))) { used.add(j); part.push(o); } });
    const all = [...new Set(part.flatMap((p) => p.all))], long = part.reduce((m, p) => (p.all.length > m.all.length ? p : m));
    const made = long.all.length > 4 ? ALL : part.length > 1 ? POP : long.all.length > 3 ? (long.down ? COL : ROW) : 0;
    const cross = part.length > 1 ? part[0].all.find((q) => part[1].all.includes(q))! : long.all[1];
    out.push({ all, made, i: all.includes(a) ? a : all.includes(b) ? b : cross });
  });
  return out;
}
/** Whether two stones may change places: something has to come of it. */
export function fits(c: readonly number[], a: number, b: number): boolean {
  if (a === b || !movable(c[a]) || !movable(c[b]) || !beside(a).includes(b)) return false;
  const [x, y] = [c[a], c[b]];
  if (kind(x) === ALL || kind(y) === ALL) return kind(x) !== FILE && kind(y) !== FILE;
  if (special(x) && special(y)) return true;
  const t = [...c]; t[a] = y; t[b] = x;
  return near(t, a) || near(t, b);
}
/** Whether this stone lies in a line of three. */
function near(c: readonly number[], i: number): boolean {
  const v = colour(c[i]), x = i % W, y = (i / W) | 0;
  if (v < 0) return false;
  const run = (dx: number, dy: number): number => { let n = 0; for (let a = x + dx, b = y + dy; at(a, b) >= 0 && colour(c[at(a, b)]) === v; a += dx, b += dy) n++; return n; };
  return run(1, 0) + run(-1, 0) > 1 || run(0, 1) + run(0, -1) > 1;
}
export function swaps(c: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < N; i++) { if (i % W < W - 1 && fits(c, i, i + 1)) out.push([i, i + 1]); if (i + W < N && fits(c, i, i + W)) out.push([i, i + W]); }
  return out;
}

export class Sim {
  s: State;
  events: Ev[] = [];
  constructor({ seed, mode, level = 0, people }: Setup) {
    const l = mode === 'level' ? LEVELS[level] : null;
    this.s = {
      mode, level, rng: (seed ^ 0x5bd1e995) | 0, tick: 0, phase: mode === 'duel' || mode === 'rush' ? 'count' : 'play', wait: 3 * HZ,
      clock: mode === 'duel' ? TIME.duel * HZ : mode === 'rush' ? TIME.rush * HZ : 0,
      steps: l?.steps ?? 0, want: l?.want ? [...l.want] : Array(COLOURS).fill(0), files: 0, foe: l?.foe ? { hp: l.foe.hp, in: l.foe.every } : null, people: [], won: -1,
    };
    people.forEach(({ hero, bot = -1 }, id) => {
      const p: Person = { id, hero, cells: [], dust: Array(N).fill(0), phase: 'idle', wait: 0, total: 1, from: [], a: -1, b: -1, gone: [], chain: 0, power: 0, score: 0, charge: 0, cleared: 0, specials: 0, best: 0, used: 0, moves: 0, n: 0, next: null, bot, think: HZ, owe: 0, due: 0, ice: 0, costs: false };
      this.s.people.push(p);
      const map = (l?.map ?? []).join('');
      p.cells = Array.from({ length: N }, (_, i) => (map[i] === '#' ? WALL : map[i] === 'F' ? FILE : 0));
      for (let i = 0; i < N; i++) { p.dust[i] = map[i] === 'd' ? 1 : map[i] === 'D' ? 2 : 0; if (map[i] === 'F') this.s.files++; }
      this.lay(p, false);
      for (let i = 0; i < N; i++) if (map[i] === 'L') p.cells[i] |= LOCK;
      if (!swaps(p.cells).length) this.lay(p);
    });
  }
  static from(s: State): Sim { const sim = Object.create(Sim.prototype) as Sim; sim.s = s; sim.events = []; return sim; }
  /** 0 to below 1. */
  rnd(): number { let t = (this.s.rng = (this.s.rng + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  pick<T>(of: readonly T[]): T { return of[Math.floor(this.rnd() * of.length)]; }
  private some(of: number[], n: number): number[] { const all = [...of], out: number[] = []; while (all.length && out.length < n) out.push(...all.splice(Math.floor(this.rnd() * all.length), 1)); return out; }

  /** New colours for all that can move, with nothing together yet and something to do. What is special stays. */
  private lay(p: Person, keep = true): void {
    const free = p.cells.flatMap((c, i) => (movable(c) && kind(c) < COLOURS ? [i] : []));
    for (let tries = 0; ; tries++) {
      // With too much locked there may be no way at all.
      if (tries > 60) p.cells = p.cells.map((c) => (locked(c) ? c & ~LOCK : c));
      for (const i of free) {
        const x = i % W, y = (i / W) | 0, not = new Set<number>();
        for (const [q, r] of [[at(x - 1, y), at(x - 2, y)], [at(x, y - 1), at(x, y - 2)]]) if (q >= 0 && r >= 0 && colour(p.cells[q]) === colour(p.cells[r])) not.add(colour(p.cells[q]));
        p.cells[i] = this.pick([...Array(COLOURS).keys()].filter((k) => !not.has(k))) | (keep ? special(p.cells[i]) : 0);
      }
      if ((!groups(p.cells).length && swaps(p.cells).length) || tries > 400) return;
    }
  }
  /** What is still to be done in a level, apart from the steps. */
  get dust(): number { return this.s.people[0].dust.reduce((n, d) => n + (d > 0 ? 1 : 0), 0); }
  get clear(): boolean { const { want, files, foe, mode } = this.s; return mode === 'level' && want.every((n) => n <= 0) && !files && !(foe && foe.hp > 0) && !this.dust; }
  full(p: Person): boolean { return p.charge >= need(skillOf(p.hero), this.s.mode); }
  leave(id: number): void { const p = this.s.people[id]; if (p) { p.bot = 1; p.next = null; } }

  step(inputs: Record<number, Input | null | undefined> = {}): void {
    const { s } = this;
    this.events = [];
    if (s.phase === 'over') return;
    s.tick++;
    if (s.phase === 'count') {
      if (s.wait % HZ === 0) this.events.push({ e: 'count', n: s.wait / HZ });
      if (--s.wait > 0) return;
      s.phase = 'play';
      this.events.push({ e: 'count', n: 0 });
    }
    const timed = s.mode === 'duel' || s.mode === 'rush';
    if (!timed) s.clock++; else if (s.clock > 0) s.clock--;
    for (const p of s.people) {
      const i = inputs[p.id];
      if (i && i.n > p.n) { p.n = i.n; p.next = i; }
      if (p.due > 0 && p.owe) p.due--;
      if (p.ice > 0) { p.ice--; if (p.phase === 'idle') continue; }
      if (p.phase === 'idle') {
        if (timed && !s.clock) { p.next = null; continue; }
        if (p.owe && !p.due) { this.fall(p); continue; }
        if (p.bot >= 0 && !p.next && --p.think <= 0) { p.next = choose(this, p, BOTS[p.bot].best); p.think = Math.round(BOTS[p.bot].secs * HZ * (0.7 + this.rnd() * 0.6)); }
        if (p.next) { const n = p.next; p.next = null; this.begin(p, n); }
      } else if (--p.wait <= 0) this.then(p);
    }
    if (timed && !s.clock && s.people.every((p) => p.phase === 'idle')) {
      const top = Math.max(...s.people.map((p) => p.score)), best = s.people.filter((p) => p.score === top);
      this.end(s.mode === 'duel' ? (best.length > 1 ? -1 : best[0].id) : 0);
    }
  }
  private end(won: number): void { this.s.phase = 'over'; this.s.won = won; this.events.push({ e: 'over', won }); }
  private go(p: Person, phase: Person['phase'], ticks: number): void { p.phase = phase; p.wait = p.total = Math.max(1, Math.round(ticks)); }

  // ---- what one does ------------------------------------------------------------------
  private begin(p: Person, i: Input): void {
    const { a, b } = i, c = p.cells;
    if (i.do === 'skill') return this.skill(p, a, b);
    if (!(a >= 0 && a < N && b >= 0 && b < N) || !movable(c[a]) || !movable(c[b]) || !beside(a).includes(b)) return;
    const ok = fits(c, a, b);
    p.a = a; p.b = b; p.chain = 0; p.power = 0;
    if (ok) { [c[a], c[b]] = [c[b], c[a]]; p.costs = true; p.moves++; this.go(p, 'swap', TICKS.swap); } else this.go(p, 'back', TICKS.swap * 2);
    this.events.push({ e: ok ? 'swap' : 'back', p: p.id });
  }
  private skill(p: Person, a: number, b: number): void {
    const { s } = this, c = p.cells, k = skillOf(p.hero), good = (i: number) => i >= 0 && i < N && c[i] >= 0;
    if (!this.full(p) || (AIMS[k] > 0 && !good(a))) return;
    if (k === 'trade' && (!good(b) || a === b || !movable(c[a]) || !movable(c[b]))) return;
    if ((k === 'eat' || k === 'paint') && colour(c[a]) < 0) return;
    p.charge = 0; p.chain = 0; p.power = 0; p.costs = false; p.used++; p.a = p.b = -1;
    this.events.push({ e: 'skill', p: p.id, i: a });
    const stones = c.flatMap((v, i) => (colour(v) >= 0 ? [i] : []));
    if (k === 'trade') { p.a = a; p.b = b; [c[a], c[b]] = [c[b], c[a]]; return this.go(p, 'swap', TICKS.swap * 1.5); }
    if (k === 'smash') return this.burst(p, [a, ...beside(a)]);
    if (k === 'eat') return this.burst(p, [a, ...this.some(stones.filter((i) => i !== a && colour(c[i]) === colour(c[a])), 5)]);
    if (k === 'lift') return this.burst(p, col(a));
    if (k === 'hop') {
      c.forEach((v, i) => { if (locked(v)) { c[i] = v & ~LOCK; this.events.push({ e: 'open', p: p.id, i }); } });
      const dusty = stones.filter((i) => p.dust[i] > 0), from = this.some(dusty, 5);
      return this.burst(p, [...from, ...this.some(stones.filter((i) => !from.includes(i)), 5 - from.length)]);
    }
    if (k === 'paint') { for (const i of square(a, 1)) if (colour(c[i]) >= 0) c[i] = colour(c[a]) | special(c[i]); }
    if (k === 'lines') for (const i of this.some(stones.filter((i) => !special(c[i])), 3)) { c[i] |= this.rnd() < 0.5 ? ROW : COL; this.events.push({ e: 'made', p: p.id, i, k: special(c[i]) }); }
    if (k === 'rest') {
      if (s.mode === 'level') s.steps += REST.steps;
      else if (s.mode === 'duel') { const o = this.rival(p); if (o) o.ice = REST.freeze * HZ; } else if (s.mode === 'rush') s.clock += REST.secs * HZ;
      else return this.burst(p, this.some(stones, REST.stones));
    }
    this.settle(p);
  }
  /** Who gets what somebody sends: the best of the others. */
  private rival(p: Person): Person | null { return this.s.people.filter((o) => o !== p).sort((a, b) => b.score - a.score || a.id - b.id)[0] ?? null; }

  // ---- and what comes of it ------------------------------------------------------------
  private then(p: Person): void {
    const c = p.cells;
    if (p.phase === 'back') { p.a = p.b = -1; this.go(p, 'idle', 1); return; }
    if (p.phase === 'swap') {
      const { a, b } = p, x = c[a], y = c[b], joint = beside(a).includes(b);
      if (joint && (kind(x) === ALL || kind(y) === ALL) && kind(x) !== FILE && kind(y) !== FILE) {
        const [one, other] = kind(x) === ALL ? [a, b] : [b, a], v = c[other];
        if (kind(v) === ALL) { c[a] = c[b] = 0; return this.burst(p, c.map((_, i) => i)); }
        const same = c.flatMap((q, i) => (colour(q) === kind(v) ? [i] : []));
        if (special(v)) for (const i of same) c[i] = kind(v) | (special(v) === POP ? POP : this.rnd() < 0.5 ? ROW : COL);
        // It has done what it does, and is not to take a second colour.
        c[one] = kind(v);
        return this.burst(p, [one, ...same]);
      }
      if (joint && special(x) && special(y)) {
        const pops = +(special(x) === POP) + +(special(y) === POP), wide = pops === 1 ? square(a, 1) : [a];
        return this.burst(p, pops === 2 ? [a, b, ...square(a, 2)] : [a, b, ...wide.flatMap((i) => [...row(i), ...col(i)])]);
      }
      return this.settle(p, a, b);
    }
    if (p.phase === 'burst') { for (const i of p.gone) c[i] = EMPTY; p.gone = []; return this.drop(p); }
    if (p.phase === 'fall') {
      p.from = [];
      this.events.push({ e: 'land', p: p.id });
      // A download that has come to the lowest row is saved.
      const down = row(N - 1).filter((i) => kind(c[i]) === FILE);
      if (down.length) { for (const i of down) { c[i] = EMPTY; this.s.files = Math.max(0, this.s.files - 1); p.score += POINTS.file; this.events.push({ e: 'file', p: p.id, i }); } return this.drop(p); }
      return this.settle(p);
    }
    if (p.phase === 'mix') this.rest(p);
  }
  /** Looks for what lies together. If nothing does, the turn is over. */
  private settle(p: Person, a = -1, b = -1): void {
    const found = groups(p.cells, a, b);
    if (found.length) this.burst(p, found.flatMap((g) => g.all), found.filter((g) => g.made)); else this.turn(p);
  }
  private burst(p: Person, start: number[], made: Group[] = []): void {
    const { s } = this, c = p.cells, hit = new Set<number>(), open = new Set<number>(), todo = [...start];
    p.a = p.b = -1;
    p.chain++;
    while (todo.length) {
      const i = todo.pop()!, v = c[i];
      if (hit.has(i) || v < 0 || kind(v) === FILE) continue;
      // What is locked only comes open.
      if (locked(v)) { open.add(i); continue; }
      hit.add(i);
      const k = special(v) || (kind(v) === ALL ? ALL : 0);
      if (!k) continue;
      p.power++;
      this.events.push({ e: 'ray', p: p.id, i, k });
      if (k === ROW) todo.push(...row(i));
      if (k === COL) todo.push(...col(i));
      if (k === POP) todo.push(...square(i, 1));
      if (k === ALL) { const there = [...new Set(c.map(colour))].filter((q) => q >= 0), q = there.length ? this.pick(there.sort()) : -1; c.forEach((w, j) => { if (colour(w) === q) todo.push(j); }); }
    }
    for (const i of hit) for (const j of beside(i)) if (locked(c[j])) open.add(j);
    for (const i of open) { c[i] &= ~LOCK; this.events.push({ e: 'open', p: p.id, i }); }
    const seen: [number, number][] = [];
    for (const i of hit) {
      const k = kind(c[i]);
      seen.push([i, k]);
      if (p.dust[i] > 0) { p.dust[i]--; this.events.push({ e: 'wiped', p: p.id, i }); }
      if (k < COLOURS && s.want[k] > 0) s.want[k]--;
    }
    const n = hit.size, points = n * POINTS.stone * p.chain, was = this.full(p);
    p.score += points; p.cleared += n; p.best = Math.max(p.best, p.chain);
    p.charge = Math.min(need(skillOf(p.hero), this.s.mode), p.charge + n);
    if (!was && this.full(p)) this.events.push({ e: 'ready', p: p.id });
    this.events.push({ e: 'clear', p: p.id, chain: p.chain, at: seen, points });
    if (s.foe && s.foe.hp > 0 && n) { s.foe.hp = Math.max(0, s.foe.hp - n); this.events.push({ e: 'hit', n }); if (!s.foe.hp) this.events.push({ e: 'down' }); }
    for (const g of made) { c[g.i] = g.made === ALL ? ALL : kind(c[g.i]) | g.made; hit.delete(g.i); p.specials++; this.events.push({ e: 'made', p: p.id, i: g.i, k: g.made }); }
    p.gone = [...hit];
    this.go(p, 'burst', TICKS.burst);
  }
  /** Everything falls into the gaps, and new stones come in from above, or from below a wall. */
  private drop(p: Person): void {
    const c = p.cells;
    p.from = Array(N).fill(0);
    let far = 0;
    for (let x = 0; x < W; x++) for (let y = H - 1; y >= 0;) {
      if (c[at(x, y)] === WALL) { y--; continue; }
      let top = y;
      while (top > 0 && c[at(x, top - 1)] !== WALL) top--;
      let to = y;
      for (let q = y; q >= top; q--) { const v = c[at(x, q)]; if (v === EMPTY) continue; if (to !== q) { c[at(x, to)] = v; c[at(x, q)] = EMPTY; p.from[at(x, to)] = to - q; far = Math.max(far, to - q); } to--; }
      const gap = to - top + 1;
      for (let q = to; q >= top; q--) { c[at(x, q)] = Math.floor(this.rnd() * COLOURS); p.from[at(x, q)] = gap; }
      far = Math.max(far, gap);
      y = top - 1;
    }
    this.go(p, 'fall', far ? 6 + far * TICKS.fall : 1);
  }
  private turn(p: Person): void {
    const { s } = this, l = LEVELS[s.level];
    p.a = p.b = -1;
    if (s.mode === 'duel' && p.chain) {
      let rows = Math.min(PRESS.most, Math.floor((p.power + Math.max(0, p.chain - 1)) / PRESS.power));
      // First against what is on its way to oneself.
      const stop = Math.min(rows, p.owe); p.owe -= stop; rows -= stop;
      const o = rows ? this.rival(p) : null;
      if (o) { if (!o.owe) o.due = Math.round(PRESS.secs * HZ); o.owe = Math.min(PRESS.most, o.owe + rows); this.events.push({ e: 'press', p: p.id, to: o.id, n: rows }); }
    }
    if (s.mode === 'level') {
      if (p.costs) s.steps--;
      if (this.clear) { p.score += s.steps * POINTS.step; p.phase = 'idle'; return this.end(p.id); }
      if (p.costs && s.foe && s.foe.hp > 0 && l.foe && --s.foe.in <= 0) {
        s.foe.in = l.foe.every;
        const may = p.cells.flatMap((c, i) => (l.foe!.act === 'lock' ? (colour(c) >= 0 && !special(c) ? [i] : []) : c >= 0 && p.dust[i] < 1 ? [i] : [])), at = this.some(may, l.foe.n);
        for (const i of at) if (l.foe.act === 'lock') p.cells[i] |= LOCK; else p.dust[i] = 1;
        this.events.push({ e: 'foe', act: l.foe.act, at });
      }
      if (s.steps <= 0) { p.phase = 'idle'; return this.end(-1); }
    }
    this.rest(p);
  }
  private rest(p: Person): void {
    p.costs = false;
    if (swaps(p.cells).length) return this.go(p, 'idle', 1);
    this.lay(p);
    this.events.push({ e: 'mix', p: p.id });
    this.go(p, 'mix', TICKS.mix);
  }
  /** What others have sent: the lowest rows turn grey. Under grey rows come the next ones. */
  private fall(p: Person): void {
    const n = p.owe;
    p.owe = 0;
    let rows = n;
    for (let y = H - 1; y >= 2 && rows; y--) { const r = row(y * W).filter((i) => colour(p.cells[i]) >= 0); if (r.length < W / 2) continue; for (const i of r) p.cells[i] = (p.cells[i] & 7) | LOCK; rows--; }
    this.events.push({ e: 'fell', p: p.id, n });
    this.rest(p);
  }
  /** For a mod: bursts some stones at any time the board is still. */
  blast(p: Person, n: number): void { if (p.phase !== 'idle' || n <= 0) return; p.chain = 0; p.power = 0; p.costs = false; this.burst(p, this.some(p.cells.flatMap((v, i) => (colour(v) >= 0 ? [i] : [])), n)); }
}
