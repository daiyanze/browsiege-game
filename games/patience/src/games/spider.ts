// Ten columns of two decks. A whole suit from king to ace goes away. Piles: columns 0 to 9, stock 10, what is done 11 to 18.
import { cards, down, last, range, rank, run, shift, shuffled, text, follows, up, type Card, type Kind, type Move, type Rules, type State } from '../kit';
import { quick } from '../quick';

const STOCK = 10, DONE = 11;
const KINDS: Kind[] = [...Array(10).fill('col'), 'stock', ...Array(8).fill('gone')];
/** Spades; spades and hearts; all. */
const SUITS = [[2], [2, 0], [0, 1, 2, 3]];
const wants = (c: Card, on: Card) => rank(on) === rank(c) + 1;
/** Takes away a whole suit at the end of a column. */
function clear(s: State, p: number): void {
  const c = s.p[p];
  if (run(c, follows) < 13 || rank(last(c))) return;
  shift(s, [p, c.length - 13, range(8).map((i) => DONE + i).find((i) => !s.p[i].length)!]);
}

export const spider: Rules = {
  id: 'spider', modes: 3, cap: 60_000, quick,
  deal(no, mode) {
    const suits = SUITS[mode];
    const deck = range(8).flatMap((k) => cards(13).map((r) => suits[k % suits.length] * 13 + r + 52 * ((k / suits.length) | 0)));
    const d = shuffled(no, deck), p: Card[][] = Array.from({ length: 19 }, () => []);
    d.slice(0, 54).forEach((c, i) => p[i % 10].push(i < 44 ? down(c) : c));
    p[STOCK] = d.slice(54).map(down);
    return { p, n: 0 };
  },
  kinds: () => KINDS,
  table: (_, lying) => lying
    ? { wide: 12, tall: 4, spots: [...range(10).map((i) => ({ x: i + 1, y: 0, fan: 'down' as const })), { x: 0, y: 0 }, ...range(8).map((i) => ({ x: 11, y: i * 0.38 }))] }
    : { wide: 10, tall: 4.1, spots: [...range(10).map((i) => ({ x: i, y: 1.22, fan: 'down' as const })), { x: 0, y: 0 }, ...range(8).map((i) => ({ x: 9 - i * 0.6, y: 0 }))] },
  taken(s, p, i) { const n = s.p[p].length - i; return p < 10 && n > 0 && n <= run(s.p[p], follows) ? n : 0; },
  legal(s, [from, i, to], mode) {
    if (from === STOCK) return to === STOCK && s.p[STOCK].length > 0 && s.p.slice(0, 10).every((c) => c.length);
    if (to > 9 || from === to || !this.taken(s, from, i, mode)) return false;
    return !s.p[to].length || wants(s.p[from][i], last(s.p[to]));
  },
  run(s, m) {
    if (m[0] !== STOCK) { shift(s, m); clear(s, m[2]); return; }
    const a = s.p[STOCK];
    for (let j = 0; j < 10; j++) s.p[j] = s.p[j].concat(up(a[a.length - 1 - j]));
    s.p[STOCK] = a.slice(0, -10);
    for (let j = 0; j < 10; j++) clear(s, j);
  },
  best(s, p, i, mode) {
    if (!this.taken(s, p, i, mode)) return null;
    const c = s.p[p][i];
    const to = range(10).filter((j) => this.legal(s, [p, i, j], mode) && !(!i && !s.p[j].length));
    const worth = (j: number) => (!s.p[j].length ? 0 : follows(c, last(s.p[j])) ? 100 + run(s.p[j], follows) : 1 + run(s.p[j], wants));
    const j = to.sort((a, b) => worth(b) - worth(a))[0];
    return j === undefined ? null : [p, i, j];
  },
  won: (s) => s.p.slice(DONE).every((c) => c.length === 13),
  tries(s, mode) {
    const out: Move[][] = [], gap = range(10).find((i) => !s.p[i].length) ?? -1;
    for (let i = 0; i < 10; i++) {
      const c = s.p[i], end = c.length - 1;
      if (end < 0) continue;
      const l = run(c, follows);
      for (let j = 0; j < 10; j++) {
        const d = s.p[j];
        if (j === i || !d.length) continue;
        const n = rank(last(d)) - rank(c[end]);
        if (n > 0 && n <= l) out.push([[i, end + 1 - n, j]]);
      }
      if (gap >= 0) for (let n = l; n > 0; n--) if (end + 1 - n > 0) out.push([[i, end + 1 - n, gap]]);
    }
    if (this.legal(s, [STOCK, 0, STOCK], mode)) out.push([[STOCK, 0, STOCK]]);
    return out;
  },
  // The search itself is in mind.ts, with the same moves and figures: change both.
  // The numbers were found by trying many: with them 60 at each depth win nearly every deal of one or two suits and a third with four.
  guess(s) {
    let g = 0;
    for (let p = 0; p < 10; p++) {
      const c = s.p[p];
      if (!c.length) { g -= 12; continue; }
      let chain = 0;
      for (let i = 0; i < c.length; i++) {
        if (c[i] < 0) { g += 10.95; continue; }
        if (i && c[i - 1] >= 0 && follows(c[i], c[i - 1])) { chain++; g -= chain * 0.46; continue; }
        chain = 0;
        if (!i) { if (rank(c[i]) !== 12) g += 4.9; } else g += c[i - 1] >= 0 && wants(c[i], c[i - 1]) ? 9.83 : 13.83;
      }
    }
    for (let i = DONE; i < 19; i++) g -= s.p[i].length ? 36.24 : 0;
    return g + s.p[STOCK].length * 11.52;
  },
  key: (s) => `${s.p.slice(0, 10).map(text).sort().join(' ')}|${s.p[STOCK].length}`,
  why: (s, p) => (p === STOCK && s.p[STOCK].length && s.p.slice(0, 10).some((c) => !c.length) ? ['fillFirst'] : null),
};
