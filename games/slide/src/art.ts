// Pictures: the figures, the foes, and what stands on the road. Colours are those of the evening in 撤离 404.
import { FONT } from '../../../shared/engine';
import { armPic, rectPic, type ArmId, type Rect } from '../../../shared/content/arms';
import { PORTRAITS } from '../../../shared/content/bigfoes';
import { ICONS } from '../../../shared/content/item-icons';
import { fromShooter, shooterPic } from '../../../shared/content/shooter-arms';
import { CAST } from '../../../shared/content/cast';
import { foePic } from '../../../shared/content/popups';
import { HEROES, type FindId, type FoeKind, type GunId, type Hero, type UpId } from './data';
import { T, heroName } from './words';

export const INK = '#0b0f1a';
export const ROAD = { ground: '#c9704a', mark: '#d8845c', top: '#6d2c33', rim: '#93424a', face: '#4b1c26', lit: '#ffc46b' };
/** The haze of each part of the way and of the last fight, from noon to night. */
export const HAZE = ['#f3b27c', '#f0a070', '#e58a66', '#c96f66', '#9c5570', '#6b3b62'];
/** One figure on the sheet, which has twelve in a row: from the front, from the side, from behind, four steps each. */
export const SHEET = { w: 58, h: 68 };
/** Picture points to one unit of the road. */
export const DOT = 40;

type Ctx = CanvasRenderingContext2D;
export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}
/** Only the rows of those who play here, in the order of HEROES. */
export function folk(sheet: HTMLImageElement): HTMLCanvasElement {
  const [c, g] = canvas(SHEET.w * 12, SHEET.h * HEROES.length);
  HEROES.forEach((h, n) => g.drawImage(sheet, 0, CAST.indexOf(h) * SHEET.h, SHEET.w * 12, SHEET.h, 0, n * SHEET.h, SHEET.w * 12, SHEET.h));
  return c;
}
export function face(sheet: HTMLImageElement, h: Hero): HTMLCanvasElement {
  const [c, g] = canvas(SHEET.w, SHEET.h);
  g.drawImage(sheet, 0, -CAST.indexOf(h) * SHEET.h);
  return c;
}
export interface Figure { img: HTMLCanvasElement; /** In units of the road. */ w: number; h: number }
function portrait(id: 'unreadDot' | 'slideLock', step: number, size: number): Figure {
  const p = PORTRAITS[id], [c, g] = canvas(p.w * 2, p.h * 2);
  g.scale(2, 2);
  p.draw(g, (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); }, step, 100, []);
  return { img: c, w: (p.w / DOT) * size, h: (p.h / DOT) * size };
}
const FACE: Record<Exclude<FoeKind, 'unread'>, number> = { popup: 1, crumb: 1, cookie: 1, timer: 1, note: 0.85 };
/** Standing and two steps. */
export const foeArt = (k: FoeKind): Figure[] => [0, 1, 2].map((step) => {
  if (k === 'unread') return portrait('unreadDot', step, 1.15);
  const p = foePic(k, step);
  return { img: p.img, w: (p.w / DOT) * FACE[k], h: (p.h / DOT) * FACE[k] };
});
export const bossArt = (): Figure[] => [0, 1, 2].map((step) => portrait('slideLock', step, 2.35));
export function filmArt(): Figure { const p = foePic('video', 0); return { img: p.img, w: 2.7, h: (2.7 * p.h) / p.w }; }

/** Text that gets smaller until it fits. */
function fit(g: Ctx, text: string, x: number, y: number, px: number, wide: number, weight = 900): void {
  do g.font = `${weight} ${px}px ${FONT}`; while (g.measureText(text).width > wide && --px > 8);
  g.fillText(text, x, y);
}
const plate = (g: Ctx, w: number, h: number, body: string, bar: string): void => { g.fillStyle = INK; g.fillRect(0, 0, w, h); g.fillStyle = body; g.fillRect(6, 6, w - 12, h - 12); g.fillStyle = bar; g.fillRect(6, 6, w - 12, 34); g.fillStyle = '#ff5a4d'; g.fillRect(w - 32, 13, 20, 20); };
export const gunPic = (k: GunId): HTMLCanvasElement => (fromShooter(k) ? shooterPic(k) : armPic(k as ArmId).img);
export const itemPic = (k: UpId): HTMLCanvasElement => rectPic(16, 16, ICONS[k], 1).img;
/** Of the levels of guns and animals, as in the popup tide. No yellow, which is for bytes, and no red, which is for what hurts. */
export const TIERS = ['#c9d2e6', '#3df5ff', '#5dff8f', '#c08bff', '#ff9a3d'];
export const tier = (lv: number): string => TIERS[Math.max(0, Math.min(TIERS.length - 1, lv - 1))];

