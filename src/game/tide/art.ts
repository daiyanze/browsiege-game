// Pictures of the popup tide's foes: little program windows with a face and feet.
// Each one is drawn once at double resolution and then reused.
import { FoeKind, LateFoe, SpecialFoe } from './data';
import { PORTRAITS } from './art-special';
import { FACES } from './art-late';
import { Picture, WindowLook } from '../mod/api';

type OldFoe = Exclude<FoeKind, LateFoe | SpecialFoe>;

const INK = '#0b0f1a';
const DPR = 2;
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';

interface Look {
  w: number;
  h: number;
  bar: string;
  body: string;
  legs: boolean;
}

const LOOKS: Record<OldFoe, Look> = {
  popup: { w: 36, h: 28, bar: '#3f7be0', body: '#eef2ff', legs: true },
  banner: { w: 132, h: 34, bar: '#e0457b', body: '#ffe14d', legs: true },
  note: { w: 62, h: 28, bar: '#5b6478', body: '#f7f8fb', legs: false },
  timer: { w: 46, h: 40, bar: '#d43c2c', body: '#ffd9d2', legs: true },
  cookie: { w: 76, h: 50, bar: '#a8672c', body: '#f0c98a', legs: true },
  crumb: { w: 24, h: 20, bar: '#a8672c', body: '#f0c98a', legs: true },
  video: { w: 74, h: 50, bar: '#20242f', body: '#383f52', legs: true },
  captcha: { w: 58, h: 52, bar: '#3d7ab0', body: '#dff0ff', legs: true },
  // The wheel's disc is drawn by the mode, because it turns. This is its stand.
  wheel: { w: 60, h: 16, bar: '#7a3fc0', body: '#ffe14d', legs: true },
  boss: { w: 220, h: 128, bar: '#7a1f4d', body: '#ff5c8a', legs: false },
};

export interface Pic {
  img: HTMLCanvasElement;
  /** Size on the page. The feet stand at the middle of the lower edge. */
  w: number;
  h: number;
}

const cache = new Map<string, Pic>();

export function foePic(kind: OldFoe, step: number, text = ''): Pic {
  const key = kind + step + text;
  let pic = cache.get(key);
  if (!pic) cache.set(key, (pic = build(kind, LOOKS[kind], step, text)));
  return pic;
}

/** The picture of a foe that comes in after wave 10. A chat line has its words in `text`. */
export function latePic(kind: LateFoe, step: number, act: boolean, text = ''): Pic {
  const key = `${kind}${step}${act}${text}`;
  let pic = cache.get(key);
  if (pic) return pic;
  const { w, h, draw } = FACES[kind];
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
  }, step, act);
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

/** The picture of a one-of-a-kind foe. See art-special.ts for `look`. */
export function specialPic(kind: SpecialFoe, step: number, look: number, words: string[]): Pic {
  const key = `${kind}${step} ${look} ${words[0] || ''}`;
  let pic = cache.get(key);
  if (pic) return pic;
  const { w, h, draw } = PORTRAITS[kind];
  // Some stick out a little on both sides.
  const wide = w + 40;
  const img = document.createElement('canvas');
  img.width = wide * DPR;
  img.height = (h + 4) * DPR;
  const c = img.getContext('2d')!;
  c.scale(DPR, DPR);
  c.translate(20, 4);
  const r = (x: number, y: number, rw: number, rh: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, rw, rh);
  };
  draw(c, r, step, look, words);
  cache.set(key, (pic = { img, w: wide, h: h + 4 }));
  return pic;
}

