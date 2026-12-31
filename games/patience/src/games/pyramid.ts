// A pyramid of 28: two free cards that make thirteen go away together, a king by itself. The stock is gone through three times, or once.
// Piles: 28 places of one card, stock 28, waste 29, what is gone 30.
import { HOUSE, cards, down, last, range, rank, shuffled, text, up, type Card, type Kind, type Move, type Rules, type State } from '../kit';

const STOCK = 28, WASTE = 29, GONE = 30;
const KINDS: Kind[] = [...Array(28).fill('peak'), 'stock', 'waste', 'gone'];
const TURNS = HOUSE.pyramid;
const PLACE = range(7).flatMap((r) => range(r + 1).map((i) => ({ x: 3 - r / 2 + i, y: r * 0.5 })));
const OVER = PLACE.map((_, k) => { const r = PLACE[k].y * 2; return r === 6 ? [] : [k + r + 1, k + r + 2]; });
const sum = (a: Card, b: Card) => rank(a) + rank(b) + 2;

export const pyramid: Rules = {
  id: 'pyramid', modes: 2, pairs: true, cap: 120_000,
  deal(no) {
    const d = shuffled(no, cards(52));
    return { p: [...range(28).map((i) => [d[i]]), d.slice(28).map(down), [], []], n: 1 };
  },
  kinds: () => KINDS,
  table: (_, lying) => ({ wide: lying ? 9 : 7, tall: 4, spots: [...PLACE.map((a) => ({ x: a.x + +lying, y: a.y })), { x: 0, y: 0 }, lying ? { x: 1.1, y: 0 } : { x: 1.1, y: 0 }, { x: lying ? 8 : 6, y: 0 }] }),
  taken(s, p, i) { const c = s.p[p]; return p < 28 ? +(c.length > 0 && OVER[p].every((j) => !s.p[j].length)) : +(p === WASTE && c.length > 0 && i === c.length - 1); },
  legal(s, [from, i, to], mode) {
    if (from === STOCK) return to === STOCK && (s.p[STOCK].length > 0 || (s.p[WASTE].length > 0 && s.n < TURNS[mode]));
    if (!this.taken(s, from, i, mode) || from === to) return false;
    const c = last(s.p[from]);
    return to === GONE ? rank(c) === 12 : to !== STOCK && !!this.taken(s, to, s.p[to].length - 1, mode) && sum(c, last(s.p[to])) === 13;
  },
  run(s, [from, , to]) {
    if (from === STOCK) {
      if (s.p[STOCK].length) { s.p[WASTE] = s.p[WASTE].concat(up(last(s.p[STOCK]))); s.p[STOCK] = s.p[STOCK].slice(0, -1); } else { s.p[STOCK] = s.p[WASTE].slice().reverse().map(down); s.p[WASTE] = []; s.n++; }
      return;
    }
    for (const p of to === GONE ? [from] : [from, to]) { s.p[GONE] = s.p[GONE].concat(last(s.p[p])); s.p[p] = s.p[p].slice(0, -1); }
  },
  best(s, p, i, mode) {
    if (!this.taken(s, p, i, mode)) return null;
    // Only if there is no choice.
    const to = [...range(28), WASTE, GONE].filter((j) => this.legal(s, [p, i, j], mode));
    return to.length === 1 ? [p, i, to[0]] : null;
  },
  won: (s) => s.p.every((c, i) => i > 27 || !c.length),
  tries(s, mode) {
    const out: Move[][] = [], open = [...range(28), WASTE].filter((p) => s.p[p].length && this.taken(s, p, s.p[p].length - 1, mode));
    open.forEach((a, k) => {
      const i = s.p[a].length - 1;
      if (rank(last(s.p[a])) === 12) out.push([[a, i, GONE]]);
      for (const b of open.slice(k + 1)) if (sum(last(s.p[a]), last(s.p[b])) === 13) out.push([[a, i, b]]);
    });
    if (this.legal(s, [STOCK, 0, STOCK], mode)) out.push([[STOCK, 0, STOCK]]);
    return out;
  },
  guess(s) {
    let g = s.n * 4 - s.p[STOCK].length * 0.2;
    const left = Array(13).fill(0);
    for (const c of [...s.p.slice(0, 28).flat(), ...s.p[STOCK], ...s.p[WASTE]]) left[rank(c)]++;
    for (let i = 0; i < 28; i++) if (s.p[i].length) { g += 4; const r = rank(s.p[i][0]); if (r < 12 && !left[11 - r]) return 9999; }
    return g;
  },
  key: (s) => `${s.p.slice(0, 28).map((c) => +!!c.length).join('')}|${text(s.p[STOCK])}|${text(s.p[WASTE])}|${s.n}`,
};
