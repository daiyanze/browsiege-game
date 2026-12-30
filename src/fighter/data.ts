// The numbers of "End Task": who can fight, how big the ring is and what the battery pays for.
// All of them are our own, found by letting the computer play against itself (tools/fighter/balance.mjs).
export const HEROES = ['badger', 'kangaroo', 'gorilla', 'fox', 'rabbit', 'penguin'] as const;
export type HeroId = (typeof HEROES)[number];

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
export const CLOCK = 60;

/** Life, steps forward and back, running, jumping, how much a hit throws it, and how large it is drawn. */
export interface Stat { hp: number; walk: number; back: number; run: number; jump: number; far: number; heavy: number; big: number; high: number }
export const STATS: Record<HeroId, Stat> = {
  badger: { hp: 1060, walk: 5.4, back: 4.4, run: 11, jump: 26, far: 8, heavy: 1, big: 1.2, high: 250 },
  kangaroo: { hp: 1070, walk: 6, back: 5, run: 12.5, jump: 28, far: 9, heavy: 0.95, big: 0.98, high: 270 },
  gorilla: { hp: 1260, walk: 4.4, back: 3.4, run: 9.5, jump: 24, far: 7, heavy: 1.2, big: 1.14, high: 280 },
  fox: { hp: 900, walk: 5.2, back: 4.8, run: 11, jump: 26, far: 8, heavy: 0.95, big: 1.02, high: 255 },
  rabbit: { hp: 860, walk: 5.8, back: 5, run: 12.5, jump: 30, far: 10, heavy: 0.88, big: 1, high: 270 },
  penguin: { hp: 1040, walk: 4.8, back: 4, run: 10, jump: 25, far: 7.5, heavy: 1.05, big: 1.06, high: 270 },
};
/** Half as wide as a hero is for others, and how much of its height is left when it crouches. */
export const HALF = 52;
export const LOW = 0.68;
export const FALL = 1.15;

/** The battery, 0 to 100, one for each team. */
export const COST = { ex: 25, slip: 25, super: 50, finish: 100 } as const;
/** What the last of a team has at least when it comes in. */
export const LAST = 50;
/** What the winner gets back before the next one comes, as a share of its life. */
export const HEAL = 0.14;
/** A combo ends after so many hits or so much damage: then whoever is hit falls out of it. */
export const MOST = { hits: 16, dmg: 430, air: 6 };
/** Held for so many ticks, a special or a super becomes the stronger one. */
export const HOLD = 12;
/** So many heavy hits at the edge break the window. */
export const CRACKS = 2;

/** How well the computer plays: ticks until it sees something, how often it blocks, goes on with a combo, and attacks. */
export interface Skill { see: number; block: number; combo: number; push: number; air: number; tech: number }
export const LEVELS: Skill[] = [
  { see: 26, block: 0.22, combo: 0.3, push: 0.3, air: 0.1, tech: 0.05 },
  { see: 17, block: 0.5, combo: 0.62, push: 0.55, air: 0.35, tech: 0.2 },
  { see: 11, block: 0.78, combo: 0.92, push: 0.75, air: 0.7, tech: 0.5 },
];
