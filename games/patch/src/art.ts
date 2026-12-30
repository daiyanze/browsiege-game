// Pictures of Patch Day. The land, the houses and what lies about are drawn here, one dot being a third of a page pixel's square;
// the troops are the popups that all our games share, and the heroes come as files.
import HEROES_PNG from 'virtual:patch-heroes';
import { PORTRAITS, type SpecialFoe } from '../../../shared/content/bigfoes';
import { NEW_SMALL, type NewSmall } from '../../../shared/content/foes';
import { FACES, type OldLate } from '../../../shared/content/latefoes';
import { foePic, type Pic, type PopupKind } from '../../../shared/content/popups';
import type { HeroId, Res, Town, UnitId } from './data';
import { BODY, BRIDGE, BUSH, DARK, H, ROAD, ROCK, TILES, TREE, W, WATER, tile, type Node, type World } from './world';

export const INK = '#12241f', ME = '#2f7bff', FOE = '#ff4757', SUN = '#ffcf33', NOBODY = '#dfe4ea';
/** Dots to a tile. */
export const D = 16;
type R = (x: number, y: number, w: number, h: number, color: string) => void;
type C = CanvasRenderingContext2D;
export const canvas = (w: number, h: number): [HTMLCanvasElement, C] => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')!]; };
const h2 = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g); return (h2(i, j) * (1 - s) + h2(i + 1, j) * s) * (1 - t) + (h2(i, j + 1) * (1 - s) + h2(i + 1, j + 1) * s) * t; };
const fbm = (x: number, y: number) => noise(x, y) * 0.6 + noise(x * 2.1, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3) * 0.13;
const rects = (c: C, ox: number, oy: number): R => (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(Math.round(ox) + x, Math.round(oy) + y, w, h); };
const disc = (r: R, cx: number, cy: number, rad: number, f: string) => { for (let y = -rad; y < rad; y++) { const w = Math.floor(Math.sqrt(rad * rad - (y + 0.5) ** 2)); if (w) r(cx - w, cy + y, w * 2, 1, f); } };

