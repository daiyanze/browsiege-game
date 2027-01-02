// The computer players. They get a `View`, so they know no more than a person in their seat would.
import { Core } from 'syndroo/wasm';
import { Rng } from '../../../shared/engine';
import * as plain from './mind';
import { WASM } from './mind.wasm';
import { FIVES, HOUSE, LOWEST, fits, moves, pressed, read, type Act, type Card, type Five, type View } from './rules';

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

// ---- choosing ------------------------------------------------------------------------------------------
/** mind.ts, as WebAssembly or as it stands. */
export const mind = new Core(WASM, plain);
/** Cards as bits, the lower half and the upper one. */
const half = (cards: readonly Card[], k: number) => cards.reduce((n, c) => (c >> 5 === k ? n | (1 << (c & 31)) : n), 0);
const cards = (lo: number, hi: number): Card[] => { const out: Card[] = []; for (let c = 0; c < 52; c++) if (((c < 32 ? lo : hi) >>> (c & 31)) & 1) out.push(c); return out; };
/** The plays, best first, `null` for passing. */
function ranked(v: View, noise: number, rng: Rng | null): { cards: Card[] | null; worth: number }[] {
  const { f } = mind;
  f.house(HOUSE.double);
  f.clear(+v.opens);
  if (v.top) f.top(v.top.seat, half(v.top.cards, 0), half(v.top.cards, 1));
  v.count.forEach((n, p) => f.counts(p, p === v.me ? 0 : n));
  for (const c of v.hand) f.hold(v.me, c);
  const all: { cards: Card[] | null; worth: number }[] = Array.from({ length: f.list(v.me) }, (_, i) => ({ cards: cards(f.card(i, 0), f.card(i, 1)), worth: f.worth(i) + (rng ? (rng.next() - 0.5) * noise * 2 : 0) }));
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
function dream(v: View, rng: Rng): Card[][] {
  const seen = new Set([...v.hand, ...v.played]), rest: Card[] = [];
  for (let c = 0; c < 52; c++) if (!seen.has(c)) rest.push(c);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  let at = 0;
  return v.count.map((n, p) => (p === v.me ? v.hand : rest.slice(at, (at += n))));
}
export function decide(v: View, skill: Skill, seed: number): Act {
  const rng = new Rng(seed), say = (cards: Card[] | null): Act => (cards ? { do: 'play', cards } : { do: 'no' });
  if (!skill.plans) return say(simple(v, skill.noise, rng));
  const all = ranked(v, skill.noise, rng);
  if (!skill.dreams || all.length < 2 || all[0].worth >= 90) return say(all[0].cards);
  // The best few, and passing, each played to the end from the same deals.
  const few = all.slice(0, 5);
  if (v.top && !few.some((m) => !m.cards)) few.push(all.find((m) => !m.cards)!);
  const paid = few.map(() => 0), { f } = mind, plays = few.map((m) => [half(m.cards ?? [], 0), half(m.cards ?? [], 1)]);
  for (let i = 0; i < skill.dreams; i++) {
    f.gather();
    dream(v, rng).forEach((h, p) => { for (const c of h) f.hold(p, c); });
    plays.forEach(([lo, hi], k) => { paid[k] += f.play(v.me, lo, hi); });
  }
  return say(few[paid.indexOf(Math.min(...paid))].cards);
}
/** What could be laid now, best first, for the hint and the buttons of the kinds. */
export const hints = (v: View, kind?: string): Card[][] => ranked(v, 0, null).flatMap((m) => (m.cards && (!kind || read(m.cards)!.kind === kind) ? [m.cards] : []));
export { fits, pressed };
