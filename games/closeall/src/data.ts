// All numbers of the game: the way, the heroes, their blows and tricks, the foes and what comes when.
// Lengths are in units of a picture 900 high, speeds in units a second, times in ticks of 1/60 second.
import type { Box } from './moves';

export const HZ = 60;
/** Feet can be from the back of the ground, 0, to its front. */
export const DEPTH = 330;
/** Where the back of the ground is in the picture. */
export const BACK = 530;
export const GRAVITY = 2700;

export const HEROES = ['badger', 'kangaroo', 'gorilla', 'fox'] as const;
export type HeroId = (typeof HEROES)[number];
export const FOES = ['popup', 'cookie', 'timer', 'video', 'box', 'boss'] as const;
export type FoeId = (typeof FOES)[number];
export const TRICKS = ['forward', 'up', 'down'] as const;
export type Trick = (typeof TRICKS)[number];
export const ITEMS = ['coffee', 'lag', 'cut'] as const;
export type ItemId = (typeof ITEMS)[number];

export interface Hero { hp: number; walk: number; /** How long a blow takes, for the bars of the start page: the blows themselves are in kits.ts. */ slow: number; /** All blows hurt so much more. */ dmg: number; reach: number; /** How far the special with down reaches. */ slam: number; w: number; h: number }
export const STATS: Record<HeroId, Hero> = {
  badger: { hp: 120, walk: 290, slow: 1, dmg: 1, reach: 1, slam: 165, w: 74, h: 96 },
  kangaroo: { hp: 105, walk: 325, slow: 0.78, dmg: 0.8, reach: 0.95, slam: 145, w: 70, h: 112 },
  gorilla: { hp: 150, walk: 245, slow: 1.28, dmg: 1.42, reach: 1.1, slam: 215, w: 90, h: 112 },
  fox: { hp: 115, walk: 310, slow: 0.95, dmg: 0.95, reach: 1.22, slam: 150, w: 72, h: 100 },
};
export const RUN = 1.75;
export const SIDEWAYS = 0.66;
export const JUMP = 960;

/** `lift` above 0 throws into the air, `stop` is how long both stand still at the moment of the hit. */
export interface Blow { dmg: number; push: number; lift: number; stun: number; stop: number; box: Box; /** Down on the ground, from where it comes up again once. */ floor?: boolean; /** So hard that the edge of the stretch sends it back once. */ wall?: boolean; /** Towards the hero instead of away. */ pull?: boolean }
export interface Swing extends Blow { wait: number; live: number; rest: number }
const box = (x0: number, x1: number, y: number, z0 = 0, z1 = 150): Box => ({ x: [x0, x1], y, z: [z0, z1] });
/** For whatever nobody strikes with a blow of their own. */
export const KNOCK: Blow = { dmg: 10, push: 330, lift: 330, stun: 0, stop: 6, box: box(-30, 104, 44, -60, 90) };