function tree(r: R, dark: boolean, k: number): void {
  const [o, a, b, l] = dark ? ['#1d1638', '#4b3c8a', '#64519f', '#8d7bd0'] : [['#17402f', '#2f8f57', '#46b16b', '#8fdc8a'], ['#17402f', '#27805a', '#3aa273', '#7fd6a0']][k % 2];
  r(-7, -1, 14, 2, dark ? '#0003' : '#1b4a2a55'); r(-2, -5, 4, 5, o); r(-1, -5, 2, 4, dark ? '#6b4a7a' : '#8a5a35');
  if (k === 2) { for (let i = 0; i < 4; i++) { const w = Math.floor(3 + i * 1.5); r(-w, -19 + i * 4, w * 2, 5, o); } for (let i = 0; i < 4; i++) { const w = Math.floor(2 + i * 1.5); r(-w, -18 + i * 4, w * 2, 4, a); r(-w, -18 + i * 4, 2 + i, 2, l); } return; }
  disc(r, 0, -11, 8, o); disc(r, 0, -11, 7, a); disc(r, -1, -12, 5, b); r(-4, -16, 3, 2, l); r(-5, -14, 2, 2, l); r(1, -14, 2, 1, l);
}
function rock(r: R, dark: boolean, s: number): void {
  const t = Math.round(17 * s), [o, a, b, w] = dark ? ['#1a1533', '#5a5190', '#3d3570', '#b9aef0'] : ['#33413c', '#b9b7a4', '#8c8d7f', '#fffdf2'];
  for (let i = 0; i < t; i++) { const j = Math.round(i * 0.7 + h2(i, t) * 1.6), q = Math.round(i * 0.66 + h2(i, 3) * 1.6); r(-j - 1, -t + i, j + q + 2, 1, o); r(-j, -t + i, j + (i > 5 ? Math.round(h2(i, 9) * 2) : 0), 1, i < 4 + h2(i, 1) * 3 ? w : a); r(0, -t + i, q, 1, i < 3 ? w : b); }
  r(-Math.round(t * 0.7) - 1, 0, Math.round(t * 1.4) + 2, 1, o);
}
function bush(r: R, dark: boolean, f: string): void { const g = dark ? '#5a4a9a' : '#2f8f57'; disc(r, -2, -3, 4, INK); disc(r, 3, -3, 3, INK); disc(r, -2, -3, 3, g); disc(r, 3, -3, 2, g); r(-3, -5, 1, 1, f); r(0, -3, 1, 1, f); r(3, -4, 1, 1, f); }
/** A house that is a window. */
function win(r: R, x: number, y: number, w: number, h: number, bar: string, body = '#fffaf0', lines = 1): void { r(x - 1, y - 1, w + 2, h + 2, INK); r(x, y, w, h, body); r(x, y, w, 4, bar); r(x + w - 3, y + 1, 2, 2, '#ff6b6b'); r(x + w - 6, y + 1, 2, 2, '#fff'); for (let i = 0; i < lines; i++) r(x + 2, y + 6 + i * 3, Math.round(w * (i % 2 ? 0.4 : 0.6)), 1, '#c4cbd6'); }
function flag(r: R, x: number, y: number, f: string): void { r(x, y, 1, 11, INK); r(x + 1, y, 7, 5, INK); r(x + 1, y + 1, 6, 3, f); }
const LOOK: Record<Town, [a: string, b: string, gate: string]> = { pop: ['#9b5cf0', '#ff9f2e', '#e0457b'], sys: ['#3d7ea6', '#5b6478', '#1f8f8a'] };
function town(r: R, kind: Town, f: string): void {
  const [a, b, g] = LOOK[kind];
  r(-25, -1, 50, 3, '#1b4a2a66');
  win(r, -23, -20, 14, 20, a, '#efe6ff', 3); win(r, 10, -23, 14, 23, b, '#fff0d6', 4); win(r, -10, -36, 20, 28, f, '#fffaf0', 2);
  for (let i = 0; i < 3; i++) { r(-10 + i * 7, -41, 6, 6, INK); r(-9 + i * 7, -40, 4, 5, f); }
  r(-7, -25, 5, 6, INK); r(-6, -24, 3, 4, '#7fd8ff'); r(3, -25, 5, 6, INK); r(4, -24, 3, 4, '#7fd8ff');
  win(r, -16, -13, 32, 13, g, '#fffaf0', 0); for (let i = 0; i < 6; i++) { r(-16 + i * 6, -16, 4, 4, INK); r(-15 + i * 6, -15, 2, 3, g); }
  r(-5, -10, 10, 10, INK); r(-4, -9, 8, 9, '#7a4b2a'); r(0, -9, 1, 9, INK); r(-3, -5, 1, 2, SUN);
  flag(r, 0, -52, f);
}
function mine(r: R, res: Res, own: string | null): void {
  const [bar, body] = { code: ['#2b3a55', '#0f1c30'], pixel: ['#e0457b', '#ffe3ec'], key: ['#ff9f2e', '#fff0d6'], bytes: ['#c9a227', '#fff3c4'] }[res];
  r(-13, -1, 28, 3, '#0002'); win(r, -11, -19, 22, 19, bar, body, 0);
  if (res === 'code') { r(-8, -12, 2, 1, '#5dff9b'); r(-7, -11, 2, 1, '#5dff9b'); r(-8, -10, 2, 1, '#5dff9b'); r(-4, -9, 5, 1, '#5dff9b'); }
  if (res === 'pixel') for (const [q, a, b] of [['#ff4757', -8, -12], ['#ffcf33', -4, -12], ['#2f7bff', -8, -8], ['#35c26b', -4, -8]] as [string, number, number][]) r(a, b, 3, 3, q);
  if (res === 'key') { r(-8, -12, 5, 5, INK); r(-7, -11, 3, 3, SUN); r(-3, -10, 6, 1, INK); }
  if (res === 'bytes') for (const [a, b] of [[-8, -7], [-5, -11], [-3, -7]]) { r(a, b, 5, 5, INK); r(a + 1, b + 1, 3, 3, SUN); }
  r(3, -8, 7, 8, INK); r(4, -7, 5, 7, '#4a3320'); flag(r, 12, -22, own ?? NOBODY);
}
function pile(r: R, k: Res | 'zip' | 'ext'): void {
  r(-6, 0, 13, 2, '#0002');
  if (k === 'bytes') for (const [a, b] of [[-5, -4], [0, -4], [-3, -8], [3, -3]]) { r(a - 1, b - 1, 6, 6, INK); r(a, b, 4, 4, SUN); r(a + 1, b + 1, 1, 2, '#a86e00'); }
  if (k === 'code') [[-6, -5], [-4, -9], [-6, -1]].forEach(([a, b], i) => { r(a - 1, b - 1, 13 - i, 5, INK); r(a, b, 11 - i, 3, '#22324f'); r(a + 1, b + 1, 4, 1, '#5dff9b'); r(a + 6, b + 1, 2, 1, '#ff9f2e'); });
  if (k === 'pixel') for (const [q, a, b] of [['#ff4757', -6, -4], ['#35c26b', -1, -4], ['#2f7bff', -3, -9], ['#ffcf33', 3, -8]] as [string, number, number][]) { r(a - 1, b - 1, 6, 6, INK); r(a, b, 4, 4, q); r(a, b, 2, 1, '#fff'); }
  if (k === 'key') { r(-6, -7, 7, 7, INK); r(-5, -6, 5, 5, '#7fe3ff'); r(-3, -4, 1, 1, INK); r(1, -5, 7, 3, INK); r(1, -4, 6, 1, '#7fe3ff'); r(5, -3, 2, 3, INK); }
  if (k === 'zip') { r(-8, -9, 17, 11, INK); r(-7, -8, 15, 9, '#ffcf33'); r(-7, -11, 7, 3, INK); r(-6, -10, 5, 3, '#e0a500'); r(0, -8, 2, 9, '#fff'); for (let i = 0; i < 4; i++) r(i % 2, -8 + i * 2, 1, 1, INK); }
  if (k === 'ext') { r(-6, -7, 13, 10, INK); r(-5, -6, 11, 8, '#9b5cf0'); r(-2, -11, 5, 5, INK); r(-1, -10, 3, 5, '#9b5cf0'); r(6, -4, 4, 5, INK); r(6, -3, 3, 3, '#9b5cf0'); r(-4, -5, 3, 1, '#d6bcff'); }
}
function shrine(r: R): void { r(-7, -1, 15, 2, '#0003'); r(-7, -13, 14, 13, INK); r(-6, -12, 12, 9, '#fff8e6'); r(-6, -4, 12, 3, '#b7ab8c'); r(-3, -10, 6, 1, INK); r(-1, -9, 2, 3, INK); r(-3, -6, 6, 1, INK); }
function gym(r: R): void { r(-9, -1, 18, 2, '#0003'); r(-1, -8, 2, 8, INK); r(-9, -12, 4, 9, INK); r(5, -12, 4, 9, INK); r(-8, -11, 2, 7, FOE); r(6, -11, 2, 7, FOE); r(-5, -8, 10, 2, INK); r(-5, -2, 10, 2, INK); }
function well(r: R): void { r(-9, -1, 18, 2, '#0003'); r(-9, -10, 18, 9, INK); r(-8, -9, 16, 6, '#2fae6b'); for (let i = 0; i < 4; i++) { r(-7 + i * 4, -8, 3, 4, INK); r(-7 + i * 4, -3, 2, 2, SUN); } }

