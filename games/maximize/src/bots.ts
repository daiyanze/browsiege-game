// The computer players. They get a `View`, so they know no more than a person in their seat would.
import { Rng } from '../../../shared/engine';
import { FIVES, Game, LOWEST, RANKS, TWO, cost, fits, moves, pressed, rank, read, suit, view, type Act, type Card, type Combo, type Five, type View } from './rules';

export interface Skill {
  /** How much chance there is in its choices. */
  noise: number;
  /** Whether it plans which cards belong together. Without it, it lays the lowest that will do. */
  plans: boolean;
  /** How many deals of the unknown cards it plays to the end before it chooses. 0 is none. */
  dreams: number;
}
export const SKILLS: Skill[] = [
  { noise: 0.4, plans: false, dreams: 0 },
  { noise: 0.1, plans: true, dreams: 0 },
  { noise: 0, plans: true, dreams: 12 },
];

// ---- how good a hand is ------------------------------------------------------------------------------
/** How many turns a group costs: a whole one when others will surely beat it, nearly none when it wins the lead back. */
function price(c: Combo): number {
  const h = c.high;
  switch (c.kind) {
    case 'single': return h >= TWO * 4 ? 0.12 + (3 - suit(h)) * 0.06 : h >= 44 ? 0.55 + (3 - suit(h)) * 0.03 : 1.08 - h * 0.007;
    case 'pair': return rank(h) === TWO ? 0.1 : rank(h) === TWO - 1 ? 0.35 : 1 - rank(h) * 0.035;
    case 'three': return 0.75 - rank(h) * 0.05;
    case 'straight': return 0.95 - rank(h) * 0.02;
    case 'flush': return 0.8 - rank(h) * 0.02;
    case 'house': return 0.55 - h * 0.03;
    case 'four': return 0.05;
    case 'royal': return 0;
  }
}
const memo = new Map<string, number>();
/** The fewest turns a hand needs, as well as a player can see it. */
export function turns(hand: readonly Card[]): number {
  if (!hand.length) return 0;
  const key = String.fromCharCode(...hand);
  const known = memo.get(key);
  if (known !== undefined) return known;
  const of: Card[][] = RANKS.map(() => []);
  for (const c of hand) of[rank(c)].push(c);
  let best = 0;
  for (const g of of) if (g.length) best += g.length === 4 ? 2 * price({ kind: 'pair', n: 2, high: g[3] }) : g.length > 1 && rank(g[0]) === TWO ? g.reduce((n, c) => n + price({ kind: 'single', n: 1, high: c }), 0) : price({ kind: g.length === 1 ? 'single' : g.length === 2 ? 'pair' : 'three', n: g.length, high: g[g.length - 1] });
  if (hand.length > 4) for (const f of fives(hand, of)) best = Math.min(best, price(read(f)!) + turns(hand.filter((c) => !f.includes(c))));
  if (memo.size > 300_000) memo.clear();
  memo.set(key, best);
  return best;
}
/** The fives worth planning with. */
function fives(hand: readonly Card[], of: Card[][]): Card[][] {
  const out: Card[][] = [];
  for (let a = 0; a + 4 < TWO; a++) if (of[a].length && of[a + 1].length && of[a + 2].length && of[a + 3].length && of[a + 4].length) out.push([of[a][0], of[a + 1][0], of[a + 2][0], of[a + 3][0], of[a + 4][0]]);
  for (let s = 0; s < 4; s++) { const g = hand.filter((c) => suit(c) === s); if (g.length > 4) { out.push(g.slice(0, 5)); if (g.length > 5) out.push([...g.slice(0, 4), g[g.length - 1]]); for (let i = 1; i + 4 < g.length; i++) if (rank(g[i + 4]) === rank(g[i]) + 4 && rank(g[i + 4]) < TWO) out.push(g.slice(i, i + 5)); } }
  const pairs = of.filter((g) => g.length === 2).slice(0, 2), one = hand.find((c) => of[rank(c)].length === 1);
  for (const g of of) {
    if (g.length === 3) for (const p of pairs) out.push([...g, ...p]);
    if (g.length === 4) out.push([...g, one ?? hand.find((c) => !g.includes(c))!]);
  }
  return out;
}