const FIND_ART: Record<FindId, [bubble: string, rects: Rect[]]> = {
  patch: ['#5dff8f', [['#eef2ff', 3, 4, 14, 12], ['#ffffff', 3, 4, 14, 1], ['#8a93a6', 7, 2, 6, 2], ['#1f9d63', 8, 6, 4, 8], ['#1f9d63', 6, 8, 8, 4]]],
  coffee: ['#ff9a3d', [['#eef2ff', 4, 7, 10, 9], ['#aab3c5', 4, 14, 10, 2], ['#eef2ff', 14, 8, 3, 2], ['#eef2ff', 16, 9, 2, 4], ['#eef2ff', 14, 12, 3, 2], ['#7d4a24', 5, 7, 8, 2], ['#ffffff', 6, 3, 1, 3], ['#ffffff', 9, 2, 1, 4], ['#ffffff', 12, 3, 1, 3]]],
  copy: ['#6f93ff', [['#8fb0ff', 3, 3, 9, 11], ['#ffffff', 7, 6, 10, 11], ['#8fb0ff', 9, 8, 6, 1], ['#8fb0ff', 9, 10, 6, 1], ['#8fb0ff', 9, 12, 4, 1]]],
  ghost: ['#c4b8ff', [['#3b4358', 4, 4, 12, 4], ['#3b4358', 2, 8, 16, 2], ['#eef2ff', 4, 11, 5, 4], ['#eef2ff', 11, 11, 5, 4], ['#5b3fd6', 5, 12, 3, 2], ['#5b3fd6', 12, 12, 3, 2], ['#3b4358', 9, 12, 2, 1]]],
  freeze: ['#9fe8ff', [['#ffffff', 5, 3, 4, 14], ['#ffffff', 11, 3, 4, 14], ['#3f9fd0', 5, 15, 4, 2], ['#3f9fd0', 11, 15, 4, 2]]],
  clear: ['#c9d2e6', [['#aab3c5', 5, 6, 10, 11], ['#eef2ff', 4, 4, 12, 2], ['#eef2ff', 8, 2, 4, 2], ['#5b6478', 7, 8, 1, 7], ['#5b6478', 10, 8, 1, 7], ['#5b6478', 13, 8, 1, 7]]],
  update: ['#c08bff', [['#ffffff', 8, 5, 4, 12], ['#ffffff', 6, 5, 8, 2], ['#ffffff', 7, 4, 6, 1], ['#ffffff', 8, 3, 4, 1], ['#ffffff', 9, 2, 2, 1], ['#ffffff', 4, 7, 12, 2]]],
};
/** In a bubble, so that nobody takes one for a foe. */
export function findArt(k: FindId): HTMLCanvasElement {
  const [bubble, rects] = FIND_ART[k], [c, g] = canvas(30, 30);
  const disc = (r: number, color: string) => { g.fillStyle = color; for (let y = -r; y < r; y++) { const w = Math.round(Math.sqrt(r * r - (y + 0.5) ** 2)); g.fillRect(15 - w, 15 + y, w * 2, 1); } };
  disc(15, INK); disc(14, bubble); disc(12, '#1b2440');
  const p = rectPic(20, 20, rects).img;
  g.drawImage(p, 5, 5);
  return c;
}

