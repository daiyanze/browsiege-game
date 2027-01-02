// What a computer player makes of its cards, of who belongs to whom, and of a move. No looking ahead: that is in bots.ts.
import { ACE, FOUR, RANKS, TEN, TWO, beats, combos, isRed10, rank, read, type Card, type Combo, type View } from './rules';

// ---- how good a hand is --------------------------------------------------------------------------
/** How many rounds a group costs: a whole one when others will surely beat it, less than none when it wins one. */
function cost(kind: Combo['kind'], high: number, n: number): number {
  switch (kind) {
    case 'single': return high === TWO ? 0.3 : high === ACE ? 0.45 : high === ACE - 1 ? 0.8 : 1.04 - high * 0.012;
    case 'pair': return high === TWO ? 0.2 : high === ACE ? 0.4 : high === ACE - 1 ? 0.65 : 1.02 - high * 0.014;
    case 'run': return 0.95 - n * 0.06 - high * 0.02;
    case 'runs': return 0.6 - n * 0.02 - high * 0.02;
    case 'bomb': return high > TWO ? 0 : 0.2 - high * 0.01;
    case 'four': return -0.25 - high * 0.01;
    case 'reds': return -0.4;
  }
}
const SAME = ['single', 'pair', 'bomb', 'four'] as const;
const memo = new Map<number, number>();
const tally = new Array<number>(RANKS.length).fill(0);
/** Counts the ranks of a hand in `tally`, and gives its red tens. */
function count(hand: readonly Card[]): number {
  if (memo.size > 400_000) memo.clear();
  tally.fill(0);
  let red = 0;
  for (const c of hand) { tally[rank(c)]++; if (isRed10(c)) red++; }
  return red;
}
/** The fewest rounds a hand needs, as well as a player can see it. */
export function rounds(hand: readonly Card[]): number {
  return plan(tally, count(hand));
}
function plan(n: number[], red: number): number {
  let r = 0;
  while (r < n.length && !n[r]) r++;
  if (r === n.length) return 0;
  let key = 0;
  for (let i = r; i < n.length; i++) key = key * 5 + n[i];
  key = key * 3 + red;
  const known = memo.get(key);
  if (known !== undefined) return known;
  let best = Infinity;
  const have = n[r];
  for (let k = 1; k <= have; k++) {
    n[r] -= k;
    best = Math.min(best, cost(SAME[k - 1], r, k) + plan(n, r === TEN ? Math.min(red, have - k) : red));
    n[r] += k;
  }
  if (r === TEN && red === 2) { n[r] -= 2; best = Math.min(best, cost('reds', 0, 2) + plan(n, 0)); n[r] += 2; }
  if (r === FOUR && have >= 2 && n[ACE]) { n[FOUR] -= 2; n[ACE]--; best = Math.min(best, cost('bomb', TWO + 1, 3) + plan(n, red)); n[FOUR] += 2; n[ACE]++; }
  for (let w = 1; w <= 2; w++) {
    let e = r;
    for (; e <= ACE && n[e] >= w; e++) {
      n[e] -= w;
      if (e >= r + 2) best = Math.min(best, cost(w === 1 ? 'run' : 'runs', e, (e - r + 1) * w) + plan(n, r <= TEN && e >= TEN ? Math.min(red, n[TEN]) : red));
    }
    while (--e >= r) n[e] += w;
  }
  memo.set(key, best);
  return best;
}

const SEATS = [0, 1, 2, 3];
// ---- friend or foe --------------------------------------------------------------------------------
/** How much more often somebody of the other side does this to the holder of a red ten than their partner does: lets weak cards be, lets strong ones be, beats weak ones, beats strong ones. As logarithms, from hands of the computer players. */
const SIGNS = [-0.9, -0.27, 0.4, 1.1];
/** How likely a red ten that nobody has seen yet is with each of the others. */
export function holders(v: View): number[] {
  const known = Math.max(...v.reds), has = SEATS.map((p) => (p === v.me || !v.count[p] ? 0 : v.count[p] * (known >= 0 && p !== known ? Math.exp(-v.met[p].reduce((sum, n, i) => sum + n * SIGNS[i], 0)) : 1)));
  const all = has[0] + has[1] + has[2] + has[3] || 1;
  return has.map((n) => n / all);
}
/** How likely everybody is on the other side, from 0 to 1. Only from what this seat may know. */
export function foes(v: View): number[] {
  const [a, b] = v.reds, known = Math.max(a, b), mine = a === v.me || b === v.me;
  if (a >= 0 && b >= 0) return SEATS.map((p) => +((p === a || p === b) !== mine));
  return holders(v).map((h, p) => (p === v.me ? 0 : mine ? 1 - h : p === known ? 1 : known >= 0 ? h : 1 - (1 - h) ** 2));
}
export const foe = (v: View, p: number): number => foes(v)[p];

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
const STRONG: Record<Combo['kind'], number> = { single: 0, pair: 0, run: 0, runs: 0, bomb: 0.3, four: 0.6, reds: 0.75 };

