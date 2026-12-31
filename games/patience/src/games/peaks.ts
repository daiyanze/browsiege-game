// Three peaks: take what is one higher or one lower than the card in hand, round the corner from king to ace too.
// Piles: 28 places of one card, stock 28, hand 29.
import { HOUSE, cards, down, last, range, rank, shuffled, up, type Card, type Kind, type Move, type Rules, type State } from '../kit';

const STOCK = 28, HAND = 29;
const KINDS: Kind[] = [...Array(28).fill('peak'), 'stock', 'waste'];
/** Rows of 3, 6, 9 and 10. */
const PLACE = [
  ...range(3).map((k) => ({ x: 1.5 + k * 3, y: 0 })),
  ...range(3).flatMap((k) => range(2).map((i) => ({ x: 1 + k * 3 + i, y: 0.52 }))),
  ...range(9).map((i) => ({ x: 0.5 + i, y: 1.04 })),
  ...range(10).map((i) => ({ x: i, y: 1.56 })),
];
/** The two that lie on each. */
const OVER = PLACE.map((a) => range(28).filter((j) => Math.abs(PLACE[j].y - a.y - 0.52) < 0.01 && Math.abs(PLACE[j].x - a.x) < 0.6));
const near = (a: Card, b: Card) => { const d = Math.abs(rank(a) - rank(b)); return d === 1 || (HOUSE.peaksRound && d === 12); };

export const peaks: Rules = {
  id: 'peaks', modes: 1, cap: 60_000,
  deal(no) {
    const d = shuffled(no, cards(52));
    return { p: [...range(28).map((i) => [i < 18 ? down(d[i]) : d[i]]), d.slice(29).map(down), [d[28]]], n: 0 };
  },
  kinds: () => KINDS,
  table: () => ({ wide: 10, tall: 3.75, spots: [...PLACE, { x: 3.7, y: 2.75 }, { x: 5.3, y: 2.75 }] }),
  taken: (s, p) => +(p < 28 && s.p[p].length > 0 && s.p[p][0] >= 0),
  legal(s, [from, i, to], mode) {
    if (from === STOCK) return to === STOCK && s.p[STOCK].length > 0;
    return to === HAND && !!this.taken(s, from, i, mode) && near(s.p[from][0], last(s.p[HAND]));
  },
  run(s, [from]) {
    if (from === STOCK) { s.p[HAND] = s.p[HAND].concat(up(last(s.p[STOCK]))); s.p[STOCK] = s.p[STOCK].slice(0, -1); return; }
    s.p[HAND] = s.p[HAND].concat(s.p[from]);
    s.p[from] = [];
    for (let k = 0; k < 18; k++) if (s.p[k].length && s.p[k][0] < 0 && OVER[k].every((j) => !s.p[j].length)) s.p[k] = [up(s.p[k][0])];
  },
  best(s, p, i, mode) { const m: Move = [p, i, HAND]; return this.legal(s, m, mode) ? m : null; },
  won: (s) => s.p.every((c, i) => i > 27 || !c.length),
  tries(s, mode) {
    const out: Move[][] = range(28).map((p): Move => [p, 0, HAND]).filter((m) => this.legal(s, m, mode)).map((m) => [m]);
    if (s.p[STOCK].length) out.push([[STOCK, 0, STOCK]]);
    return out;
  },
  guess(s) { let g = 0; for (let i = 0; i < 28; i++) if (s.p[i].length) g += s.p[i][0] < 0 ? 6 : 3; return g - s.p[STOCK].length * 2; },
  key: (s) => `${s.p.slice(0, 28).map((c) => +!!c.length).join('')}${s.p[STOCK].length}.${rank(last(s.p[HAND]))}`,
};
