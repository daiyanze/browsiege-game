// What a ship wears: a flag with an animal on it, and the coat of an animal along its sides.
import PICTURES from 'virtual:crew';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { image } from '../../../shared/content/image';
import { TEAM } from './data';

/** Whose coat the hull wears, or none: plain grey. */
export type Paint = HeroId | 'plain';
export const PAINTS: readonly Paint[] = ['plain', ...CAST];
export interface Dress { flag: HeroId; paint: Paint }
type G = CanvasRenderingContext2D;
/** The side of a ship from stern to bow. Two of them fit next to each other on the wardrobe. */
export const SIDE = [1000, 64] as const;
export const FLAG = [128, 88] as const;
const GREY = '#a9b8c9';

type Coat = [how: 'stripes' | 'rings' | 'spots' | 'patches' | 'scales' | 'shell' | 'feathers' | 'back' | 'dots' | 'web' | 'zigzag', base: string, mark: string, third: string, mouth?: boolean];
// No bright red and no bright blue: those say whose side one is on.
const COATS: Record<HeroId, Coat> = {
  badger: ['back', '#2b2d38', '#f4f1ea', '#8c8f9c', true], croc: ['scales', '#4f9a4a', '#2f6b38', '#d8e29a', true], fox: ['back', '#fff3e2', '#e8792b', '#3a2a28'], kangaroo: ['back', '#f0cfa4', '#b06f3c', '#7a4a2a'],
  raccoon: ['rings', '#a7aab2', '#3b3d47', '#e8e9ee'], goat: ['patches', '#f2ead9', '#a98a63', '#5d4a3a'], puffer: ['spots', '#f6e08a', '#a9822c', '#fff8dc'], penguin: ['back', '#fbfbfd', '#2a2f3f', '#f7b733'], octopus: ['dots', '#8d5bb8', '#e7c6f5', '#5f3a86'],
  bat: ['zigzag', '#5b3f86', '#2c2145', '#a58ad0', true], flamingo: ['feathers', '#f58fb0', '#d95f8a', '#ffd9e4'], snail: ['rings', '#d9b07a', '#8a5a34', '#f3dcb4'], beaver: ['scales', '#8a5a36', '#5c3a22', '#c99a68'], opossum: ['back', '#d9d6d2', '#77727a', '#f0b8bf'],
  capybara: ['back', '#c8925c', '#8f5f38', '#5b3b24'], hamster: ['patches', '#fbe6c6', '#e59a48', '#c1702c'], sloth: ['stripes', '#b89a78', '#7a6048', '#5b7a4a'], rooster: ['feathers', '#f0d9b0', '#b8642a', '#2f6b5a'],
  elephant: ['stripes', '#a9b0ba', '#8b93a0', '#c9ced6'], chameleon: ['stripes', '#a6d23c', '#4f9a4a', '#f08a24'], crab: ['spots', '#f08a4a', '#c4582a', '#ffd9b8'], shark: ['back', '#f3f6f9', '#66788c', '#4d5c6e', true], bee: ['rings', '#ffd02e', '#26222a', '#fff3b0'],
  gorilla: ['zigzag', '#4a4d59', '#2c2e37', '#8f93a3'], panda: ['patches', '#fbfbf8', '#22242c', '#22242c'], rabbit: ['patches', '#fbf6f2', '#d8c2b4', '#f3b8c4'], turtle: ['shell', '#7fae4e', '#3f6b36', '#cfe08a'],
  frog: ['spots', '#6fc24f', '#357a38', '#d8f0a0'], owl: ['feathers', '#c89a68', '#7a5236', '#f3e2c4'], peacock: ['dots', '#1f8f86', '#f2c640', '#17544f'], spider: ['web', '#3a3644', '#e9e6f0', '#8a5bb0'], snake: ['shell', '#c9b45a', '#6b5426', '#2f2a22'],
  duck: ['feathers', '#ffd84a', '#f0a92a', '#fff2a8'], llama: ['zigzag', '#f6eedf', '#c0713c', '#3f8f8a'], pig: ['patches', '#f7b6bd', '#e08a98', '#c96f80'], lion: ['zigzag', '#eec06a', '#b0652a', '#7a3f1c'],
};
const maker = (seed: number) => (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

function side(paint: Paint): HTMLCanvasElement {
  const c = document.createElement('canvas'), w = 1024, h = SIDE[1];
  c.width = SIDE[0]; c.height = h;
  const g = c.getContext('2d')!, r = maker(paint.length * 7919 + paint.charCodeAt(0) * 131 + paint.charCodeAt(1));
  const fill = (color: string, draw: () => void): void => { g.fillStyle = color; g.beginPath(); draw(); g.fill(); }, blob = (x: number, y: number, a: number, b: number, t = 0): void => { g.moveTo(x + Math.cos(t) * a, y + Math.sin(t) * a); g.ellipse(x, y, a, b, t, 0, 7); };
  g.scale(SIDE[0] / w, 1);
  g.fillStyle = GREY; g.fillRect(0, 0, w, h);
  if (paint !== 'plain') {
    const [how, base, mark, third, mouth] = COATS[paint];
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (how === 'stripes') for (let x = 10; x < w; x += 34 + r() * 22) { const d = 9 + r() * 9, s = r() * 26 - 13; for (const [y0, y1] of [[-2, 44 + r() * 16], [66, 30 + r() * 12]]) fill(r() < 0.8 ? mark : third, () => { const X = x + (y0 > 0 ? 22 : 0); g.moveTo(X, y0); g.quadraticCurveTo(X + s, (y0 + y1) / 2, X + s * 0.5 + d / 2, y1); g.quadraticCurveTo(X + s + d, (y0 + y1) / 2, X + d, y0); }); }
    if (how === 'rings') for (let x = 20; x < w - 130; x += 84) { fill(mark, () => { g.moveTo(x, 0); g.lineTo(x + 42, 0); g.lineTo(x + 32, h); g.lineTo(x - 10, h); }); fill(third, () => g.rect(x + 46, 0, 5, h)); }
    if (how === 'spots') for (let i = 0; i < 95; i++) { const x = (i / 95) * w + r() * 8, y = r() * h, s = 5 + r() * 7; fill(mark, () => blob(x, y, s * 1.25, s, r() * 3)); fill(i % 3 ? base : third, () => blob(x + 1, y + 1, s * 0.55, s * 0.4)); }
    if (how === 'patches') for (let i = 0; i < 13; i++) { const x = i * 80 + r() * 30, y = r() * h, s = 22 + r() * 22; fill(i % 5 === 3 ? third : mark, () => { blob(x, y, s * 1.3, s * 0.8, r()); blob(x + s * 0.8, y + r() * 20 - 10, s * 0.8, s * 0.6); }); }
    if (how === 'scales') { for (let j = 0; j < 5; j++) for (let x = -10 + (j % 2) * 12; x < w; x += 24) { fill(mark, () => g.arc(x, j * 11 - 4, 13, 0, Math.PI)); fill(j > 2 ? third : base, () => g.arc(x, j * 11 - 6, 11, 0, Math.PI)); } fill(third, () => g.rect(0, 52, w, 12)); }
    if (how === 'shell') { g.strokeStyle = mark; g.lineWidth = 6; for (let i = 0; i < w / 48 + 1; i++) for (const o of [0, 1]) { const x = i * 48 + o * 24, y = 16 + o * 32; g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo(x + Math.sin((k * Math.PI) / 3) * 25, y + Math.cos((k * Math.PI) / 3) * 20); g.stroke(); fill(third, () => blob(x, y, 7, 5)); } }
    if (how === 'feathers') for (let j = 4; j >= 0; j--) for (let x = -10 + (j % 2) * 15; x < w; x += 30) { fill([mark, third, base, mark, base][j], () => blob(x, j * 14, 15, 17)); fill(mark, () => g.rect(x - 1, j * 14, 2, 14)); }
    if (how === 'back') { fill(mark, () => { g.moveTo(0, 0); g.lineTo(0, 30); for (let x = 0; x <= w; x += 64) g.quadraticCurveTo(x + 32, 38 + (x % 128 ? -10 : 6), x + 64, 28); g.lineTo(w, 0); }); fill(third, () => g.rect(0, 0, w, 7)); }
    if (how === 'dots') for (let x = 14; x < w; x += 40) for (const o of [0, 1]) { fill(third, () => blob(x + o * 20, 18 + o * 28, 13, 12)); fill(mark, () => blob(x + o * 20, 18 + o * 28, 9, 8)); fill(base, () => blob(x + o * 20, 18 + o * 28, 4, 4)); }
    if (how === 'web') { g.strokeStyle = mark; g.lineWidth = 2.5; for (let x = 60; x < w; x += 170) { for (let k = 0; k < 10; k++) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x + Math.cos(k * 0.63) * 120, 20 + Math.sin(k * 0.63) * 120); g.stroke(); } for (let q = 14; q < 80; q += 15) { g.beginPath(); for (let k = 0; k <= 10; k++) g.lineTo(x + Math.cos(k * 0.63) * q, 20 + Math.sin(k * 0.63) * q); g.stroke(); } } }
    if (how === 'zigzag') for (const [y, color, d] of [[14, mark, 16], [42, third, 9]] as const) { g.strokeStyle = color; g.lineWidth = d; g.lineJoin = 'miter'; g.beginPath(); for (let x = -20, k = 0; x < w + 40; x += 26, k++) g.lineTo(x, y + (k % 2 ? 12 : -8)); g.stroke(); }
    // A face at the bow.
    if (mouth) { fill('#5a1f2a', () => { g.moveTo(1016, 34); g.quadraticCurveTo(930, 40, 872, 26); g.quadraticCurveTo(910, 66, 1010, 60); }); fill('#fff', () => { for (let i = 0; i < 9; i++) { const x = 884 + i * 14, y = 30 + Math.sin(i / 3) * 7; g.moveTo(x, y); g.lineTo(x + 13, y + 2); g.lineTo(x + 7, y + 12); g.moveTo(x + 6, 60 - (i < 2 ? 14 - i * 6 : 0)); g.lineTo(x + 19, 61 - (i < 2 ? 14 - i * 6 : 0)); g.lineTo(x + 12, 50 - (i < 2 ? 12 - i * 6 : 0)); } }); }
    fill('#1a1c26', () => blob(938, 17, 15, 13)); fill('#fff', () => blob(938, 17, 12, 10)); fill('#1a1c26', () => blob(942, 18, 6, 7)); fill('#1a1c26', () => { g.moveTo(918, 0); g.lineTo(960, 12); g.lineTo(956, 4); g.lineTo(926, -4); });
  }
  // Seams and rust-free rivets, so that it stays a ship.
  g.fillStyle = '#0b103418'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h); g.fillRect(0, 31, w, 1.5);
  return c;
}
const sides = new Map<Paint, HTMLCanvasElement>();
export const coat = (p: Paint): HTMLCanvasElement => { let c = sides.get(p); if (!c) sides.set(p, (c = side(p))); return c; };

const faces = new Map<HeroId, HTMLImageElement>();
export const loadAnimals = (): Promise<unknown> => Promise.all(CAST.map(async (h) => faces.set(h, await image(PICTURES[h]))));
export const portrait = (h: HeroId): string => PICTURES[h];
/** The team's colour around it, so that a flag still tells friend from foe. */
export function flag(h: HeroId, team: 0 | 1): HTMLCanvasElement {
  const c = document.createElement('canvas'), [w, k] = FLAG, face = faces.get(h);
  c.width = w; c.height = k;
  const g = c.getContext('2d')!;
  g.fillStyle = TEAM[team]; g.fillRect(0, 0, w, k); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(w / 2, k / 2, 47, 40, 0, 0, 7); g.fill();
  g.imageSmoothingEnabled = false;
  if (face) { const s = 1.2; g.drawImage(face, w / 2 - (face.width * s) / 2, k - 5 - face.height * s, face.width * s, face.height * s); }
  return c;
}
/** What the computer's captains wear: their own flag, and mostly their own coat. */
export const wears = (h: HeroId, id: number): Dress => ({ flag: h, paint: id % 4 === 3 ? 'plain' : h });