const made = new Map<string, HTMLCanvasElement>();
/** Something of so many dots, its foot at the middle of the lower edge, four dots up. */
function sprite(key: string, w: number, h: number, draw: (r: R) => void): HTMLCanvasElement { let c = made.get(key); if (!c) { const [img, x] = canvas(w, h); draw(rects(x, w / 2, h - 4)); made.set(key, (c = img)); } return c; }
export function block(kind: number, t: number, dark: boolean): HTMLCanvasElement {
  const v = Math.floor(h2(t, 5) * 3), big = Math.floor(h2(t, 8) * 3);
  return kind === TREE ? sprite(`t${v}${dark}`, 20, 26, (r) => tree(r, dark, v)) : kind === ROCK ? sprite(`r${big}${dark}`, 40, 28, (r) => rock(r, dark, 0.85 + big * 0.2)) : sprite(`b${v}${dark}`, 18, 14, (r) => bush(r, dark, ['#ffe14d', '#ff8fb0', '#fff'][v]));
}
export const flagOf = (side: number, human: number) => (side < 0 ? null : side === human ? ME : FOE);
export const townPic = (kind: Town, color: string) => sprite(`town${kind}${color}`, 60, 60, (r) => town(r, kind, color));
export const flagPic = (color: string) => sprite(`flag${color}`, 18, 16, (r) => flag(r, -4, -11, color));
export function nodePic(n: Node, human: number): HTMLCanvasElement | null {
  switch (n.k) {
    case 'mine': { const f = flagOf(n.side, human); return sprite(`mine${n.res}${f}`, 44, 32, (r) => mine(r, n.res, f)); }
    case 'camp': { const f = flagOf(n.side, human); return sprite(`camp${f}`, 44, 32, (r) => { r(-13, -1, 28, 3, '#0002'); win(r, -11, -19, 22, 19, '#5b6478', '#fff', 3); r(-4, -8, 8, 8, INK); flag(r, 12, -22, f ?? NOBODY); }); }
    case 'pile': return sprite(`p${n.res}`, 24, 20, (r) => pile(r, n.res)); case 'zip': return sprite('pzip', 24, 20, (r) => pile(r, 'zip')); case 'ext': return sprite('pext', 24, 20, (r) => pile(r, 'ext'));
    case 'shrine': return sprite('shrine', 24, 20, shrine); case 'gym': return sprite('gym', 24, 20, gym); case 'well': return sprite('well', 24, 18, well);
    case 'foe': return null;
  }
}
export const extPic = () => sprite('pext', 24, 20, (r) => pile(r, 'ext'));
export const resPic = (res: Res) => sprite(`p${res}`, 24, 20, (r) => pile(r, res));

