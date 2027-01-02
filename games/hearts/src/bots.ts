// The computer players. They get a `View`, so they know no more than a person in their seat would.
import { Core } from 'syndroo/wasm';
import { Rng } from '../../../shared/engine';
import * as plain from './mind';
import { WASM } from './mind.wasm';
import { FIRST, HEARTS, HOUSE, QUEEN, SPADES, best, legal, likes, next, rank, score, suit, sum, took, type Act, type Card, type Play, type View } from './rules';

export interface Skill {
  /** How often it plays just any card. */
  slips: number;
  /** Whether it remembers what has been played. */
  counts: boolean;
  /** How many deals of the unknown cards it plays to the end before it chooses. 0 is none. */
  dreams: number;
}
export const SKILLS: Skill[] = [
  { slips: 0.25, counts: false, dreams: 0 },
  { slips: 0.04, counts: true, dreams: 0 },
  { slips: 0, counts: true, dreams: 100 },
];

/** What to give away: high spades that nothing covers, high cards, and what leaves a suit empty. */
export function giving(hand: readonly Card[], n = HOUSE.pass): Card[] {
  const of = [0, 1, 2, 3].map((s) => hand.filter((c) => suit(c) === s)), low = of[SPADES].filter((c) => c < QUEEN).length;
  const danger = (c: Card) => {
    const s = suit(c), r = rank(c);
    if (s === SPADES) return c < QUEEN ? -10 : low >= 4 ? -2 : 30 - low * 3 + (c === QUEEN ? 3 : 0);
    const small = of[s].filter((x) => rank(x) < 5).length;
    return r - small * 1.8 + (s === HEARTS ? 2.5 : 0) + (of[s].length <= 3 && s !== HEARTS ? 4 - of[s].length : 0);
  };
  return [...hand].sort((a, b) => danger(b) - danger(a)).slice(0, n);
}

/** Deals the cards I cannot see to the others, so that it fits what they have shown. */
function dream(v: View, unknown: readonly Card[], empty: boolean[][], sure: Map<Card, number>, rng: Rng): Card[][] {
  for (let tries = 0; ; tries++) {
    const hands: Card[][] = [[], [], [], []], need = [...v.counts];
    hands[v.me] = [...v.hand];
    need[v.me] = 0;
    for (const [c, p] of sure) { hands[p].push(c); need[p]--; }
    const rest = unknown.filter((c) => !sure.has(c)).map((c) => ({ c, who: [0, 1, 2, 3].filter((p) => p !== v.me && (tries > 30 || !empty[p][suit(c)])), k: rng.next() })).sort((a, b) => a.who.length - b.who.length || a.k - b.k);
    let ok = true;
    for (const { c, who } of rest) {
      const can = who.filter((p) => need[p] > 0), all = can.reduce((n, p) => n + need[p], 0);
      if (!all) { ok = false; break; }
      let r = rng.next() * all, i = 0;
      while ((r -= need[can[i]]) >= 0 && i < can.length - 1) i++;
      hands[can[i]].push(c); need[can[i]]--;
    }
    if (ok) return hands;
  }
}
/** mind.ts, as WebAssembly or as it stands. */
export const mind = new Core(WASM, plain, (f) => f.init());
/** Its functions, with what is on the table in front of them and what is out of play. */
function table(v: View, gone: readonly Card[], had: readonly number[]): typeof mind.f {
  const { f } = mind;
  f.house(HOUSE.queen, +HOUSE.queenBreaks, +HOUSE.firstTrick);
  f.clear(v.tricks.length, +v.broken);
  for (const c of gone) f.out(c);
  for (const x of v.trick) f.lies(x.seat, x.card);
  had.forEach((n, p) => f.has(p, n));
  return f;
}

