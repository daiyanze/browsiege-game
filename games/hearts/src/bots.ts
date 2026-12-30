// The computer players. They get a `View`, so they know no more than a person in their seat would.
import { Rng } from '../../../shared/engine';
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
  { slips: 0, counts: true, dreams: 20 },
];

/** Where a round stands, as light as it can be: hard players run through thousands of these. */
interface Desk { hands: Card[][]; trick: Play[]; done: number; broken: boolean; took: number[]; gone: Uint8Array }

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

/** One card by rule of thumb. `hunts` wants every like instead of none. `gone` are the cards that are known to be out of play. */
function thumb(d: Desk, p: number, may: readonly Card[], hunts: boolean, gone: Uint8Array): Card {
  if (may.length === 1) return may[0];
  const hand = d.hands[p], mine = (c: Card) => hand.includes(c);
  /** Cards of a suit that others still hold, above and below this one. */
  const around = (c: Card) => { let up = 0, down = 0; const s = suit(c) * 13; for (let i = s; i < s + 13; i++) if (!gone[i] && i !== c && !mine(i)) { if (i > c) up++; else down++; } return [up, down]; };
  const pick = (f: (c: Card) => number) => { let b = may[0], v = Infinity; for (const c of may) { const x = f(c); if (x < v) { v = x; b = c; } } return b; };
  const queen = !gone[QUEEN] && !mine(QUEEN);
  // Somebody who alone has likes, and more than a few, may be about to get all of them.
  const alone = d.took.findIndex((n) => n > 5), fears = alone >= 0 && alone !== p && d.took.every((n, q) => q === alone || !n);
  if (!d.trick.length) {
    if (hunts) return pick((c) => around(c)[0] * 10 - rank(c));
    return pick((c) => {
      const [up, down] = around(c), s = suit(c), all = up + down, take = !up ? 1 : (down / all) ** 2 * 0.7;
      // The fewer of a suit there are, the more likely somebody throws likes on it.
      const worth = 0.6 + (all < 3 ? 6 : all < 6 ? 2.5 : 0) + (s === HEARTS ? 3 : 0);
      let v = take * worth;
      if (s === SPADES && queen) v += c > QUEEN ? 9 : -1.2;
      if (c === QUEEN) v += 12 * (up ? take : 1) + 4;
      return v - rank(c) * 0.01;
    });
  }
  const w = d.trick[best(d.trick)].card, s = suit(d.trick[0].card), last = d.trick.length === 3, on = d.trick.reduce((n, x) => n + likes(x.card), 0);
  if (suit(may[0]) === s) {
    const under = may.filter((c) => c < w), over = may.filter((c) => c > w), top = (l: readonly Card[]) => l[l.length - 1];
    if (hunts) return over.length ? (last ? over[0] : top(over)) : may[0];
    // A few likes are a small price for spoiling it.
    if (fears && on && on < 5 && over.length) return top(over);
    if (under.includes(QUEEN)) return QUEEN;
    const safe = (l: readonly Card[]) => l.filter((c) => c !== QUEEN && !(s === SPADES && queen && !last && c > QUEEN));
    if (last && !on) return top(safe(may)) ?? may[0];
    if (under.length) return top(under);
    if (last) return top(safe(over)) ?? over[0];
    return safe(over)[0] ?? over.find((c) => c !== QUEEN) ?? over[0];
  }
  if (hunts) return pick((c) => rank(c) + likes(c) * 5);
  const feeds = fears && d.trick[best(d.trick)].seat === alone;
  if (may.includes(QUEEN) && !feeds) return QUEEN;
  // Whoever is after all likes gets none from me, and I keep my high hearts to take one.
  if (feeds) { const none = may.filter((c) => !likes(c)); if (none.length) return pick((c) => (none.includes(c) ? rank(c) : 99)); return may[0]; }
  return pick((c) => { const [up, down] = around(c), t = suit(c); return -(down * 1.1 - up * 0.4 + (t === HEARTS ? 3 : 0) + (t === SPADES && queen && c > QUEEN ? 20 : 0) + rank(c) * 0.05); });
}
function lay(d: Desk, p: number, card: Card): number {
  const h = d.hands[p];
  h.splice(h.indexOf(card), 1);
  d.trick.push({ seat: p, card });
  d.gone[card] = 1;
  if (suit(card) === HEARTS || (HOUSE.queenBreaks && card === QUEEN)) d.broken = true;
  if (d.trick.length < 4) return next(p);
  const w = d.trick[best(d.trick)].seat;
  d.took[w] += sum(d.trick.map((x) => x.card));
  d.trick = []; d.done++;
  return w;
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
    if (ok) return hands.map((h) => h.sort((a, b) => a - b));
  }
}
/** How bad a round's end is for me: my own, against what the others get on average. */
const loss = (n: readonly number[], me: number) => { const p = score(n).points; return p[me] - (p[0] + p[1] + p[2] + p[3] - p[me]) / 3; };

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
  for (let n = 0; n < dreams; n++) {
    const hands = dream(v, unknown, empty, sure, rng);
    for (const [plan, worth] of [[false, avoid], [true, hunt]] as const) {
      if (plan && !mine) continue;
      may.forEach((c, i) => {
        const d: Desk = { hands: hands.map((h) => [...h]), trick: [...v.trick], done: v.tricks.length, broken: v.broken, took: [...had], gone: gone.slice() };
        let p = lay(d, v.me, c);
        while (d.done < 13) p = lay(d, p, thumb(d, p, legal(d.hands[p], d.trick, !d.done, d.broken), p === v.me ? plan : p === other, d.gone));
        worth[i] += loss(d.took, v.me);
      });
    }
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
  const gone = new Uint8Array(52);
  if (skill.counts) for (const t of v.tricks) for (const x of t.plays) gone[x.card] = 1;
  for (const x of v.trick) gone[x.card] = 1;
  const hands: Card[][] = [[], [], [], []];
  hands[v.me] = [...v.hand];
  return { do: 'play', card: thumb({ hands, trick: v.trick, done: v.tricks.length, broken: v.broken, took: skill.counts ? took(v.tricks) : [0, 0, 0, 0], gone }, v.me, may, false, gone) };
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
