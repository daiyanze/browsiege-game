// As the classic one, but without a stock, and any open card can be moved with all that lies on it, in order or not.
// Piles: columns 0 to 6, homes 7 to 10.
import { allHome, alternates, cards, down, homeOf, isRed, last, range, rank, shift, shuffled, suit, text, type Card, type Kind, type Move, type Rules, type State } from '../kit';

const HOME = 7;
const KINDS: Kind[] = [...Array(7).fill('col'), ...Array(4).fill('home')];
const goes = (s: State, c: Card) => rank(c) === s.p[HOME + suit(c)].length;

export const yukon: Rules = {
  id: 'yukon', modes: 1, cap: 60_000,
  deal(no) {
    const d = shuffled(no, cards(52)), p: Card[][] = Array.from({ length: 11 }, () => []);
    let k = 0;
    for (let i = 0; i < 11; i++) for (let j = 0; j < 7; j++) if (i < (j ? j + 5 : 1)) p[j].push(i < j ? down(d[k++]) : d[k++]);
    return { p, n: 0 };
  },
  kinds: () => KINDS,
  table: (_, lying) => lying
    ? { wide: 8, tall: 4.2, spots: [...range(7).map((i) => ({ x: i, y: 0, fan: 'down' as const })), ...range(4).map((i) => ({ x: 7, y: i * 1.05 }))] }
    : { wide: 7, tall: 4.1, spots: [...range(7).map((i) => ({ x: i, y: 1.22, fan: 'down' as const })), ...range(4).map((i) => ({ x: i + 1.5, y: 0 }))] },
  taken(s, p, i) { const c = s.p[p]; return i >= c.length ? 0 : p < 7 ? (c[i] < 0 ? 0 : c.length - i) : +(i === c.length - 1); },
  legal(s, [from, i, to], mode) {
    const n = this.taken(s, from, i, mode);
    if (!n || from === to) return false;
    const c = s.p[from][i], d = s.p[to];
    if (to >= HOME) return n === 1 && from < HOME && to === HOME + suit(c) && goes(s, c);
    return d.length ? alternates(c, last(d)) : rank(c) === 12;
  },
  run: shift,
  best(s, p, i, mode) {
    const n = this.taken(s, p, i, mode);
    if (!n || p >= HOME) return null;
    const home = n === 1 && homeOf(this, s, p, mode);
    if (home) return home;
    const to = range(7).filter((j) => this.legal(s, [p, i, j], mode) && !(!i && !s.p[j].length)).sort((a, b) => s.p[b].length - s.p[a].length)[0];
    return to === undefined ? null : [p, i, to];
  },
  safe(s) {
    // Not the twos at once: an ace may still be deep in a pile that wants to lie on one.
    for (let p = 0; p < 7; p++) {
      const c = last(s.p[p]);
      if (c === undefined || !goes(s, c)) continue;
      if (!rank(c) || (isRed(c) ? Math.min(s.p[HOME + 2].length, s.p[HOME + 3].length) : Math.min(s.p[HOME].length, s.p[HOME + 1].length)) >= rank(c)) return [p, s.p[p].length - 1, HOME + suit(c)];
    }
    return null;
  },
  finish(s, mode) { return s.p.some((c) => c[0] < 0) ? null : allHome(this, s, mode, range(7)); },
  won: (s) => s.p[HOME].length + s.p[HOME + 1].length + s.p[HOME + 2].length + s.p[HOME + 3].length === 52,
  tries(s) {
    const out: Move[][] = [], gap = range(7).find((i) => !s.p[i].length) ?? -1;
    for (let p = 0; p < 7; p++) {
      const c = s.p[p], end = c.length - 1;
      if (end >= 0 && goes(s, c[end])) out.push([[p, end, HOME + suit(c[end])]]);
      for (let i = end; i >= 0 && c[i] >= 0; i--) {
        if (rank(c[i]) === 12) { if (gap >= 0 && i) out.push([[p, i, gap]]); continue; }
        for (let j = 0; j < 7; j++) if (j !== p && s.p[j].length && alternates(c[i], last(s.p[j]))) out.push([[p, i, j]]);
      }
    }
    for (let h = HOME; h < 11; h++) { const c = last(s.p[h]); if (c !== undefined && rank(c)) for (let j = 0; j < 7; j++) if (s.p[j].length && alternates(c, last(s.p[j]))) out.push([[h, s.p[h].length - 1, j]]); }
    return out;
  },
  guess(s) {
    let g = 0;
    for (let h = HOME; h < 11; h++) g += (13 - s.p[h].length) * 3;
    for (let p = 0; p < 7; p++) {
      const c = s.p[p];
      if (!c.length) g -= 3;
      for (let i = 0; i < c.length; i++) {
        if (c[i] < 0) { g += 6; continue; }
        if (i && c[i - 1] >= 0 && !alternates(c[i], c[i - 1])) g += 2;
        for (let j = 0; j < i; j++) if (suit(c[j]) === suit(c[i]) && rank(c[j]) < rank(c[i])) g += 1;
        if (goes(s, c[i])) g += c.length - 1 - i;
      }
    }
    return g;
  },
  key: (s) => `${s.p.slice(0, 7).map(text).sort().join(' ')}|${range(4).map((h) => s.p[HOME + h].length).join()}`,
};