/** What can be done with a hand, with the rounds the rest would take. The same hands are thought of over and over while looking ahead. */
interface Hand { sum: number; now: number; list: { cards: Card[]; c: Combo; left: number }[] }
const known = new WeakMap<readonly Card[], Hand>();
function study(hand: readonly Card[]): Hand {
  let sum = hand.length;
  // A mod may have put other cards into the same hand.
  for (const c of hand) sum += (c + 1) * (c + 7) * 64;
  const was = known.get(hand);
  if (was && was.sum === sum) return was;
  const red = count(hand), now = plan(tally, red);
  const h: Hand = { sum, now, list: combos(hand).map((cards) => {
    let reds = red;
    for (const c of cards) { tally[rank(c)]--; if (isRed10(c)) reds--; }
    const left = plan(tally, reds);
    for (const c of cards) tally[rank(c)]++;
    return { cards, c: read(cards)!, left };
  }) };
  known.set(hand, h);
  return h;
}

/** All moves and what they are worth, in no order. `null` is to pass. */
export function weigh(v: View, w: Weights = W): Move[] {
  const top = v.top, on = top && read(top.cards)!, side = foes(v), { now, list } = study(v.hand), out: Move[] = [];
  let rush = 0, mate = 0;
  for (const p of SEATS) {
    if (p === v.me || !v.count[p]) continue;
    const n = v.count[p];
    rush = Math.max(rush, side[p] * (n <= 2 ? w.rush2 : n <= 4 ? w.rush4 : n <= 7 ? w.rush7 : 0));
    if (n <= 4) mate = Math.max(mate, 1 - side[p]);
  }
  for (const { cards, c, left } of list) {
    if (on && !beats(c, on)) continue;
    if (cards.length === v.hand.length) { out.push({ cards, worth: 100 }); continue; }
    const strong = STRONG[c.kind];
    let gain = now - left + w.tempo / (1 + Math.max(0, left));
    if (!top) {
      gain += c.n * w.many - c.high * w.low - strong * w.keepLead;
      if (c.n < 3) {
        const weak = Math.max(0, 1 - c.high / TWO);
        for (let i = 1, first = true; i < 4; i++) {
          const p = (v.me + i) % 4;
          if (!v.count[p]) continue;
          if (v.count[p] === c.n) gain += weak * (-side[p] * (first ? w.blockNext : w.blockLater) + (first ? (1 - side[p]) * w.feed : 0));
          first = false;
        }
      }
      out.push({ cards, worth: gain + 5 });
      continue;
    }
    const f = side[top.seat];
    gain -= strong * Math.max(0, w.keep - rush - mate * w.help) + w.waste * c.high / TWO;
    // Black tens upon red tens win the round at once.
    if (on!.kind === 'reds') gain += f * 0.6;
    gain += f * (w.beat + rush) - (1 - f) * (w.spare + (v.count[top.seat] < 4 ? w.near : 0) + (v.count[top.seat] === 1 ? w.last : 0));
    if (f < 0.5 && on!.n < 3 && on!.high < ACE) for (let i = 1; i < 4; i++) {
      const p = (v.me + i) % 4;
      if (p === top.seat) break;
      if (v.count[p] && side[p] > 0.5 && v.count[p] <= on!.n) { gain += w.cover * side[p] * (c.high / TWO); break; }
    }
    out.push({ cards, worth: gain });
  }
  if (top) out.push({ cards: null, worth: 0 });
  return out;
}
