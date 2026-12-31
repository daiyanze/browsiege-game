// The rules of Hearts: four players, thirteen tricks, and nobody wants a like.
// Seat 1 sits to the right of seat 0, 2 opposite and 3 to the left. Play goes clockwise, so it passes on to the left.
import { Rng } from '../../../shared/engine';

/** Suit times 13 plus rank. Suits as in cards.ts: hearts, diamonds, spades, clubs. Ranks from the two up to the ace. */
export type Card = number;
export const SIGNS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;
export const HEARTS = 0, SPADES = 2, CLUBS = 3;
export const suit = (c: Card) => Math.floor(c / 13), rank = (c: Card) => c % 13;
export const QUEEN: Card = SPADES * 13 + 10, FIRST: Card = CLUBS * 13;
/** What is settled at this table, where people elsewhere play otherwise. */
export const HOUSE = {
  /** A game ends when somebody has this many likes. */
  limits: [50, 100],
  /** The queen of spades counts as many likes as all hearts together. */
  queen: 13,
  /** Whether hearts and the queen may fall in the first trick. */
  firstTrick: false,
  /** Whether the queen of spades opens the hearts too. */
  queenBreaks: false,
  /** How many cards change hands before a round. */
  pass: 3,
};
export let ALL = 13 + HOUSE.queen;
/** For a mod, before anything has begun. */
export function tune(house: Partial<typeof HOUSE> = {}): void { Object.assign(HOUSE, house); ALL = 13 + HOUSE.queen; }
export const likes = (c: Card) => (suit(c) === HEARTS ? 1 : c === QUEEN ? HOUSE.queen : 0);
export const sum = (cards: readonly Card[]) => cards.reduce((n, c) => n + likes(c), 0);
export const next = (p: number) => (p + 3) % 4;
/** How far away the one sits who gets my cards: left, right, opposite, nobody, and again. */
const WAYS = [3, 1, 2, 0];

export interface Play { seat: number; card: Card }
export interface Trick { plays: Play[]; winner: number }
/** How a round ended: what everybody took, what is written down for it, and who got famous, if anybody. */
export interface Round { took: number[]; points: number[]; viral: number }
export interface State {
  seed: number; limit: number; round: number;
  phase: 'pass' | 'play' | 'scored' | 'over';
  hands: Card[][];
  /** What each seat gives away, once it has chosen, and what it got. Kept until the next deal. */
  given: (Card[] | null)[]; got: Card[][];
  /** The cards on the table, in the order they fell, and every trick before. */
  trick: Play[]; tricks: Trick[];
  broken: boolean; ask: number;
  rounds: Round[]; total: number[];
}
export type Act = { do: 'pass'; cards: Card[] } | { do: 'play'; card: Card };
/** What one seat may know. The computer gets no more, and later nobody else in the network does. */
export interface View {
  me: number; limit: number; round: number; phase: State['phase'];
  hand: Card[]; counts: number[]; to: number; given: Card[] | null; got: Card[]; chosen: boolean[];
  trick: Play[]; tricks: Trick[]; broken: boolean; ask: number; rounds: Round[]; total: number[];
}

/** The place of the winner in a trick. */
export function best(plays: readonly Play[]): number {
  let w = 0;
  for (let i = 1; i < plays.length; i++) if (suit(plays[i].card) === suit(plays[0].card) && plays[i].card > plays[w].card) w = i;
  return w;
}
/** The cards of this hand that may be played now. */
export function legal(hand: readonly Card[], trick: readonly Play[], first: boolean, broken: boolean): Card[] {
  const or = (some: Card[]) => (some.length ? some : [...hand]);
  if (!trick.length) return first ? hand.filter((c) => c === FIRST) : broken ? [...hand] : or(hand.filter((c) => suit(c) !== HEARTS));
  const same = hand.filter((c) => suit(c) === suit(trick[0].card));
  if (same.length) return same;
  return first && !HOUSE.firstTrick ? or(hand.filter((c) => !likes(c))) : [...hand];
}
/** What is written down when these likes were taken: all of them turn into none, and everybody else gets them. */
export function score(took: readonly number[]): Round {
  const viral = took.indexOf(ALL);
  return { took: [...took], points: viral < 0 ? [...took] : took.map((_, p) => (p === viral ? 0 : ALL)), viral };
}

