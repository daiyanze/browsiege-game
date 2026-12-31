// Eight columns, everything face up, and four, three or two spare places. Piles: columns, spare places, homes.
// The same table is played in two ways: red on black, or each suit on its own.
import { HOUSE, allHome, alternates, follows, homeOf, isRed, last, rank, run, shift, shuffled, cards, range, suit, text, type Card, type Kind, type Move, type Rules, type State } from '../kit';

const SPARE = HOUSE.spare;
const cells = (mode: number) => range(SPARE[mode]).map((i) => 8 + i);
const homes = (mode: number) => range(4).map((i) => 8 + SPARE[mode] + i);
const all = new Map<number, Kind[]>();
const kindsOf = (n: number): Kind[] => { let k = all.get(n); if (!k) all.set(n, (k = [...Array(8).fill('col'), ...Array(n).fill('cell'), ...Array(4).fill('home')])); return k; };
const free = (s: State, mode: number) => cells(mode).reduce((n, c) => n + +!s.p[c].length, 0);
/** How many cards can go together: each could go by itself over the empty places. */
export function most(s: State, mode: number, toEmpty: boolean): number {
  let empty = -+toEmpty;
  for (let i = 0; i < 8; i++) empty += +!s.p[i].length;
  return (free(s, mode) + 1) << Math.max(0, empty);
}
const goes = (s: State, c: Card, mode: number) => rank(c) === s.p[8 + SPARE[mode] + suit(c)].length;

