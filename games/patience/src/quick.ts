// The search of the spider, which is so long that it is done in WebAssembly: see mind.ts.
import { Core } from 'syndroo/wasm';
import { face, type Card, type Move, type State } from './kit';
import * as plain from './mind';
import { WASM } from './mind.wasm';

/** A search that a game brings along itself. There is one of each, so whoever begins it last has it. */
export interface Quick {
  begin(s: State): void;
  /** Goes on for so many positions. True: won, false: it cannot be won, null: gave up, undefined: not done yet. */
  look(n: number, cap: number): boolean | null | undefined;
  /** Positions looked at. */
  n(): number;
  path(): Move[][];
}
export const mind = new Core(WASM, plain);
/** Without the number of its deck. */
const small = (c: Card) => (c < 0 ? -1 - face(c) : face(c));
const SAID = { 1: true, 0: false, [-1]: null, [-2]: undefined } as const;

/** Piles as in games/spider.ts: columns 0 to 9, stock 10, what is done 11 to 18. */
export const quick: Quick = {
  begin(s) {
    const { f } = mind;
    for (let p = 0; p < 10; p++) { s.p[p].forEach((c, i) => f.lay(p, i, small(c))); f.long(p, s.p[p].length); }
    s.p[10].forEach((c, i) => f.deck(i, small(c)));
    f.begin(s.p[10].length, s.p.slice(11).filter((c) => c.length).length);
  },
  look: (n, cap) => SAID[mind.f.look(n, cap) as keyof typeof SAID],
  n: () => mind.f.count(),
  path() {
    const { f } = mind, all: Move[][] = [];
    for (let k = f.last(); f.before(k) >= 0; k = f.before(k)) { const m = f.move(k); all.unshift([m < 0 ? [10, 0, 10] : [m >> 11, (m >> 4) & 127, m & 15]]); }
    return all;
  },
};