/** The picture of a foe that a mod brought: its own pixels, or a window with a face. */
export function ownPic(id: string, look: Picture | WindowLook, step: number): Pic {
  const n = 'frames' in look ? look.frames.length : 2;
  const key = `mod ${id} ${step % n}`;
  let pic = cache.get(key);
  if (!pic) cache.set(key, (pic = 'frames' in look ? pixelPic(look, step % n) : build('', { ...look, legs: true }, 1 + (step % n), '')));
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

function build(kind: OldFoe | '', k: Look, step: number, text: string): Pic {
  const w = k.w + 4;
  const h = k.h + 4 + (k.legs ? 8 : 0);
  const img = document.createElement('canvas');
  img.width = w * DPR;
  img.height = h * DPR;
  const c = img.getContext('2d')!;
  c.scale(DPR, DPR);
  const r = (x: number, y: number, rw: number, rh: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, rw, rh);
  };
  if (k.legs) {
    r(w / 2 - k.w / 4 - 3, h - 9, 6, step === 1 ? 6 : 9, INK);
    r(w / 2 + k.w / 4 - 3, h - 9, 6, step === 2 ? 6 : 9, INK);
  }
  r(0, 0, w, k.h + 4, INK);
  r(2, 2, k.w, k.h, k.body);
  r(2, 2, k.w, 10, k.bar);
  r(w - 11, 4, 7, 6, '#ff4d4d');
  r(w - 9, 6, 3, 2, '#ffffff');
  if (text) {
    c.font = `700 14px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#8a1030';
    c.fillText(text, w / 2, 24, k.w - 8);
    return { img, w, h };
  }
  if (kind === 'note') {
    // A bell and two lines of text.
    r(8, 17, 8, 7, '#f0a020');
    r(10, 15, 4, 2, '#f0a020');
    r(11, 24, 2, 2, '#f0a020');
    r(22, 17, 34, 3, '#5b6478');
    r(22, 23, 24, 3, '#aab3c5');
    return { img, w, h };
  }
  if (kind === 'wheel') return { img, w, h };
  if (kind === 'boss') {
    // Sunburst stripes, like a cheap sale poster. The words are drawn by the mode.
    c.save();
    c.beginPath();
    c.rect(2, 12, k.w, k.h - 10);
    c.clip();
    c.fillStyle = '#ffe14d';
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283;
      c.beginPath();
      c.moveTo(w / 2, 66);
      c.lineTo(w / 2 + Math.cos(a) * 200, 66 + Math.sin(a) * 200);
      c.lineTo(w / 2 + Math.cos(a + 0.35) * 200, 66 + Math.sin(a + 0.35) * 200);
      c.fill();
    }
    c.restore();
    r(w / 2 - 34, 40, 18, 18, INK);
    r(w / 2 + 16, 40, 18, 18, INK);
    r(w / 2 - 30, 44, 6, 6, '#ff4d4d');
    r(w / 2 + 20, 44, 6, 6, '#ff4d4d');
    r(w / 2 - 40, 32, 28, 6, INK);
    r(w / 2 + 12, 32, 28, 6, INK);
    r(w / 2 - 24, 66, 48, 10, INK);
    for (let i = 0; i < 6; i++) r(w / 2 - 22 + i * 8, 66, 5, 5, '#ffffff');
    return { img, w, h };
  }
  if (kind === 'cookie' || kind === 'crumb') {
    const chips = kind === 'cookie' ? [[10, 18], [62, 20], [16, 40], [54, 42], [34, 45], [68, 36]] : [[5, 19], [20, 16]];
    for (const [x, y] of chips) r(x, y, kind === 'cookie' ? 6 : 3, kind === 'cookie' ? 5 : 3, '#6b3f1a');
  }
  if (kind === 'video') {
    r(6, 44, k.w - 8, 4, '#20242f');
    r(6, 44, 24, 4, '#ff4d4d');
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(w / 2 - 5, 29);
    c.lineTo(w / 2 + 7, 35);
    c.lineTo(w / 2 - 5, 41);
    c.fill();
  }
  if (kind === 'captcha') {
    for (let i = 0; i < 9; i++) r(9 + (i % 3) * 15, 27 + Math.floor(i / 3) * 9, 13, 7, i % 4 === 1 ? '#5dbb6a' : '#8fb8d8');
  }
  const m = w / 2;
  if (kind === 'crumb') {
    r(m - 5, 14, 3, 4, INK);
    r(m + 3, 14, 3, 4, INK);
    return { img, w, h };
  }
  const eye = kind === 'video' ? '#ffffff' : INK;
  r(m - 8, 17, 5, 6, eye);
  r(m + 4, 17, 5, 6, eye);
  r(m - 10, 14, 7, 2, eye);
  r(m + 4, 14, 7, 2, eye);
  return { img, w, h };
}
