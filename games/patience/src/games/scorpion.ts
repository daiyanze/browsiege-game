// Seven columns: any open card moves with all that lies on it, but only onto the next one of its own suit. Four suits from king to ace, where they lie.
// Piles: columns 0 to 6, stock 7.
import { cards, down, follows, last, range, rank, run, shift, shuffled, suit, text, up, type Card, type Kind, type Move, type Rules, type State } from '../kit';

const STOCK = 7;
const KINDS: Kind[] = [...Array(7).fill('col'), 'stock'];

/** Cards that wait for each other in a ring. A card only comes free when the one on it has moved onto the next of that one's suit, which has to be free itself. */
function ring(s: State): boolean {
  const on: Card[] = Array(52).fill(-1), shut: boolean[] = Array(52).fill(false), state = Array(52).fill(0);
  for (let p = 0; p < 7; p++) s.p[p].forEach((c, i) => { shut[up(c)] = c < 0; if (i && !follows(c, s.p[p][i - 1])) on[up(s.p[p][i - 1])] = up(c); });
  /** Can this one come free? 1: being asked, 2: yes, as far as one can see. */
  const free = (c: Card): boolean => {
    if (state[c]) return state[c] === 2;
    state[c] = 1;
    const u = on[c];
    if (u >= 0 && ((rank(u) < 12 && !free(u + 1)) || (shut[u] && !free(u)))) return false;
    state[c] = 2;
    return true;
  };
  return !range(52).every(free);
}

export const scorpion: Rules = {
  id: 'scorpion', modes: 1, cap: 60_000,
  deal(no) {
    const d = shuffled(no, cards(52)), p: Card[][] = Array.from({ length: 8 }, () => []);
    d.slice(0, 49).forEach((c, i) => p[i % 7].push(i < 21 && i % 7 < 4 ? down(c) : c));
    p[STOCK] = d.slice(49).map(down);
    return { p, n: 0 };
  },
  kinds: () => KINDS,
  table: (_, lying) => lying
    ? { wide: 8, tall: 4, spots: [...range(7).map((i) => ({ x: i + 1, y: 0, fan: 'down' as const })), { x: 0, y: 0 }] }
    : { wide: 7, tall: 4.1, spots: [...range(7).map((i) => ({ x: i, y: 1.22, fan: 'down' as const })), { x: 0, y: 0 }] },
  taken(s, p, i) { const c = s.p[p]; return p < 7 && i < c.length && c[i] >= 0 ? c.length - i : 0; },
  legal(s, [from, i, to], mode) {
    if (from === STOCK) return to === STOCK && s.p[STOCK].length > 0;
    if (to > 6 || from === to || !this.taken(s, from, i, mode)) return false;
    return s.p[to].length ? follows(s.p[from][i], last(s.p[to])) : rank(s.p[from][i]) === 12;
  },
  run(s, m) {
    if (m[0] !== STOCK) return shift(s, m);
    const a = s.p[STOCK];
    for (let j = 0; j < a.length; j++) s.p[j] = s.p[j].concat(up(a[j]));
    s.p[STOCK] = [];
  },
  best(s, p, i, mode) {
    if (!this.taken(s, p, i, mode)) return null;
    const to = range(7).find((j) => this.legal(s, [p, i, j], mode) && !(!i && !s.p[j].length));
    return to === undefined ? null : [p, i, to];
  },
  won: (s) => !s.p[STOCK].length && s.p.every((c) => !c.length || (c.length === 13 && run(c, follows) === 13)),
  tries(s) {
    const out: Move[][] = [], gap = range(7).find((i) => !s.p[i].length) ?? -1;
    for (let p = 0; p < 7; p++) {
      const c = s.p[p];
      for (let i = c.length - 1; i >= 0 && c[i] >= 0; i--) {
        if (rank(c[i]) === 12) { if (gap >= 0 && i) out.push([[p, i, gap]]); continue; }
        for (let j = 0; j < 7; j++) if (j !== p && s.p[j].length && follows(c[i], last(s.p[j]))) out.push([[p, i, j]]);
      }
    }
    if (s.p[STOCK].length) out.push([[STOCK, 0, STOCK]]);
    return out;
  },
  lost: ring,
  guess(s) {
    let g = s.p[STOCK].length ? 4 : 0;
    for (let p = 0; p < 7; p++) {
      const c = s.p[p];
      if (!c.length) g -= 3;
      for (let i = 0; i < c.length; i++) {
        if (c[i] < 0) { g += 6; continue; }
        if (i ? !follows(c[i], c[i - 1]) : rank(c[i]) !== 12) g += 4;
        // The card it wants to lie on is under it: it has to come out first.
        for (let j = 0; j < i; j++) if (suit(c[j]) === suit(c[i]) && c[j] >= 0 && rank(c[j]) < rank(c[i])) g += 1;
      }
    }
    return g;
  },
  // The stock goes to the first three columns, so they only count as the same in another order once it is gone.
  key: (s) => { const c = s.p.slice(0, 7).map(text); return s.p[STOCK].length ? `${c.slice(0, 3).join(' ')}|${c.slice(3).sort().join(' ')}|` : c.sort().join(' '); },
};