// ---- the land --------------------------------------------------------------------------------------
const RGB = new Map<string, number>();
const rgb = (s: string) => { let v = RGB.get(s); if (v === undefined) { const n = parseInt(s.slice(1), 16); RGB.set(s, (v = (255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16))); } return v; };
/** All that does not move, once, at one dot a pixel. */
export function landPic(w: World): HTMLCanvasElement {
  const [img, c] = canvas(W * D, H * D), data = c.createImageData(W * D, H * D), px = new Uint32Array(data.data.buffer), { ground, block: blocks } = w;
  // Edges between two grounds wind a little.
  const at = (x: number, y: number) => ground[tile(Math.max(0, Math.min(W - 1, Math.floor(x / D))), Math.max(0, Math.min(H - 1, Math.floor(y / D))))];
  const g = new Uint8Array(W * D * H * D);
  for (let y = 0; y < H * D; y++) for (let x = 0; x < W * D; x++) { const dx = (fbm(x / 9, y / 9) - 0.5) * 13, dy = (fbm(x / 9 + 40, y / 9) - 0.5) * 13; let v = at(x + dx, y + dy); const real = at(x, y); if (real === BRIDGE) v = BRIDGE; else if (v === BRIDGE) v = WATER; g[y * W * D + x] = v; }
  const G = (x: number, y: number) => g[Math.max(0, Math.min(H * D - 1, y)) * W * D + Math.max(0, Math.min(W * D - 1, x))];
  const purple = (x: number, y: number) => { const tx = Math.floor(x / D), ty = Math.floor(y / D); let n = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = tx + i, b = ty + j; if (a >= 0 && b >= 0 && a < W && b < H && ground[tile(a, b)] === DARK) n++; } return n; };
  for (let y = 0; y < H * D; y++) for (let x = 0; x < W * D; x++) {
    const v = g[y * W * D + x], n = fbm(x / 15, y / 15), q = h2(x, y); let f: string;
    if (v === BRIDGE) { const e = G(x - 2, y) !== BRIDGE || G(x + 2, y) !== BRIDGE; f = y % 5 === 0 ? '#7a5230' : e ? '#5b3a20' : '#c08a55'; } else if (v === WATER) f = G(x, y - 3) !== WATER ? '#2c5c8c' : n > 0.55 && h2(Math.floor(x / 6), Math.floor(y / 3)) > 0.75 && y % 3 === 0 ? '#8fe0ef' : '#3f9fcf';
    else if (G(x, y - 2) === WATER || G(x, y + 2) === WATER || G(x - 2, y) === WATER || G(x + 2, y) === WATER) f = '#8a78c4';
    else if (v === ROAD) f = purple(x, y) > 2 ? (q > 0.8 ? '#5c4a86' : '#7a67a8') : q > 0.82 ? '#cfae74' : '#e2c48c';
    else if (v === DARK) f = n > 0.58 ? '#3c3170' : n < 0.4 ? '#2c2456' : q > 0.97 ? '#6d5fc0' : '#342a63';
    else f = n > 0.6 ? '#86cc62' : n < 0.4 ? '#6ab855' : q > 0.965 ? '#a3e07a' : '#78c25b';
    px[y * W * D + x] = rgb(f);
  }
  c.putImageData(data, 0, 0);
  for (let t = 0; t < TILES; t++) if (blocks[t] && blocks[t] !== BODY) stamp(c, w, t);
  return img;
}
export const isDark = (w: World, t: number) => w.ground[t] === DARK;
/** Where a block stands: not quite in the middle, so that they do not stand in rows. */
export function stamp(c: C, w: World, t: number, k = 1, ox = 0, oy = 0): void { const p = block(w.block[t], t, isDark(w, t)), x = (t % W) * D + D / 2 + Math.round((h2(t, 1) - 0.5) * 5), y = Math.floor(t / W) * D + D - 1 + Math.round((h2(t, 2) - 0.5) * 3); c.drawImage(p, ox + (x - p.width / 2) * k, oy + (y - p.height + 4) * k, p.width * k, p.height * k); }
/** The page that has not loaded: grey boxes where text and pictures will be. */
export function greyPic(): HTMLCanvasElement {
  const [img, c] = canvas(W * D, H * D);
  c.fillStyle = '#e6e9ee'; c.fillRect(0, 0, W * D, H * D);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const x = i * 64 - 7, y = j * 50 + (i % 2) * 13 - 4; c.fillStyle = '#d3d8e0'; c.fillRect(x, y, 56, 22); c.fillRect(x, y + 26, 43, 4); c.fillStyle = '#dbdfe6'; c.fillRect(x, y + 33, 30, 4); }
  return img;
}

