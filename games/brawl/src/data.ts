// All numbers of the brawl: the page that is the arena, the fighters, their blows and their tricks.
// Lengths are in pixels of a world of 1920 by 1080, speeds in pixels a second, times in seconds.
export const HZ = 60;
export const W = 1920;
export const H = 1080;
/** How far past the window's edge somebody has to fly to be out. */
export const OUT = { x: 50, top: 150, bottom: 60 };

export let LIVES = 20;
export let MATCH = 240;
/** For a mod, before anything has begun. */
export const tune = (t: { lives?: number; time?: number }): void => { LIVES = t.lives ?? LIVES; MATCH = t.time ?? MATCH; };
export const BACK_IN = 2.5;
/** Nobody can be hurt for so long after coming back. */
export const SAFE = 2;

export interface Plat { x: number; y: number; w: number; h: number; solid?: boolean; look: 'floor' | 'card' | 'picture' | 'button' | 'tab' }
/** The floor comes first. Everything else can be jumped through from below and dropped through with "down". */
export const PLATS: Plat[] = [
  { x: 260, y: 850, w: 1400, h: 76, solid: true, look: 'floor' },
  { x: 370, y: 655, w: 370, h: 150, look: 'card' },
  { x: 1180, y: 655, w: 370, h: 150, look: 'picture' },
  { x: 815, y: 560, w: 290, h: 56, look: 'button' },
  { x: 560, y: 390, w: 250, h: 50, look: 'tab' },
  { x: 1110, y: 390, w: 250, h: 50, look: 'tab' },
];
export const FLOOR = PLATS[0];
/** Where each of the twelve begins, and comes back. */
export const SPOTS: [number, number][] = [
  [430, 850], [330, 850], [530, 850], [470, 655], [630, 655], [650, 390],
  [1490, 850], [1590, 850], [1390, 850], [1450, 655], [1290, 655], [1270, 390],
];

export const HEROES = ['badger', 'kangaroo', 'bat', 'shark', 'rabbit', 'elephant', 'croc', 'gorilla', 'frog', 'pig', 'armadillo', 'lion'] as const;
export type HeroId = (typeof HEROES)[number];
export type Size = 'light' | 'middle' | 'heavy';
/** What being light or heavy does to the blows everybody shares. */
export const SIZES: Record<Size, { slow: number; dmg: number; push: number; w: number; h: number }> = {
  light: { slow: 0.85, dmg: 0.88, push: 0.94, w: 56, h: 82 },
  middle: { slow: 1, dmg: 1, push: 1, w: 64, h: 88 },
  heavy: { slow: 1.2, dmg: 1.2, push: 1.08, w: 76, h: 94 },
};
export type Rescue = 'fly' | 'hook' | 'dash';
export interface Hero { size: Size; weight: number; run: number; jump: number; rescue: Rescue; cd: number }
/** `cd` is the wait after the hero's own trick. */
export const STATS: Record<HeroId, Hero> = {
  badger: { size: 'middle', weight: 1.05, run: 430, jump: 1, rescue: 'dash', cd: 4 },
  kangaroo: { size: 'middle', weight: 0.95, run: 450, jump: 1.08, rescue: 'dash', cd: 8 },
  bat: { size: 'light', weight: 0.9, run: 440, jump: 1, rescue: 'fly', cd: 4 },
  shark: { size: 'middle', weight: 1.05, run: 440, jump: 0.98, rescue: 'dash', cd: 5 },
  rabbit: { size: 'light', weight: 1, run: 510, jump: 1.08, rescue: 'dash', cd: 3.5 },
  elephant: { size: 'heavy', weight: 1.25, run: 360, jump: 0.96, rescue: 'hook', cd: 6 },
  croc: { size: 'heavy', weight: 1.1, run: 385, jump: 0.97, rescue: 'dash', cd: 5 },
  gorilla: { size: 'heavy', weight: 1.22, run: 380, jump: 0.98, rescue: 'hook', cd: 5 },
  frog: { size: 'light', weight: 0.87, run: 430, jump: 1.12, rescue: 'dash', cd: 6 },
  pig: { size: 'middle', weight: 1, run: 400, jump: 0.98, rescue: 'fly', cd: 4 },
  armadillo: { size: 'heavy', weight: 1.2, run: 340, jump: 0.96, rescue: 'hook', cd: 5 },
  lion: { size: 'middle', weight: 1.05, run: 435, jump: 1, rescue: 'hook', cd: 6 },
};

