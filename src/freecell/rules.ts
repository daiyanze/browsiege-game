// The patience with four spare places: the rules on their own, without a page.
import { Rng } from '../engine';

/** suit * 13 + rank. Suits: hearts, diamonds, spades, clubs. Rank 0 is the ace, 12 the king. */
export type Card = number;
export const rank = (c: Card) => c % 13;
export const suit = (c: Card) => (c / 13) | 0;
export const isRed = (c: Card) => c < 26;
/** Whether `c` may lie on `on` in a column. */
export const fits = (c: Card, on: Card) => rank(on) === rank(c) + 1 && isRed(on) !== isRed(c);

/** An empty spare place is -1. `home` counts what each suit has put away. */
export interface State { cols: Card[][]; cells: Card[]; home: number[] }
/** `to` is a column, or a spare place, or home. `n` cards go together, `card` is the one that lies highest up the column. */
export interface Move { card: Card; to: number | 'cell' | 'home'; n: number }

export function deal(no: number, spare: number): State {
  const deck = new Rng(no).shuffle([...Array(52).keys()]);
  const cols: Card[][] = Array.from({ length: 8 }, () => []);
  deck.forEach((c, i) => cols[i % 8].push(c));
  return { cols, cells: Array(spare).fill(-1), home: [0, 0, 0, 0] };
}
export const copy = (s: State): State => ({ cols: s.cols.slice(), cells: s.cells.slice(), home: s.home.slice() });
export const won = (s: State) => s.home.every((n) => n === 13);
export const free = (s: State) => s.cells.reduce((n, c) => n + +(c < 0), 0);
const goesHome = (s: State, c: Card) => rank(c) === s.home[suit(c)];

/** How many cards at the end of a column hang together. */
export function run(col: readonly Card[]): number {
  let n = col.length ? 1 : 0;
  while (n < col.length && fits(col[col.length - n], col[col.length - n - 1])) n++;
  return n;
}
/** How many cards can go together: each could go by itself over the empty places. */
export function most(s: State, toEmpty: boolean): number {
  const empty = s.cols.reduce((n, c) => n + +!c.length, 0) - +toEmpty;
  return (free(s) + 1) << Math.max(0, empty);
}

export type Place = { at: 'col'; col: number; i: number } | { at: 'cell'; i: number } | { at: 'home' };
export function find(s: State, c: Card): Place {
  const i = s.cells.indexOf(c);
  if (i >= 0) return { at: 'cell', i };
  for (let col = 0; col < 8; col++) { const k = s.cols[col].indexOf(c); if (k >= 0) return { at: 'col', col, i: k }; }
  return { at: 'home' };
}
/** How many cards move with this one, 0 if it cannot be taken. */
export function taken(s: State, c: Card): number {
  const p = find(s, c);
  if (p.at === 'home') return 0;
  if (p.at === 'cell') return 1;
  const n = s.cols[p.col].length - p.i;
  return n <= run(s.cols[p.col]) ? n : 0;
}
export function legal(s: State, c: Card, to: Move['to']): boolean {
  const n = taken(s, c), p = find(s, c);
  if (!n) return false;
  if (to === 'home') return n === 1 && goesHome(s, c);
  if (to === 'cell') return n === 1 && p.at === 'col' && free(s) > 0;
  if (p.at === 'col' && p.col === to) return false;
  const d = s.cols[to];
  return d.length ? fits(c, d[d.length - 1]) && n <= most(s, false) : n <= most(s, true);
}
/** Does a move that `legal` has allowed. A chosen spare place may be given. */
export function apply(s: State, m: Move, cell = -1): void {
  const p = find(s, m.card);
  let cards = [m.card];
  if (p.at === 'cell') s.cells[p.i] = -1;
  else if (p.at === 'col') { const c = s.cols[p.col]; cards = c.slice(p.i); s.cols[p.col] = c.slice(0, p.i); }
  if (m.to === 'home') s.home[suit(m.card)]++;
  else if (m.to === 'cell') s.cells[cell >= 0 && s.cells[cell] < 0 ? cell : s.cells.indexOf(-1)] = m.card;
  else s.cols[m.to] = s.cols[m.to].concat(cards);
}

/** Nothing could ever want to lie on it any more, so putting it away never costs the game. */
const done = (s: State, c: Card) => goesHome(s, c) && (rank(c) < 2 || (isRed(c) ? Math.min(s.home[2], s.home[3]) : Math.min(s.home[0], s.home[1])) >= rank(c));
/** The next card that can safely be put away, or -1. */
export function safe(s: State): Card {
  for (const c of s.cells) if (c >= 0 && done(s, c)) return c;
  for (const col of s.cols) { const c = col[col.length - 1]; if (col.length && done(s, c)) return c; }
  return -1;
}
/** Puts away all that is safe, in order. */
export function tidy(s: State): Card[] {
  const out: Card[] = [];
  for (let c = safe(s); c >= 0; c = safe(s)) { apply(s, { card: c, to: 'home', n: 1 }); out.push(c); }
  return out;
}
/** Every column falls: the rest can go home one after the other. Gives that order, or null. */
export function rest(s: State): Card[] | null {
  if (won(s) || s.cols.some((c) => c.some((x, i) => i > 0 && rank(x) > rank(c[i - 1])))) return null;
  const t = copy(s), out: Card[] = [];
  while (!won(t)) {
    const c = [...t.cells, ...t.cols.map((x) => x[x.length - 1] ?? -1)].filter((x) => x >= 0 && goesHome(t, x)).sort((a, b) => rank(a) - rank(b))[0];
    if (c === undefined) return null;
    apply(t, { card: c, to: 'home', n: 1 });
    out.push(c);
  }
  return out;
}

/** Where a card goes when it is just pressed: home, onto a column, into an empty column, to a spare place. */
export function best(s: State, c: Card): Move | null {
  const n = taken(s, c), p = find(s, c);
  if (!n) return null;
  if (legal(s, c, 'home')) return { card: c, to: 'home', n };
  const cols = [...s.cols.keys()].filter((j) => legal(s, c, j));
  const on = cols.filter((j) => s.cols[j].length).sort((a, b) => run(s.cols[b]) - run(s.cols[a]))[0];
  if (on !== undefined) return { card: c, to: on, n };
  // A whole column into an empty one changes nothing.
  const empty = p.at === 'col' && !p.i ? undefined : cols[0];
  if (empty !== undefined && (n > 1 || p.at === 'cell')) return { card: c, to: empty, n };
  if (legal(s, c, 'cell')) return { card: c, to: 'cell', n };
  return empty === undefined ? null : { card: c, to: empty, n };
}
/** Whether anything can be done at all. */
export function stuck(s: State): boolean {
  if (won(s)) return false;
  const all = [...s.cells.filter((c) => c >= 0), ...s.cols.flatMap((c) => c.slice(c.length - run(c)))];
  return !all.some((c) => legal(s, c, 'home') || legal(s, c, 'cell') || s.cols.some((_, j) => legal(s, c, j)));
}
