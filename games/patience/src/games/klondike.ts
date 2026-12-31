// The one everybody means by patience: seven columns, partly face down, and a stock turned one or three at a time, as often as you like.
// Piles: columns 0 to 6, stock 7, waste 8, homes 9 to 12.
import { HOUSE, allHome, alternates, cards, copy, down, homeOf, isRed, last, range, rank, run, shift, shuffled, suit, text, up, type Card, type Kind, type Move, type Rules, type State } from '../kit';

const STOCK = 7, WASTE = 8, HOME = 9;
const KINDS: Kind[] = [...Array(7).fill('col'), 'stock', 'waste', ...Array(4).fill('home')];
/** What may go into an empty column. */
const king = (c: Card) => HOUSE.anyEmpty || rank(c) === 12;
const goes = (s: State, c: Card) => rank(c) === s.p[HOME + suit(c)].length;
function press(s: State, turn: number): void {
  const a = s.p[STOCK];
  if (a.length) { s.p[WASTE] = s.p[WASTE].concat(a.slice(-turn).reverse().map(up)); s.p[STOCK] = a.slice(0, -turn); } else { s.p[STOCK] = s.p[WASTE].slice().reverse().map(down); s.p[WASTE] = []; }
}

export const klondike: Rules = {
  id: 'klondike', modes: 2, cap: 60_000,
  deal(no) {
    const d = shuffled(no, cards(52)), p: Card[][] = Array.from({ length: 13 }, () => []);
    let k = 0;
    for (let i = 0; i < 7; i++) for (let j = i; j < 7; j++) p[j].push(i === j ? d[k++] : down(d[k++]));
    p[STOCK] = d.slice(28).map(down);
    return { p, n: 0 };
  },
  kinds: () => KINDS,
  table: (_, lying) => lying
    ? { wide: 9, tall: 4.2, spots: [...range(7).map((i) => ({ x: i + 1, y: 0, fan: 'down' as const })), { x: 0, y: 0 }, { x: 0, y: 1.1, fan: 'threeDown' }, ...range(4).map((i) => ({ x: 8, y: i * 1.05 }))] }
    : { wide: 7, tall: 4.1, spots: [...range(7).map((i) => ({ x: i, y: 1.22, fan: 'down' as const })), { x: 0, y: 0 }, { x: 1, y: 0, fan: 'three' }, ...range(4).map((i) => ({ x: i + 3, y: 0 }))] },
  taken(s, p, i) {
    const c = s.p[p], n = c.length - i;
    if (n < 1 || p === STOCK) return 0;
    return p < 7 ? (n <= run(c, alternates) ? n : 0) : +(n === 1);
  },
  legal(s, [from, i, to], mode) {
    if (from === STOCK) return to === STOCK && s.p[STOCK].length + s.p[WASTE].length > 0;
    const n = this.taken(s, from, i, mode);
    if (!n || from === to) return false;
    const c = s.p[from][i], d = s.p[to];
    if (to >= HOME) return n === 1 && from < HOME && to === HOME + suit(c) && goes(s, c);
    return to < 7 && (d.length ? alternates(c, last(d)) : king(c));
  },
  run(s, m, mode) { if (m[0] === STOCK) press(s, HOUSE.turn[mode]); else shift(s, m); },
  best(s, p, i, mode) {
    const n = this.taken(s, p, i, mode);
    if (!n || p >= HOME) return null;
    const home = homeOf(this, s, p, mode);
    if (n === 1 && home) return home;
    const to = range(7).filter((j) => this.legal(s, [p, i, j], mode) && !(p < 7 && !i && !s.p[j].length)).sort((a, b) => s.p[b].length - s.p[a].length)[0];
    return to === undefined ? null : [p, i, to];
  },
  safe(s, mode) {
    // With three at a time a card taken from the waste changes which ones come up next.
    for (const p of mode ? range(7) : [...range(7), WASTE]) {
      const c = last(s.p[p]);
      if (c === undefined || !goes(s, c)) continue;
      if (rank(c) < 2 || (isRed(c) ? Math.min(s.p[HOME + 2].length, s.p[HOME + 3].length) : Math.min(s.p[HOME].length, s.p[HOME + 1].length)) >= rank(c)) return [p, s.p[p].length - 1, HOME + suit(c)];
    }
    return null;
  },
  finish(s, mode) { return s.p[STOCK].length || s.p[WASTE].length || s.p.some((c) => c[0] < 0) ? null : allHome(this, s, mode, range(7)); },
  won: (s) => s.p[HOME].length + s.p[HOME + 1].length + s.p[HOME + 2].length + s.p[HOME + 3].length === 52,
  tries(s, mode) {
    const out: Move[][] = [], gap = range(7).find((i) => !s.p[i].length) ?? -1;
    for (let i = 0; i < 7; i++) {
      const c = s.p[i], end = c.length - 1;
      if (end < 0) continue;
      if (goes(s, c[end])) out.push([[i, end, HOME + suit(c[end])]]);
      const l = run(c, alternates);
      for (let j = 0; j < 7; j++) {
        const d = s.p[j];
        if (j === i || !d.length) continue;
        const n = rank(last(d)) - rank(c[end]);
        // Part of a run only moves to set the card above it free.
        if (n > 0 && n <= l && alternates(c[end + 1 - n], last(d))) out.push([[i, end + 1 - n, j]]);
      }
      if (gap >= 0 && end + 1 - l > 0 && king(c[end + 1 - l])) out.push([[i, end + 1 - l, gap]]);
    }
    // Back from home, for a card that wants to lie on it.
    for (let h = HOME; h < 13; h++) { const c = last(s.p[h]); if (c !== undefined && rank(c) > 1) for (let j = 0; j < 7; j++) if (s.p[j].length && alternates(c, last(s.p[j]))) out.push([[h, s.p[h].length - 1, j]]); }
    // Turning the stock decides nothing by itself: every card that comes up, with the presses before it.
    const t = copy(s), first = t.p[WASTE].length, all = t.p[STOCK].length + first, seen: Move[] = [];
    for (let k = 0; all && k <= 2 * Math.ceil(all / HOUSE.turn[mode]) + 2; k++) {
      const c = last(t.p[WASTE]), at = t.p[WASTE].length - 1;
      if (c !== undefined) {
        if (goes(s, c)) out.push([...seen, [WASTE, at, HOME + suit(c)]]);
        for (let j = 0; j < 7; j++) if (s.p[j].length ? alternates(c, last(s.p[j])) : j === gap && king(c)) out.push([...seen, [WASTE, at, j]]);
      }
      press(t, HOUSE.turn[mode]);
      seen.push([STOCK, 0, STOCK]);
      if (t.p[WASTE].length === first) break;
    }
    return out;
  },
  guess(s) {
    let g = 0;
    for (let h = HOME; h < 13; h++) g += (13 - s.p[h].length) * 3;
    for (let p = 0; p < 7; p++) {
      const c = s.p[p];
      for (let i = 0; i < c.length; i++) {
        if (c[i] < 0) g += 5;
        // It lies on a smaller card of its suit, which has to go first.
        for (let j = 0; j < i; j++) if (suit(c[j]) === suit(c[i]) && rank(c[j]) < rank(c[i])) g += 1;
        if (goes(s, c[i])) g += c.length - 1 - i;
      }
    }
    return g + s.p[STOCK].length + s.p[WASTE].length;
  },
  key: (s, mode) => `${s.p.slice(0, 7).map(text).sort().join(' ')}|${range(4).map((h) => s.p[HOME + h].length).join()}|${mode ? s.p[WASTE].length : ''}`,
};