/** Three bars of 50. */
export const ENERGY = { full: 150, bar: 50, /** For every second of holding the blow. */ charge: 42, /** From so many hits in a row on, each brings so much more. */ row: [8, 20, 40], more: 0.25, hit: 3.2, hurt: 5, idle: 1.6, cost: { forward: 40, up: 26, down: 34 } as Record<Trick, number>, /** With the move instead of the key. */ move: 0.5 };
/** The heroes' own way forward. */
export const FORWARD = {
  /** One wide sweep of the key. */
  badger: { wait: 12, live: 6, rest: 18, dmg: 27, push: 640, lift: 460, stun: 0, stop: 11, box: box(-60, 205, 92, 0, 170) } as Swing,
  /** Punches while going forward. The last of them throws. */
  kangaroo: { wait: 4, every: 4, punches: 9, speed: 300, rest: 12, each: { dmg: 4, push: 110, lift: 0, stun: 24, stop: 2, box: box(-10, 130, 46) } as Blow, last: { dmg: 12, push: 760, lift: 420, stun: 0, stop: 10, wall: true, box: box(-10, 150, 54) } as Blow },
  /** The enter key flies off and returns. */
  gorilla: { wait: 11, rest: 9, speed: 900, back: 30, life: 100, again: 26, blow: { dmg: 15, push: 260, lift: 300, stun: 0, stop: 5, box: box(-62, 62, 52, -40, 80) } as Blow },
  /** The hook takes the first few it meets along. */
  fox: { wait: 7, reach: 560, speed: 1500, most: 3, rest: 2, dazed: 58, blow: { dmg: 15, push: 0, lift: 0, stun: 58, stop: 3, box: box(-30, 40, 46, 0, 130) } as Blow },
};
/** Blow and jump together: throws off everybody around, for a little health. */
export const BURST = { cost: 8, r: 150, live: 10, rest: 16, blow: { dmg: 8, push: 430, lift: 420, stun: 0, stop: 6, box: box(0, 0, 0) } as Blow };
/** Two bars at once: everything is quicker and harder for a while, and specials cost time instead. Once more spends all that is left in one go. */
export const BOOST = {
  cost: 100, time: 420, special: 55, dmg: 1.15, /** One more step each so many ticks. */ every: 4, r: 260, still: 14, rest: 12,
  away: { dmg: 6, push: 430, lift: 400, stun: 0, stop: 0, box: box(0, 0, 0) } as Blow,
  /** In the middle of a row it holds them where they are, so that the row goes on. */
  hold: { dmg: 3, push: 0, lift: 0, stun: 56, stop: 0, box: box(0, 0, 0) } as Blow,
};
/** All that is left in one go: how much it hurts altogether, how far it reaches, and when it hits. */
export const LOAD = { dmg: 60, more: 110, reach: 1000, still: 44, at: { badger: 38, kangaroo: 72, gorilla: 36, fox: 66 } as Record<HeroId, number>, rest: 26, every: { kangaroo: 4, fox: 5 }, from: 6, big: { dmg: 0, push: 320, lift: 700, stun: 0, stop: 12, wall: true, box: box(0, 0, 0) } as Blow, small: { dmg: 0, push: 0, lift: 0, stun: 60, stop: 0, box: box(0, 0, 0) } as Blow };
/** A step to the side. In the nick of time it slows everybody else, and the next blow goes through a whole row. */
export const SLIP = { time: 17, safe: 13, speed: 620, slow: 80, keen: 75 };
export const SLASH = { wait: 3, live: 9, rest: 10, speed: 2900, blow: { dmg: 20, push: 40, lift: 640, stun: 0, stop: 4, box: box(-90, 120, 70) } as Blow };
export let TRIES = 3;
export const FRIEND = { back: 480, dmg: 0.55 };

export const BAG = 3;
export let COFFEE = 55;
export let LAG = 420;
export const CUT = { dmg: 34, push: 200, lift: 420 };

export interface Foe { hp: number; walk: number; w: number; h: number; score: number }
export const FOE: Record<FoeId, Foe> = {
  popup: { hp: 62, walk: 165, w: 92, h: 118, score: 10 },
  cookie: { hp: 42, walk: 205, w: 74, h: 86, score: 12 },
  timer: { hp: 54, walk: 185, w: 82, h: 100, score: 14 },
  video: { hp: 72, walk: 150, w: 110, h: 112, score: 16 },
  box: { hp: 1, walk: 0, w: 92, h: 82, score: 5 },
  boss: { hp: 2200, walk: 130, w: 200, h: 250, score: 200 },
};
const hurt = (dmg: number, push: number, lift: number, b: Box): Blow => ({ dmg, push, lift, stun: 20, stop: 5, box: b });
export const POPUP = { wind: 26, live: 4, rest: 34, blow: hurt(9, 130, 0, box(0, 104, 30)) };
export const COOKIE = { wind: 34, speed: 640, live: 62, rest: 46, blow: hurt(9, 260, 300, box(-36, 42, 26, 0, 80)) };
export const TIMER = { fuse: 170, r: 165, blow: hurt(20, 380, 430, box(0, 0, 0)), foes: 34 };
export const VIDEO = { wind: 36, rest: 40, speed: 430, life: 130, blow: hurt(8, 90, 0, box(-24, 24, 24, -30, 46)) };
export const BOSS = {
  /** It only loses its balance after so much damage. */
  guard: 130, dazed: 110,
  leap: { wind: 34, fly: 44, r: 185, rest: 62, blow: hurt(17, 330, 420, box(0, 0, 0)) },
  charge: { wind: 48, live: 62, speed: 880, rest: 58, blow: hurt(14, 420, 380, box(-90, 110, 62, 0, 240)) },
  call: { wind: 30, rest: 40, most: 5 },
  /** Halfway it starts itself again: nobody can hurt it, and then it is best to be far away. */
  restart: { at: 0.5, wind: 110, r: 350, blow: hurt(18, 480, 480, box(0, 0, 0)), rest: 30 },
};

