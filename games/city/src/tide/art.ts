// Pictures of the popup tide's own foes. Those that other games have too are in content/popups.ts.
// Each one is drawn once at double resolution and then reused.
import { foePic, windowPic, type Pic } from '../../../../shared/content/popups';
import { NEW_SMALL } from '../../../../shared/content/foes';
import { LateFoe, NewSmall, SpecialFoe } from './data';
import { PORTRAITS, type Portrait } from '../../../../shared/content/bigfoes';
import { FACES } from '../../../../shared/content/latefoes';
import { Picture, WindowLook } from '../mod/api';

export { foePic, type Pic };

const DPR = 2;
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';

const cache = new Map<string, Pic>();

/** The picture of a foe that comes in after wave 10. A chat line has its words in `text`. */
export function latePic(kind: LateFoe, step: number, act: boolean | number, text = ''): Pic {
  if (kind in NEW_SMALL) return portraitPic(kind, NEW_SMALL[kind as NewSmall], step, +act, []);
  const key = `${kind}${step}${act}${text}`;
  let pic = cache.get(key);
  if (pic) return pic;
  const { w, h, draw } = FACES[kind as Exclude<LateFoe, NewSmall>];
  const img = document.createElement('canvas');
  // Long words make a chat line wider.
  const c = img.getContext('2d')!;
  c.font = `700 12px ${FONT}`;
  const wide = text ? Math.max(1, (c.measureText(text).width + 12) / w) : 1;
  img.width = Math.ceil(w * wide) * DPR;
  img.height = h * DPR;
  c.scale(DPR, DPR);
  draw((x, y, rw, rh, color) => {
    c.fillStyle = color;
    // Only the middle grows, so that the frame stays as thick as it is.
    const x1 = x + rw > w / 2 ? x + rw + w * (wide - 1) : x + rw;
    const x0 = x > w / 2 ? x + w * (wide - 1) : x;
    c.fillRect(x0, y, x1 - x0, rh);
  }, step, !!act);
  if (text) {
    c.font = `700 12px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    c.fillText(text, (w * wide) / 2, 12.5);
  }
  cache.set(key, (pic = { img, w: Math.ceil(w * wide), h }));
  return pic;
}

/** The picture of a one-of-a-kind foe. See content/bigfoes.ts for `look`. */
export function specialPic(kind: SpecialFoe, step: number, look: number, words: string[]): Pic {
  return portraitPic(kind, PORTRAITS[kind], step, look, words);
}

function portraitPic(kind: string, { w, h, draw }: Portrait, step: number, look: number, words: string[]): Pic {
  const key = `${kind}${step} ${look} ${words[0] || ''}`;
  let pic = cache.get(key);
  if (pic) return pic;
  // Some stick out a little on both sides.
  const wide = w + 40;
  const img = document.createElement('canvas');
  img.width = wide * DPR;
  img.height = (h + 4) * DPR;
  const c = img.getContext('2d')!;
  c.scale(DPR, DPR);
  c.translate(20, 4);
  // The second half of a link looks the other way.
  if (kind === 'deadLink' && look & 2) {
    c.translate(w, 0);
    c.scale(-1, 1);
  }
  const r = (x: number, y: number, rw: number, rh: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, rw, rh);
  };
  draw(c, r, step, kind === 'deadLink' ? look & 1 : look, words);
  cache.set(key, (pic = { img, w: wide, h: h + 4 }));
  return pic;
}

/** The picture of a foe that a mod brought: its own pixels, or a window with a face. */
export function ownPic(id: string, look: Picture | WindowLook, step: number): Pic {
  const n = 'frames' in look ? look.frames.length : 2;
  const key = `mod ${id} ${step % n}`;
  let pic = cache.get(key);
  if (!pic) cache.set(key, (pic = 'frames' in look ? pixelPic(look, step % n) : windowPic('', { ...look, legs: true }, 1 + (step % n), '')));
  return pic;
}

export function pixelPic(p: Picture, frame = 0): Pic {
  const rows = p.frames[frame];
  const s = p.scale ?? 2;
  const w = rows[0].length * s;
  const h = rows.length * s;
  const img = document.createElement('canvas');
  img.width = w * DPR;
  img.height = h * DPR;
  const c = img.getContext('2d')!;
  c.scale(s * DPR, s * DPR);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '.') continue;
      c.fillStyle = p.colors[row[x]];
      c.fillRect(x, y, 1, 1);
    }
  });
  return { img, w, h };
}
