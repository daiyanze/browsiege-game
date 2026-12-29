// The ground of "占线": one large map, laid out in cells, row 0 at the top. It is our own: an old
// portal page, with its five columns of links as places to fight for. Blue starts on the left and red
// on the right, and one half is the other turned around the middle, so that neither is better off.
import { Grid } from '../engine';

export type Point = [x: number, z: number];
export interface Rect { x: number; z: number; w: number; d: number }
/** `house` nobody sees or gets over. The others can be jumped onto, except the `banner`. */
export type Kind = 'house' | 'wall' | 'banner' | 'parcel' | 'button';
export interface Piece extends Rect { h: number; kind: Kind }
export interface Flag { x: number; z: number }

export const W = 120, H = 84;
export const NAMES = ['A', 'B', 'C', 'D', 'E'];
export const FLAGS: Flag[] = [{ x: 30, z: 17 }, { x: 29, z: 66 }, { x: 60, z: 42 }, { x: 91, z: 18 }, { x: 90, z: 67 }];

const p = (kind: Kind, h: number) => (x: number, z: number, w: number, d: number): Piece => ({ kind, h, x, z, w, d });
const house = p('house', 4), tower = p('house', 5), wall = p('wall', 2.6), banner = p('banner', 2.1), parcel = p('parcel', 1), button = p('button', 0.7);

/** The left half and what lies on the line through the middle. */
const HALF: Piece[] = [
  // Around the start: two ways out to each side and one to the middle.
  house(14, 22, 5, 8), house(14, 54, 5, 8), wall(14, 34, 1, 5), wall(14, 45, 1, 5), parcel(18, 38, 1, 2), parcel(19, 44, 2, 1), button(12, 41, 1, 2),
  banner(16, 12, 1, 6), banner(16, 66, 1, 6),

  // A: a yard with a wall around it that is open at four places.
  wall(23, 9, 6, 1), wall(32, 9, 6, 1), wall(23, 10, 1, 5), wall(23, 19, 1, 5), wall(37, 10, 1, 4), wall(37, 18, 1, 6), wall(24, 23, 5, 1), wall(33, 23, 4, 1),
  parcel(27, 13, 2, 1), parcel(33, 14, 1, 2), button(31, 20, 2, 1), parcel(26, 19, 1, 2), button(34, 11, 2, 1),
  house(22, 2, 8, 4), house(34, 2, 8, 4), button(29, 6, 1, 2),

  // B: between three houses, open to the middle.
  house(20, 73, 9, 6), house(33, 73, 8, 5), tower(19, 60, 4, 7), parcel(26, 62, 2, 1), parcel(32, 64, 1, 2), parcel(27, 69, 1, 1), button(31, 69, 2, 1), parcel(24, 66, 1, 2), button(34, 60, 1, 2),
  wall(36, 62, 1, 5), wall(26, 57, 7, 1),

  // Between the start and the middle.
  house(23, 29, 7, 6), house(23, 48, 7, 5), tower(35, 28, 5, 8), house(35, 48, 5, 7), parcel(33, 38, 1, 2), button(31, 44, 2, 1), parcel(26, 40, 2, 1), banner(39, 40, 1, 4), parcel(42, 36, 1, 2), parcel(41, 47, 2, 1),

  // Over the top and under the bottom, for those who go around.
  house(46, 3, 6, 6), house(43, 13, 5, 7), parcel(40, 9, 2, 1), button(50, 12, 2, 1), parcel(53, 8, 1, 2), house(45, 24, 8, 4), parcel(41, 22, 1, 2),
  house(43, 60, 6, 6), tower(45, 71, 6, 7), parcel(40, 68, 2, 1), parcel(52, 66, 1, 2), button(43, 69, 2, 1), house(52, 56, 5, 7), parcel(42, 57, 1, 1), parcel(54, 75, 2, 1),

  // C: an open place with low things on it and two high ones at its rims.
  wall(46, 34, 1, 5), wall(46, 45, 1, 5), parcel(50, 38, 1, 2), button(50, 44, 3, 1), parcel(54, 40, 1, 2), parcel(56, 45, 2, 1), button(55, 36, 2, 1), house(50, 30, 6, 3), parcel(59, 38, 2, 1), banner(57, 22, 1, 5),
];
export const PIECES: Piece[] = [...HALF, ...HALF.map((c) => ({ ...c, x: W - c.x - c.w, z: H - c.z - c.d }))];

/** Places to go around by, so that not everybody takes the shortest way. */
const AROUND: Point[] = [[32, 40], [53, 11], [49, 69], [42, 25], [38, 58]];
export const NODES: Point[] = [...AROUND, ...AROUND.map(([x, z]): Point => [W - x, H - z])];

/** Where each team starts. Nobody of the other one stays there for long. */
export const HOME: [Rect, Rect] = [{ x: 1, z: 31, w: 9, d: 22 }, { x: W - 10, z: 31, w: 9, d: 22 }];

export const newGround = (): Grid => {
  const g = new Grid(W, H);
  for (let x = 0; x < W; x++) { g.set(x, 0, Infinity); g.set(x, H - 1, Infinity); }
  for (let z = 0; z < H; z++) { g.set(0, z, Infinity); g.set(W - 1, z, Infinity); }
  for (const c of PIECES) g.fill(c.x, c.z, c.w, c.d, c.h);
  return g;
};
export const inside = (r: Rect, x: number, z: number): boolean => x >= r.x && z >= r.z && x < r.x + r.w && z < r.z + r.d;
/** Which point somebody stands in, or -1. */
export function flagAt(x: number, z: number, reach: number): number {
  for (let i = 0; i < FLAGS.length; i++) if (Math.hypot(FLAGS[i].x - x, FLAGS[i].z - z) <= reach) return i;
  return -1;
}
