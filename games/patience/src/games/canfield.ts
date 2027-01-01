// Four columns and thirteen cards aside. The homes begin with the card that was dealt there, and an ace follows a king.
// Piles: columns 0 to 3, stock 4, waste 5, the thirteen 6, homes 7 to 10. `n` is the rank the homes begin with.
import { HOUSE, cards, copy, down, homeOf, isRed, last, range, rank, run, shift, shuffled, suit, text, up, type Card, type Kind, type Move, type Rules, type State } from '../kit';

const STOCK = 4, WASTE = 5, HEAP = 6, HOME = 7;
const KINDS: Kind[] = ['col', 'col', 'col', 'col', 'stock', 'waste', 'waste', 'home', 'home', 'home', 'home'];
/** Down by one and red on black, with the king under the ace. */
const fits = (c: Card, on: Card) => rank(on) === (rank(c) + 1) % 13 && isRed(on) !== isRed(c);
/** How many cards of its suit go home before it. */
const place = (s: State, c: Card) => (rank(c) - s.n + 13) % 13;
const goes = (s: State, c: Card) => { const h = s.p[HOME + suit(c)].length; return h < 13 && place(s, c) === h; };
function press(s: State): void {
  const a = s.p[STOCK];
  if (a.length) { s.p[WASTE] = s.p[WASTE].concat(a.slice(-HOUSE.canfield).reverse().map(up)); s.p[STOCK] = a.slice(0, -HOUSE.canfield); } else { s.p[STOCK] = s.p[WASTE].slice().reverse().map(down); s.p[WASTE] = []; }
}

