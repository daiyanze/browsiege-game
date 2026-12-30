// Two decks in ten open columns: one card at a time, only onto the next of its own suit, and once through the stock.
// Piles: columns 0 to 9, stock 10, waste 11, homes 12 to 19, two of each suit.
import { allHome, cards, down, follows, homeOf, last, range, rank, run, shift, shuffled, suit, text, up, type Card, type Kind, type Move, type Rules, type State } from '../kit';

const STOCK = 10, WASTE = 11, HOME = 12;
const KINDS: Kind[] = [...Array(10).fill('col'), 'stock', 'waste', ...Array(8).fill('home')];
/** The home this card can go to, or -1. */
const goes = (s: State, c: Card) => { const h = HOME + suit(c), r = rank(c); return s.p[h].length === r ? h : s.p[h + 4].length === r ? h + 4 : -1; };

export const forty: Rules = {
  id: 'forty', modes: 1, cap: 60_000,
  deal(no) {
    const d = shuffled(no, cards(104)), p: Card[][] = Array.from({ length: 20 }, () => []);
    d.slice(0, 40).forEach((c, i) => p[i % 10].push(c));
    p[STOCK] = d.slice(40).map(down);
    return { p, n: 0 };
  },
  kinds: () => KINDS,
  table: (_, lying) => lying
    ? { wide: 13, tall: 4.2, spots: [...range(10).map((i) => ({ x: i + 1, y: 0, fan: 'down' as const })), { x: 0, y: 0 }, { x: 0, y: 1.1, fan: 'threeDown' }, ...range(8).map((i) => ({ x: 11 + (i >> 2), y: (i & 3) * 1.05 }))] }
    : { wide: 10, tall: 4.1, spots: [...range(10).map((i) => ({ x: i, y: 1.22, fan: 'down' as const })), { x: 0, y: 0 }, { x: 1, y: 0 }, ...range(8).map((i) => ({ x: i + 2, y: 0 }))] },
  taken(s, p, i) { return +(p < HOME && p !== STOCK && s.p[p].length > 0 && i === s.p[p].length - 1); },
  legal(s, [from, i, to], mode) {
    if (from === STOCK) return to === STOCK && s.p[STOCK].length > 0;
    if (!this.taken(s, from, i, mode) || from === to || to === STOCK || to === WASTE) return false;
    const c = s.p[from][i], d = s.p[to];
    if (to >= HOME) return (to - HOME) % 4 === suit(c) && d.length === rank(c);
    return !d.length || follows(c, last(d));
  },
  run(s, m) {
    if (m[0] !== STOCK) return shift(s, m);
    s.p[WASTE] = s.p[WASTE].concat(up(last(s.p[STOCK])));
    s.p[STOCK] = s.p[STOCK].slice(0, -1);
  },
  best(s, p, i, mode) {
    if (!this.taken(s, p, i, mode)) return null;
    const home = homeOf(this, s, p, mode);
    if (home) return home;
    const to = range(10).filter((j) => this.legal(s, [p, i, j], mode) && !(p < 10 && !i && !s.p[j].length)).sort((a, b) => run(s.p[b], follows) - run(s.p[a], follows))[0];
    return to === undefined ? null : [p, i, to];
  },
  safe(s) {
    // The other card before it is home too, so nothing wants to lie on it.
    for (let p = 0; p < HOME; p++) {
      const c = p === STOCK ? undefined : last(s.p[p]);
      if (c === undefined) continue;
      const h = goes(s, c);
      if (h >= 0 && Math.min(s.p[HOME + suit(c)].length, s.p[HOME + 4 + suit(c)].length) >= rank(c) - +!rank(c)) return [p, s.p[p].length - 1, h];
    }
    return null;
  },
  finish(s, mode) { return s.p[STOCK].length || s.p[WASTE].length ? null : allHome(this, s, mode, range(10)); },
  won: (s) => s.p.slice(HOME).every((c) => c.length === 13),
  tries(s) {
    const out: Move[][] = [], gap = range(10).find((i) => !s.p[i].length) ?? -1;
    for (let p = 0; p < HOME; p++) {
      const c = s.p[p], end = c.length - 1;
      if (end < 0 || p === STOCK) continue;
      const x = c[end], h = goes(s, x);
      if (h >= 0) out.push([[p, end, h]]);
      for (let j = 0; j < 10; j++) if (j !== p && (s.p[j].length ? follows(x, last(s.p[j])) : j === gap && (p === WASTE || end > 0))) out.push([[p, end, j]]);
    }
    if (s.p[STOCK].length) out.push([[STOCK, 0, STOCK]]);
    return out;
  },
  step: 1,
  guess(s) {
    let g = s.p[WASTE].length * 4 + s.p[STOCK].length * 2;
    for (let h = HOME; h < 20; h++) g += (13 - s.p[h].length) * 5;
    for (let p = 0; p < 10; p++) {
      const c = s.p[p];
      if (!c.length) { g -= 6; continue; }
      let low = 99;
      for (let i = 0; i < c.length; i++) {
        if (i && !follows(c[i], c[i - 1])) g += 1;
        if (rank(c[i]) > low) g += 2; else low = rank(c[i]);
        if (goes(s, c[i]) >= 0) g += c.length - 1 - i;
      }
    }
    return g;
  },
  key: (s) => `${s.p.slice(0, 10).map(text).sort().join(' ')}|${s.p[STOCK].length}|${text(s.p[WASTE])}|${range(4).map((h) => { const a = s.p[HOME + h].length, b = s.p[HOME + 4 + h].length; return a < b ? `${a},${b}` : `${b},${a}`; }).join()}`,
};
