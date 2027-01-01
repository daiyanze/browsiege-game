// What one buys in the lobby and takes along into a game: something to eat, one thing and one charm. Each makes one thing a little
// better for a round (shared/boosts). Knows no game and no engine, like coins.ts. Nothing here ever pays coins, or it would pay
// for itself, and nothing touches cards, boards or anything that cookies are bet on.
import { spend } from './coins';
import type { Boost, BoostKind, Boosts } from '../boosts';

export const SORTS = ['food', 'item', 'charm'] as const;
export type Sort = (typeof SORTS)[number];
export interface Good extends Boost { sort: Sort; price: number }
const good = (sort: Sort, id: string, price: number, gives: Record<string, number>): Good => ({ id, sort, price, gives });
/** Food lasts a round. A thing goes off once, or lasts a round. A charm is bought once, is worn, and is never used up. */
export const GOODS: readonly Good[] = [
  good('food', 'burger', 60, { health: 0.06 }), good('food', 'fries', 60, { speed: 0.03 }), good('food', 'granola', 80, { damage: 0.02 }),
  good('food', 'popcorn', 80, { drop: 0.1 }), good('food', 'fortune', 100, { rare: 0.1 }),
  good('item', 'plaster', 80, { heal: 1 }), good('item', 'battery', 80, { again: 1 }), good('item', 'magnet', 60, { reach: 0.2 }), good('item', 'dice', 100, { reroll: 1 }),
  good('charm', 'cactus', 1500, { health: 0.02 }), good('charm', 'pinwheel', 1500, { speed: 0.01 }), good('charm', 'clock', 2000, { cooldown: 0.02 }),
  good('charm', 'marble', 2000, { drop: 0.03 }), good('charm', 'clover', 3000, { rare: 0.03 }),
];
export const goodOf = (id: string): Good | undefined => GOODS.find((g) => g.id === id);
/** The limits that all games share. A game takes those that mean something there. */
export const LIMITS = {
  health: { as: 'times', most: 0.1 }, speed: { as: 'times', most: 0.1 }, damage: { as: 'times', most: 0.1 }, cooldown: { as: 'times', most: 0.1 }, reach: { as: 'times', most: 0.2 },
  drop: { as: 'chance', most: 0.15 }, rare: { as: 'chance', most: 0.15 }, heal: { as: 'count', most: 1 }, again: { as: 'count', most: 1 }, reroll: { as: 'count', most: 1 },
} as const;
export type StatId = keyof typeof LIMITS;
/** The plaster goes on below this share of one's health, and gives this share back. */
export const PLASTER = { below: 0.2, back: 0.15 };
export const MOST = 99;

interface Bag { bag: Record<string, number>; take: Partial<Record<Sort, string>>; /** Whoever leads a round with friends may leave all of it out. */ plain?: true }
const KEY = 'byte-kit';
let memo: string | null = null;
/** Always read afresh, like the purse. */
export function kit(): Bag {
  let v: Partial<Bag> | null = null;
  try { v = JSON.parse(localStorage.getItem(KEY) ?? memo ?? 'null'); } catch { try { v = JSON.parse(memo ?? 'null'); } catch { /* Broken: starts over. */ } }
  const out: Bag = { bag: {}, take: {} };
  for (const g of GOODS) { const n = v?.bag?.[g.id]; if (g.sort !== 'charm' && typeof n === 'number' && Number.isSafeInteger(n) && n > 0) out.bag[g.id] = Math.min(MOST, n); }
  for (const s of SORTS) { const id = v?.take?.[s], g = typeof id === 'string' ? goodOf(id) : undefined; if (g?.sort === s && (s === 'charm' || out.bag[g.id])) out.take[s] = g.id; }
  if (v?.plain === true) out.plain = true;
  return out;
}
function save(b: Bag): void { memo = JSON.stringify(b); try { localStorage.setItem(KEY, memo); } catch { /* Remembered, then. */ } }
/** Takes something along, or nothing of this sort. */
export function take(sort: Sort, id = ''): void { const b = kit(); if (goodOf(id)?.sort === sort && (sort === 'charm' || b.bag[id])) b.take[sort] = id; else delete b.take[sort]; save(b); }
/** Pays for one, and takes it along. Charms are bought with the clothes. */
export function buy(id: string): boolean {
  const g = goodOf(id), b = kit();
  if (!g || g.sort === 'charm' || (b.bag[id] ?? 0) >= MOST || !spend(g.price)) return false;
  b.bag[id] = (b.bag[id] ?? 0) + 1; b.take[g.sort] = id;
  save(b);
  return true;
}
/** One less of it. Whoever has more of it takes the next one along. */
export function useUp(id: string): void { const b = kit(); if (!b.bag[id]) return; if (!--b.bag[id]) { delete b.bag[id]; const s = goodOf(id)!.sort; if (b.take[s] === id) delete b.take[s]; } save(b); }
/** Everything that is taken along. */
export const taken = (): Good[] => { const { take: t } = kit(); return SORTS.flatMap((s) => (t[s] ? [goodOf(t[s]!)!] : [])); };
/** What another player says to have along: at most one of each sort, and only what there is. */
export const packed = (raw: unknown): Good[] => { const all = Array.isArray(raw) ? raw.slice(0, 9) : []; return SORTS.flatMap((s) => { const g = all.map((id) => (typeof id === 'string' ? goodOf(id) : undefined)).find((o) => o?.sort === s); return g ? [g] : []; }); };
/** Whether it counts when friends play one round together and this device gives it out. */
export const counts = (): boolean => !kit().plain;
export function setCounts(on: boolean): void { const b = kit(); if (on) delete b.plain; else b.plain = true; save(b); }
/** As for somebody who has never played. */
export function emptyKit(): void { save({ bag: {}, take: {} }); }

/** What a round on this page is played with. What lasts the round is used up at once, the rest when it goes off. */
export class Along {
  /** For the state of the game. */
  readonly boosts: Boosts;
  private had: Good[];
  /** `off`: nothing counts, as with a mod, when friends play against each other or when one only practises. Then nothing is used up either. `all` is what was told to the others. */
  constructor(kind: BoostKind, { off = false, all = taken() }: { off?: boolean; all?: Good[] } = {}) {
    this.had = off ? [] : all.filter((g) => kind.fits(g).length);
    this.boosts = kind.sum(this.had);
    for (const g of this.had) if (g.sort === 'food' || (g.sort === 'item' && !Object.keys(g.gives).some((k) => kind.def.stats[k]?.as === 'count'))) useUp(g.id);
  }
  /** Whether there was anything. Such a round has a mark on the scoreboard. */
  get any(): boolean { return this.had.length > 0; }
  /** It went off: that is one less. */
  used(stat: StatId): void { const g = this.had.find((o) => o.sort === 'item' && o.gives[stat]); if (g) useUp(g.id); }
}
