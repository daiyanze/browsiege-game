// The rules. A step is a sixtieth of a second, chance comes from the seed alone, and `s` is plain data. No page in here.
import { Rng } from '../../../shared/engine';
import { HZ, ICONS, LEVELS, MASKS, MORE, POINTS, ROUNDS, ROW, STARS, TIME, TOOLS, keeps, type Hard, type Keep, type Move } from './data';

export interface Tile { id: number; /** Which picture. */ k: number; /** Still loading: cannot be taken, and nobody sees what it is. */ cover: boolean; /** Stays where it is. */ pin: boolean }
export type Spot = [x: number, y: number];
export interface State {
  seed: number; rng: number; level: number; hard: Hard; w: number; h: number;
  /** Row by row, null where nothing is. */
  at: (Tile | null)[];
  /** Places where nothing ever is and no line goes through. */
  walls: number[];
  /** At the beginning, and now. */
  all: number; left: number;
  /** In steps: since the beginning, for all of it, and what remains. */
  tick: number; time: number; rest: number;
  score: number; row: number; best: number; /** The step of the last pair. */ last: number;
  hints: number; shuffles: number; /** How often a level that changes its mind has done so. */ turn: number;
  phase: 'play' | 'won' | 'lost';
}
export interface Input { /** Two ids. */ pair?: [number, number]; hint?: boolean; shuffle?: boolean }
export type Ev =
  | { e: 'pair'; a: Tile; b: Tile; way: Spot[]; row: number }
  | { e: 'wrong'; a: number; b: number }
  | { e: 'opened'; ids: number[] }
  | { e: 'moved'; move: Move }
  | { e: 'hint'; a: number; b: number }
  | { e: 'shuffled'; free: boolean }
  | { e: 'late' } | { e: 'won' } | { e: 'lost' };

export class Sim {
  s: State;
  events: Ev[] = [];
  constructor(seed: number, level: number, hard: Hard = 'normal') {
    const n = Math.max(0, Math.min(LEVELS.length - 1, level - 1)), l = LEVELS[n], rng = new Rng(seed), spots: number[] = [];
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (MASKS[l.mask](x, y, l.w, l.h)) spots.push(y * l.w + x);
    const walls: number[] = [];
    // Never at the rim, so that there is always a way around, and each with another one across the middle.
    if (l.walls) for (const p of rng.shuffle([...spots])) {
      const x = p % l.w, y = (p - x) / l.w, q = l.w * l.h - 1 - p;
      if (walls.length >= l.walls) break;
      if (x && y && x < l.w - 1 && y < l.h - 1 && p !== q && !walls.includes(p) && spots.includes(q)) walls.push(p, q);
    }
    for (const p of walls) spots.splice(spots.indexOf(p), 1);
    if (spots.length % 2) spots.pop();
    const pairs = spots.length / 2, kinds = Math.max(2, Math.min(ICONS, pairs, l.kinds + MORE[hard]));
    const pics = rng.shuffle(Array.from({ length: ICONS }, (_, i) => i)).slice(0, kinds), ks = rng.shuffle(Array.from({ length: pairs * 2 }, (_, i) => pics[(i >> 1) % kinds]));
    const at: (Tile | null)[] = Array(l.w * l.h).fill(null);
    spots.forEach((p, i) => { at[p] = { id: i + 1, k: ks[i], cover: false, pin: false }; });
    const some = rng.shuffle([...spots]), covers = Math.round(l.cover * spots.length);
    for (const p of some.slice(0, covers)) at[p]!.cover = true;
    for (const p of some.slice(covers, covers + l.pins)) at[p]!.pin = true;
    const time = Math.round(pairs * TIME[hard] * HZ);
    this.s = { seed, rng: rng.state, level: n + 1, hard, w: l.w, h: l.h, at, walls, all: spots.length, left: spots.length, tick: 0, time, rest: time, score: 0, row: 0, best: 0, last: -1e6, hints: TOOLS.hints, shuffles: TOOLS.shuffles, turn: 0, phase: 'play' };
    if (!this.pair()) this.mix();
  }
  static from(s: State): Sim { const sim = Object.create(Sim.prototype) as Sim; sim.s = s; sim.events = []; return sim; }

