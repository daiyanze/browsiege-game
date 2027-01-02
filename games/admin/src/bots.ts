// The computer players. They get a `View`, so they know no more than a person in their seat would.
import { Core } from 'syndroo/wasm';
import { Rng } from '../../../shared/engine';
import * as plain from './mind';
import { WASM } from './mind.wasm';
import { ACE, HOUSE, combos, rank, read, type Act, type Card, type Kind, type View } from './rules';

export interface Skill {
  /** How much chance there is in its choices. */
  noise: number;
  /** Whether it minds who is on its side and how few cards the others hold. */
  minds: boolean;
  /** How many deals of the unknown cards it plays to the end before it chooses. 0 is none. */
  dreams: number;
  /** How much less of a chance is enough for it to bid. The better it plays, the more an admin gets out of a hand. */
  dare: number;
}
export const SKILLS: Skill[] = [
  { noise: 0.55, minds: false, dreams: 0, dare: 0 },
  { noise: 0.1, minds: true, dreams: 0, dare: 0.03 },
  { noise: 0, minds: true, dreams: 14, dare: 0.22 },
];

/** mind.ts, as WebAssembly or as it stands. */
export const mind = new Core(WASM, plain);
/** The kinds as mind.ts numbers them, from 1 on. */
const KINDS: Kind[] = ['single', 'pair', 'three', 'three1', 'three2', 'run', 'runs', 'plane', 'plane1', 'plane2', 'four1', 'four2', 'bomb', 'rocket'];
/** Its functions, with the rules of the table. */
function ready(): typeof mind.f { const { f } = mind; f.house(HOUSE.run, HOUSE.runs, HOUSE.plane); return f; }
/** The fewest rounds a hand needs, as well as a player can see it. */
export function rounds(hand: readonly Card[]): number { const f = ready(); for (const c of hand) f.take(rank(c)); return f.need(); }

// ---- bidding --------------------------------------------------------------------------------------
/** Aces, twos and jokers. */
export const high = (hand: readonly Card[]) => hand.reduce((v, c) => v + ([1, 2, 3, 4][rank(c) - ACE] ?? 0), 0);
/** How likely this hand wins as the admin, before the kitty is seen. Fitted to hands that the computer played with itself: games/admin/tools/fit.mjs. */
export function chance(hand: readonly Card[]): number {
  return 1 / (1 + Math.exp(-(FIT[0] + FIT[1] * rounds(hand) + FIT[2] * high(hand))));
}
export const FIT = [-0.289, -0.176, 0.171];
/** From which chance on it bids one, two and three. */
export const BIDS = [0.42, 0.50, 0.58];

// ---- choosing ------------------------------------------------------------------------------------
/** The moves in order, best first, `null` for passing. */
function ranked(v: View, skill: Skill, rng: Rng): { cards: Card[] | null; worth: number }[] {
  const on = v.top?.as ?? null, f = ready(), wobble = () => (rng.next() - 0.5) * 2 * skill.noise;
  f.clear(v.admin, v.passes);
  if (v.top) f.top(v.top.seat, KINDS.indexOf(v.top.as.kind) + 1, v.top.as.high, v.top.as.n);
  v.laid.forEach((n, p) => f.laid(p, n));
  for (const c of v.hand) f.hold(v.me, rank(c));
  v.count.forEach((n, p) => f.counts(p, n));
  f.ask(v.me);
  const all: { cards: Card[] | null; worth: number }[] = [];
  for (const cards of combos(v.hand)) { if (!read(cards, on)) continue; for (const c of cards) f.take(rank(c)); all.push({ cards, worth: f.worth(+skill.minds) + wobble() }); }
  if (on) all.push({ cards: null, worth: wobble() });
  return all.sort((a, b) => b.worth - a.worth);
}
const asAct = (cards: Card[] | null): Act => (cards ? { do: 'play', cards } : { do: 'no' });

function bid(v: View, skill: Skill, rng: Rng): Act {
  const p = chance(v.hand) + (rng.next() - 0.5) * skill.noise * 0.5;
  let n = 0;
  while (n < HOUSE.most && p + skill.dare >= BIDS[n]) n++;
  return n > v.bid ? { do: 'bid', n } : { do: 'no' };
}

/** A deal in which every unknown card is somewhere it could be. */
function dream(v: View, rng: Rng): Card[][] {
  const gone = new Set([...v.played, ...v.hand]), hands: Card[][] = [[], [], []];
  hands[v.me] = [...v.hand];
  // Everybody saw the kitty.
  if (v.me !== v.admin) for (const c of v.kitty) if (!gone.has(c)) { hands[v.admin].push(c); gone.add(c); }
  const rest: Card[] = [];
  for (let c = 0; c < 54; c++) if (!gone.has(c)) rest.push(c);
  rng.shuffle(rest);
  for (const p of [0, 1, 2]) if (p !== v.me) while (hands[p].length < v.count[p]) hands[p].push(rest.pop()!);
  return hands;
}

/** What a computer player does when it is asked. The same view and seed give the same answer. */
export function decide(v: View, skill: Skill, seed: number): Act {
  const rng = new Rng(seed);
  if (v.phase === 'bid') return bid(v, skill, rng);
  const list = ranked(v, skill, rng);
  if (!skill.dreams || list.length < 2 || list[0].worth >= 100) return asAct(list[0].cards);
  const few = list.slice(0, 6), pass = list.find((m) => !m.cards);
  if (pass && !few.includes(pass)) few.push(pass);
  const sum = few.map((m) => Math.max(-2, m.worth) * 0.05), { f } = mind;
  for (let d = 0; d < skill.dreams; d++) {
    f.gather();
    dream(v, rng).forEach((h, p) => { for (const c of h) f.hold(p, rank(c)); });
    few.forEach((m, i) => { for (const c of m.cards ?? []) f.take(rank(c)); sum[i] += f.play(v.me, seed + d) / skill.dreams; });
  }
  return asAct(few[sum.indexOf(Math.max(...sum))].cards);
}

/** What the hint button suggests: the moves in order, the best first. */
export function hints(v: View): Card[][] { return ranked(v, { noise: 0, minds: true, dreams: 0, dare: 0 }, new Rng(1)).flatMap((m) => (m.cards ? [m.cards] : [])); }
