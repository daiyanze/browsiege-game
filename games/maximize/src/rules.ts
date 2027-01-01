// The rules of the card game where the two is highest and whoever is out of cards first wins. No page, no computer players.
import { Rng } from '../../../shared/engine';

/** rank * 4 + suit: the higher number is the higher card. */
export type Card = number;
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'] as const;
/** From low to high: diamonds, clubs, hearts, spades. */
export const SUITS = 'dchs';
export const TWO = 12;
export const rank = (c: Card) => c >> 2;
export const suit = (c: Card) => c & 3;
/** The three of diamonds. It is in the first play of a match. */
export const LOWEST: Card = 0;
/** What is ours to decide: when a match ends, and from how many cards on each costs double. All thirteen cost triple. */
export const HOUSE = { goal: 30, double: 10 };

/** Kinds of five beat each other in this order. */
export const FIVES = ['straight', 'flush', 'house', 'four', 'royal'] as const;
export type Five = (typeof FIVES)[number];
export type Kind = 'single' | 'pair' | 'three' | Five;
/** `high` is compared within a kind. */
export interface Combo { kind: Kind; n: number; high: number }

export function read(cards: readonly Card[]): Combo | null {
  const c = [...cards].sort((a, b) => a - b), n = c.length, last = c[n - 1], r = c.map(rank);
  if (n === 1) return { kind: 'single', n, high: last };
  if (n === 2 || n === 3) return r[0] === r[n - 1] ? { kind: n === 2 ? 'pair' : 'three', n, high: last } : null;
  if (n !== 5) return null;
  const flush = c.every((x) => suit(x) === suit(last)), straight = r[4] < TWO && r.every((x, i) => x === r[0] + i);
  if (flush || straight) return { kind: flush && straight ? 'royal' : flush ? 'flush' : 'straight', n, high: last };
  // Four and one, or three and two. The middle card is always one of the many.
  const many = r.filter((x) => x === r[2]).length, kinds = new Set(r).size;
  return kinds === 2 ? { kind: many === 4 ? 'four' : 'house', n, high: r[2] } : null;
}
export function beats(a: Combo, b: Combo): boolean {
  if (a.n !== b.n) return false;
  const d = FIVES.indexOf(a.kind as Five) - FIVES.indexOf(b.kind as Five);
  return d ? d > 0 : a.high > b.high;
}
/** Everything a hand can lay, as far as it makes a difference: of cards that count the same, the lowest are taken. */
export function combos(hand: readonly Card[]): Card[][] {
  const h = [...hand].sort((a, b) => a - b), of: Card[][] = RANKS.map(() => []), by: Card[][] = [[], [], [], []], out: Card[][] = h.map((c) => [c]);
  for (const c of h) { of[rank(c)].push(c); by[suit(c)].push(c); }
  for (const g of of) {
    for (let i = 1; i < g.length; i++) for (let j = 0; j < i; j++) out.push([g[j], g[i]]);
    if (g.length > 2) out.push(g.slice(0, 3));
    if (g.length === 4) out.push([g[0], g[1], g[3]], [g[0], g[2], g[3]], [g[1], g[2], g[3]]);
  }
  if (h.length < 5) return out;
  for (let a = 0; a + 4 < TWO; a++) if ([0, 1, 2, 3, 4].every((i) => of[a + i].length)) for (const top of of[a + 4]) out.push([...[0, 1, 2, 3].map((i) => of[a + i][0]), top]);
  for (const g of by) {
    for (let i = 4; i < g.length; i++) out.push([...g.slice(0, 4), g[i]]);
    for (let i = 1; i + 4 < g.length; i++) out.push(g.slice(i, i + 5));
    for (let i = 0; i + 4 < g.length; i++) for (let a = i; a + 4 < g.length || a === i; a++) { const s = [0, 1, 2, 3, 4].map((k) => g.find((c) => rank(c) === rank(g[i]) + k)); if (s.every((c) => c !== undefined) && rank(s[4]!) < TWO) out.push(s as Card[]); break; }
  }
  for (const g of of) {
    if (g.length > 2) for (const p of of) if (p !== g && p.length > 1) out.push([...g.slice(0, 3), p[0], p[1]]);
    if (g.length === 4) for (const c of h) if (!g.includes(c)) out.push([...g, c]);
  }
  const seen = new Set<string>();
  return out.filter((c) => { const k = c.sort((a, b) => a - b).join(); return !seen.has(k) && !!seen.add(k); });
}
/** What the cards that are left cost. */
export const cost = (n: number) => (n === 13 ? 3 : n >= HOUSE.double ? 2 : 1) * n;