function think(v: View, may: readonly Card[], dreams: number, rng: Rng): Card {
  const seen = [...v.tricks.flatMap((t) => t.plays), ...v.trick], gone = new Uint8Array(52), empty = [0, 1, 2, 3].map(() => [false, false, false, false]);
  for (const x of seen) gone[x.card] = 1;
  for (const t of [...v.tricks.map((x) => x.plays), v.trick]) for (const x of t) if (suit(x.card) !== suit(t[0].card)) empty[x.seat][suit(t[0].card)] = true;
  const unknown = Array.from({ length: 52 }, (_, c) => c).filter((c) => !gone[c] && !v.hand.includes(c)), sure = new Map<Card, number>();
  for (const c of v.given ?? []) if (unknown.includes(c)) sure.set(c, v.to);
  const had = took(v.tricks), some = had.map((n, p) => (n ? p : -1)).filter((p) => p >= 0);
  /** Whether I could still get them all, and who else seems to be after them. */
  const mine = some.every((p) => p === v.me), other = some.length === 1 && some[0] !== v.me && had[some[0]] >= 6 ? some[0] : -1;
  const avoid = may.map(() => 0), hunt = may.map(() => 0);
  const f = table(v, seen.map((x) => x.card), had);
  for (let n = 0; n < dreams; n++) {
    f.gather();
    dream(v, unknown, empty, sure, rng).forEach((h, p) => { for (const c of h) f.hold(p, c); });
    may.forEach((c, i) => { avoid[i] += f.play(v.me, c, 0, other); if (mine) hunt[i] += f.play(v.me, c, 1, other); });
  }
  // Going after all of them has to look clearly better, because the others will notice.
  let b = 0, low = Infinity;
  may.forEach((_, i) => { const x = Math.min(avoid[i], mine ? hunt[i] + dreams * 3 : Infinity); if (x < low) { low = x; b = i; } });
  return may[b];
}

/** What a computer player does in this seat. The same seed gives the same answer. */
export function decide(v: View, skill: Skill, seed: number): Act {
  const rng = new Rng(seed), slip = rng.next() < skill.slips;
  if (v.phase === 'pass') {
    if (!slip) return { do: 'pass', cards: giving(v.hand) };
    return { do: 'pass', cards: v.hand.map((c) => ({ c, k: rng.next() })).sort((a, b) => a.k - b.k).slice(0, HOUSE.pass).map((x) => x.c) };
  }
  const may = legal(v.hand, v.trick, !v.tricks.length, v.broken);
  if (may.length === 1) return { do: 'play', card: may[0] };
  if (slip) return { do: 'play', card: may[Math.floor(rng.next() * may.length)] };
  if (skill.dreams) return { do: 'play', card: think(v, may, skill.dreams, rng) };
  const f = table(v, [...(skill.counts ? v.tricks.flatMap((t) => t.plays) : []), ...v.trick].map((x) => x.card), skill.counts ? took(v.tricks) : []);
  for (const c of v.hand) f.hold(v.me, c);
  return { do: 'play', card: f.simply(v.me) };
}
/** Why a card is a good one, for the hint: the page has the words. */
export type Why = 'only' | 'first' | 'queen' | 'under' | 'free' | 'must' | 'throw' | 'low' | 'high' | 'viral';
export function hint(v: View, seed = 1): { cards: Card[]; why: Why } {
  if (v.phase === 'pass') return { cards: giving(v.hand), why: 'throw' };
  const a = decide(v, SKILLS[2], seed) as { card: Card }, c = a.card, may = legal(v.hand, v.trick, !v.tricks.length, v.broken), t = v.trick;
  const on = sum(t.map((x) => x.card)), w = t.length ? t[best(t)].card : -1, takes = !t.length || (suit(c) === suit(w) && c > w), n = took(v.tricks);
  const why: Why = c === FIRST ? 'first' : may.length === 1 ? 'only' : n[v.me] > 13 && n.every((x, p) => p === v.me || !x) && takes ? 'viral' : !t.length ? (rank(c) > 7 ? 'high' : 'low') : suit(c) !== suit(t[0].card) ? (c === QUEEN ? 'queen' : 'throw') : !takes ? (c === QUEEN ? 'queen' : 'under') : t.length === 3 && !on ? 'free' : 'must';
  return { cards: [c], why };
}
