// What every patience is made of: piles of cards, moves, and what a game has to say about them. No page here.
import { Rng } from '../../../shared/engine';
import type { Quick } from './quick';

/** `c % 52` is suit * 13 + rank; games with several decks count on from there. A card that lies face down is `-1 - c`. */
export type Card = number;
export const face = (c: Card) => (c < 0 ? -1 - c : c) % 52;
export const rank = (c: Card) => face(c) % 13;
export const suit = (c: Card) => (face(c) / 13) | 0;
export const isRed = (c: Card) => face(c) < 26;
/** Down by one, and red on black. */
export const alternates = (c: Card, on: Card) => rank(on) === rank(c) + 1 && isRed(on) !== isRed(c);
export const follows = (c: Card, on: Card) => rank(on) === rank(c) + 1 && suit(on) === suit(c);

/** `n` is for what a game has to count, such as how often the stock was turned over. */
export interface State { p: Card[][]; n: number }
/** From a pile, from this card on, to a pile. A pile to itself is a press on the stock. */
export type Move = [from: number, i: number, to: number];
export type Kind = 'col' | 'cell' | 'home' | 'stock' | 'waste' | 'peak' | 'gone';
/** In columns of the table and in heights of a card. `fan`: how the cards of a pile lie. */
export interface Spot { x: number; y: number; fan?: 'down' | 'three' | 'threeDown' }
/** `wide` columns; `tall` is how many heights of a card it needs at least. */
export interface Table { wide: number; tall: number; spots: Spot[] }

export interface Rules {
  id: string;
  modes: number;
  /** Two cards that go away together, chosen one after the other. */
  pairs?: boolean;
  /** Positions the solver looks at before it gives up. */
  cap: number;
  deal(no: number, mode: number): State;
  kinds(mode: number): Kind[];
  /** The rank the homes begin with, if it is not the ace. */
  first?(s: State): number;
  /** `lying` is a phone on its side. */
  table(mode: number, lying: boolean): Table;
  /** How many cards move with this one, 0 if it cannot be taken. */
  taken(s: State, p: number, i: number, mode: number): number;
  legal(s: State, m: Move, mode: number): boolean;
  /** Does a legal move and what must follow from it. Piles are made anew, never changed. */
  run(s: State, m: Move, mode: number): void;
  /** Where a card goes when it is just pressed. */
  best(s: State, p: number, i: number, mode: number): Move | null;
  /** The next move that can never cost the game, or null. */
  safe?(s: State, mode: number): Move | null;
  /** When nothing is left to think about: all moves to the end. */
  finish?(s: State, mode: number): Move[] | null;
  won(s: State): boolean;
  /** Everything that can be done, for the solver. Several moves in one where the first of them decide nothing. */
  tries(s: State, mode: number): Move[][];
  /** Certain signs that it cannot be won any more. Only what is beyond doubt. */
  lost?(s: State): boolean;
  /** How far it seems to be from the end. */
  guess(s: State, mode: number): number;
  /** What a move costs next to that; half a point if not given. */
  step?: number;
  /** A search of its own instead of the one in solve.ts. For games with a very long way. */
  quick?: Quick;
  /** The same for positions that are the same game. */
  key(s: State, mode: number): string;
  /** More than `covered` or `nowhere` about a card that did not move: a word and its numbers. */
  why?(s: State, p: number, i: number, mode: number): [string, ...number[]] | null;
}

/** What the games leave open, and a mod may change: by mode where there are several. */
export const HOUSE = {
  /** Cards that the stock of the classic one and of the one with thirteen aside turns up at once. */
  turn: [1, 3], canfield: 3,
  /** Whether any card may go into an empty column of the classic one, and not only a king. */
  anyEmpty: false,
  /** Spare places. */
  spare: [4, 3, 2],
  /** Whether king and ace are neighbors, with seven columns and with three peaks. */
  golfRound: false, peaksRound: true,
  /** How often the stock of the pyramid is gone through. */
  pyramid: [3, 1],
};

export const shuffled = (no: number, deck: Card[]) => new Rng(no).shuffle(deck);
export const cards = (n: number) => [...Array(n).keys()];
export const range = cards;
export const copy = (s: State): State => ({ p: s.p.slice(), n: s.n });
export const last = <T>(a: readonly T[]): T => a[a.length - 1];
export const down = (c: Card) => (c < 0 ? c : -1 - c);
export const up = (c: Card) => (c < 0 ? -1 - c : c);
/** Moves cards and turns over what comes to light in a column. */
export function shift(s: State, [from, i, to]: Move): void {
  const a = s.p[from];
  s.p[to] = s.p[to].concat(a.slice(i));
  const rest = a.slice(0, i);
  if (rest.length && last(rest) < 0) rest.push(up(rest.pop()!));
  s.p[from] = rest;
}
/** How many cards at the end of a column hang together. */
export function run(col: readonly Card[], fits: (c: Card, on: Card) => boolean): number {
  let n = +(col.length > 0 && last(col) >= 0);
  while (n && n < col.length && col[col.length - n - 1] >= 0 && fits(col[col.length - n], col[col.length - n - 1])) n++;
  return n;
}
/** Does all that is safe, in order. */
export function tidy(g: Rules, s: State, mode: number): Move[] {
  const out: Move[] = [];
  if (g.safe) for (let m = g.safe(s, mode); m; m = g.safe(s, mode)) { g.run(s, m, mode); out.push(m); }
  return out;
}
/** A letter for each card, for keys. */
export const text = (c: readonly Card[]) => String.fromCharCode(...c.map((x) => (x < 0 ? 100 + face(x) : 40 + x % 52)));
/** Every card home, the smallest first, if nothing is in the way. For games that build up by suit. */
export function allHome(g: Rules, s: State, mode: number, from: number[]): Move[] | null {
  const t = copy(s), out: Move[] = [];
  while (!g.won(t)) {
    let m: Move | null = null;
    for (const p of from) {
      const c = t.p[p];
      if (!c.length) continue;
      const b = homeOf(g, t, p, mode);
      if (b && (!m || rank(last(c)) < rank(last(t.p[m[0]])))) m = b;
    }
    if (!m) return null;
    g.run(t, m, mode);
    out.push(m);
  }
  return out;
}
/** The move that takes the last card of a pile home. */
export function homeOf(g: Rules, s: State, p: number, mode: number): Move | null {
  const kinds = g.kinds(mode), i = s.p[p].length - 1;
  for (let h = 0; h < kinds.length; h++) if (kinds[h] === 'home' && g.legal(s, [p, i, h], mode)) return [p, i, h];
  return null;
}
