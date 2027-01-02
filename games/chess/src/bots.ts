// The computer that plays chess. It counts positions, never seconds: the same position, skill and seed give the same move on every
// device, which playing together and `bun run auto` need.
import * as plain from './mind';
import { WASM } from './mind.wasm';
import { Board, Game, HOUSE, PLAIN, type Move } from './rules';
import { PLACES, W } from './weights';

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
  { deep: 40, nodes: 1800000, blur: 0, slip: 0, book: true },
];

// ---- looking ahead --------------------------------------------------------------------------------------
const MATE = 30000;
/** What mind.ts can do, as WebAssembly or as it stands. There a yes is 1. */
type Ahead = { [K in keyof typeof plain]: (...n: number[]) => number };
function ready(f: Ahead): Ahead {
  PLACES.forEach((v, i) => f.places(i, v)); W.forEach((v, i) => f.weigh(i, v));
  // How much less far one looks at a move the later it stands in the list.
  for (let d = 1; d < 64; d++) for (let n = 1; n < 64; n++) f.less(d * 64 + n, Math.max(0, Math.floor(0.6 + (Math.log(d) * Math.log(n)) / 2.1)));
  f.init();
  return f;
}
const made: { wasm?: Ahead | null; plain?: Ahead } = {};
/** Nearly every browser takes the quick one. Very old ones, iPhones in lockdown mode and pages with strict rules do not, and get the other. */
function quick(): Ahead | null {
  if (made.wasm === undefined) try { made.wasm = ready(new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0)))).exports as Ahead); } catch { made.wasm = null; }
  return made.wasm;
}
/** Which of the two is used, for the tests: `no` turns WebAssembly off. */
export const mind = { no: false, get wasm() { return !this.no && !!quick(); } };
/** The one in use, with the rules as they are now. */
export function ahead(): Ahead {
  const f = (!mind.no && quick()) || (made.plain ??= ready(plain as unknown as Ahead));
  f.house(HOUSE.fifty, +HOUSE.double, +HOUSE.hill, HOUSE.checks);
  for (const p of HOUSE.promote) f.promotes(p);
  return f;
}
/** Puts a position on its board. */
export function put(f: Ahead, b: Board): void {
  f.clear();
  for (let s = 0; s < 64; s++) if (b.at[s]) f.put(s, b.at[s]);
  f.gave(b.checks[0], b.checks[1]);
  f.state(b.turn, b.rights, b.over, b.quiet);
}

export class Search {
  readonly f = ahead();
  /** How many moves ahead it has seen everything. */
  depth = 0;
  constructor(private most: number, before: readonly string[]) { this.f.fresh(most); for (const t of before.slice(-200)) { put(this.f, Board.read(t)); this.f.push(); } }
  get nodes(): number { return this.f.seen(); }
  /** Every move with what it is worth, the best first. Looks one move further each time until it has seen enough. */
  root(g: Game, deep: number, wide: number): { m: Move; v: number }[] {
    const { f, most } = this;
    put(f, g.board);
    let list = g.moves().map((m) => ({ m, v: 0 }));
    f.begin(f.check() ? -MATE : f.value());
    for (let d = 1; d <= deep; d++) {
      const next: { m: Move; v: number }[] = [];
      let top = -MATE * 2;
      f.push();
      for (const { m } of list) {
        const c = f.go(m), floor = Math.max(-MATE * 2, top - wide);
        // Worse than the best by more than `wide` is all one needs to know of most of them.
        let v = next.length ? -f.look(d - 1, -floor - 1, -floor, 1, c, 1) : -f.look(d - 1, -MATE * 2, MATE * 2, 1, c, 1);
        if (next.length && v > floor) v = -f.look(d - 1, -MATE * 2, -floor, 1, c, 1);
        f.undo(m);
        if (this.nodes > most) break;
        next.push({ m, v });
        if (v > top) top = v;
      }
      f.pop();
      // What was not finished counts only if it found something better than the best of before, which was looked at first.
      if (this.nodes > most) { if (next.length) { const done = new Map(next.map((x) => [x.m, x])), first = next.reduce((a, x) => (x.v > a.v ? x : a)); list = [first, ...list.filter((x) => x.m !== first.m).map((x) => done.get(x.m) ?? { m: x.m, v: Math.min(x.v, first.v - wide - 1) })]; } break; }
      this.depth = d;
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
export function lead(g: Game): number { const f = ahead(); put(f, g.board); const v = f.value() / 100; return g.turn ? -v : v; }