// ---- troops and heroes --------------------------------------------------------------------------------
const pics = new Map<string, Pic>();
/** `look` 0 to 2 are its steps. */
export function unitPic(u: UnitId, step = 0): Pic {
  const key = u + step, had = pics.get(key);
  if (had) return had;
  let pic: Pic;
  if (u in PORTRAITS || u in NEW_SMALL || u in FACES) {
    const port = PORTRAITS[u as SpecialFoe] ?? NEW_SMALL[u as NewSmall], face = FACES[u as OldLate], { w, h } = port ?? face, wide = port ? w + 40 : w, high = port ? h + 4 : h;
    const [img, c] = canvas(wide * 2, high * 2), r: R = (x, y, rw, rh, color) => { c.fillStyle = color; c.fillRect(x, y, rw, rh); };
    c.scale(2, 2);
    if (port) { c.translate(20, 4); port.draw(c, r, step, 0, ['OK', 'OK', '…', 'OK', 'OK']); } else face.draw(r, step, false);
    pic = { img, w: wide, h: high };
  } else pic = foePic(u as PopupKind, step);
  pics.set(key, trim(pic));
  return pics.get(key)!;
}
/** Without the empty border, so that all can be made to fit. */
export function trim(p: Pic): Pic {
  const { width: w, height: h } = p.img, a = p.img.getContext('2d')!.getImageData(0, 0, w, h).data;
  let l = w, r = 0, t = h, b = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 20) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  const [img, c] = canvas(r - l + 1, b - t + 1);
  c.drawImage(p.img, -l, -t);
  return { img, w: img.width / 2, h: img.height / 2 };
}
const cut = new Map<HTMLCanvasElement, HTMLCanvasElement>();
/** One of the small things without the empty border around it. */
export function tight(p: HTMLCanvasElement): HTMLCanvasElement { let c = cut.get(p); if (!c) cut.set(p, (c = trim({ img: p, w: p.width, h: p.height }).img)); return c; }
/** Draws one with its feet at x, y, as large as fits. */
export function drawUnit(c: C, u: UnitId, x: number, y: number, w: number, h: number, step = 0, flip = false, most = 9): void {
  const p = unitPic(u, step), s = Math.min(w / p.w, h / p.h, most);
  c.save(); c.imageSmoothingEnabled = s * 0.5 < 1; c.translate(x, y); if (flip) c.scale(-1, 1); c.drawImage(p.img, (-p.w * s) / 2, -p.h * s, p.w * s, p.h * s); c.restore();
}
export type Pose = 'right-0' | 'right-1' | 'right-2' | 'right-hit' | 'down-0' | 'up-0' | 'up-1' | 'up-2' | 'down-1' | 'down-2';
const faces = new Map<string, HTMLImageElement>();
export function heroImg(id: HeroId, pose: Pose = 'down-0'): HTMLImageElement { const key = `${id}/${pose}`; let i = faces.get(key); if (!i) { i = new Image(); i.src = HEROES_PNG[key]; faces.set(key, i); } return i; }
export const heroUrl = (id: HeroId) => HEROES_PNG[`${id}/down-0`];
export function drawHero(c: C, id: HeroId, x: number, y: number, s: number, pose: Pose = 'right-0', flip = false): void { const i = heroImg(id, pose); if (!i.complete || !i.naturalWidth) return; c.save(); c.imageSmoothingEnabled = false; c.translate(x, y); if (flip) c.scale(-1, 1); c.drawImage(i, -29 * s, -66 * s, 58 * s, 68 * s); c.restore(); }

