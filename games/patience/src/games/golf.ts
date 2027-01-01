// Seven columns, all to be seen: take what is one higher or one lower than the card in hand. Nothing joins king and ace.
// Piles: columns 0 to 6, stock 7, hand 8.
import { HOUSE, cards, down, last, range, rank, shuffled, up, type Card, type Kind, type Move, type Rules, type State } from '../kit';

const STOCK = 7, HAND = 8;
const KINDS: Kind[] = [...Array(7).fill('col'), 'stock', 'waste'];
const near = (a: Card, b: Card) => { const d = Math.abs(rank(a) - rank(b)); return d === 1 || (HOUSE.golfRound && d === 12); };

export const golf: Rules = {
  id: 'golf', modes: 1, cap: 60_000,
  deal(no) {
    const d = shuffled(no, cards(52)), p: Card[][] = Array.from({ length: 9 }, () => []);
    d.slice(0, 35).forEach((c, i) => p[i % 7].push(c));
    p[HAND] = [d[35]];
    p[STOCK] = d.slice(36).map(down);
    return { p, n: 0 };
  },
  kinds: () => KINDS,
  table: (_, lying) => lying
    ? { wide: 9, tall: 3.4, spots: [...range(7).map((i) => ({ x: i + 2, y: 0, fan: 'down' as const })), { x: 0, y: 0.2 }, { x: 0, y: 1.5 }] }
    : { wide: 7, tall: 4.1, spots: [...range(7).map((i) => ({ x: i, y: 1.22, fan: 'down' as const })), { x: 2.3, y: 0 }, { x: 3.7, y: 0 }] },
  taken: (s, p, i) => +(p < 7 && s.p[p].length > 0 && i === s.p[p].length - 1),
  legal(s, [from, i, to], mode) {
    if (from === STOCK) return to === STOCK && s.p[STOCK].length > 0;
    return to === HAND && !!this.taken(s, from, i, mode) && near(last(s.p[from]), last(s.p[HAND]));
  },
  run(s, [from]) {
    s.p[HAND] = s.p[HAND].concat(up(last(s.p[from])));
    s.p[from] = s.p[from].slice(0, -1);
  },
  best(s, p, i, mode) { const m: Move = [p, i, HAND]; return this.legal(s, m, mode) ? m : null; },
  won: (s) => s.p.every((c, i) => i > 6 || !c.length),
  tries(s, mode) {
    const out: Move[][] = range(7).map((p): Move => [p, s.p[p].length - 1, HAND]).filter((m) => this.legal(s, m, mode)).map((m) => [m]);
    if (s.p[STOCK].length) out.push([[STOCK, 0, STOCK]]);
    return out;
  },
  step: 1,
  // Kings and aces have only one neighbor, so they go early while they can.
  guess(s: State) { let g = 0; for (let i = 0; i < 7; i++) for (const c of s.p[i]) g += rank(c) % 12 ? 3 : 7; return g - s.p[STOCK].length * 4; },
  key: (s) => `${s.p.slice(0, 7).map((c) => c.length).join('')}${s.p[STOCK].length}.${rank(last(s.p[HAND]))}`,
};
