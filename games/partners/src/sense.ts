// What a computer player makes of its cards, of who belongs to whom, and of a move. The sums are in mind.ts, and here they are told what a
// seat sees. No looking ahead: that is in bots.ts.
import { Core } from 'syndroo/wasm';
import * as plain from './mind';
import { WASM } from './mind.wasm';
import { HOUSE, REDS, RULES, beats, combos, read, type Card, type Rule, type View } from './rules';

/** mind.ts, as WebAssembly or as it stands. */
export const mind = new Core(WASM, plain);
const SEATS = [0, 1, 2, 3], PHASES = ['show', 'raise', 'yield', 'play', 'fork', 'hook', 'over'];

/**
 * A hand of fewer rounds than this doubles, by how many red tens it holds. The holders win more often and lose less, so they
 * dare to with worse hands. They would gain with worse ones still, but then the sides would hardly ever be a secret.
 */
export const DOUBLE: Record<Rule, [number, number, number]> = { classic: [2.9, 3.2, 3.8], bounty: [2.9, 2.9, 3.2], even: [2.9, 2.9, 2.9] };

// ---- what a move is worth -------------------------------------------------------------------------
/** Found by letting computer players play each other in teams, see tools/tune.mjs. */
export const W = {
  /** Keeping the strong cards: bombs, fours, both red tens. */
  keep: 1.95, keepLead: 0.9,
  /** Leading: many cards at once, and low ones. */
  many: 0.27, low: 0.09,
  /** Leading what somebody could go out on: the next foe, a later foe, the next partner. */
  blockNext: 3.8, blockLater: 0.74, feed: 0.23,
  /** Beating a foe, beating a partner, and one who is nearly out at that, or goes out as soon as nobody beats them. */
  beat: 0.22, spare: 0.64, near: 0.08, last: 1,
  /** A foe with two cards left, four, seven. */
  rush2: 2.6, rush4: 1.05, rush7: 0.15,
  /** Having the lead with a hand that is soon played. */
  tempo: 0.82,
  /** Covering a partner's weak cards before a foe who is nearly out. */
  cover: 1.28,
  /** The strong cards are for a partner who is nearly out. */
  help: 0.13,
  /** How high a card is laid without need. */
  waste: 0.06,
};
export type Weights = typeof W;
export interface Move { cards: Card[] | null; worth: number }

/** Tells the sums everything this seat sees but its cards, and gives them. They keep one position only, so this comes before every question. */
export function tell(v: View, w: Weights = W): typeof mind.f {
  const { f } = mind;
  f.house(HOUSE.run, HOUSE.runs, HOUSE.each, HOUSE.spring);
  f.rules(RULES.indexOf(v.rule), DOUBLE[v.rule][1], DOUBLE[v.rule][2]);
  Object.values(w).forEach((n, i) => f.weight(i, n));
  f.clear(PHASES.indexOf(v.phase), v.passes, +v.open, v.times, v.first, v.bold);
  f.tens(v.reds[0], v.reds[1], +v.played.includes(REDS[0]), +v.played.includes(REDS[1]));
  if (v.top) { for (const c of v.top.cards) f.take(c); f.top(v.top.seat); }
  v.count.forEach((n, p) => f.counts(p, n));
  v.met.forEach((m, p) => m.forEach((n, i) => f.met(p, i, n)));
  for (const p of v.out) f.gone(p);
  return f;
}
/** The same with its cards, ready to be asked. */
function asked(v: View, w?: Weights): typeof mind.f { const f = tell(v, w); for (const c of v.hand) f.hold(v.me, c); f.ask(v.me); return f; }

/** The fewest rounds a hand needs, as well as a player can see it. */
export function rounds(hand: readonly Card[]): number { const { f } = mind; for (const c of hand) f.take(c); return f.need(); }
/** How likely a red ten that nobody has seen yet is with each of the others. */
export function holders(v: View): number[] { const f = asked(v); return SEATS.map((p) => f.holds(p)); }
/** How likely everybody is on the other side, from 0 to 1. Only from what this seat may know. */
export function foes(v: View): number[] { const f = asked(v); return SEATS.map((p) => f.side(p)); }
export const foe = (v: View, p: number): number => foes(v)[p];
/** All moves and what they are worth, in no order. `null` is to pass. */
export function weigh(v: View, w: Weights = W): Move[] {
  const on = v.top && read(v.top.cards)!, f = asked(v, w), out: Move[] = [];
  for (const cards of combos(v.hand)) { if (on && !beats(read(cards)!, on)) continue; for (const c of cards) f.take(c); out.push({ cards, worth: f.worth() }); }
  if (on) out.push({ cards: null, worth: 0 });
  return out;
}