/** Pictures of the shots, pointing up the road: one or two for those that move on their way. Beams and rings are drawn where they are. */
const turned = (img: HTMLCanvasElement, quarter: number): HTMLCanvasElement => { const [c, g] = canvas(img.width, img.height); g.translate(img.width / 2, img.height / 2); g.rotate((quarter * Math.PI) / 2); g.drawImage(img, -img.width / 2, -img.height / 2); return c; };
const spinner = (n: number): Rect[] => ([[5, 0], [9, 2], [10, 6], [8, 10], [4, 10], [1, 7], [1, 3]] as [number, number][]).map(([x, y], i): Rect => [i === n ? '#ffffff' : (i + 7 - n) % 7 < 4 ? '#c4b8ff' : '#8f7bff', x, y, 3, 3]);
/** A round blade out of rows, with eight teeth that move on by half a tooth. */
const disc = (color: string, r: number): Rect[] => Array.from({ length: r * 2 }, (_, i): Rect => { const w = Math.round(Math.sqrt(r * r - (i - r + 0.5) ** 2)); return [color, 12 - w, 12 - r + i, w * 2, 1]; });
const blade = (n: number): Rect[] => [...Array.from({ length: 8 }, (_, i): Rect => { const a = ((i + n / 2) * Math.PI) / 4; return ['#8a93a6', Math.round(12 + Math.cos(a) * 10 - 1.5), Math.round(12 + Math.sin(a) * 10 - 1.5), 3, 3]; }), ...disc('#c9d2e6', 9), ...disc('#8a93a6', 5), ...disc('#ff9a3d', 3), ['#ffffff', 6, 6, 4, 2], ['#ffffff', 5, 8, 2, 3]];
const flame = (n: number): Rect[] => [['#ff7a1e', 2, 6, 10, 8], ['#ff7a1e', 3 + n * 4, 2, 3, 5], ['#ff7a1e', 6 - n, 0, 3, 8], ['#ffb46a', 4, 8, 6, 6], ['#fff0d8', 5, 10, 4, 4]];
const SHOTS: Partial<Record<GunId, [w: number, h: number, frames: Rect[][]]>> = {
  pistol: [7, 14, [[['#1fa9c4', 1, 2, 5, 11], ['#3df5ff', 1, 1, 5, 8], ['#ffffff', 2, 1, 3, 5]]]],
  spread: [9, 11, [[['#ffffff', 0, 0, 9, 11], ['#8fb0ff', 2, 3, 5, 1], ['#8fb0ff', 2, 5, 5, 1], ['#8fb0ff', 2, 7, 3, 1]]]],
  rocket: [11, 20, [[['#3a8a4c', 1, 13, 9, 4], ['#5dbb6a', 3, 5, 5, 12], ['#b2f0a8', 3, 5, 1, 11], ['#eef2ff', 4, 1, 3, 4], ['#ff9a3d', 4, 17, 3, 3]], [['#3a8a4c', 1, 13, 9, 4], ['#5dbb6a', 3, 5, 5, 12], ['#b2f0a8', 3, 5, 1, 11], ['#eef2ff', 4, 1, 3, 4], ['#fff0d8', 3, 17, 5, 2]]]],
  lagGun: [13, 13, [0, 2, 4, 6].map(spinner)],
  webCrawler: [15, 17, [0, 1].map((n): Rect[] => [['#3b4358', n, 4, 4, 2], ['#3b4358', 11 - n, 4, 4, 2], ['#3b4358', 1 - n, 9, 4, 2], ['#3b4358', 10 + n, 9, 4, 2], ['#3b4358', n, 13, 4, 2], ['#3b4358', 11 - n, 13, 4, 2], ['#8f7bff', 4, 5, 7, 11], ['#c4b8ff', 4, 5, 2, 10], ['#c9d2e6', 4, 0, 7, 6], ['#3df5ff', 5, 1, 5, 4], ['#0b0f1a', 7, 1, 2, 2]])],
  scrollSaw: [24, 24, [blade(0), blade(1)]],
  pinMine: [14, 18, [[['#c9d2e6', 6, 11, 2, 6], ['#2f9e8f', 3, 1, 8, 2], ['#2f9e8f', 4, 3, 6, 5], ['#2f9e8f', 2, 8, 10, 3], ['#a8f0e4', 3, 1, 8, 1], ['#a8f0e4', 4, 3, 1, 5], ['#a8f0e4', 2, 8, 10, 1]]]],
  massMail: [19, 13, [[['#eef2ff', 0, 0, 19, 13], ['#ffffff', 0, 0, 19, 1], ['#8a93a6', 1, 2, 3, 1], ['#8a93a6', 4, 4, 3, 1], ['#8a93a6', 7, 6, 5, 1], ['#8a93a6', 12, 4, 3, 1], ['#8a93a6', 15, 2, 3, 1], ['#3f7be0', 7, 9, 5, 2]]]],
  endless: [11, 9, [[['#ff9a3d', 4, 0, 3, 3], ['#ff9a3d', 2, 2, 7, 3], ['#ff9a3d', 0, 4, 4, 4], ['#ff9a3d', 7, 4, 4, 4], ['#ffe0c0', 5, 0, 1, 3]]]],
  magnifier: [9, 30, [[['#ffffff', 3, 0, 3, 20], ['#8fd0ff', 2, 6, 5, 18], ['#ffffff', 4, 3, 1, 24], ['#c8fcff', 1, 4, 7, 4]]]],
  firewall: [14, 15, [flame(0), flame(1)]],
  flooder: [6, 9, [[['#3f9fd0', 1, 2, 4, 6], ['#3f9fd0', 2, 0, 2, 3], ['#c8fcff', 2, 3, 1, 3]]]],
  copyPaste: [9, 12, [[['#6f93ff', 0, 0, 9, 12], ['#b9d1ff', 0, 0, 9, 1], ['#ffffff', 2, 3, 5, 1], ['#ffffff', 2, 5, 5, 1], ['#ffffff', 2, 7, 3, 1]], [['#ffffff', 0, 0, 9, 12], ['#6f93ff', 2, 3, 5, 1], ['#6f93ff', 2, 5, 5, 1], ['#6f93ff', 2, 7, 3, 1]]]],
  capsLock: [15, 15, [[['#aab3c5', 0, 0, 15, 15], ['#eef2ff', 1, 0, 13, 12], ['#ffffff', 1, 0, 13, 1], ['#3b4358', 6, 2, 3, 2], ['#3b4358', 5, 4, 2, 6], ['#3b4358', 8, 4, 2, 6], ['#3b4358', 6, 6, 3, 2], ['#5dff8f', 11, 2, 2, 2]]]],
};
/** Twice as large with dots as small as before: corners are rounded where two sides of one colour meet. */
function large(w: number, h: number, rects: Rect[]): HTMLCanvasElement {
  const [, a] = canvas(w, h), [c, g] = canvas(w * 2 + 2, h * 2 + 2);
  for (const [color, ...r] of rects) { a.fillStyle = color; a.fillRect(...r); }
  const d = new Uint32Array(a.getImageData(0, 0, w, h).data.buffer), all = new ImageData(w * 2 + 2, h * 2 + 2), o = new Uint32Array(all.data.buffer), W = w * 2 + 2;
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = at(x, y), n = at(x, y - 1), e = at(x + 1, y), s = at(x, y + 1), l = at(x - 1, y), i = (y * 2 + 1) * W + x * 2 + 1;
    o[i] = l === n && l !== s && n !== e ? n : p; o[i + 1] = n === e && n !== l && e !== s ? e : p;
    o[i + W] = s === l && s !== e && l !== n ? l : p; o[i + W + 1] = e === s && e !== n && s !== l ? s : p;
  }
  // Ink around it, one dot wide.
  const ink = new Uint32Array(new Uint8ClampedArray([11, 15, 26, 255]).buffer)[0], was = o.slice();
  was.forEach((v, i) => { if (!v && [was[i - 1], was[i + 1], was[i - W], was[i + W]].some(Boolean)) o[i] = ink; });
  g.putImageData(all, 0, 0);
  return c;
}
export function shotArt(k: GunId): HTMLCanvasElement[] {
  // The pointer of the mouse whirls round.
  if (k === 'dart') return [0, 1, 2, 3].map((n) => { const [c, g] = canvas(21, 21), p = armPic('dart').img; g.drawImage(p, Math.floor((21 - p.width) / 2), Math.floor((21 - p.height) / 2)); return turned(c, n); });
  const s = SHOTS[k];
  return s ? s[2].map((r) => large(s[0], s[1], r)) : [];
}
/** A letter out of a big mail. */
export const letterArt = (): HTMLCanvasElement => large(10, 7, [['#eef2ff', 0, 0, 10, 7], ['#8a93a6', 1, 1, 2, 1], ['#8a93a6', 3, 3, 4, 1], ['#8a93a6', 7, 1, 2, 1]]);

