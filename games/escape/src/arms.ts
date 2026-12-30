// Pictures of the guns that come from the shooter "拆包", drawn like those of the popup tide:
// rectangles on a small grid, pointing right. The dark outline comes by itself.
import { rectPic, type Rect } from '../../../shared/content/arms';

const DARK = '#3b4358', STEEL = '#8a93a6', PALE = '#c9d2e6', WHITE = '#ffffff', PAPER = '#eef2ff', SHADE = '#aab3c5', BLUE = '#3f7be0', DEEP = '#2f5fb0', CYAN = '#3df5ff', RED = '#d43c2c', ROSE = '#ff9a9a', LIME = '#5dff8f', GOLD = '#ffe14d', ORANGE = '#ff9a3d', PEACH = '#ffc48a', WOOD = '#b5793f';

/** A scope on two feet. */
const scope = (x: number, y: number, w: number, glass: string): Rect[] => [[DARK, x + 2, y + 3, 1, 2], [DARK, x + w - 3, y + 3, 1, 2], [DARK, x, y, w, 3], [STEEL, x, y, w, 1], [glass, x + w - 1, y, 1, 3], [glass, x, y + 1, 1, 1]];
/** A pistol: grip and slide. */
const hand = (x: number, y: number, len: number, top: string, light: string, under: string, grip: string, dim: string): Rect[] => [[grip, x + 1, y + 4, 4, 6], [dim, x + 1, y + 8, 4, 2], [STEEL, x + 5, y + 5, 3, 2], [top, x, y, len, 5], [light, x, y, len, 1], [under, x, y + 4, len, 1]];