  get move(): Exclude<Move, Keep> { const { move } = LEVELS[this.s.level - 1]; return keeps(move) ? ROUNDS[move][this.s.turn % ROUNDS[move].length] : move; }
  get stars(): number { const { rest, time, phase } = this.s; return phase !== 'won' ? 0 : rest >= time * STARS[0] ? 3 : rest >= time * STARS[1] ? 2 : 1; }
  find(id: number): number { return this.s.at.findIndex((t) => t?.id === id); }
  private free(x: number, y: number): boolean { const { w, h, at, walls } = this.s; return x < 0 || y < 0 || x >= w || y >= h || (!at[y * w + x] && !walls.includes(y * w + x)); }
  /** The shortest line between two places with no more than two corners, also around the outside, or null. */
  way(p: number, q: number): Spot[] | null {
    const { w, h } = this.s, ax = p % w, ay = (p - ax) / w, bx = q % w, by = (q - bx) / w;
    if (p === q) return null;
    /** Everything between two places in a row, without the ends. */
    const flat = (y: number, x1: number, x2: number) => { for (let x = Math.min(x1, x2) + 1; x < Math.max(x1, x2); x++) if (!this.free(x, y)) return false; return true; };
    const tall = (x: number, y1: number, y2: number) => { for (let y = Math.min(y1, y2) + 1; y < Math.max(y1, y2); y++) if (!this.free(x, y)) return false; return true; };
    let best: Spot[] | null = null, low = Infinity;
    const take = (way: Spot[]) => {
      const out = way.filter((s, i) => !i || s[0] !== way[i - 1][0] || s[1] !== way[i - 1][1]);
      let len = out.length * 0.01;
      for (let i = 1; i < out.length; i++) len += Math.abs(out[i][0] - out[i - 1][0]) + Math.abs(out[i][1] - out[i - 1][1]);
      if (len < low) { low = len; best = out; }
    };
    const open = (x: number, y: number) => (x === ax && y === ay) || (x === bx && y === by) || this.free(x, y);
    // Up or down first, then along the row `y`; and the other way round.
    for (let y = -1; y <= h; y++) if (open(ax, y) && open(bx, y) && !(y === ay && y !== by && ax === bx) && tall(ax, ay, y) && flat(y, ax, bx) && tall(bx, y, by)) take([[ax, ay], [ax, y], [bx, y], [bx, by]]);
    for (let x = -1; x <= w; x++) if (open(x, ay) && open(x, by) && !(x === ax && x !== bx && ay === by) && flat(ay, ax, x) && tall(x, ay, by) && flat(by, x, bx)) take([[ax, ay], [x, ay], [x, by], [bx, by]]);
    return best;
  }
  /** Whether these two can go, by their places. */
  goes(p: number, q: number): Spot[] | null { const a = this.s.at[p], b = this.s.at[q]; return a && b && a.k === b.k && !a.cover && !b.cover ? this.way(p, q) : null; }
  /** Every pair that can go now, or only the first. */
  pairs(most = Infinity): [Tile, Tile][] {
    const by = new Map<number, number[]>(), out: [Tile, Tile][] = [];
    this.s.at.forEach((t, p) => { if (t && !t.cover) by.set(t.k, [...(by.get(t.k) ?? []), p]); });
    for (const ps of by.values()) for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (this.way(ps[i], ps[j])) { out.push([this.s.at[ps[i]]!, this.s.at[ps[j]]!]); if (out.length >= most) return out; }
    return out;
  }
  pair(): [Tile, Tile] | null { return this.pairs(1)[0] ?? null; }

