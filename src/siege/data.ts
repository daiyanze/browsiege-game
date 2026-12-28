// Everything about the siege that is a number: the map, the animals, the foes and the waves.

export const COLS = 9;
export const ROWS = 14;
export type Cell = [number, number];
export const START: Cell = [4, 0];
export const HOME: Cell = [4, 13];
export const PITS: Cell[] = [[7, 3], [1, 6], [8, 9]];

export type BlockKind = 'image' | 'card' | 'button';
/** Pieces of the page that the player may drag about between waves: [kind, column, row, width]. */
export const BLOCKS: [BlockKind, number, number, number][] = [
  ['image', 0, 3, 3], ['card', 3, 3, 2], ['card', 4, 6, 3], ['button', 8, 6, 1], ['image', 0, 9, 3], ['card', 1, 11, 2],
];

export const LIVES = 20;
export const MONEY = 200;

export type Kind = 'badger' | 'kangaroo' | 'fox' | 'flamingo' | 'snail' | 'puffer';
export const KINDS: Kind[] = ['badger', 'kangaroo', 'fox', 'flamingo', 'snail', 'puffer'];
export interface Animal {
  cost: number;
  /** For each of the three levels. */
  dmg: number[];
  cd: number[];
  /** In cells. The kangaroo reaches the one cell in front of it, the fox looks along rows and columns. */
  range: number[];
  /** What it can move: see `weight` below. */
  power?: number[];
  air?: boolean;
}
export const ANIMALS: Record<Kind, Animal> = {
  badger: { cost: 60, dmg: [15, 28, 52], cd: [1.3, 1.2, 1.05], range: [1.5, 1.5, 1.9] },
  kangaroo: { cost: 70, dmg: [12, 22, 40], cd: [1.15, 0.95, 0.8], range: [1, 1, 1], power: [1, 1.6, 2.4] },
  fox: { cost: 70, dmg: [10, 18, 32], cd: [2.4, 1.9, 1.5], range: [4, 5, 6], power: [1.2, 1.9, 2.8] },
  flamingo: { cost: 60, dmg: [6.5, 11, 17], cd: [0.65, 0.6, 0.55], range: [2.8, 3.1, 3.5], air: true },
  snail: { cost: 50, dmg: [2.5, 4.5, 8], cd: [0.5, 0.5, 0.5], range: [1.5, 1.5, 1.9] },
  puffer: { cost: 80, dmg: [13, 24, 40], cd: [1.7, 1.55, 1.4], range: [2.1, 2.3, 2.6], air: true },
};
/** Speed left to whoever walks through the slime, for each level. */
export const SLIME = [0.62, 0.54, 0.45];
/** The kangaroo hits this many at once. */
export const FISTS = [1, 2, 3];
/** A foe shoved against something takes the blow this many times over. */
export const SLAM = 2;
/** Upgrades cost this share of the price. */
export const RAISE = [0.9, 1.7];
/** Share of what was paid that comes back, once a wave has seen the animal. */
export const REFUND = 0.7;

export type FoeKind = 'popup' | 'timer' | 'cookie' | 'crumb' | 'video' | 'note' | 'boss';
export interface Foe {
  hp: number;
  /** Cells a second. */
  speed: number;
  /** A foe can be moved when its weight, times the share of its health that is left, is within the power. */
  weight: number;
  pay: number;
  /** Lives it takes. */
  bite: number;
  /** Taken off every blow, so many small ones do little. Slime ignores it. */
  hide?: number;
}
export const FOES: Record<FoeKind, Foe> = {
  popup: { hp: 30, speed: 1.15, weight: 1, pay: 5, bite: 1 },
  timer: { hp: 22, speed: 2.1, weight: 0.8, pay: 5, bite: 1 },
  cookie: { hp: 95, speed: 0.8, weight: 2.6, pay: 11, bite: 2, hide: 1.5 },
  crumb: { hp: 18, speed: 1.5, weight: 0.4, pay: 2, bite: 1 },
  video: { hp: 170, speed: 0.72, weight: 4, pay: 18, bite: 3, hide: 4 },
  note: { hp: 28, speed: 0.95, weight: 9, pay: 7, bite: 1 },
  boss: { hp: 660, speed: 0.5, weight: 7, pay: 0, bite: 20, hide: 3 },
};
export const CRUMBS = 3;
/** The video hurries everyone around it. */
export const NOISE = { range: 1.7, haste: 1.3 };
/** The full-screen ad leaves a popup behind every so many seconds. */
export const LITTER = 5;

/** Each wave: [kind, how many, seconds between two, seconds before the first]. */
export const WAVES: [FoeKind, number, number, number][][] = [
  [['popup', 8, 1.3, 0]],
  [['popup', 13, 1, 0]],
  [['popup', 8, 1, 0], ['timer', 7, 0.8, 7]],
  [['cookie', 2, 6, 0], ['popup', 12, 1, 3]],
  [['popup', 14, 0.8, 0], ['note', 3, 2.5, 4]],
  [['timer', 14, 0.6, 0], ['cookie', 4, 3, 4]],
  [['video', 3, 5, 0], ['popup', 18, 0.7, 2]],
  [['note', 7, 1.6, 0], ['cookie', 5, 2.6, 2], ['timer', 9, 0.7, 10]],
  [['video', 4, 4, 0], ['popup', 16, 0.7, 1], ['cookie', 4, 3, 6], ['note', 5, 2, 8]],
  [['popup', 14, 0.8, 0], ['boss', 1, 1, 6], ['timer', 12, 0.8, 16], ['video', 2, 6, 18]],
];
/** Health of a wave's foes, wave 0 being the first. */
export const growth = (wave: number, hard = 1): number => (1 + 0.13 * wave + 0.022 * wave * wave) * hard;
export const bonus = (wave: number): number => 20 + 4 * wave;
/** For calling the next wave while foes are still about. */
export const EARLY = 15;