const ART = {
  // A heavy key with its light on.
  capsLock: { w: 26, h: 15, rects: [[DARK, 3, 7, 5, 7], ['#262d40', 3, 12, 5, 2], [STEEL, 8, 8, 4, 2], [PALE, 1, 1, 20, 7], [WHITE, 1, 1, 20, 1], [STEEL, 1, 7, 20, 1], [PAPER, 6, 2, 9, 5], [DARK, 9, 3, 3, 1], [DARK, 8, 4, 1, 2], [DARK, 12, 4, 1, 2], [DARK, 9, 5, 3, 1], [LIME, 17, 3, 2, 2], [STEEL, 21, 2, 4, 4], [DARK, 24, 2, 1, 4]] },
  // Two of a kind, one behind the other.
  copyPaste: { w: 25, h: 17, rects: [...hand(7, 1, 14, '#6f93ff', '#b9d1ff', '#3f5fc0', DEEP, '#1d3f80'), [STEEL, 21, 2, 2, 2], ...hand(2, 6, 14, PAPER, WHITE, SHADE, BLUE, DEEP), ['#8fb0ff', 5, 8, 6, 1], ['#8fb0ff', 12, 8, 2, 1], [STEEL, 16, 7, 2, 2]] },
  // An envelope with a barrel.
  massMail: { w: 32, h: 13, rects: [[DARK, 1, 5, 6, 4], [DARK, 2, 8, 4, 3], [STEEL, 18, 3, 13, 3], ['#e3e8f4', 18, 3, 13, 1], [DARK, 29, 3, 2, 3], [DARK, 19, 7, 9, 2], [PAPER, 6, 1, 13, 9], [WHITE, 6, 1, 13, 1], [SHADE, 6, 9, 13, 1], [SHADE, 7, 2, 2, 1], [SHADE, 9, 3, 2, 1], [SHADE, 11, 4, 3, 1], [SHADE, 14, 3, 2, 1], [SHADE, 16, 2, 2, 1], [RED, 15, 6, 3, 2], [BLUE, 8, 10, 3, 2]] },
  // The bar with its long magazine on top.
  endless: { w: 28, h: 15, rects: [[ORANGE, 1, 5, 20, 7], [PEACH, 1, 5, 20, 1], ['#c96a1e', 1, 11, 20, 1], ['#0b0f1a', 6, 8, 3, 3], ['#0b0f1a', 13, 8, 3, 3], ['#c96a1e', 9, 11, 4, 3], [PAPER, 3, 2, 19, 3], [WHITE, 3, 2, 19, 1], [STEEL, 6, 3, 7, 1], [STEEL, 3, 3, 1, 1], [STEEL, 21, 3, 1, 1], [DARK, 21, 6, 6, 3], [STEEL, 21, 6, 6, 1]] },
  // A looking glass for a scope.
  magnifier: { w: 34, h: 19, rects: [[WOOD, 1, 9, 7, 5], ['#d79a5a', 1, 9, 7, 1], [WOOD, 11, 13, 3, 5], [DARK, 17, 13, 4, 5], [STEEL, 17, 17, 4, 1], [DARK, 8, 8, 16, 5], ['#6d7892', 8, 8, 16, 1], [WOOD, 24, 9, 4, 4], [STEEL, 28, 10, 5, 2], [GOLD, 13, 1, 6, 6], [GOLD, 12, 2, 8, 4], [CYAN, 14, 2, 4, 4], [WHITE, 14, 2, 2, 1], [GOLD, 20, 5, 2, 2], [WOOD, 21, 6, 2, 2]] },
  // The arrow of the mouse at the end of a thin barrel.
  cursor: { w: 42, h: 16, rects: [['#1f7f92', 1, 7, 9, 5], ['#3aa9bd', 1, 7, 9, 1], ['#1f7f92', 10, 8, 3, 6], [PALE, 9, 6, 12, 4], [WHITE, 9, 6, 12, 1], [DARK, 14, 10, 4, 3], [STEEL, 21, 7, 13, 2], [CYAN, 34, 3, 2, 10], [CYAN, 36, 4, 1, 8], [CYAN, 37, 5, 1, 6], [CYAN, 38, 6, 1, 4], [CYAN, 39, 7, 2, 2], [WHITE, 34, 3, 1, 9], ...scope(11, 1, 10, CYAN)] },
  // Bricks.
  firewall: { w: 40, h: 17, rects: [[DARK, 1, 7, 9, 5], ['#4b5570', 1, 7, 9, 1], [DARK, 11, 12, 3, 4], ['#4b5570', 17, 12, 5, 4], ['#c0563c', 9, 6, 18, 6], ['#e58a6c', 9, 6, 18, 1], ['#f3dcae', 9, 9, 18, 1], ['#f3dcae', 13, 6, 1, 3], ['#f3dcae', 19, 6, 1, 3], ['#f3dcae', 25, 6, 1, 3], ['#f3dcae', 10, 10, 1, 2], ['#f3dcae', 16, 10, 1, 2], ['#f3dcae', 22, 10, 1, 2], [DARK, 27, 7, 5, 4], [STEEL, 32, 8, 7, 2], [DARK, 37, 7, 2, 4], ...scope(11, 1, 12, ORANGE)] },
  // A pipe, waves and a full tank.
  flooder: { w: 42, h: 19, rects: [[DARK, 1, 6, 8, 6], ['#4b5570', 1, 6, 8, 1], [DARK, 11, 12, 3, 5], ['#1f8fb0', 16, 11, 9, 7], [CYAN, 17, 13, 7, 4], [WHITE, 18, 13, 2, 1], ['#4b5570', 8, 4, 20, 7], ['#6d7892', 8, 4, 20, 1], [CYAN, 10, 7, 2, 1], [CYAN, 12, 6, 2, 1], [CYAN, 14, 7, 2, 1], [CYAN, 16, 6, 2, 1], [CYAN, 18, 7, 2, 1], [CYAN, 20, 6, 2, 1], [CYAN, 22, 7, 2, 1], [DARK, 13, 2, 9, 1], [DARK, 13, 2, 1, 2], [DARK, 21, 2, 1, 2], [STEEL, 28, 6, 12, 3], [PALE, 28, 6, 12, 1], [DARK, 38, 5, 3, 5], [STEEL, 30, 9, 1, 7], [STEEL, 34, 9, 1, 7]] },
  // The round sign with a cross.
  nade: { w: 16, h: 18, rects: [[STEEL, 6, 1, 4, 3], [PALE, 10, 1, 4, 1], [PALE, 13, 2, 1, 4], [RED, 4, 4, 8, 13], [RED, 2, 6, 12, 9], [ROSE, 4, 4, 8, 1], [ROSE, 2, 6, 1, 6], [WHITE, 5, 7, 2, 2], [WHITE, 9, 7, 2, 2], [WHITE, 7, 9, 2, 3], [WHITE, 5, 12, 2, 2], [WHITE, 9, 12, 2, 2]] },
} satisfies Record<string, { w: number; h: number; rects: Rect[] }>;

export type ShooterPic = keyof typeof ART;
export const fromShooter = (k: string): k is ShooterPic => k in ART;
export const shooterPic = (k: ShooterPic): HTMLCanvasElement => rectPic(ART[k].w, ART[k].h, ART[k].rects).img;