/** One arrival: who, how many, and from which side; `top` drops from above. */
export type Group = [FoeId, number, 'right' | 'left' | 'both' | 'top'];
export interface Stretch { waves: Group[][]; boxes: [x: number, y: number, inside: ItemId | ''][] }
/** Each stretch is 1600 wide and keeps everybody in until it is empty. In between is a bit of free way. */
export const WIDE = 1600;
export const GAP = 420;
export const STRETCHES: Stretch[] = [
  { waves: [[['popup', 3, 'top']], [['popup', 2, 'both'], ['cookie', 2, 'right']], [['popup', 5, 'both']]], boxes: [[1250, 60, 'coffee']] },
  { waves: [[['cookie', 3, 'both'], ['popup', 2, 'right']], [['timer', 2, 'right'], ['popup', 3, 'top']], [['cookie', 4, 'both'], ['timer', 1, 'top'], ['popup', 2, 'left']]], boxes: [[500, 40, 'cut'], [1200, 290, '']] },
  { waves: [[['video', 2, 'right'], ['popup', 2, 'left']], [['timer', 2, 'both'], ['cookie', 2, 'both'], ['popup', 2, 'top']], [['video', 1, 'left'], ['popup', 4, 'both']]], boxes: [[700, 30, 'lag'], [1320, 60, 'coffee']] },
  { waves: [[['popup', 4, 'top'], ['cookie', 2, 'left']], [['video', 2, 'both'], ['timer', 2, 'right'], ['popup', 2, 'both']], [['popup', 4, 'both'], ['cookie', 3, 'both'], ['timer', 1, 'top']]], boxes: [[420, 280, ''], [1180, 40, 'coffee']] },
  { waves: [[['boss', 1, 'top']]], boxes: [[260, 40, 'coffee'], [1340, 40, 'cut'], [800, 20, 'lag']] },
];
export const START = 500;
export const left = (i: number): number => START + i * (WIDE + GAP);
export let LENGTH = left(STRETCHES.length - 1) + WIDE;
/** How often a foe leaves something behind. */
export let DROP = 0.09;
/** For a mod, before anything has begun. */
export function tune(t: { tries?: number; coffee?: number; lag?: number; drop?: number; stretches?: Stretch[] }): void {
  TRIES = t.tries ?? TRIES; COFFEE = t.coffee ?? COFFEE; LAG = t.lag ?? LAG; DROP = t.drop ?? DROP;
  if (t.stretches) { STRETCHES.splice(0, STRETCHES.length, ...t.stretches); LENGTH = left(STRETCHES.length - 1) + WIDE; }
}

/** How hard it is: damage and health of foes, how many go for one hero at once, how long they show what is coming. */
export const LEVELS = [
  { dmg: 0.65, hp: 0.8, at: 1, wind: 1.35, pause: 1.5 },
  { dmg: 2.6, hp: 1.25, at: 2, wind: 0.95, pause: 0.85 },
  { dmg: 3.1, hp: 1.45, at: 3, wind: 0.78, pause: 0.6 },
] as const;

/** The pictures of a hero from the side, in this order. For the badger the same again, facing left. */
export const POSES = ['0', '1', '2', 'hit', 'second', 'up', 'slam', 'air', 'down', 'trick'] as const;
export type PoseName = (typeof POSES)[number];
