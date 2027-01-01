// Every number of the game. No page in here.
export const HZ = 60;
export type Hard = 'easy' | 'normal' | 'hard';
export const HARDS: Hard[] = ['easy', 'normal', 'hard'];
/** How many pictures there are, see icons.ts. */
export const ICONS = 80;

/** Where the rest goes after a pair is gone. `apart` and `inward` go along the long side or the short one, and the last three change their mind each time. */
export type Move = 'none' | 'down' | 'up' | 'left' | 'right' | 'apartX' | 'apartY' | 'inX' | 'inY' | Keep;
/** What goes through several, one after every pair. */
export type Keep = 'turn' | 'sway' | 'breathe';
export const MOVES: Move[] = ['none', 'down', 'up', 'left', 'right', 'apartX', 'apartY', 'inX', 'inY', 'turn', 'sway', 'breathe'];
export const ROUNDS: Record<Keep, Exclude<Move, Keep>[]> = { turn: ['down', 'left', 'up', 'right'], sway: ['left', 'right'], breathe: ['inX', 'apartX', 'inY', 'apartY'] };
export const keeps = (m: Move): m is Keep => m in ROUNDS;
/** Which places are left free. */
export type Mask = 'full' | 'corners' | 'hole' | 'cross' | 'two' | 'rings' | 'steps' | 'diamond' | 'windows' | 'bars' | 'frame' | 'glass' | 'waves' | 'checks';
export const MASKS: Record<Mask, (x: number, y: number, w: number, h: number) => boolean> = {
  full: () => true,
  corners: (x, y, w, h) => Math.min(x, w - 1 - x) + Math.min(y, h - 1 - y) > 1,
  hole: (x, y, w, h) => Math.abs(x - (w - 1) / 2) > 2 || Math.abs(y - (h - 1) / 2) > 1,
  cross: (x, y, w, h) => Math.min(x, w - 1 - x) > 2 || Math.min(y, h - 1 - y) > 1,
  two: (x, _, w) => Math.abs(x - (w - 1) / 2) > 1,
  rings: (x, y, w, h) => Math.min(x, w - 1 - x, y, h - 1 - y) !== 1,
  steps: (x, y, w, h) => (x < w / 2 ? x + y > 1 : w - 1 - x + (h - 1 - y) > 1),
  diamond: (x, y, w, h) => Math.abs(x - (w - 1) / 2) / w + Math.abs(y - (h - 1) / 2) / h < 0.6,
  windows: (x, y, w, h) => Math.abs(x - (w - 1) / 2) > 1 && Math.abs(y - (h - 1) / 2) > 1,
  bars: (x, _, w) => Math.min(x, w - 1 - x) % 3 !== 2,
  frame: (x, y, w, h) => Math.min(x, w - 1 - x) < 3 || Math.min(y, h - 1 - y) < 2,
  glass: (x, y, w, h) => Math.abs(x - (w - 1) / 2) > Math.abs(y - (h - 1) / 2) - 1 || Math.abs(x - (w - 1) / 2) < 1,
  waves: (x, y, _, h) => (y + (x >> 1)) % 4 !== 3 || y === 0 || y === h - 1,
  checks: (x, y) => ((x >> 1) + (y >> 1)) % 4 !== 3,
};

/** A level lies on its side: `w` is the long way. Upright phones show it turned. */
export interface Level { w: number; h: number; /** Different pictures. */ kinds: number; move: Move; /** The share of those that are still loading. */ cover: number; /** How many are pinned down. */ pins: number; /** Places that are blocked for good, in twos across the middle. */ walls: number; mask: Mask }
const L = (w: number, h: number, kinds: number, move: Move = 'none', mask: Mask = 'full', cover = 0, pins = 0, walls = 0): Level => ({ w, h, kinds, move, cover, pins, walls, mask });
export const LEVELS: Level[] = [
  L(8, 6, 8), L(10, 6, 10), L(10, 8, 12, 'down'), L(10, 8, 14, 'none', 'corners', 0.15),
  L(10, 8, 14, 'left'), L(12, 8, 16, 'none', 'hole'), L(12, 8, 16, 'up'), L(12, 8, 18, 'none', 'full', 0.2),
  L(12, 8, 18, 'apartX'), L(12, 8, 18, 'apartY'), L(12, 8, 18, 'none', 'cross', 0.2), L(12, 8, 20, 'none', 'rings', 0.25),
  L(12, 8, 20, 'down', 'full', 0, 6), L(12, 8, 18, 'right', 'steps'), L(12, 8, 20, 'inX'), L(12, 8, 22, 'inY'),
  L(12, 8, 22, 'left', 'full', 0.15, 6), L(12, 8, 24, 'inX', 'two'), L(12, 8, 24, 'turn'), L(12, 8, 24, 'none', 'full', 0.35),
  L(12, 8, 24, 'apartX', 'full', 0, 8), L(12, 8, 26, 'inY', 'steps', 0.2), L(12, 8, 26, 'turn', 'full', 0, 8), L(12, 8, 28, 'turn', 'full', 0.25, 6),
  // Blocked places.
  L(10, 8, 14, 'none', 'full', 0, 0, 4), L(12, 8, 18, 'none', 'corners', 0, 0, 6), L(12, 8, 20, 'down', 'full', 0, 0, 6), L(12, 8, 20, 'none', 'windows', 0.2, 0, 4),
  L(12, 8, 22, 'left', 'full', 0, 0, 8), L(12, 8, 22, 'none', 'diamond', 0, 0, 6), L(12, 8, 22, 'up', 'steps', 0.15, 0, 6), L(12, 8, 24, 'none', 'full', 0, 0, 12),
  L(12, 8, 24, 'apartX', 'full', 0, 0, 6), L(12, 8, 24, 'inY', 'hole', 0, 0, 4), L(12, 8, 24, 'right', 'full', 0, 6, 6), L(12, 8, 24, 'none', 'full', 0.15, 0, 10),
  // Back and forth, in new shapes.
  L(12, 8, 20, 'sway'), L(12, 8, 26, 'none', 'bars', 0.3, 0, 4), L(12, 8, 22, 'breathe'), L(12, 8, 22, 'down', 'glass'),
  L(12, 8, 24, 'sway', 'waves'), L(12, 8, 24, 'inX', 'bars', 0.15), L(12, 8, 26, 'breathe', 'diamond', 0.15, 6), L(12, 8, 24, 'sway', 'frame', 0, 6),
  L(12, 8, 26, 'up', 'checks', 0.2), L(12, 8, 26, 'breathe', 'full', 0.2), L(12, 8, 26, 'sway', 'full', 0.2, 6), L(12, 8, 28, 'breathe', 'waves', 0, 6),
  // All of it together.
  L(12, 8, 26, 'sway', 'full', 0, 0, 6), L(12, 8, 26, 'turn', 'windows', 0.2), L(12, 8, 28, 'down', 'frame', 0.2, 0, 4), L(12, 8, 28, 'breathe', 'full', 0, 0, 8),
  L(12, 8, 28, 'none', 'checks', 0.35, 0, 6), L(12, 8, 30, 'turn', 'glass', 0, 8), L(12, 8, 28, 'apartY', 'full', 0.15, 6, 4), L(12, 8, 28, 'sway', 'corners', 0.15, 0, 8),
  L(12, 8, 30, 'turn', 'full', 0, 0, 8), L(12, 8, 28, 'inX', 'full', 0.1, 6), L(12, 8, 30, 'breathe', 'full', 0.15, 6, 4), L(12, 8, 32, 'turn', 'full', 0.15, 6, 6),
];
/** So many are on one page of the title. */
export const PAGE = 12;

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
