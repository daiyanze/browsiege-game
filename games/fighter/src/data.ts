// The numbers of "End Task": who can fight, how big the ring is and what the battery pays for.
// All of them are our own, found by letting the computer play against itself (games/fighter/tools/balance.mjs).
import { CAST, type HeroId } from '../../../shared/content/cast';

export const HEROES = CAST;
export type { HeroId };
/** Whose blows are in kits.ts and whose pictures are in fight.mjs. */
export const FIRST_SIX = ['badger', 'kangaroo', 'gorilla', 'fox', 'rabbit', 'penguin'] as const;

/** Steps of the rules in a second. */
export const HZ = 60;
/** The ring in units; a picture of a hero has five of them to a pixel. y is the height above the ground. */
export const RING = 2400;
export const WALL = 90;
/** How far apart two can be, so that both stay in the picture. */
export const APART = 1180;
export const PIXEL = 5;
export const TEAM = 3;
/** Seconds for two heroes. */
export let CLOCK = 60;

/** Life, how hard it hits, steps forward and back, running, jumping, how much a hit throws it, and how large it is drawn. */
export interface Stat { hp: number; hit: number; walk: number; back: number; run: number; jump: number; far: number; heavy: number; big: number; high: number }
export const STATS: Record<HeroId, Stat> = {
  badger: { hp: 1030, hit: 0.99, walk: 5.4, back: 4.4, run: 11, jump: 26, far: 8, heavy: 1, big: 1.2, high: 250 },
  kangaroo: { hp: 1090, hit: 1.02, walk: 6, back: 5, run: 12.5, jump: 28, far: 9, heavy: 0.95, big: 0.98, high: 270 },
  gorilla: { hp: 1260, hit: 1, walk: 4.4, back: 3.4, run: 9.5, jump: 24, far: 7, heavy: 1.2, big: 1.14, high: 280 },
  fox: { hp: 900, hit: 1, walk: 5.2, back: 4.8, run: 11, jump: 26, far: 8, heavy: 0.95, big: 1.02, high: 255 },
  rabbit: { hp: 820, hit: 0.95, walk: 5.8, back: 5, run: 12.5, jump: 30, far: 10, heavy: 0.88, big: 1, high: 270 },
  penguin: { hp: 980, hit: 0.94, walk: 4.8, back: 4, run: 10, jump: 25, far: 7.5, heavy: 1.05, big: 1.06, high: 270 },
  croc: { hp: 1000, hit: 0.9, walk: 5, back: 4.1, run: 10.5, jump: 25, far: 7.5, heavy: 1.05, big: 1.04, high: 260 },
  raccoon: { hp: 980, hit: 1, walk: 5.6, back: 4.8, run: 12, jump: 27, far: 9, heavy: 0.96, big: 1, high: 262 },
  goat: { hp: 1100, hit: 1.02, walk: 5.2, back: 4.2, run: 11.5, jump: 26, far: 8, heavy: 1.06, big: 1.02, high: 268 },
  puffer: { hp: 1080, hit: 0.96, walk: 4.6, back: 3.9, run: 9.5, jump: 24, far: 7.5, heavy: 1.08, big: 1, high: 250 },
  octopus: { hp: 970, hit: 0.97, walk: 5, back: 4.4, run: 10, jump: 25, far: 7.5, heavy: 1, big: 1, high: 262 },
  bat: { hp: 1010, hit: 1.16, walk: 5.8, back: 5.2, run: 12, jump: 30, far: 10, heavy: 0.86, big: 1.04, high: 275 },
  flamingo: { hp: 850, hit: 0.97, walk: 5.4, back: 4.8, run: 11.5, jump: 29, far: 9, heavy: 0.9, big: 0.94, high: 290 },
  armadillo: { hp: 1260, hit: 1.02, walk: 3.9, back: 3.2, run: 8, jump: 22, far: 6.5, heavy: 1.22, big: 0.96, high: 250 },
  beaver: { hp: 1050, hit: 0.97, walk: 4.9, back: 4, run: 10, jump: 24, far: 7.5, heavy: 1.06, big: 1.02, high: 255 },
  opossum: { hp: 920, hit: 0.94, walk: 5, back: 4.5, run: 10.5, jump: 26, far: 8, heavy: 0.96, big: 1, high: 258 },
  capybara: { hp: 1190, hit: 0.97, walk: 4.4, back: 3.6, run: 9, jump: 23, far: 7, heavy: 1.18, big: 1.04, high: 270 },
  hamster: { hp: 930, hit: 1.09, walk: 6.2, back: 5.3, run: 13, jump: 29, far: 10, heavy: 0.85, big: 0.9, high: 235 },
  sloth: { hp: 1190, hit: 0.97, walk: 3.8, back: 3.1, run: 8, jump: 22, far: 6.5, heavy: 1.14, big: 1.04, high: 262 },
  rooster: { hp: 990, hit: 1.05, walk: 5.8, back: 5, run: 12.5, jump: 29, far: 9.5, heavy: 0.92, big: 1, high: 285 },
  elephant: { hp: 1080, hit: 0.86, walk: 4.2, back: 3.3, run: 8.8, jump: 22, far: 6.5, heavy: 1.26, big: 1.12, high: 285 },
  chameleon: { hp: 1150, hit: 1.16, walk: 5.2, back: 4.6, run: 11, jump: 27, far: 8.5, heavy: 0.95, big: 1.02, high: 275 },
  crab: { hp: 1020, hit: 0.86, walk: 4.9, back: 4.6, run: 10, jump: 23, far: 7, heavy: 1.14, big: 1, high: 245 },
  shark: { hp: 1080, hit: 0.97, walk: 5, back: 4, run: 11, jump: 25, far: 8, heavy: 1.08, big: 1.04, high: 280 },
  squirrel: { hp: 920, hit: 1.14, walk: 6.2, back: 5.5, run: 13, jump: 30, far: 10.5, heavy: 0.82, big: 0.96, high: 270 },
  panda: { hp: 1140, hit: 0.96, walk: 4.5, back: 3.6, run: 9.5, jump: 24, far: 7, heavy: 1.16, big: 1.06, high: 272 },
  turtle: { hp: 1100, hit: 0.86, walk: 4, back: 3.3, run: 8.5, jump: 22, far: 6.5, heavy: 1.22, big: 1.02, high: 255 },
  frog: { hp: 1030, hit: 1.09, walk: 5.6, back: 4.8, run: 12, jump: 31, far: 10.5, heavy: 0.94, big: 1, high: 262 },
  owl: { hp: 1060, hit: 1.12, walk: 5.2, back: 4.6, run: 11.5, jump: 28, far: 9, heavy: 0.94, big: 1, high: 275 },
  peacock: { hp: 960, hit: 1.04, walk: 5.4, back: 4.7, run: 11.5, jump: 27, far: 9, heavy: 0.92, big: 1.04, high: 280 },
  otter: { hp: 1020, hit: 1.07, walk: 5.6, back: 5, run: 11.5, jump: 27, far: 9, heavy: 0.94, big: 1, high: 245 },
  lemur: { hp: 920, hit: 0.96, walk: 5, back: 4.3, run: 10.5, jump: 25, far: 8, heavy: 0.98, big: 1, high: 250 },
  duck: { hp: 1070, hit: 1.08, walk: 5, back: 4.4, run: 10.5, jump: 26, far: 8.5, heavy: 0.96, big: 0.98, high: 262 },
  llama: { hp: 1030, hit: 0.95, walk: 5, back: 4.2, run: 10.5, jump: 25, far: 8, heavy: 1.05, big: 1.06, high: 295 },
  pig: { hp: 1070, hit: 0.94, walk: 4.8, back: 3.9, run: 10.5, jump: 24, far: 7.5, heavy: 1.12, big: 1.02, high: 262 },
  lion: { hp: 1090, hit: 0.99, walk: 5.4, back: 4.3, run: 12, jump: 27, far: 9, heavy: 1.06, big: 1.06, high: 275 },
};
/** Half as wide as a hero is for others, and how much of its height is left when it crouches. */
export const HALF = 52;
export const LOW = 0.68;
export const FALL = 1.15;