export class Game {
  constructor(readonly s: State) {}
  static start(seed: number, limit = HOUSE.limits[0]): Game {
    const g = new Game({ seed, limit, round: -1, phase: 'scored', hands: [], given: [], got: [], trick: [], tricks: [], broken: false, ask: -1, rounds: [], total: [0, 0, 0, 0] });
    g.deal();
    return g;
  }
  /** Known hands, for the tests: at play, unless `way` says that cards are passed. */
  static of(hands: Card[][], round = 3, total = [0, 0, 0, 0]): Game {
    const g = Game.start(1);
    Object.assign(g.s, { hands: hands.map((h) => [...h]), round, total: [...total], phase: 'pass', given: [null, null, null, null] });
    if (!WAYS[round % 4]) g.open();
    return g;
  }
  /** Deals the next round. */
  deal(): boolean {
    const s = this.s;
    if (s.phase !== 'scored') return false;
    s.round++;
    const rng = new Rng((s.seed * 7919 + s.round * 104729) | 0), deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    Object.assign(s, { hands: [0, 1, 2, 3].map((p) => deck.slice(p * 13, p * 13 + 13).sort((a, b) => a - b)), given: [null, null, null, null], got: [[], [], [], []], trick: [], tricks: [], broken: false, ask: -1, phase: 'pass' });
    if (!WAYS[s.round % 4]) this.open();
    return true;
  }
  private open(): void { this.s.phase = 'play'; this.s.ask = Math.max(0, this.s.hands.findIndex((h) => h.includes(FIRST))); }
  /** Who gets the cards of this seat, or itself when none are passed. */
  to(p: number): number { return (p + WAYS[this.s.round % 4]) % 4; }
  /** What this seat may play. Empty when it is not its turn. */
  moves(p: number): Card[] { const s = this.s; return s.phase === 'play' && s.ask === p ? legal(s.hands[p], s.trick, !s.tricks.length, s.broken) : []; }

  /** Does it, or gives false and changes nothing. */
  act(p: number, a: Act): boolean {
    const s = this.s;
    if (a.do === 'pass') {
      if (s.phase !== 'pass' || s.given[p] || a.cards.length !== HOUSE.pass || new Set(a.cards).size !== HOUSE.pass || a.cards.some((c) => !s.hands[p].includes(c))) return false;
      s.given[p] = [...a.cards];
      // All at once, so that nobody gives away what they have just got.
      if (s.given.every(Boolean)) {
        for (let q = 0; q < 4; q++) s.got[this.to(q)] = s.given[q]!;
        s.hands = s.hands.map((h, q) => [...h.filter((c) => !s.given[q]!.includes(c)), ...s.got[q]].sort((x, y) => x - y));
        this.open();
      }
      return true;
    }
    if (!this.moves(p).includes(a.card)) return false;
    s.hands[p] = s.hands[p].filter((c) => c !== a.card);
    s.trick.push({ seat: p, card: a.card });
    if (suit(a.card) === HEARTS || (HOUSE.queenBreaks && a.card === QUEEN)) s.broken = true;
    if (s.trick.length < 4) { s.ask = next(p); return true; }
    const winner = s.trick[best(s.trick)].seat;
    s.tricks.push({ plays: s.trick, winner });
    s.trick = [];
    s.ask = winner;
    if (s.tricks.length === 13) {
      const r = score(took(s.tricks));
      s.rounds.push(r);
      s.total = s.total.map((n, q) => n + r.points[q]);
      s.phase = Math.max(...s.total) >= s.limit ? 'over' : 'scored';
      s.ask = -1;
    }
    return true;
  }
  /** Those with the fewest likes. More than one if they are level. */
  winners(): number[] { const low = Math.min(...this.s.total); return [0, 1, 2, 3].filter((p) => this.s.total[p] === low); }
}
/** The likes everybody has taken in these tricks. */
export function took(tricks: readonly Trick[]): number[] {
  const n = [0, 0, 0, 0];
  for (const t of tricks) n[t.winner] += sum(t.plays.map((x) => x.card));
  return n;
}
export function view(g: Game, p: number): View {
  const s = g.s;
  return structuredClone({ me: p, limit: s.limit, round: s.round, phase: s.phase, hand: s.hands[p], counts: s.hands.map((h) => h.length), to: g.to(p), given: s.given[p], got: s.phase === 'pass' ? [] : s.got[p], chosen: s.given.map(Boolean), trick: s.trick, tricks: s.tricks, broken: s.broken, ask: s.ask, rounds: s.rounds, total: s.total });
}
