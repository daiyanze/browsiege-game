// What the heroes look like, unpacked from what build.mjs made of shared/assets/heroes.
import { PlayerArt } from '../pack';
import { HERO_ART } from '../generated/hero-art';
import { Pic } from './art';
import { HeroId } from './data';

const CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const arts = new Map<string, PlayerArt>();

/** A look by the name of its folder in shared/assets/heroes. */
export function artOf(id: keyof typeof HERO_ART): PlayerArt {
  let art = arts.get(id);
  if (!art) arts.set(id, (art = unpack(HERO_ART[id])));
  return art;
}

/** A hero's look. Null for the badger, who wears whatever the player has chosen. */
export function heroArt(id: HeroId): PlayerArt | null {
  return id === 'badger' ? null : artOf(id);
}

/** Undoes what genHeroArt() in build.mjs did: pairs of a colour and how often it follows. */
function unpack(a: (typeof HERO_ART)[keyof typeof HERO_ART]): PlayerArt {
  const rows = a.frames.map((s) => {
    let all = '';
    for (let i = 0; i < s.length; i += 2) all += s[i].repeat(CHARS.indexOf(s[i + 1]) + 1);
    return Array.from({ length: a.h }, (_, y) => all.slice(y * a.w, (y + 1) * a.w));
  });
  const { down, right, up } = a.dirs;
  const n = rows.length;
  const flip = (i: number) => rows.push(rows[i].map((r) => [...r].reverse().join(''))) - 1;
  const twin = new Map<number, number>();
  const left = (i: number) => twin.get(i) ?? (twin.set(i, flip(i)), rows.length - 1);
  const art = { w: a.w, h: a.h, scale: a.scale, anchor: a.anchor as [number, number], palette: a.palette, frames: rows, dirs: { down, right, up, left: { idle: left(right.idle), walk: right.walk.map(left), attack: left(right.attack) } } };
  if (rows.length <= n) throw new Error('hero without a side');
  return art as PlayerArt;
}

const portraits = new WeakMap<PlayerArt, Pic>();

/** The figure as it stands, cut out close, for its card. */
export function portrait(art: PlayerArt): Pic {
  let pic = portraits.get(art);
  if (pic) return pic;
  const rows = art.frames[art.dirs.down.idle];
  const used = rows.map((r, y) => (/[^.]/.test(r) ? y : -1)).filter((y) => y >= 0);
  const x0 = Math.min(...rows.map((r) => r.search(/[^.]/)).filter((x) => x >= 0));
  const x1 = Math.max(...rows.map((r) => r.trimEnd().replace(/\.+$/, '').length));
  const y0 = used[0];
  const img = document.createElement('canvas');
  img.width = x1 - x0;
  img.height = used[used.length - 1] - y0 + 1;
  const c = img.getContext('2d')!;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const ch = rows[y + y0][x + x0];
      if (ch === '.') continue;
      c.fillStyle = art.palette[CHARS.indexOf(ch)];
      c.fillRect(x, y, 1, 1);
    }
  }
  portraits.set(art, (pic = { img, w: img.width, h: img.height }));
  return pic;
}