/** The battery, 0 to 100, one for each team. */
export const COST = { ex: 25, slip: 25, super: 50, finish: 100 } as const;
/** What the last of a team has at least when it comes in. */
export let LAST = 50;
/** What the winner gets back before the next one comes, as a share of its life. */
export let HEAL = 0.14;
/** A combo ends after so many hits or so much damage: then whoever is hit falls out of it. */
export const MOST = { hits: 16, dmg: 430, air: 6 };
/** Held for so many ticks, a special or a super becomes the stronger one. */
export let HOLD = 12;
/** So many heavy hits at the edge break the window. */
export let CRACKS = 2;

/** How well the computer plays: ticks until it sees something, how often it blocks, goes on with a combo, and attacks. */
export interface Skill { see: number; block: number; combo: number; push: number; air: number; tech: number }
export const LEVELS: Skill[] = [
  { see: 26, block: 0.22, combo: 0.3, push: 0.3, air: 0.1, tech: 0.05 },
  { see: 17, block: 0.5, combo: 0.62, push: 0.55, air: 0.35, tech: 0.2 },
  { see: 11, block: 0.78, combo: 0.92, push: 0.75, air: 0.7, tech: 0.5 },
];

/** For a mod, before anything has begun. */
export function tune(t: { clock?: number; last?: number; heal?: number; hold?: number; cracks?: number }): void { CLOCK = t.clock ?? CLOCK; LAST = t.last ?? LAST; HEAL = t.heal ?? HEAL; HOLD = t.hold ?? HOLD; CRACKS = t.cracks ?? CRACKS; }
