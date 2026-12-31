// Every number of the game. No page in here.
export const HZ = 60;
export type Hard = 'easy' | 'normal' | 'hard';
export const HARDS: Hard[] = ['easy', 'normal', 'hard'];
/** How many pictures there are, see icons.ts. */
export const ICONS = 32;

/** Where the rest goes after a pair is gone. `apart` and `inward` go along the long side or the short one, `turn` changes its mind each time. */
export type Move = 'none' | 'down' | 'up' | 'left' | 'right' | 'apartX' | 'apartY' | 'inX' | 'inY' | 'turn';
export const MOVES: Move[] = ['none', 'down', 'up', 'left', 'right', 'apartX', 'apartY', 'inX', 'inY', 'turn'];
/** What `turn` goes through. */
export const ROUND: Move[] = ['down', 'left', 'up', 'right'];
/** Which places are left free. */
export type Mask = 'full' | 'corners' | 'hole' | 'cross' | 'two' | 'rings' | 'steps';
export const MASKS: Record<Mask, (x: number, y: number, w: number, h: number) => boolean> = {
  full: () => true,
  corners: (x, y, w, h) => Math.min(x, w - 1 - x) + Math.min(y, h - 1 - y) > 1,
  hole: (x, y, w, h) => Math.abs(x - (w - 1) / 2) > 2 || Math.abs(y - (h - 1) / 2) > 1,
  cross: (x, y, w, h) => Math.min(x, w - 1 - x) > 2 || Math.min(y, h - 1 - y) > 1,
  two: (x, _, w) => Math.abs(x - (w - 1) / 2) > 1,
  rings: (x, y, w, h) => Math.min(x, w - 1 - x, y, h - 1 - y) !== 1,
  steps: (x, y, w, h) => (x < w / 2 ? x + y > 1 : w - 1 - x + (h - 1 - y) > 1),
};

/** A level lies on its side: `w` is the long way. Upright phones show it turned. */
export interface Level { w: number; h: number; /** Different pictures. */ kinds: number; move: Move; /** The share of those that are still loading. */ cover: number; /** How many are pinned down. */ pins: number; mask: Mask }
const L = (w: number, h: number, kinds: number, move: Move = 'none', mask: Mask = 'full', cover = 0, pins = 0): Level => ({ w, h, kinds, move, cover, pins, mask });
export const LEVELS: Level[] = [
  L(8, 6, 8), L(10, 6, 10), L(10, 8, 12, 'down'), L(10, 8, 14, 'none', 'corners', 0.15),
  L(10, 8, 14, 'left'), L(12, 8, 16, 'none', 'hole'), L(12, 8, 16, 'up'), L(12, 8, 18, 'none', 'full', 0.2),
  L(12, 8, 18, 'apartX'), L(12, 8, 18, 'apartY'), L(12, 8, 18, 'none', 'cross', 0.2), L(12, 8, 20, 'none', 'rings', 0.25),
  L(12, 8, 20, 'down', 'full', 0, 6), L(12, 8, 18, 'right', 'steps'), L(12, 8, 20, 'inX'), L(12, 8, 22, 'inY'),
  L(12, 8, 22, 'left', 'full', 0.15, 6), L(12, 8, 24, 'inX', 'two'), L(12, 8, 24, 'turn'), L(12, 8, 24, 'none', 'full', 0.35),
  L(12, 8, 24, 'apartX', 'full', 0, 8), L(12, 8, 26, 'inY', 'steps', 0.2), L(12, 8, 26, 'turn', 'full', 0, 8), L(12, 8, 28, 'turn', 'full', 0.25, 6),
];

/** Seconds for each pair. */
export const TIME: Record<Hard, number> = { easy: 5, normal: 3.4, hard: 2.4 };
/** Pictures more or less than the level says. */
export const MORE: Record<Hard, number> = { easy: -3, normal: 0, hard: 3 };
/** A pair within so many seconds of the last one goes on with the row, and from the third on each gives a second. */
export const ROW = { secs: 4, from: 3, gives: 1 };
export const TOOLS = { hints: 3, shuffles: 2 };
export const POINTS = { pair: 10, row: 2, most: 20, left: 5 };
/** The share of the time that is left, for three stars and for two. */
export const STARS = [0.45, 0.2];