// ---- the battlefield and the town -------------------------------------------------------------------
/** `top` is where the grass of the field begins. All sizes are in dots. */
export function fieldPic(w: number, h: number, top: number, dark: boolean): HTMLCanvasElement {
  const [img, c] = canvas(w, h), r = rects(c, 0, 0), P = dark ? ['#8a7cc8', '#4f438c', '#3a3070', '#241d4a', '#3c3170', '#2c2456', '#5a4fa8', '#342a63'] : ['#a9dcf2', '#8fc6a0', '#6fb388', '#36894d', '#8fd06c', '#73bd5b', '#aee687', '#80c763'];
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const n = fbm(x / 17, y / 17), edge = top + (fbm(x / 20, 3) - 0.5) * 8; let f: string;
    if (y < edge - 10) { const m = top - 18 - fbm(x / 37, 8) * 30; f = y < m ? P[0] : y < m + 2 ? P[1] : P[2]; } else if (y < edge) f = P[3]; else f = n > 0.6 ? P[4] : n < 0.4 ? P[5] : h2(x, y) > 0.975 ? P[6] : P[7];
    r(x, y, 1, 1, f);
  }
  for (let i = 0; i * 10 < w + 10; i++) tree(rects(c, i * 10 + h2(i, 6) * 5, top - 2 + h2(i, 4) * 4), dark, i % 3);
  return img;
}
export const wallPic = (left: number) => sprite(`wall${left}`, 26, 34, (r) => { if (left > 1) { win(r, -9, -24, 18, 24, '#2a8f6a', '#d9efe4', 0); for (let i = 0; i < 3; i++) { r(-10 + i * 7, -29, 6, 6, INK); r(-9 + i * 7, -28, 4, 5, '#2a8f6a'); } for (let j = 0; j < 3; j++) r(-9 + (j % 2) * 5, -17 + j * 6, 13, 1, '#8fb8a6'); } else { win(r, -9, -13, 18, 13, '#2a8f6a', '#d9efe4', 0); r(-9, -14, 5, 4, INK); r(-2, -9, 6, 9, INK); r(5, -14, 4, 3, INK); } });
export const stonePic = (c: number, dark: boolean) => (h2(c, 3) < 0.4 ? sprite(`t1${dark}x`, 20, 26, (r) => tree(r, dark, 1)) : h2(c, 3) < 0.7 ? sprite('stone', 24, 20, (r) => win(r, -9, -15, 19, 15, '#8b95a5', '#e6e9ee', 2)) : sprite(`r0${dark}x`, 40, 28, (r) => rock(r, dark, 0.85)));