export type Act = { do: 'play'; cards: Card[] } | { do: 'no' };
export interface Said { seat: number; act: 'play' | 'no' | 'lead'; cards?: Card[] }
export interface State {
  seed: number;
  hands: Card[][];
  /** Whose turn it is. */
  ask: number;
  top: { seat: number; cards: Card[] } | null;
  /** Whether the lowest card must be in the next play. */
  opens: boolean;
  played: Card[];
  log: Said[];
  /** Who is out, and what everybody pays. */
  end: { winner: number; points: number[] } | null;
}
/** What one seat may know. */
export interface View { me: number; hand: Card[]; count: number[]; top: State['top']; opens: boolean; played: Card[] }
export const view = (g: Game, me: number): View => ({ me, hand: g.s.hands[me], count: g.s.hands.map((h) => h.length), top: g.s.top, opens: g.s.opens, played: g.s.played });
/** Whether the next player has one card left, so that a single must be the highest one. */
export const pressed = (v: View) => v.count[(v.me + 1) % 4] === 1;

/** Whether a seat may lay these now. */
export function fits(v: View, cards: readonly Card[]): boolean {
  const c = read(cards);
  if (!c || new Set(cards).size !== cards.length || !cards.every((x) => v.hand.includes(x))) return false;
  if (v.opens && !cards.includes(LOWEST)) return false;
  if (v.top && !beats(c, read(v.top.cards)!)) return false;
  return c.kind !== 'single' || !pressed(v) || c.high === Math.max(...v.hand);
}
export const moves = (v: View): Card[][] => combos(v.hand).filter((c) => fits(v, c));

export class Game {
  /** Only thought of by a computer player. */
  trial = false;
  constructor(public s: State) {}
  /** `lead` begins. Without it, whoever has the lowest card, and with that card. */
  static deal(seed: number, lead = -1): Game {
    const d = Array.from({ length: 52 }, (_, i) => i), rng = new Rng(seed);
    for (let i = 51; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return Game.of([0, 1, 2, 3].map((p) => d.slice(p * 13, p * 13 + 13)), lead, seed);
  }
  static of(hands: Card[][], lead = -1, seed = 0): Game {
    const ask = lead < 0 ? Math.max(0, hands.findIndex((h) => h.includes(LOWEST))) : lead;
    return new Game({ seed, hands: hands.map((h) => [...h].sort((a, b) => a - b)), ask, top: null, opens: lead < 0 && hands.some((h) => h.includes(LOWEST)), played: [], log: [], end: null });
  }
  /** False if it is not allowed. */
  act(seat: number, a: Act): boolean {
    const s = this.s;
    if (s.end || seat !== s.ask) return false;
    if (a.do === 'play') {
      if (!fits(view(this, seat), a.cards)) return false;
      const cards = [...a.cards].sort((x, y) => x - y);
      s.hands[seat] = s.hands[seat].filter((c) => !cards.includes(c));
      s.played.push(...cards);
      s.top = { seat, cards };
      s.opens = false;
      s.log.push({ seat, act: 'play', cards });
      if (!s.hands[seat].length) { s.end = { winner: seat, points: s.hands.map((h) => cost(h.length)) }; return true; }
    } else {
      if (!s.top) return false;
      s.log.push({ seat, act: 'no' });
    }
    s.ask = (seat + 1) % 4;
    // It has gone round: nobody wanted to beat it, so whoever laid it begins again.
    if (s.top && s.ask === s.top.seat) { s.top = null; s.log.push({ seat: s.ask, act: 'lead' }); }
    return true;
  }
}
/** A match goes on until somebody has paid this much. Whoever has paid least wins it, and that may be more than one. */
export const winners = (total: readonly number[]): number[] => total.flatMap((n, p) => (n === Math.min(...total) ? [p] : []));
