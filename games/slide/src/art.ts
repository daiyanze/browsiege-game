// Pictures: the figures, the foes, and what stands on the road. Colours are those of the evening in 撤离 404.
import { FONT } from '../../../shared/engine';
import { armPic } from '../../../shared/content/arms';
import { PORTRAITS } from '../../../shared/content/bigfoes';
import { CAST } from '../../../shared/content/cast';
import { foePic } from '../../../shared/content/popups';
import { HEROES, type FoeKind, type GunId, type Hero } from './data';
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
/** A card asks to be followed. The number of shots it still takes is written over it every time. */
export function cardArt(sheet: HTMLImageElement, h: Hero | null): HTMLCanvasElement {
  const [c, g] = canvas(330, 190);
  plate(g, 330, 190, '#eef2ff', h ? '#3f7be0' : '#1f9d63');
  if (h) g.drawImage(face(sheet, h), 8, 46, 116, 136);
  else { g.fillStyle = '#1f9d63'; g.fillRect(48, 72, 28, 84); g.fillRect(20, 100, 84, 28); }
  g.textAlign = 'center'; g.fillStyle = '#1c2333';
  fit(g, h ? heroName(h) : T.heal, 222, 80, 34, 186);
  g.fillStyle = '#e8483f'; g.fillRect(130, 96, 186, 80);
  return c;
}
export function wallArt(gun: GunId): HTMLCanvasElement {
  const [c, g] = canvas(360, 270), p = armPic(gun).img, k = Math.min(200 / p.width, 84 / p.height);
  plate(g, 360, 270, '#ffd447', '#7a3fc0');
  g.textAlign = 'center'; g.fillStyle = '#fff';
  fit(g, T.wall, 164, 33, 26, 290);
  g.fillStyle = '#fff3c4'; g.fillRect(20, 134, 320, 122);
  g.drawImage(p, 180 - (p.width * k) / 2, 180 - (p.height * k) / 2, p.width * k, p.height * k);
  g.fillStyle = INK;
  fit(g, T.guns[gun], 180, 248, 22, 300, 800);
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
