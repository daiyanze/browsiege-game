// Pictures of the player's weapons. Each is a list of rectangles on a small pixel grid, drawn
// pointing right, and gets a dark outline by itself. The same picture floats beside the player,
// stands in the weapon slots and sits on the shop's cards.
import { WeaponDef } from '../mod/api';
import { LEVEL_COLORS, WeaponId } from './data';
import { Pic, pixelPic } from './art';

export const INK = '#0b0f1a';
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
  // A loading bar with a grip.
  loadBeam: {
    w: 26, h: 13,
    rects: [
      ['#3f7be0', 4, 7, 4, 5], ['#2f5fb0', 4, 10, 4, 2], ['#eef2ff', 1, 2, 21, 6], ['#ffffff', 1, 2, 21, 1], ['#aab3c5', 1, 7, 21, 1],
      [DARK, 3, 4, 17, 2], ['#5dff8f', 3, 4, 12, 2], ['#c9ffd9', 3, 4, 12, 1], ['#5dbb6a', 22, 3, 3, 4], ['#b2f0a8', 22, 3, 3, 1],
    ],
  },
  // A pin, as on a post that stays on top.
  pinMine: {
    w: 14, h: 18,
    rects: [
      ['#c9d2e6', 6, 11, 2, 6], ['#8a93a6', 7, 11, 1, 6], ['#d43c2c', 3, 1, 8, 2], ['#d43c2c', 4, 3, 6, 5], ['#d43c2c', 2, 8, 10, 3],
      ['#ff9a9a', 3, 1, 8, 1], ['#ff9a9a', 4, 3, 1, 5], ['#ff9a9a', 2, 8, 10, 1], ['#8c1f16', 9, 3, 1, 5], ['#8c1f16', 2, 10, 10, 1],
    ],
  },
  // A bug with a magnifying eye.
  webCrawler: {
    w: 20, h: 14,
    rects: [
      [DARK, 2, 9, 2, 4], [DARK, 6, 10, 2, 3], [DARK, 10, 10, 2, 3], [DARK, 14, 9, 2, 4], ['#8f7bff', 1, 4, 13, 6], ['#8f7bff', 3, 2, 9, 2], ['#c4b8ff', 3, 2, 9, 1],
      ['#5b3fd6', 1, 9, 13, 1], ['#5b3fd6', 6, 3, 1, 6], ['#5b3fd6', 10, 3, 1, 6], ['#c9d2e6', 12, 3, 7, 7], ['#3df5ff', 13, 4, 5, 5], ['#0b0f1a', 15, 5, 2, 3], ['#ffffff', 14, 4, 1, 2],
      [DARK, 13, 0, 1, 3], [DARK, 17, 0, 1, 3],
    ],
  },
  wifiRouter: {
    w: 22, h: 17,
    rects: [
      ['#c9d2e6', 3, 1, 2, 9], ['#c9d2e6', 17, 1, 2, 9], ['#ff4d4d', 3, 1, 2, 2], ['#ff4d4d', 17, 1, 2, 2], ['#eef2ff', 1, 9, 20, 6], ['#ffffff', 1, 9, 20, 1], ['#aab3c5', 1, 14, 20, 1],
      ['#5dff8f', 3, 11, 2, 2], ['#5dff8f', 6, 11, 2, 2], ['#ffe14d', 9, 11, 2, 2], [DARK, 13, 11, 6, 2], ['#3df5ff', 8, 2, 6, 1], ['#3df5ff', 7, 3, 1, 1], ['#3df5ff', 14, 3, 1, 1], ['#3df5ff', 9, 5, 4, 1], ['#3df5ff', 10, 7, 2, 1],
    ],
  },
  // A scroll bar with teeth.
  scrollSaw: {
    w: 28, h: 13,
    rects: [
      ['#ff9a3d', 1, 3, 9, 7], ['#ffc48a', 1, 3, 9, 1], ['#c96a1e', 1, 9, 9, 1], [DARK, 2, 1, 5, 2], [DARK, 3, 10, 3, 2], ['#c9d2e6', 10, 4, 16, 5], ['#ffffff', 10, 4, 16, 1], ['#8a93a6', 13, 6, 8, 1],
      ['#8a93a6', 11, 3, 2, 1], ['#8a93a6', 15, 3, 2, 1], ['#8a93a6', 19, 3, 2, 1], ['#8a93a6', 23, 3, 2, 1], ['#8a93a6', 13, 9, 2, 1], ['#8a93a6', 17, 9, 2, 1], ['#8a93a6', 21, 9, 2, 1], ['#c9d2e6', 26, 5, 1, 3],
    ],
  },
  // Shoots little spinners.
  lagGun: {
    w: 22, h: 13,
    rects: [
      ['#5b3fd6', 3, 6, 4, 6], ['#3f2aa0', 3, 10, 4, 2], ['#8f7bff', 1, 2, 13, 5], ['#c4b8ff', 1, 2, 13, 1], ['#5b3fd6', 1, 6, 13, 1], ['#eef2ff', 14, 1, 7, 7], ['#8f7bff', 16, 2, 3, 1], ['#8f7bff', 19, 3, 1, 3],
      ['#c4b8ff', 16, 6, 3, 1], ['#c4b8ff', 15, 3, 1, 3], ['#ffe14d', 4, 4, 2, 1], ['#ffe14d', 7, 4, 2, 1], ['#ffe14d', 10, 4, 2, 1],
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

const levels = new WeakMap<Pic, Pic[]>();

/** The same picture with a rim in the colour of the weapon's level. Level 1 has none. */
export function leveled(pic: Pic, level: number): Pic {
  if (level < 2) return pic;
  let all = levels.get(pic);
  if (!all) levels.set(pic, (all = []));
  if (all[level]) return all[level];
  const { width: w, height: h } = pic.img;
  const shade = document.createElement('canvas');
  shade.width = w;
  shade.height = h;
  const s = shade.getContext('2d')!;
  s.drawImage(pic.img, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = LEVEL_COLORS[level];
  s.fillRect(0, 0, w, h);
  const img = document.createElement('canvas');
  img.width = w + 2;
  img.height = h + 2;
  const c = img.getContext('2d')!;
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) c.drawImage(shade, x, y);
  c.drawImage(pic.img, 1, 1);
  return (all[level] = { img, w: (pic.w / w) * (w + 2), h: (pic.h / h) * (h + 2) });
}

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

const throwns = new Map<Rect[], Pic>();
/** The picture of something a hero throws, painted once. */
export const thrown = (rects: Rect[], w: number, h: number): Pic => {
  let pic = throwns.get(rects);
  if (!pic) throwns.set(rects, (pic = rectPic(w, h, rects, 1)));
  return pic;
};
