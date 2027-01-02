// Lets search.ts look ahead for the game, whether it is WebAssembly or not: the same as `Search` of bots.ts, for the usual rules.
import { Board, type Game, type Move } from '../src/rules';
import { PLACES, W } from '../src/weights';

export interface Flat {
  places(i: number, v: number): void; weigh(i: number, v: number): void; less(i: number, v: number): void; init(): void;
  clear(): void; put(s: number, p: number): void; state(turn: number, rights: number, over: number, quiet: number): void;
  fresh(most: number): void; push(): void; pop(): void; seen(): number; begin(v: number): void; first(m: Move): void;
  check(): number | boolean; value(): number; make(m: Move, check: number): number | boolean; undo(m: Move): void;
  look(deep: number, low: number, high: number, ply: number, check: number, still: number): number;
}
const MATE = 30000;
export function ready(f: Flat): Flat {
  PLACES.forEach((v, i) => f.places(i, v)); W.forEach((v, i) => f.weigh(i, v));
  for (let d = 1; d < 64; d++) for (let n = 1; n < 64; n++) f.less(d * 64 + n, Math.max(0, Math.floor(0.6 + (Math.log(d) * Math.log(n)) / 2.1)));
  f.init();
  return f;
}
export class FlatSearch {
  depth = 0;
  constructor(private f: Flat, private most: number, before: readonly string[]) { f.fresh(most); for (const t of before.slice(-200)) { this.take(Board.read(t)); f.push(); } }
  get nodes(): number { return this.f.seen(); }
  private take(b: Board): void { const { f } = this; f.clear(); for (let s = 0; s < 64; s++) if (b.at[s]) f.put(s, b.at[s]); f.state(b.turn, b.rights, b.over, b.quiet); }
  root(g: Game, deep: number, wide: number): { m: Move; v: number }[] {
    const { f, most } = this;
    this.take(g.board);
    let list = g.moves().map((m) => ({ m, v: 0 }));
    f.begin(f.check() ? -MATE : f.value());
    for (let d = 1; d <= deep; d++) {
      const next: { m: Move; v: number }[] = [];
      let top = -MATE * 2;
      f.push();
      for (const { m } of list) {
        f.first(m);
        f.make(m, 1);
        const c = +f.check(), floor = Math.max(-MATE * 2, top - wide);
        let v = next.length ? -f.look(d - 1, -floor - 1, -floor, 1, c, 1) : -f.look(d - 1, -MATE * 2, MATE * 2, 1, c, 1);
        if (next.length && v > floor) v = -f.look(d - 1, -MATE * 2, -floor, 1, c, 1);
        f.undo(m);
        if (f.seen() > most) break;
        next.push({ m, v });
        if (v > top) top = v;
      }
      f.pop();
      if (f.seen() > most) { if (next.length) { const done = new Map(next.map((x) => [x.m, x])), first = next.reduce((a, x) => (x.v > a.v ? x : a)); list = [first, ...list.filter((x) => x.m !== first.m).map((x) => done.get(x.m) ?? { m: x.m, v: Math.min(x.v, first.v - wide - 1) })]; } break; }
      this.depth = d;
      list = next.sort((x, y) => y.v - x.v);
      if (Math.abs(top) > MATE - 500 && d > MATE - Math.abs(top)) break;
    }
    return list;
  }
}