/** The town from inside. What is not built is only an empty lot. */
export function cityPic(w: number, h: number, kind: Town, built: string[], units: UnitId[][], color: string): HTMLCanvasElement {
  const [img, c] = canvas(w, h), r = rects(c, 0, 0), G = (x: number) => h * 0.5 - Math.sin((x / w) * Math.PI) * h * 0.1 + (fbm(x / 40, 2) - 0.5) * 8, sky = kind === 'pop' ? ['#ffb27a', '#ffc48e', '#ffd7a6', '#d58fb0'] : ['#7fb6e6', '#a5cff0', '#c9e4f6', '#7d9ac4'];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const g = G(x), m = h * 0.34 - fbm(x / 53, 6) * h * 0.2, n = fbm(x / 17, y / 17); r(x, y, 1, 1, y > g ? (y < g + 2 ? '#b6ec8c' : n > 0.58 ? '#84ca62' : n < 0.42 ? '#68b254' : '#76bf5a') : y > m ? sky[3] : sky[Math.min(2, Math.floor((y / h) * 6))]); }
  const [a, b, gate] = LOOK[kind], cx = w / 2;
  for (let y = Math.floor(G(cx)) + 6; y < h; y++) { const u = (y - G(cx)) / (h / 2), m = cx + Math.sin(u * 4) * 9, ww = 7 + u * 12; for (let x = Math.floor(m - ww); x < m + ww; x++) r(x, y, 1, 1, h2(x, y) > 0.85 ? '#cfae74' : '#e2c48c'); }
  for (let i = 0; i < w / 14; i++) { const x = i * 14 + h2(i, 2) * 7; tree(rects(c, x, G(x) + 3), false, i % 3); }
  const k = Math.max(0.42, Math.min(1.1, h / 118)), z = (n: number) => Math.round(n * k);
  const house = (fx: number, down: number, ww: number, hh: number, bar: string, body: string, on: boolean, unit?: UnitId) => {
    const x = Math.round(fx * w), y = Math.round(G(x) + down * h), q = rects(c, x, y);
    ww = z(ww); hh = z(hh);
    if (!on) { q(-ww / 2, -3, ww, 4, '#2a6a3a88'); for (let i = 0; i <= ww; i += 6) q(-ww / 2 + i, -6, 1, 6, '#6b4a2a'); q(-ww / 2, -5, ww, 1, '#8a5a35'); return; }
    q(-(ww >> 1) - 2, -1, ww + 4, 3, '#1b4a2a66'); win(q, -(ww >> 1), -hh, ww, hh, bar, body, Math.floor((hh - 18) / 4));
    for (let i = 0; i < Math.floor(ww / 7); i++) { q(-(ww >> 1) + i * 7, -hh - 6, 5, 6, INK); q(-(ww >> 1) + 1 + i * 7, -hh - 5, 3, 5, bar); }
    q(-4, -9, 8, 9, INK); q(-3, -8, 6, 8, '#7a4b2a');
    if (unit) drawUnit(c, unit, x + ww / 2 + z(12), y + 3, z(26), z(26));
  };
  const has = (s: string) => built.includes(s), den = (t: number, fx: number, down: number, ww: number, hh: number) => { const A = has(`d${t}a`), B = has(`d${t}b`); house(fx, down, ww, hh, t % 2 ? a : b, '#fffaf0', A || B, A || B ? units[t - 1][A ? 0 : 1] : undefined); };
  if (has('wall')) for (let x = 0; x < w; x += 9) { const q = rects(c, x, G(x) + 7); q(0, -11, 9, 11, INK); q(0, -10, 8, 9, gate); q(1, -14, 5, 4, INK); q(2, -13, 3, 4, gate); }
  house(0.27, 0.06, 24, has('keys2') ? 48 : 34, '#9b5cf0', '#efe6ff', has('keys1')); house(0.73, 0.06, 28, 32, '#c9a227', '#fff8e6', has('market'));
  house(0.5, 0.05, has('home3') ? 46 : 38, has('home3') ? 72 : has('home2') ? 56 : 42, color, '#fffaf0', true);
  { const x = Math.round(cx), hh = z(has('home3') ? 72 : has('home2') ? 56 : 42); flag(rects(c, x, G(x) + 0.05 * h), 0, -hh - 16, color); }
  house(0.09, 0.2, 26, 28, '#2a8f6a', '#e2fff1', has('tavern')); house(0.9, 0.2, 26, 24, '#e0457b', '#ffe3ec', has('post'));
  den(1, 0.2, 0.36, 26, 22); den(2, 0.38, 0.4, 28, 26); den(3, 0.62, 0.4, 30, 30); den(4, 0.8, 0.36, 34, 38);
  return img;
}
export { BUSH };