export const MOVE = { gravity: 2700, jump: 1090, second: 1010, fall: 1000, fast: 1450, ground: 4600, air: 2500, stop: 3600, drift: 900 };

/** A hit: damage, push without any damage taken before, push for every 100% taken, and the angle, up from ahead. */
export interface Blow { dmg: number; push: number; grow: number; angle: number; /** Goes through a raised shield. */ through?: boolean; pin?: number }
export type Swing = 'side' | 'up' | 'down' | 'dive';
/** The blows everybody has. The box is measured from the middle of the feet, ahead and up. Times are in ticks. */
export const SWINGS: Record<Swing, Blow & { wait: number; live: number; rest: number; box: [number, number, number, number] }> = {
  side: { dmg: 7, push: 270, grow: 560, angle: 36, wait: 6, live: 4, rest: 11, box: [6, 12, 104, 82] },
  up: { dmg: 7, push: 430, grow: 470, angle: 84, wait: 6, live: 5, rest: 13, box: [-50, 62, 62, 160] },
  down: { dmg: 8, push: 330, grow: 470, angle: 58, wait: 7, live: 5, rest: 15, box: [-92, -6, 92, 44] },
  dive: { dmg: 8, push: 300, grow: 480, angle: -72, wait: 8, live: 9, rest: 13, box: [-44, -44, 44, 40] },
};
/** Holding the key makes the blow stronger, up to so much after `full` ticks. */
export const CHARGE = { full: 45, dmg: 1.9, push: 1.6 };
/** What a pushed fighter loses in speed each second, how long it cannot act for each px/s, and how hard it falls meanwhile. `grow` is for all blows alike. */
export const FLIGHT = { grow: 1.6, drag: 1250, stun: 0.00036, gravity: 0.55 };

export const SHIELD = { hp: 42, hold: 9, heal: 8, broken: 2, cost: 1.15, push: 170 };
export const DODGE = { ticks: 17, speed: 640, rest: 8 };
export const RESCUE = { dash: { vy: -1130, vx: 430, ticks: 16 }, fly: { up: -520, secs: 0.85 }, hook: { reach: 640, speed: 1500, miss: -900 }, blow: { dmg: 5, push: 300, grow: 300, angle: 78 } as Blow };

/** The heroes' own tricks. */
export const TRICKS = {
  badger: { wait: 13, live: 5, rest: 18, box: [0, 0, 138, 108] as const, blow: { dmg: 14, push: 420, grow: 740, angle: 34 } as Blow },
  croc: { ticks: 15, speed: 820, hold: 24, heal: 6, throwIt: { dmg: 12, push: 430, grow: 560, angle: 46, through: true } as Blow, reach: 62 },
  kangaroo: { secs: 3.2, speed: 400, again: 0.55, blow: { dmg: 4, push: 260, grow: 290, angle: 48 } as Blow },
  gorilla: { wait: 15, rest: 20, r: 205, plunge: 1500, blow: { dmg: 12, push: 480, grow: 560, angle: 68 } as Blow },
  bat: { wait: 9, rest: 13, reach: 300, half: 0.55, blow: { dmg: 10, push: 450, grow: 470, angle: 24 } as Blow },
  frog: { reach: 470, hops: 3, speed: 1500, blow: { dmg: 6, push: 250, grow: 390, angle: -50 } as Blow, last: { dmg: 7, push: 360, grow: 540, angle: 60 } as Blow },
  shark: { ticks: 27, speed: 980, blow: { dmg: 10, push: 420, grow: 520, angle: 42 } as Blow },
  pig: { wait: 9, rest: 11, speed: 900, turn: 0.55, life: 1.3, purse: 9, blow: { dmg: 4, push: 240, grow: 340, angle: 36 } as Blow },
  rabbit: { back: 2.2, burst: 150, share: 1, blow: { dmg: 15, push: 460, grow: 680, angle: 60 } as Blow },
  armadillo: { wait: 8, rest: 10, speed: 620, up: -420, secs: 4.5, half: 105, slow: 0.45, dmg: 1.5, again: 0.5 },
  elephant: { suck: 42, reach: 350, pull: 620, rest: 18, box: [0, -10, 190, 120] as const, blow: { dmg: 11, push: 480, grow: 640, angle: 32 } as Blow },
  lion: { wait: 7, rest: 12, speed: 1150, life: 0.62, blow: { dmg: 5, push: 0, grow: 0, angle: 0, pin: 1 } as Blow, more: 1.25 },
};
