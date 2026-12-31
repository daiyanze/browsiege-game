// Pictures of the weapons that the popup tide does not have, in the same way as its own: rectangles
// on a small grid, pointing right. The dark outline comes by itself.
import { ArmId, Rect, armPic, rectPic } from '../../../shared/content/arms';
import type { Pic } from '../../../shared/content/popups';
import type { GunId } from './data';

const DARK = '#3b4358', STEEL = '#8a93a6', PALE = '#c9d2e6', WHITE = '#ffffff', PAPER = '#eef2ff', SHADE = '#aab3c5';
const BLUE = '#3f7be0', DEEP = '#2f5fb0', CYAN = '#3df5ff', RED = '#d43c2c', ROSE = '#ff9a9a', GREEN = '#5dbb6a', LIME = '#5dff8f', GOLD = '#ffe14d', ORANGE = '#ff9a3d', PEACH = '#ffc48a', WOOD = '#b5793f', OAK = '#7d5128', PLUM = '#5b3fd6', LILAC = '#8f7bff', FOG = '#c4b8ff';

/** A scope on two feet. */
const scope = (x: number, y: number, w: number, glass: string): Rect[] => [[DARK, x + 2, y + 3, 1, 2], [DARK, x + w - 3, y + 3, 1, 2], [DARK, x, y, w, 3], [STEEL, x, y, w, 1], [glass, x + w - 1, y, 1, 3], [glass, x, y + 1, 1, 1]];
/** A pistol: grip and slide. */
const hand = (x: number, y: number, len: number, top: string, light: string, under: string, grip: string, dim: string): Rect[] => [[grip, x + 1, y + 4, 4, 6], [dim, x + 1, y + 8, 4, 2], [STEEL, x + 5, y + 5, 3, 2], [top, x, y, len, 5], [light, x, y, len, 1], [under, x, y + 4, len, 1]];

