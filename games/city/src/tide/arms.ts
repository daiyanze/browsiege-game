// Pictures of the player's weapons. The same picture floats beside the player, stands in the weapon
// slots and sits on the shop's cards. The weapons themselves are painted in shared/content/arms.ts.
import { WeaponDef } from '../mod/api';
import { LEVEL_COLORS, WeaponId } from './data';
import { Pic, pixelPic } from './art';
import { INK, armPic as known, rectPic, type Rect } from '../../../../shared/content/arms';

export { INK, rectPic, type Rect };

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
  if (!pic) cache.set(key, (pic = typeof key === 'string' ? known(key) : pixelPic(key)));
  return pic;
}

const throwns = new Map<Rect[], Pic>();
/** The picture of something a hero throws, painted once. */
export const thrown = (rects: Rect[], w: number, h: number): Pic => {
  let pic = throwns.get(rects);
  if (!pic) throwns.set(rects, (pic = rectPic(w, h, rects, 1)));
  return pic;
};