/** A card asks to be followed. What it still takes is written over it every time. Without an animal it is a download. */
export function cardArt(sheet: HTMLImageElement, h: Hero | null): HTMLCanvasElement {
  const [c, g] = canvas(330, 190);
  plate(g, 330, 190, '#eef2ff', h ? '#3f7be0' : '#7a3fc0');
  if (h) g.drawImage(face(sheet, h), 8, 46, 116, 136);
  else { const p = rectPic(16, 16, [['#c98a4a', 1, 4, 14, 11], ['#e8b674', 1, 4, 14, 2], ['#a06a34', 1, 13, 14, 2], ['#eef2ff', 7, 4, 2, 7]], 1).img; g.drawImage(p, 14, 62, 108, 108); }
  g.textAlign = 'center'; g.fillStyle = '#1c2333';
  fit(g, h ? heroName(h) : T.crate, 222, 80, 34, 186);
  g.fillStyle = h ? '#e8483f' : '#5b3fd6'; g.fillRect(130, 96, 186, 80);
  return c;
}
export function wallArt(gun: GunId): HTMLCanvasElement {
  const [c, g] = canvas(360, 270), p = gunPic(gun), k = Math.min(230 / p.width, 84 / p.height);
  plate(g, 360, 270, '#ffd447', '#7a3fc0');
  g.textAlign = 'center'; g.fillStyle = '#fff';
  fit(g, T.wall, 164, 33, 26, 290);
  g.fillStyle = '#fff3c4'; g.fillRect(20, 134, 320, 122);
  g.drawImage(p, 180 - (p.width * k) / 2, 180 - (p.height * k) / 2, p.width * k, p.height * k);
  g.fillStyle = INK;
  fit(g, T.guns[gun][0], 180, 248, 22, 300, 800);
  return c;
}
export function gateArt(): HTMLCanvasElement {
  const [c, g] = canvas(300, 200);
  g.fillStyle = '#2fc3ff'; g.globalAlpha = 0.5; g.fillRect(0, 0, 300, 200); g.globalAlpha = 1;
  g.fillStyle = '#e9fbff'; for (const [x, y, w, h] of [[0, 0, 300, 10], [0, 190, 300, 10], [0, 0, 10, 200], [290, 0, 10, 200]]) g.fillRect(x, y, w, h);
  g.textAlign = 'center'; g.font = `900 120px ${FONT}`; g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = '#0d4a70'; g.strokeText('×2', 150, 142); g.fillStyle = '#fff'; g.fillText('×2', 150, 142);
  return c;
}
export function barArt(): HTMLCanvasElement {
  const [c, g] = canvas(400, 110);
  g.fillStyle = '#e8483f'; g.fillRect(0, 0, 400, 110);
  g.fillStyle = '#ff7a6e'; for (let i = -2; i < 10; i++) { g.beginPath(); g.moveTo(i * 50, 110); g.lineTo(i * 50 + 22, 110); g.lineTo(i * 50 + 62, 0); g.lineTo(i * 50 + 40, 0); g.fill(); }
  g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 7); g.fillRect(0, 103, 400, 7);
  g.textAlign = 'center'; g.font = `900 60px ${FONT}`; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#8c1f2b';
  let px = 60; while (g.measureText(T.loading).width > 340 && --px > 20) g.font = `900 ${px}px ${FONT}`;
  g.strokeText(T.loading, 200, 76); g.fillText(T.loading, 200, 76);
  return c;
}
export function roadArt(): HTMLCanvasElement {
  const [c, g] = canvas(768, 1536);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = ROAD.ground; g.fillRect(0, 0, 768, 1536);
  g.fillStyle = ROAD.mark;
  // The page's own small print, worn into the ground.
  for (let y = 8; y < 1520; y += 26) for (let x = 0; x < 768; x += 60) if (rnd() < 0.36) { g.fillRect(x + 4, y, 16 + rnd() * 38, 5); if (rnd() < 0.5) g.fillRect(x + 4, y + 10, 12 + rnd() * 24, 5); }
  g.fillStyle = '#ffe3b8'; g.globalAlpha = 0.32;
  for (const x of [256, 512]) for (let y = 0; y < 1536; y += 128) g.fillRect(x - 3, y, 6, 64);
  return c;
}