const spares = (id: string, modes: number, fits: (c: Card, on: Card) => boolean): Rules => ({
  id, modes, cap: 120_000,
  deal(no, mode) {
    const p: Card[][] = Array.from({ length: 12 + SPARE[mode] }, () => []);
    shuffled(no, cards(52)).forEach((c, i) => p[i % 8].push(c));
    return { p, n: 0 };
  },
  kinds: (mode) => kindsOf(SPARE[mode]),
  table: (mode, lying) => lying
    ? { wide: 10, tall: 4.2, spots: [...range(8).map((i) => ({ x: i + 1, y: 0, fan: 'down' as const })), ...cells(mode).map((_, i) => ({ x: 0, y: i * 1.05 })), ...range(4).map((i) => ({ x: 9, y: i * 1.05 }))] }
    : { wide: 8, tall: 4.1, spots: [...range(8).map((i) => ({ x: i, y: 1.22, fan: 'down' as const })), ...cells(mode).map((_, i) => ({ x: i, y: 0 })), ...range(4).map((i) => ({ x: i + 4, y: 0 }))] },
  taken(s, p, i, mode) {
    const c = s.p[p], n = c.length - i;
    if (n < 1 || p >= 8 + SPARE[mode]) return 0;
    return n <= run(c, fits) ? n : 0;
  },
  legal(s, [from, i, to], mode) {
    const n = this.taken(s, from, i, mode);
    if (!n || from === to) return false;
    const c = s.p[from][i], d = s.p[to];
    if (to >= 8 + SPARE[mode]) return n === 1 && to === 8 + SPARE[mode] + suit(c) && goes(s, c, mode);
    if (to >= 8) return n === 1 && !d.length;
    return d.length ? fits(c, last(d)) && n <= most(s, mode, false) : n <= most(s, mode, true);
  },
  run: shift,
  best(s, p, i, mode) {
    const n = this.taken(s, p, i, mode);
    if (!n) return null;
    const home = homeOf(this, s, p, mode);
    if (n === 1 && home) return home;
    const cols = range(8).filter((j) => this.legal(s, [p, i, j], mode));
    const on = cols.filter((j) => s.p[j].length).sort((a, b) => run(s.p[b], fits) - run(s.p[a], fits))[0];
    if (on !== undefined) return [p, i, on];
    // A whole column into an empty one changes nothing.
    const empty = p < 8 && !i ? undefined : cols[0];
    if (empty !== undefined && (n > 1 || p >= 8)) return [p, i, empty];
    const cell = p < 8 && n === 1 ? cells(mode).find((c) => !s.p[c].length) : undefined;
    return cell !== undefined ? [p, i, cell] : empty === undefined ? null : [p, i, empty];
  },
  safe(s, mode) {
    // Nothing could ever want to lie on it any more.
    const h = 8 + SPARE[mode];
    for (let p = h - 1; p >= 0; p--) {
      const c = last(s.p[p]);
      if (c === undefined || !goes(s, c, mode)) continue;
      if (fits === follows || rank(c) < 2 || (isRed(c) ? Math.min(s.p[h + 2].length, s.p[h + 3].length) : Math.min(s.p[h].length, s.p[h + 1].length)) >= rank(c)) return [p, s.p[p].length - 1, h + suit(c)];
    }
    return null;
  },
  finish(s, mode) {
    if (range(8).some((p) => s.p[p].some((x, i) => i > 0 && rank(x) > rank(s.p[p][i - 1])))) return null;
    return allHome(this, s, mode, range(8 + SPARE[mode]));
  },
  won: (s) => s.p.slice(0, 8).every((c) => !c.length) && s.p.slice(-4).every((c) => c.length === 13),
  tries(s, mode) {
    const out: Move[][] = [], h = 8 + SPARE[mode];
    const gap = range(8).find((i) => !s.p[i].length) ?? -1, cell = cells(mode).find((i) => !s.p[i].length) ?? -1;
    const most1 = most(s, mode, false), most0 = gap < 0 ? 0 : most(s, mode, true);
    for (let i = 0; i < 8; i++) {
      const c = s.p[i], end = c.length - 1;
      if (end < 0) continue;
      if (goes(s, c[end], mode)) out.push([[i, end, h + suit(c[end])]]);
      if (cell >= 0) out.push([[i, end, cell]]);
      const l = run(c, fits);
      for (let j = 0; j < 8; j++) {
        const d = s.p[j];
        if (j === i || !d.length) continue;
        const n = rank(last(d)) - rank(c[end]);
        if (n > 0 && n <= l && n <= most1 && fits(c[end + 1 - n], last(d))) out.push([[i, end + 1 - n, j]]);
      }
      for (let n = 1; n <= Math.min(l, end, most0); n++) out.push([[i, end + 1 - n, gap]]);
    }
    for (let p = 8; p < h; p++) {
      const c = s.p[p][0];
      if (c === undefined) continue;
      if (goes(s, c, mode)) out.push([[p, 0, h + suit(c)]]);
      for (let j = 0; j < 8; j++) { const d = s.p[j]; if (d.length ? fits(c, last(d)) : j === gap) out.push([[p, 0, j]]); }
    }
    return out;
  },
  guess(s, mode) {
    // What is left, what lies in a wrong order, and what lies on the next card of each suit.
    let g = (SPARE[mode] - free(s, mode)) * 3;
    for (const p of homes(mode)) g += (13 - s.p[p].length) * 4;
    for (let p = 0; p < 8; p++) {
      const c = s.p[p];
      if (!c.length) g -= 3;
      for (let i = 0, low = 99; i < c.length; i++) {
        if (i && !fits(c[i], c[i - 1])) g += 2;
        if (rank(c[i]) > low) g += 2; else low = rank(c[i]);
        if (goes(s, c[i], mode)) g += (c.length - 1 - i) * 2;
      }
    }
    return g;
  },
  // Columns and spare places in any order are the same position.
  key: (s, mode) => `${s.p.slice(0, 8).map(text).sort().join(' ')}|${text(cells(mode).flatMap((c) => s.p[c]).sort((a, b) => a - b))}|${homes(mode).map((h) => s.p[h].length).join()}`,
  why(s, p, i, mode) {
    // It would fit somewhere if fewer cards hung on it.
    const n = this.taken(s, p, i, mode), c = s.p[p][i];
    if (n < 2) return null;
    const max = Math.max(0, ...range(8).filter((j) => j !== p && (!s.p[j].length || fits(c, last(s.p[j])))).map((j) => most(s, mode, !s.p[j].length)));
    return max && n > max ? ['tooMany', n, max] : null;
  },
});
export const freecell = spares('freecell', 3, alternates);
/** Much tighter: what lies on a card can only be the next one of its suit. */
export const baker = spares('baker', 1, follows);