// ---- choosing ------------------------------------------------------------------------------------------
const less = (hand: readonly Card[], cards: readonly Card[]) => hand.filter((c) => !cards.includes(c));
/** How good it would be to lay these. More is better, and passing is 0. */
function worth(v: View, cards: Card[], now: number): number {
  const rest = less(v.hand, cards), c = read(cards)!;
  if (!rest.length) return 100;
  const near = Math.min(...v.count.filter((_, p) => p !== v.me)), after = v.count[(v.me + 1) % 4], hurry = near <= 1 ? 0.8 : near <= 3 ? 0.45 : near <= 5 ? 0.2 : 0.05;
  let gain = now - turns(rest);
  if (!v.top) {
    // Many cards at once, low ones first, and nothing that somebody about to go out could use.
    gain += 5 + c.n * 0.06 - (c.kind === 'single' || c.kind === 'pair' ? rank(cards[0]) * 0.03 : 0);
    if (near === c.n && c.n < 3) gain -= 0.9;
    if (after === c.n && c.n < 3) gain -= 0.4;
    // With one turn left after this, a card that surely wins the lead back comes first.
    if (rest.length <= 5 && read(rest)) gain += (1 - price(c)) * 1.2;
    return gain;
  }
  // The more cards are left, the more it costs to wait.
  gain += hurry - 0.05 + 4 * (v.hand.length / 13);
  if (rest.length <= 5 && read(rest)) gain += 0.6;
  return gain;
}
/** The plays, best first, `null` for passing. */
function ranked(v: View, noise: number, rng: Rng | null): { cards: Card[] | null; worth: number }[] {
  const now = turns(v.hand), all: { cards: Card[] | null; worth: number }[] = moves(v).map((cards) => ({ cards, worth: worth(v, cards, now) + (rng ? (rng.next() - 0.5) * noise * 2 : 0) }));
  if (v.top) all.push({ cards: null, worth: 0 });
  return all.sort((a, b) => b.worth - a.worth);
}
/** Lays the lowest that will do, and passes now and then for no reason. */
function simple(v: View, noise: number, rng: Rng): Card[] | null {
  const all = moves(v);
  if (!all.length || (v.top && rng.next() < noise)) return null;
  const n = v.top ? 0 : Math.max(...all.filter((c) => c.includes(v.opens ? LOWEST : v.hand[0])).map((c) => c.length), 1);
  const fit = all.filter((c) => !n || c.length === (rng.next() < 0.5 ? n : 1) || c.length === n), key = (c: Card[]) => { const r = read(c)!; return FIVES.indexOf(r.kind as Five) * 100 + r.high; };
  return fit.sort((a, b) => key(a) - key(b))[0] ?? all[0];
}
/** Deals the cards nobody has seen to the others. */
function dream(v: View, rng: Rng): Game {
  const seen = new Set([...v.hand, ...v.played]), rest: Card[] = [];
  for (let c = 0; c < 52; c++) if (!seen.has(c)) rest.push(c);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  let at = 0;
  const g = Game.of(v.count.map((n, p) => (p === v.me ? v.hand : rest.slice(at, (at += n)))), v.me);
  g.trial = true;
  Object.assign(g.s, { top: v.top, opens: v.opens, played: [...v.played] });
  return g;
}
export function decide(v: View, skill: Skill, seed: number): Act {
  const rng = new Rng(seed), say = (cards: Card[] | null): Act => (cards ? { do: 'play', cards } : { do: 'no' });
  if (!skill.plans) return say(simple(v, skill.noise, rng));
  const all = ranked(v, skill.noise, rng);
  if (!skill.dreams || all.length < 2 || all[0].worth >= 90) return say(all[0].cards);
  // The best few, and passing, each played to the end from the same deals.
  const few = all.slice(0, 5);
  if (v.top && !few.some((m) => !m.cards)) few.push(all.find((m) => !m.cards)!);
  const paid = few.map(() => 0);
  for (let i = 0; i < skill.dreams; i++) {
    const base = JSON.stringify(dream(v, rng).s);
    few.forEach((m, k) => {
      const g = new Game(JSON.parse(base));
      g.trial = true;
      g.act(v.me, say(m.cards));
      while (!g.s.end) g.act(g.s.ask, say(ranked(view(g, g.s.ask), 0, null)[0].cards));
      const e = g.s.end.points;
      paid[k] += e[v.me] || -e.reduce((a, b) => a + b, 0) / 3 - 2;
    });
  }
  return say(few[paid.indexOf(Math.min(...paid))].cards);
}
/** What could be laid now, best first, for the hint and the buttons of the kinds. */
export const hints = (v: View, kind?: string): Card[][] => ranked(v, 0, null).flatMap((m) => (m.cards && (!kind || read(m.cards)!.kind === kind) ? [m.cards] : []));
export { fits, pressed };
