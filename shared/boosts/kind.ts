// Small, bounded advantages for one round. Stands in for `syndroo/boosts` until the engine has it: the same names and the same
// sums, so that only shared/boosts/index.ts has to change then. Knows no page, no clock and no chance of its own.

/** times: a share on top of something. chance: a share on top of how likely something is. count: so many times in a round. */
export interface Stat { as: 'times' | 'chance' | 'count'; /** More than this does not count. */ most: number }
/** Something that gives an advantage, as plain data. */
export interface Boost { id: string; gives: Record<string, number> }
/** What a player has of it in this round. Plain data that stays in the state of the game; what it does not name is as usual. */
export type Boosts = Record<string, number>;

export class BoostKind {
  constructor(readonly def: { id: string; stats: Record<string, Stat> }) {}
  /** What of this does something in this game. */
  fits(b: Boost): string[] { return Object.keys(b.gives).filter((k) => Object.hasOwn(this.def.stats, k) && b.gives[k] > 0); }
  /** All of them together, none above its limit. `off`: a round in which nothing of it counts. */
  sum(all: readonly Boost[], { off = false } = {}): Boosts {
    const out: Boosts = {};
    if (!off) for (const b of all) for (const k of this.fits(b)) { const n = b.gives[k]; if (Number.isFinite(n)) out[k] = Math.min(this.def.stats[k].most, Math.round(((out[k] ?? 0) + n) * 1e6) / 1e6); }
    for (const k of Object.keys(out)) if (this.def.stats[k].as === 'count') out[k] = Math.floor(out[k]);
    return out;
  }
}
/** What to multiply by. */
export const times = (b: Boosts | undefined, k: string): number => 1 + (b?.[k] ?? 0);
/** How likely something is now that is `p` likely otherwise. */
export const chance = (b: Boosts | undefined, k: string, p: number): number => (b?.[k] ? Math.min(1, p * (1 + b[k])) : p);
/** Uses one of those that are counted up, if there is one left. */
export function use(b: Boosts | undefined, k: string): boolean { if (!b || !(b[k] >= 1)) return false; b[k]--; return true; }