export const canfield: Rules = {
  id: 'canfield', modes: 1, cap: 60_000,
  deal(no) {
    const d = shuffled(no, cards(52)), p: Card[][] = Array.from({ length: 11 }, () => []);
    p[HEAP] = d.slice(0, 13).map((c, i) => (i < 12 ? down(c) : c));
    p[HOME + suit(d[13])] = [d[13]];
    for (let i = 0; i < 4; i++) p[i] = [d[14 + i]];
    p[STOCK] = d.slice(18).map(down);
    return { p, n: rank(d[13]) };
  },
  kinds: () => KINDS,
  first: (s) => s.n,
  table: (_, lying) => lying
    ? { wide: 7, tall: 4.2, spots: [...range(4).map((i) => ({ x: i + 2, y: 0, fan: 'down' as const })), { x: 0, y: 0 }, { x: 0, y: 1.1, fan: 'threeDown' }, { x: 1, y: 0, fan: 'down' }, ...range(4).map((i) => ({ x: 6, y: i * 1.05 }))] }
    : { wide: 6.8, tall: 4.1, spots: [...range(4).map((i) => ({ x: i + 2.8, y: 1.22, fan: 'down' as const })), { x: 0, y: 0 }, { x: 1, y: 0, fan: 'three' }, { x: 0, y: 1.22, fan: 'down' }, ...range(4).map((i) => ({ x: i + 2.8, y: 0 }))] },
  taken(s, p, i) {
    const c = s.p[p], n = c.length - i;
    if (n < 1 || p === STOCK) return 0;
    return p < 4 ? (n <= run(c, fits) ? n : 0) : +(n === 1);
  },
  legal(s, [from, i, to], mode) {
    if (from === STOCK) return to === STOCK && s.p[STOCK].length + s.p[WASTE].length > 0;
    const n = this.taken(s, from, i, mode);
    if (!n || from === to) return false;
    const c = s.p[from][i], d = s.p[to];
    if (to >= HOME) return n === 1 && from < HOME && to === HOME + suit(c) && goes(s, c);
    // What the homes began with stays there.
    return to < 4 && (from < HOME || s.p[from].length > 1) && (!d.length || fits(c, last(d)));
  },
  run(s, m) {
    if (m[0] === STOCK) return press(s);
    shift(s, m);
    // An empty column is filled from the thirteen at once.
    if (m[0] < 4 && !s.p[m[0]].length && s.p[HEAP].length) shift(s, [HEAP, s.p[HEAP].length - 1, m[0]]);
  },
  best(s, p, i, mode) {
    const n = this.taken(s, p, i, mode);
    if (!n || p >= HOME) return null;
    const home = n === 1 && homeOf(this, s, p, mode);
    if (home) return home;
    const to = range(4).filter((j) => this.legal(s, [p, i, j], mode) && !(p < 4 && !i && !s.p[j].length)).sort((a, b) => s.p[b].length - s.p[a].length)[0];
    return to === undefined ? null : [p, i, to];
  },
  safe(s) {
    // Not what the homes begin with: the last of another suit may want to lie on it. Not from the waste: it changes what comes up next.
    for (const p of [0, 1, 2, 3, HEAP]) {
      const c = last(s.p[p]);
      if (c === undefined || !goes(s, c) || !place(s, c)) continue;
      if ((isRed(c) ? Math.min(s.p[HOME + 2].length, s.p[HOME + 3].length) : Math.min(s.p[HOME].length, s.p[HOME + 1].length)) >= place(s, c)) return [p, s.p[p].length - 1, HOME + suit(c)];
    }
    return null;
  },
  finish(s, mode) {
    if (s.p[STOCK].length || s.p[WASTE].length || s.p[HEAP].length) return null;
    const t = copy(s), out: Move[] = [];
    while (!this.won(t)) {
      const m = range(4).map((p) => t.p[p].length ? homeOf(this, t, p, mode) : null).find((x) => x);
      if (!m) return null;
      this.run(t, m, mode); out.push(m);
    }
    return out;
  },
  won: (s) => s.p[HOME].length + s.p[HOME + 1].length + s.p[HOME + 2].length + s.p[HOME + 3].length === 52,
  tries(s) {
    const out: Move[][] = [], gap = range(4).find((i) => !s.p[i].length) ?? -1;
    const on = (c: Card, from: number, i: number, before: Move[], whole = false) => {
      for (let j = 0; j < 4; j++) if (j !== from && (s.p[j].length ? fits(c, last(s.p[j])) : j === gap && !whole)) out.push([...before, [from, i, j]]);
    };
    for (let p = 0; p < 4; p++) {
      const c = s.p[p], end = c.length - 1;
      if (end < 0) continue;
      if (goes(s, c[end])) out.push([[p, end, HOME + suit(c[end])]]);
      for (let l = run(c, fits), k = 0; k < l; k++) on(c[end - k], p, end - k, [], end === k);
    }
    const h = last(s.p[HEAP]);
    if (h !== undefined) { if (goes(s, h)) out.push([[HEAP, s.p[HEAP].length - 1, HOME + suit(h)]]); on(h, HEAP, s.p[HEAP].length - 1, []); }
    for (let p = HOME; p < 11; p++) if (s.p[p].length > 1) on(last(s.p[p]), p, s.p[p].length - 1, []);
    // As in the classic one, every card that comes up, with the presses before it.
    const t = copy(s), first = t.p[WASTE].length, all = t.p[STOCK].length + first, seen: Move[] = [];
    for (let k = 0; all && k <= 2 * Math.ceil(all / HOUSE.canfield) + 2; k++) {
      const c = last(t.p[WASTE]), at = t.p[WASTE].length - 1;
      if (c !== undefined) { if (goes(s, c)) out.push([...seen, [WASTE, at, HOME + suit(c)]]); on(c, WASTE, at, seen.slice()); }
      press(t);
      seen.push([STOCK, 0, STOCK]);
      if (t.p[WASTE].length === first) break;
    }
    return out;
  },
  guess(s) {
    let g = s.p[HEAP].length * 4 + s.p[STOCK].length + s.p[WASTE].length;
    for (let h = HOME; h < 11; h++) g += (13 - s.p[h].length) * 3;
    for (let p = 0; p < 4; p++) {
      const c = s.p[p];
      for (let i = 0; i < c.length; i++) {
        for (let j = 0; j < i; j++) if (suit(c[j]) === suit(c[i]) && place(s, c[j]) < place(s, c[i])) g += 1;
        if (goes(s, c[i])) g += c.length - 1 - i;
      }
    }
    return g;
  },
  key: (s) => `${s.p.slice(0, 4).map(text).sort().join(' ')}|${range(4).map((h) => s.p[HOME + h].length).join()}|${s.p[HEAP].length}|${s.p[WASTE].length}`,
};
