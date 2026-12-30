// Small pixel pictures that only this game has: the cars and what is built into them, for lists and
// for the belt. Those of the weapons come from the unpacking.
import { Rect, armPic, rectPic } from '../../../shared/content/arms';
import { picOf } from '../../unpack/src/arsenal';
import type { Arm, CarKind, Item, NewGun, Owned } from './data';

const DARK = '#3b4358', STEEL = '#8a93a6', PALE = '#c9d2e6', WHITE = '#ffffff', TYRE = '#262d40', GLASS = '#7fd6e0', GOLD = '#ffe14d', ORANGE = '#ff9a3d', LEAF = '#6f8f78', TAPE = '#f3e3bd', BOX = '#c8a56a';
const wheel = (x: number, y: number, r = 3): Rect[] => [[TYRE, x - r, y - r + 1, r * 2, r * 2 - 2], [TYRE, x - r + 1, y - r, r * 2 - 2, r * 2], [PALE, x - 1, y - 1, 2, 2]];
const ART: Record<CarKind | Item | NewGun | 'skull' | 'down' | 'assist' | 'topGun' | 'autoGun' | 'cannon' | 'missile' | 'planeGun' | 'bomb' | 'ram' | 'wreck' | 'fall' | 'rubble', { w: number; h: number; rects: Rect[] }> = {
  bike: { w: 28, h: 17, rects: [...wheel(6, 12, 4), ...wheel(22, 12, 4), [STEEL, 7, 8, 13, 3], [WHITE, 11, 5, 7, 4], [DARK, 4, 6, 8, 2], [DARK, 18, 2, 5, 1], [STEEL, 19, 3, 2, 5], [GOLD, 22, 5, 2, 2]] },
  jeep: { w: 34, h: 18, rects: [[LEAF, 2, 8, 30, 5], ['#8fb09a', 2, 8, 30, 1], [GLASS, 20, 3, 2, 5], [DARK, 9, 5, 3, 4], [STEEL, 6, 1, 1, 8], [DARK, 5, 1, 9, 2], [GOLD, 24, 8, 4, 6], ...wheel(8, 14), ...wheel(26, 14)] },
  apc: { w: 38, h: 19, rects: [[BOX, 2, 6, 33, 7], ['#dcbb80', 3, 4, 27, 3], [TAPE, 15, 4, 4, 9], ['#5dff8f', 4, 9, 10, 2], [DARK, 14, 9, 16, 2], [DARK, 18, 1, 6, 3], [DARK, 24, 2, 11, 1], ...wheel(6, 15), ...wheel(14, 15), ...wheel(23, 15), ...wheel(31, 15)] },
  tank: { w: 42, h: 19, rects: [[TYRE, 3, 11, 30, 6], [TYRE, 5, 10, 26, 8], [STEEL, 6, 13, 3, 2], [STEEL, 12, 13, 3, 2], [STEEL, 18, 13, 3, 2], [STEEL, 24, 13, 3, 2], [PALE, 3, 8, 30, 3], ['#7b88a6', 10, 2, 15, 6], [WHITE, 14, 3, 1, 3], [WHITE, 17, 3, 1, 3], [WHITE, 20, 3, 1, 3], ['#5b6787', 25, 4, 15, 2], [DARK, 38, 3, 3, 4]] },
  heli: { w: 40, h: 20, rects: [[WHITE, 14, 7, 16, 9], [PALE, 14, 14, 16, 2], [GLASS, 26, 8, 6, 5], [WHITE, 3, 8, 12, 3], [PALE, 2, 4, 3, 6], [STEEL, 21, 4, 2, 3], ['#2a3145', 7, 2, 4, 2], ['#5b6787', 14, 2, 4, 2], ['#7885a3', 21, 2, 4, 2], ['#97a3bf', 28, 2, 4, 2], [PALE, 35, 2, 3, 2], [DARK, 13, 18, 18, 1], [DARK, 17, 16, 1, 2], [DARK, 26, 16, 1, 2]] },
  plane: { w: 38, h: 18, rects: [[WHITE, 2, 8, 12, 3], [WHITE, 6, 7, 16, 3], [WHITE, 12, 6, 18, 3], [WHITE, 22, 6, 13, 2], [PALE, 10, 10, 18, 3], [PALE, 12, 13, 8, 2], [STEEL, 2, 5, 5, 3], [GLASS, 22, 4, 5, 2]] },
  base: { w: 42, h: 21, rects: [['#4d5b7c', 2, 8, 37, 8], ['#6b7a9e', 2, 7, 37, 2], [WHITE, 6, 9, 21, 5], ['#5dff8f', 8, 11, 2, 2], ['#5dff8f', 12, 11, 2, 2], [GOLD, 16, 11, 2, 2], [GLASS, 32, 8, 6, 4], [DARK, 7, 1, 1, 7], [DARK, 14, 1, 1, 7], [DARK, 21, 1, 1, 7], ...wheel(8, 17), ...wheel(17, 17), ...wheel(33, 17)] },
  truck: { w: 40, h: 19, rects: [[LEAF, 28, 5, 9, 9], [GLASS, 31, 6, 6, 4], ['#3f4a66', 2, 11, 26, 3], [BOX, 3, 4, 7, 7], ['#dcbb80', 11, 4, 7, 7], [BOX, 19, 4, 7, 7], [TAPE, 6, 4, 1, 7], [TAPE, 14, 4, 1, 7], [TAPE, 22, 4, 1, 7], ...wheel(8, 15), ...wheel(32, 15)] },
  station: { w: 26, h: 26, rects: [['#4d5b7c', 3, 17, 20, 8], [WHITE, 5, 19, 16, 4], ['#5dff8f', 7, 20, 2, 2], ['#5dff8f', 11, 20, 2, 2], [STEEL, 12, 5, 2, 12], [DARK, 5, 8, 1, 9], [DARK, 20, 8, 1, 9], [GOLD, 11, 4, 4, 2], [PALE, 7, 3, 2, 4], [PALE, 17, 3, 2, 4], [PALE, 4, 1, 2, 8], [PALE, 20, 1, 2, 8]] },
  boost: { w: 26, h: 12, rects: [[PALE, 1, 3, 2, 6], [STEEL, 3, 5, 4, 2], [WHITE, 7, 2, 11, 8], [ORANGE, 10, 3, 8, 6], [GOLD, 10, 3, 8, 2], [STEEL, 18, 4, 2, 4], [PALE, 20, 5, 5, 1]] },
  shock: { w: 24, h: 18, rects: [[DARK, 7, 1, 10, 3], [LEAF, 2, 4, 20, 12], ['#8fb09a', 2, 4, 20, 2], [WHITE, 5, 7, 14, 7], ['#1f9d55', 7, 10, 2, 1], ['#1f9d55', 9, 8, 1, 4], ['#1f9d55', 10, 9, 1, 4], ['#1f9d55', 11, 8, 1, 3], ['#1f9d55', 12, 10, 5, 1]] },
  box: { w: 26, h: 18, rects: [[LEAF, 1, 5, 24, 12], ['#8fb09a', 1, 4, 24, 3], [DARK, 9, 2, 8, 2], [GOLD, 12, 4, 2, 13], [DARK, 4, 10, 6, 3], [DARK, 16, 10, 6, 3]] },
  cover: { w: 30, h: 16, rects: [[GOLD, 1, 2, 28, 11], [DARK, 3, 2, 4, 3], [DARK, 11, 2, 4, 3], [DARK, 19, 2, 4, 3], [WHITE, 3, 5, 24, 5], [DARK, 6, 7, 18, 1], [DARK, 7, 10, 4, 3], [DARK, 15, 10, 4, 3], [DARK, 23, 10, 4, 3], [STEEL, 4, 13, 3, 3], [STEEL, 23, 13, 3, 3]] },
  glass: { w: 28, h: 14, rects: [[DARK, 2, 3, 6, 6], [STEEL, 8, 2, 8, 8], [PALE, 8, 2, 8, 2], [DARK, 16, 1, 7, 10], [GLASS, 23, 2, 3, 8], [ORANGE, 10, 6, 3, 2]] },
  // Words that run past, on a light frame.
  ticker: { w: 38, h: 16, rects: [[DARK, 1, 5, 8, 4], [DARK, 2, 8, 4, 4], [DARK, 11, 10, 3, 5], ['#4b5570', 8, 3, 18, 8], [DARK, 9, 5, 16, 4], [GOLD, 10, 6, 3, 2], [GOLD, 14, 6, 1, 2], [GOLD, 16, 6, 4, 2], [GOLD, 21, 6, 2, 2], [ORANGE, 17, 11, 6, 4], [GOLD, 17, 11, 6, 1], [STEEL, 26, 5, 11, 2], [PALE, 26, 5, 11, 1], [DARK, 35, 4, 2, 4]] },
  // A heavy folder with a bar that never gets full.
  bigFile: { w: 44, h: 18, rects: [[DARK, 1, 6, 8, 6], [DARK, 12, 12, 3, 5], [BOX, 8, 3, 21, 9], ['#dcbb80', 8, 3, 21, 1], ['#dcbb80', 9, 1, 8, 3], [WHITE, 11, 7, 15, 3], ['#1f9d55', 12, 8, 9, 1], ['#a8703a', 18, 12, 8, 5], ['#c8a56a', 18, 12, 8, 1], [STEEL, 29, 5, 13, 4], [PALE, 29, 5, 13, 1], [DARK, 40, 4, 3, 6], [STEEL, 32, 9, 1, 7], [STEEL, 36, 9, 1, 7]] },
  // A camera with its light on and a round tank.
  liveGun: { w: 42, h: 19, rects: [[DARK, 1, 6, 7, 5], [DARK, 10, 11, 3, 5], ['#3b2f4f', 7, 3, 20, 8], ['#5e4b7d', 7, 3, 20, 1], ['#b83280', 9, 5, 7, 4], [WHITE, 10, 6, 1, 2], [WHITE, 12, 6, 1, 2], [WHITE, 14, 6, 1, 2], ['#ff7ab8', 23, 4, 2, 2], ['#5e4b7d', 15, 10, 9, 8], ['#b83280', 17, 12, 5, 4], [DARK, 27, 4, 3, 6], [STEEL, 30, 4, 10, 1], [PALE, 30, 6, 10, 1], [STEEL, 30, 8, 10, 1], [DARK, 38, 3, 3, 7]] },
  // One page in two halves, one barrel for each.
  splitGun: { w: 32, h: 14, rects: [['#b5793f', 1, 6, 8, 4], ['#7d5128', 1, 9, 6, 3], [DARK, 9, 9, 3, 3], [WHITE, 8, 2, 11, 8], [PALE, 8, 2, 11, 2], [DARK, 13, 2, 1, 8], [ORANGE, 9, 2, 2, 1], [STEEL, 19, 3, 12, 2], [PALE, 19, 3, 12, 1], [STEEL, 19, 6, 12, 2], [PALE, 19, 6, 12, 1], [DARK, 29, 2, 2, 7]] },
  // A note pinned to the top, and a long barrel.
  slugGun: { w: 40, h: 14, rects: [['#7d5128', 1, 6, 9, 4], ['#b5793f', 1, 6, 9, 1], [DARK, 11, 9, 3, 4], ['#4b5570', 9, 4, 14, 6], ['#6d7892', 9, 4, 14, 1], [GOLD, 11, 2, 9, 5], ['#e0b71c', 11, 6, 9, 1], [DARK, 13, 4, 5, 1], [ORANGE, 15, 0, 2, 3], [STEEL, 23, 5, 16, 3], [PALE, 23, 5, 16, 1], ['#b5793f', 24, 9, 9, 2], [DARK, 37, 4, 2, 5]] },
  // Brought down, and brought down by a shot to the head.
  down: { w: 13, h: 13, rects: [[WHITE, 1, 1, 3, 3], [WHITE, 9, 1, 3, 3], [WHITE, 3, 3, 3, 3], [WHITE, 7, 3, 3, 3], [WHITE, 5, 5, 3, 3], [WHITE, 7, 7, 3, 3], [WHITE, 3, 7, 3, 3], [WHITE, 9, 9, 3, 3], [WHITE, 1, 9, 3, 3]] },
  // Had a part in it: a plus.
  assist: { w: 11, h: 11, rects: [[PALE, 4, 1, 3, 9], [PALE, 1, 4, 9, 3], [WHITE, 4, 1, 3, 1], [WHITE, 1, 4, 9, 1]] },
  skull: { w: 18, h: 18, rects: [[GOLD, 4, 1, 10, 11], [GOLD, 2, 3, 14, 7], [WHITE, 5, 2, 5, 1], [TYRE, 4, 6, 4, 4], [TYRE, 10, 6, 4, 4], [TYRE, 8, 10, 2, 2], [GOLD, 5, 12, 8, 4], [TYRE, 7, 13, 1, 3], [TYRE, 10, 13, 1, 3]] },
  topGun: { w: 34, h: 14, rects: [[DARK, 2, 4, 6, 4], [STEEL, 7, 3, 13, 5], [PALE, 7, 3, 13, 1], [LEAF, 9, 8, 7, 5], [DARK, 20, 5, 13, 1], [PALE, 17, 1, 2, 9]] },
  autoGun: { w: 34, h: 13, rects: [[BOX, 2, 3, 14, 8], [TAPE, 7, 3, 3, 8], [DARK, 16, 5, 15, 3], [STEEL, 29, 4, 4, 5]] },
  cannon: { w: 36, h: 12, rects: [['#7b88a6', 2, 2, 14, 8], [WHITE, 6, 4, 1, 4], [WHITE, 9, 4, 1, 4], [WHITE, 12, 4, 1, 4], ['#5b6787', 16, 4, 16, 3], [DARK, 31, 3, 4, 5]] },
  missile: { w: 28, h: 10, rects: [[STEEL, 4, 3, 17, 4], [ORANGE, 21, 3, 4, 4], [DARK, 2, 1, 4, 8], [GOLD, 0, 4, 2, 2]] },
  planeGun: { w: 30, h: 10, rects: [[WHITE, 2, 2, 14, 6], [PALE, 2, 6, 14, 2], [DARK, 16, 3, 12, 1], [DARK, 16, 6, 12, 1]] },
  bomb: { w: 14, h: 20, rects: [[DARK, 3, 1, 8, 3], [STEEL, 3, 6, 8, 9], [STEEL, 5, 4, 4, 13], [ORANGE, 3, 10, 8, 2]] },
  ram: { w: 26, h: 16, rects: [...wheel(8, 9, 6), [GOLD, 17, 3, 6, 2], [GOLD, 18, 8, 7, 2], [GOLD, 17, 13, 6, 2]] },
  wreck: { w: 20, h: 18, rects: [[ORANGE, 5, 4, 10, 10], [ORANGE, 3, 6, 14, 6], [GOLD, 7, 6, 6, 6], [DARK, 2, 1, 3, 3], [DARK, 15, 2, 3, 3], [DARK, 14, 14, 4, 3]] },
  fall: { w: 14, h: 20, rects: [[PALE, 5, 1, 4, 11], [PALE, 2, 10, 10, 3], [PALE, 4, 13, 6, 3], [PALE, 6, 16, 2, 2]] },
  rubble: { w: 22, h: 16, rects: [['#b3aea3', 2, 9, 8, 6], ['#cdc8bb', 8, 5, 8, 10], ['#a39d91', 14, 10, 6, 5], ['#cdc8bb', 4, 2, 4, 3]] },
};
const made = new Map<string, HTMLCanvasElement>();
export function picOfArm(id: Arm | CarKind | Item | 'skull' | 'down' | 'assist'): HTMLCanvasElement {
  if (id === 'rocket') return armPic('rocket').img;
  const art = ART[id as CarKind];
  if (!art) return picOf(id as Owned).img;
  let pic = made.get(id);
  if (!pic) made.set(id, (pic = rectPic(art.w, art.h, art.rects).img));
  return pic;
}
