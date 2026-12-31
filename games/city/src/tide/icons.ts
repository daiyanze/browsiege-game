// Pictures of the items in the shop.
import { ICONS } from '../../../../shared/content/item-icons';
import { BoostDef } from '../mod/api';
import { Rect, rectPic } from './arms';
import { Pic, pixelPic } from './art';
import { BoostId } from './data';

const PAPER = '#eef2ff';
const ART: Record<BoostId, Rect[]> = ICONS;

/** A mod's item without a picture: a closed box. */
const BOX: Rect[] = [['#c98a4a', 1, 4, 14, 11], ['#e8b674', 1, 4, 14, 2], ['#a06a34', 1, 13, 14, 2], [PAPER, 7, 4, 2, 7]];

const cache = new Map<unknown, Pic>();

export function itemPic(id: string, own?: BoostDef): Pic {
  const key = own ? own.picture || BOX : id;
  let pic = cache.get(key);
  if (!pic) {
    pic = own?.picture ? pixelPic(own.picture) : rectPic(16, 16, own ? BOX : ART[id as BoostId], 1);
    cache.set(key, pic);
  }
  return pic;
}
