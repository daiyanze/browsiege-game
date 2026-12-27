// Pictures of the player's weapons. Each is a list of rectangles on a small pixel grid, drawn
// pointing right, and gets a dark outline by itself. The same picture floats beside the player,
// stands in the weapon slots and sits on the shop's cards.
import { WeaponDef } from '../mod/api';
import { WeaponId } from './data';
import { Pic, pixelPic } from './art';

const INK = '#0b0f1a';
/** Size of one pixel on the page. The same as the player's own. */
const SCALE = 1.5;

export type Rect = [color: string, x: number, y: number, w: number, h: number];

const DARK = '#3b4358';
const ART: Record<WeaponId, { w: number; h: number; rects: Rect[] }> = {
  // The DEL key on a stick.
  hammer: {
    w: 26, h: 14,
    rects: [
      ['#b5793f', 1, 5, 12, 3], ['#d79a5a', 1, 5, 12, 1], [DARK, 1, 5, 4, 3],
      ['#eef2ff', 12, 1, 13, 12], ['#ffffff', 12, 1, 13, 1], ['#aab3c5', 12, 11, 13, 2],
      ['#d43c2c', 13, 4, 1, 5], ['#d43c2c', 14, 4, 1, 1], ['#d43c2c', 14, 8, 1, 1], ['#d43c2c', 15, 5, 1, 3],
      ['#d43c2c', 17, 4, 1, 5], ['#d43c2c', 18, 4, 2, 1], ['#d43c2c', 18, 6, 1, 1], ['#d43c2c', 18, 8, 2, 1],
      ['#d43c2c', 21, 4, 1, 5], ['#d43c2c', 22, 8, 2, 1],
    ],
  },
  // Bars of signal along the barrel.
  pistol: {
    w: 19, h: 12,
    rects: [
      ['#3f7be0', 2, 5, 4, 6], ['#2f5fb0', 2, 9, 4, 2], ['#8a93a6', 6, 6, 3, 2],
      ['#c9d2e6', 2, 1, 14, 5], ['#ffffff', 2, 1, 14, 1], ['#8a93a6', 2, 5, 14, 1],
      ['#3df5ff', 7, 4, 1, 1], ['#3df5ff', 9, 3, 1, 2], ['#3df5ff', 11, 2, 1, 3], ['#3df5ff', 16, 2, 2, 3],
    ],
  },
  // A no-entry sign on a shield.
  shield: {
    w: 14, h: 17,
    rects: [
      ['#3df5ff', 1, 1, 12, 10], ['#3df5ff', 2, 11, 10, 2], ['#3df5ff', 4, 13, 6, 2], ['#3df5ff', 6, 15, 2, 1], ['#c8fcff', 1, 1, 12, 1], ['#c8fcff', 1, 1, 1, 9],
      ['#d43c2c', 4, 3, 6, 8], ['#d43c2c', 3, 4, 8, 6], ['#ffffff', 4, 6, 6, 2],
    ],
  },
  rocket: {
    w: 29, h: 14,
    rects: [
      [DARK, 9, 9, 3, 4], [DARK, 12, 1, 5, 2], ['#5dbb6a', 2, 3, 22, 7], ['#b2f0a8', 2, 3, 22, 1], ['#3a8a4c', 2, 9, 22, 1],
      ['#3a8a4c', 1, 2, 3, 9], ['#3a8a4c', 21, 2, 3, 9], ['#ffe14d', 7, 5, 2, 3], ['#ffe14d', 11, 5, 2, 3], ['#ffe14d', 15, 5, 2, 3],
      ['#ff4d4d', 24, 4, 2, 5], ['#ff4d4d', 26, 5, 2, 3], ['#ff9a9a', 24, 4, 2, 1],
    ],
  },
  // Two barrels, a clipboard for a breech.
  spread: {
    w: 28, h: 13,
    rects: [
      ['#b5793f', 1, 5, 7, 5], ['#d79a5a', 1, 5, 7, 1], ['#7d5128', 1, 9, 5, 2], ['#8a93a6', 12, 2, 15, 3], ['#e3e8f4', 12, 2, 15, 1], ['#8a93a6', 12, 6, 15, 3],
      ['#e3e8f4', 12, 6, 15, 1], [DARK, 25, 2, 2, 7], ['#ff9a3d', 15, 8, 7, 3], ['#ffc48a', 15, 8, 7, 1],
      ['#c98a4a', 6, 1, 8, 10], ['#ffffff', 7, 3, 6, 7], ['#8a93a6', 8, 1, 4, 2], ['#8fb0ff', 8, 5, 4, 1], ['#8fb0ff', 8, 7, 3, 1],
    ],
  },
  // A mouse pointer.
  dart: {
    w: 17, h: 15,
    rects: [
      ['#3df5ff', 1, 1, 2, 4], ['#3df5ff', 1, 10, 2, 4], ['#3df5ff', 3, 2, 2, 5], ['#3df5ff', 3, 8, 2, 5], ['#3df5ff', 5, 3, 2, 9], ['#3df5ff', 7, 4, 2, 7],
      ['#3df5ff', 9, 5, 2, 5], ['#3df5ff', 11, 6, 3, 3], ['#3df5ff', 14, 7, 2, 1],
      ['#ffffff', 3, 2, 2, 1], ['#ffffff', 5, 3, 2, 1], ['#ffffff', 7, 4, 2, 1], ['#ffffff', 9, 5, 2, 1], ['#1fa9c4', 3, 12, 2, 1], ['#1fa9c4', 5, 11, 2, 1], ['#1fa9c4', 7, 10, 2, 1],
    ],
  },
};

const cache = new Map<unknown, Pic>();

/** A mod's weapon without a picture of its own borrows one by the way it is held. */
export function armPic(id: string, own?: WeaponDef): Pic {
  const key = own?.picture || (own ? ({ gun: 'pistol', hammer: 'hammer', launcher: 'rocket' } as const)[own.hold ?? 'gun'] : (id as WeaponId));
  let pic = cache.get(key);
  if (!pic) cache.set(key, (pic = typeof key === 'string' ? build(key) : pixelPic(key)));
  return pic;
}

function build(id: WeaponId): Pic {
  const { w, h, rects } = ART[id];
  return rectPic(w, h, rects);
}

/** Paints rectangles with an outline around them. `edge` is extra room for it on every side. */
export function rectPic(w: number, h: number, rects: Rect[], edge = 0): Pic {
  const img = document.createElement('canvas');
  img.width = w + edge * 2;
  img.height = h + edge * 2;
  const c = img.getContext('2d')!;
  c.translate(edge, edge);
  // The outline is the same shape in ink, one pixel off to each side.
  c.fillStyle = INK;
  for (const [, x, y, rw, rh] of rects) {
    c.fillRect(x - 1, y, rw + 2, rh);
    c.fillRect(x, y - 1, rw, rh + 2);
  }
  for (const [color, x, y, rw, rh] of rects) {
    c.fillStyle = color;
    c.fillRect(x, y, rw, rh);
  }
  return { img, w: img.width * SCALE, h: img.height * SCALE };
}