type Art = { w: number; h: number; rects: Rect[] };
const ART: Partial<Record<GunId, Art>> = {
  // A small window with its cross.
  popGun: { w: 20, h: 12, rects: [...hand(2, 1, 15, PAPER, '#ff7ab8', SHADE, '#b83280', '#8c1f5c'), ['#ff7ab8', 2, 1, 15, 2], [WHITE, 4, 1, 1, 1], [WHITE, 6, 1, 1, 1], [RED, 13, 1, 3, 2], [DARK, 17, 2, 2, 2]] },
  // Tabs along the top.
  tabGun: { w: 20, h: 13, rects: [...hand(2, 2, 15, '#6d7892', '#97a3bf', '#4b5570', DARK, '#262d40'), [PAPER, 4, 1, 5, 3], [WHITE, 4, 1, 5, 1], ['#97a3bf', 10, 1, 4, 2], [BLUE, 5, 2, 2, 1], [STEEL, 17, 3, 2, 2]] },
  // A heavy key with its light on.
  capsLock: { w: 26, h: 15, rects: [[DARK, 3, 7, 5, 7], ['#262d40', 3, 12, 5, 2], [STEEL, 8, 8, 4, 2], [PALE, 1, 1, 20, 7], [WHITE, 1, 1, 20, 1], [STEEL, 1, 7, 20, 1], [PAPER, 6, 2, 9, 5], [DARK, 9, 3, 3, 1], [DARK, 8, 4, 1, 2], [DARK, 12, 4, 1, 2], [DARK, 9, 5, 3, 1], [LIME, 17, 3, 2, 2], [STEEL, 21, 2, 4, 4], [DARK, 24, 2, 1, 4]] },
  // Baked, with chips.
  cookieGun: { w: 20, h: 12, rects: [...hand(2, 1, 15, '#d79a5a', '#f3c98a', '#a8703a', WOOD, OAK), [OAK, 4, 2, 2, 2], [OAK, 8, 3, 1, 1], [OAK, 10, 2, 2, 1], [OAK, 14, 3, 2, 1], [OAK, 4, 7, 1, 1], [STEEL, 17, 2, 2, 2]] },
  // Two of a kind, one behind the other.
  copyPaste: { w: 25, h: 17, rects: [...hand(7, 1, 14, '#6f93ff', '#b9d1ff', '#3f5fc0', DEEP, '#1d3f80'), [STEEL, 21, 2, 2, 2], ...hand(2, 6, 14, PAPER, WHITE, SHADE, BLUE, DEEP), ['#8fb0ff', 5, 8, 6, 1], ['#8fb0ff', 12, 8, 2, 1], [STEEL, 16, 7, 2, 2]] },
  // An envelope with a barrel.
  massMail: { w: 32, h: 13, rects: [[DARK, 1, 5, 6, 4], [DARK, 2, 8, 4, 3], [STEEL, 18, 3, 13, 3], ['#e3e8f4', 18, 3, 13, 1], [DARK, 29, 3, 2, 3], [DARK, 19, 7, 9, 2], [PAPER, 6, 1, 13, 9], [WHITE, 6, 1, 13, 1], [SHADE, 6, 9, 13, 1], [SHADE, 7, 2, 2, 1], [SHADE, 9, 3, 2, 1], [SHADE, 11, 4, 3, 1], [SHADE, 14, 3, 2, 1], [SHADE, 16, 2, 2, 1], [RED, 15, 6, 3, 2], [BLUE, 8, 10, 3, 2]] },
  // Dark, with a hat and glasses.
  noTrace: { w: 28, h: 15, rects: [['#262d40', 4, 8, 4, 6], ['#1a2030', 4, 12, 4, 2], [DARK, 12, 8, 3, 6], ['#4b5570', 1, 3, 16, 6], ['#6d7892', 1, 3, 16, 1], ['#262d40', 1, 8, 16, 1], ['#262d40', 17, 4, 10, 4], ['#4b5570', 17, 4, 10, 1], [PALE, 6, 5, 3, 2], [PALE, 10, 5, 3, 2], [PALE, 9, 5, 1, 1], ['#1a2030', 5, 2, 9, 1], ['#1a2030', 7, 1, 5, 1]] },
  // A box with stripes of an air letter.
  spamGun: { w: 24, h: 16, rects: [['#8c1f16', 7, 8, 4, 7], [RED, 7, 8, 1, 7], [PAPER, 2, 2, 15, 7], [WHITE, 2, 2, 15, 1], [RED, 2, 2, 2, 1], [BLUE, 5, 2, 2, 1], [RED, 8, 2, 2, 1], [BLUE, 11, 2, 2, 1], [RED, 14, 2, 2, 1], [RED, 2, 8, 2, 1], [BLUE, 5, 8, 2, 1], [RED, 8, 8, 2, 1], [BLUE, 11, 8, 2, 1], [RED, 14, 8, 2, 1], [RED, 6, 4, 6, 3], [WHITE, 7, 5, 4, 1], [DARK, 17, 4, 5, 3], [STEEL, 17, 4, 5, 1]] },
  // The round arrow.
  refresher: { w: 30, h: 15, rects: [[DARK, 1, 4, 6, 2], [DARK, 1, 4, 2, 6], [DARK, 8, 9, 3, 5], ['#3a8a4c', 15, 9, 3, 5], [GREEN, 7, 3, 14, 6], ['#b2f0a8', 7, 3, 14, 1], ['#3a8a4c', 7, 8, 14, 1], [WHITE, 11, 4, 4, 1], [WHITE, 10, 5, 1, 2], [WHITE, 11, 7, 4, 1], [WHITE, 15, 6, 1, 1], [WHITE, 14, 3, 1, 3], [DARK, 21, 4, 5, 4], [STEEL, 26, 5, 3, 2]] },
  // An arrow down into a tray.
  loader: { w: 30, h: 16, rects: [[DARK, 1, 4, 7, 2], [DARK, 1, 6, 2, 3], [DARK, 8, 9, 4, 5], [DEEP, 15, 9, 4, 6], [BLUE, 7, 2, 16, 7], ['#8fb0ff', 7, 2, 16, 1], [DEEP, 7, 8, 16, 1], [WHITE, 13, 3, 2, 3], [WHITE, 12, 5, 4, 1], [WHITE, 13, 6, 2, 1], [WHITE, 10, 7, 8, 1], [WHITE, 10, 6, 1, 1], [WHITE, 17, 6, 1, 1], [STEEL, 23, 4, 6, 3], [PALE, 23, 4, 6, 1]] },
  // The bar with its long magazine on top.
  endless: { w: 28, h: 15, rects: [[ORANGE, 1, 5, 20, 7], [PEACH, 1, 5, 20, 1], ['#c96a1e', 1, 11, 20, 1], ['#0b0f1a', 6, 8, 3, 3], ['#0b0f1a', 13, 8, 3, 3], ['#c96a1e', 9, 11, 4, 3], [PAPER, 3, 2, 19, 3], [WHITE, 3, 2, 19, 1], [STEEL, 6, 3, 7, 1], [STEEL, 3, 3, 1, 1], [STEEL, 21, 3, 1, 1], [DARK, 21, 6, 6, 3], [STEEL, 21, 6, 6, 1]] },
  // A plaster around the body.
  patcher: { w: 36, h: 16, rects: [[DARK, 1, 4, 6, 6], [DARK, 7, 5, 3, 2], [DARK, 12, 9, 3, 6], [STEEL, 18, 9, 4, 5], ['#6d7892', 18, 13, 4, 1], ['#4b5570', 9, 3, 15, 6], ['#6d7892', 9, 3, 15, 1], [DARK, 12, 1, 7, 2], ['#f0c8a0', 13, 4, 9, 4], ['#ffe6cc', 13, 4, 9, 1], ['#d9a878', 16, 5, 3, 2], ['#d9a878', 14, 6, 1, 1], ['#d9a878', 20, 6, 1, 1], [DARK, 24, 4, 5, 4], [STEEL, 29, 5, 6, 2], [DARK, 33, 4, 2, 4]] },
  // A looking glass for a scope.
  magnifier: { w: 34, h: 19, rects: [[WOOD, 1, 9, 7, 5], ['#d79a5a', 1, 9, 7, 1], [WOOD, 11, 13, 3, 5], [DARK, 17, 13, 4, 5], [STEEL, 17, 17, 4, 1], [DARK, 8, 8, 16, 5], ['#6d7892', 8, 8, 16, 1], [WOOD, 24, 9, 4, 4], [STEEL, 28, 10, 5, 2], [GOLD, 13, 1, 6, 6], [GOLD, 12, 2, 8, 4], [CYAN, 14, 2, 4, 4], [WHITE, 14, 2, 2, 1], [GOLD, 20, 5, 2, 2], [WOOD, 21, 6, 2, 2]] },
  // The box one types into, on a grip in the middle.
  searchBox: { w: 34, h: 17, rects: [[DEEP, 6, 11, 4, 5], [BLUE, 16, 11, 3, 5], [PAPER, 1, 5, 23, 6], [WHITE, 1, 5, 23, 1], [SHADE, 1, 10, 23, 1], [BLUE, 3, 7, 3, 1], [BLUE, 3, 6, 1, 3], [BLUE, 5, 6, 1, 3], [BLUE, 3, 9, 3, 1], [BLUE, 6, 9, 1, 1], [STEEL, 9, 8, 9, 1], [DARK, 20, 7, 1, 3], ...scope(9, 1, 9, CYAN), [DARK, 24, 6, 4, 4], [STEEL, 28, 7, 5, 2]] },
  // The arrow of the mouse at the end of a thin barrel.
  cursor: { w: 42, h: 16, rects: [['#1f7f92', 1, 7, 9, 5], ['#3aa9bd', 1, 7, 9, 1], ['#1f7f92', 10, 8, 3, 6], [PALE, 9, 6, 12, 4], [WHITE, 9, 6, 12, 1], [DARK, 14, 10, 4, 3], [STEEL, 21, 7, 13, 2], [CYAN, 34, 3, 2, 10], [CYAN, 36, 4, 1, 8], [CYAN, 37, 5, 1, 6], [CYAN, 38, 6, 1, 4], [CYAN, 39, 7, 2, 2], [WHITE, 34, 3, 1, 9], ...scope(11, 1, 10, CYAN)] },
  // Many legs below, an eye above.
  crawler: { w: 40, h: 18, rects: [[PLUM, 1, 7, 9, 6], [LILAC, 1, 7, 9, 1], [PLUM, 11, 12, 3, 5], [DARK, 17, 12, 5, 4], [LILAC, 9, 6, 17, 6], [FOG, 9, 6, 17, 1], [PLUM, 9, 11, 17, 1], [PLUM, 13, 7, 1, 4], [PLUM, 18, 7, 1, 4], [DARK, 26, 12, 1, 4], [DARK, 29, 11, 1, 5], [DARK, 26, 7, 6, 4], [STEEL, 32, 8, 7, 2], [PALE, 17, 0, 6, 6], [CYAN, 18, 1, 4, 4], ['#0b0f1a', 20, 2, 2, 2], [DARK, 11, 2, 6, 3], [STEEL, 11, 2, 6, 1]] },
  // Bricks.
  firewall: { w: 40, h: 17, rects: [[DARK, 1, 7, 9, 5], ['#4b5570', 1, 7, 9, 1], [DARK, 11, 12, 3, 4], ['#4b5570', 17, 12, 5, 4], ['#c0563c', 9, 6, 18, 6], ['#e58a6c', 9, 6, 18, 1], ['#f3dcae', 9, 9, 18, 1], ['#f3dcae', 13, 6, 1, 3], ['#f3dcae', 19, 6, 1, 3], ['#f3dcae', 25, 6, 1, 3], ['#f3dcae', 10, 10, 1, 2], ['#f3dcae', 16, 10, 1, 2], ['#f3dcae', 22, 10, 1, 2], [DARK, 27, 7, 5, 4], [STEEL, 32, 8, 7, 2], [DARK, 37, 7, 2, 4], ...scope(11, 1, 12, ORANGE)] },
  // A pipe, waves and a full tank.
  flooder: { w: 42, h: 19, rects: [[DARK, 1, 6, 8, 6], ['#4b5570', 1, 6, 8, 1], [DARK, 11, 12, 3, 5], ['#1f8fb0', 16, 11, 9, 7], [CYAN, 17, 13, 7, 4], [WHITE, 18, 13, 2, 1], ['#4b5570', 8, 4, 20, 7], ['#6d7892', 8, 4, 20, 1], [CYAN, 10, 7, 2, 1], [CYAN, 12, 6, 2, 1], [CYAN, 14, 7, 2, 1], [CYAN, 16, 6, 2, 1], [CYAN, 18, 7, 2, 1], [CYAN, 20, 6, 2, 1], [CYAN, 22, 7, 2, 1], [DARK, 13, 2, 9, 1], [DARK, 13, 2, 1, 2], [DARK, 21, 2, 1, 2], [STEEL, 28, 6, 12, 3], [PALE, 28, 6, 12, 1], [DARK, 38, 5, 3, 5], [STEEL, 30, 9, 1, 7], [STEEL, 34, 9, 1, 7]] },
  // The round sign with a cross.
  errorNade: { w: 16, h: 18, rects: [[STEEL, 6, 1, 4, 3], [PALE, 10, 1, 4, 1], [PALE, 13, 2, 1, 4], [RED, 4, 4, 8, 13], [RED, 2, 6, 12, 9], [ROSE, 4, 4, 8, 1], [ROSE, 2, 6, 1, 6], [WHITE, 5, 7, 2, 2], [WHITE, 9, 7, 2, 2], [WHITE, 7, 9, 2, 3], [WHITE, 5, 12, 2, 2], [WHITE, 9, 12, 2, 2]] },
  // An empty page with a corner folded.
  whitePage: { w: 15, h: 19, rects: [[STEEL, 5, 1, 4, 2], [PALE, 9, 1, 4, 1], [PALE, 12, 2, 1, 3], [WHITE, 2, 3, 8, 15], [WHITE, 2, 7, 11, 11], [PALE, 10, 4, 1, 3], [PALE, 11, 5, 1, 2], [PALE, 12, 6, 1, 1], [SHADE, 2, 17, 11, 1], [GOLD, 6, 10, 3, 3]] },
  // Squares of grey.
  mosaic: { w: 14, h: 19, rects: [[DARK, 4, 1, 4, 2], [PALE, 8, 1, 4, 1], [PALE, 11, 2, 1, 4], ['#97a3bf', 2, 4, 9, 14], ['#6d7892', 2, 4, 3, 3], ['#c9d2e6', 5, 4, 3, 3], ['#c9d2e6', 2, 7, 3, 3], ['#6d7892', 8, 7, 3, 3], ['#6d7892', 5, 10, 3, 3], ['#eef2ff', 8, 10, 3, 3], ['#4b5570', 2, 13, 3, 3], ['#c9d2e6', 8, 14, 3, 3]] },
};

const made = new Map<GunId, Pic>();
export function picOf(id: GunId): Pic {
  const art = ART[id];
  if (!art) return armPic(id as ArmId);
  let pic = made.get(id);
  if (!pic) made.set(id, (pic = rectPic(art.w, art.h, art.rects)));
  return pic;
}