  /** Deals the pictures anew to the same places, so that at least one pair can go. */
  private mix(): void {
    const rng = new Rng(0), { at } = this.s;
    rng.state = this.s.rng;
    const there = at.flatMap((t, p) => (t ? [p] : [])), ks = rng.shuffle(there.map((p) => at[p]!.k));
    there.forEach((p, i) => { at[p]!.k = ks[i]; });
    if (!this.pair()) {
      const two = () => { const open = rng.shuffle(there.filter((p) => !at[p]!.cover)); for (const p of open) for (const q of open) if (q > p && this.way(p, q)) return [p, q]; return null; };
      let ends = two();
      // All that could be reached is still loading, or what is blocked lies between the last ones. Without both, of what is outermost on one side two can always be joined.
      if (!ends) { for (const p of there) at[p]!.cover = false; ends = two(); }
      if (!ends) { this.s.walls = []; ends = two(); }
      const [p, q] = ends!, twin = there.find((o) => o !== p && at[o]!.k === at[p]!.k)!;
      [at[q]!.k, at[twin]!.k] = [at[twin]!.k, at[q]!.k];
    }
    this.s.rng = rng.state;
  }
  /** Lets the rest go where this level sends it. */
  private settle(move: Move): boolean {
    const { w, h, at, walls } = this.s, lines: number[][] = [], hw = w >> 1, hh = h >> 1;
    const line = (n: number, of: (i: number) => number) => lines.push(Array.from({ length: n }, (_, i) => of(i)));
    // Each line begins where things come to rest.
    if (move === 'down') for (let x = 0; x < w; x++) line(h, (i) => (h - 1 - i) * w + x);
    if (move === 'up') for (let x = 0; x < w; x++) line(h, (i) => i * w + x);
    if (move === 'left') for (let y = 0; y < h; y++) line(w, (i) => y * w + i);
    if (move === 'right') for (let y = 0; y < h; y++) line(w, (i) => y * w + w - 1 - i);
    if (move === 'apartX') for (let y = 0; y < h; y++) { line(hw, (i) => y * w + i); line(w - hw, (i) => y * w + w - 1 - i); }
    if (move === 'inX') for (let y = 0; y < h; y++) { line(hw, (i) => y * w + hw - 1 - i); line(w - hw, (i) => y * w + hw + i); }
    if (move === 'apartY') for (let x = 0; x < w; x++) { line(hh, (i) => i * w + x); line(h - hh, (i) => (h - 1 - i) * w + x); }
    if (move === 'inY') for (let x = 0; x < w; x++) { line(hh, (i) => (hh - 1 - i) * w + x); line(h - hh, (i) => (hh + i) * w + x); }
    let any = false;
    for (const ps of lines) {
      let to = 0;
      ps.forEach((p, i) => {
        const t = at[p];
        if (walls.includes(p)) to = i + 1;
        if (!t) return;
        // What is behind a pin stays behind it.
        if (t.pin) { to = i + 1; return; }
        if (to !== i) { at[ps[to]] = t; at[p] = null; any = true; }
        to++;
      });
    }
    return any;
  }
  /** The picture comes up. */
  open(ps: number[]): void {
    const ids = ps.flatMap((p) => { const t = this.s.at[p]; if (!t?.cover) return []; t.cover = false; return [t.id]; });
    if (ids.length) this.events.push({ e: 'opened', ids });
  }
  /** Seconds more or less, never more than there were. */
  gain(secs: number): void { this.s.rest = Math.max(1, Math.min(this.s.time, this.s.rest + Math.round(secs * HZ))); }
  shuffle(free: boolean): void { this.mix(); this.events.push({ e: 'shuffled', free }); }
  hint(): void { const p = this.pair(); if (p) this.events.push({ e: 'hint', a: p[0].id, b: p[1].id }); }
  private take([a, b]: [number, number]): void {
    const { s } = this, p = this.find(a), q = this.find(b), way = p >= 0 && q >= 0 ? this.goes(p, q) : null;
    if (!way) { this.events.push({ e: 'wrong', a, b }); return; }
    s.row = s.tick - s.last <= ROW.secs * HZ ? s.row + 1 : 1;
    s.last = s.tick; s.best = Math.max(s.best, s.row); s.left -= 2;
    s.score += POINTS.pair + Math.min(POINTS.most, POINTS.row * (s.row - 1));
    if (s.row >= ROW.from) this.gain(ROW.gives);
    this.events.push({ e: 'pair', a: s.at[p]!, b: s.at[q]!, way, row: s.row });
    s.at[p] = s.at[q] = null;
    const near = [p, q].flatMap((o) => { const x = o % s.w; return [x > 0 ? o - 1 : -1, x < s.w - 1 ? o + 1 : -1, o - s.w, o + s.w]; }).filter((o) => o >= 0 && o < s.at.length);
    this.open(near);
    if (!s.left) { s.phase = 'won'; s.score += POINTS.left * Math.floor(s.rest / HZ); this.events.push({ e: 'won' }); return; }
    const { move } = this;
    if (this.settle(move)) this.events.push({ e: 'moved', move });
    s.turn++;
    if (!this.pair()) this.shuffle(true);
  }
  step(i: Input = {}): void {
    this.events = [];
    const { s } = this;
    if (s.phase !== 'play') return;
    s.tick++;
    if (i.pair) this.take(i.pair);
    else if (i.hint && s.hints > 0) { s.hints--; this.hint(); }
    else if (i.shuffle && s.shuffles > 0) { s.shuffles--; this.shuffle(false); }
    if (s.phase !== 'play') return;
    s.rest--;
    if (s.rest === 10 * HZ) this.events.push({ e: 'late' });
    if (s.rest <= 0) { s.rest = 0; s.phase = 'lost'; this.events.push({ e: 'lost' }); }
  }
}
