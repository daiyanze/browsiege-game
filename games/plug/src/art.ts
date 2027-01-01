// Pictures of the field, drawn once into canvases: ground, blocks of the page, popups, buildings, signs.
// They look like those of 撤离 404: thick blocks of a web page that stand on a warm floor, with a front side in the shade.
import { CELL, H, LANES, W, WALLS, BELT, CORES, FOLDS, FOLD, HOME, SPAWNS, type PluginId, type Team } from './data';
import { FONT } from '../../../shared/engine';

export type Ctx = CanvasRenderingContext2D;
export const SHEET = { w: 58, h: 68, ax: 28, ay: 64 } as const;
export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}
/** A number from 0 to 1 that is always the same for the same place. */
export const chance = (a: number, b: number, c = 0): number => {
  let h = Math.imul(a + 17, 374761393) ^ Math.imul(b + 31, 668265263) ^ Math.imul(c + 7, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const INK = '#1a0b24';
export const PAPER = '#fff6e2';
export interface Colors { main: string; dark: string; lit: string; deep: string }
/** The two sides, and what belongs to nobody. */
export const SIDE: Colors[] = [
  { main: '#3d8bf0', dark: '#1d4fa0', lit: '#a5d0ff', deep: '#12305f' },
  { main: '#ff7f32', dark: '#b3441c', lit: '#ffd0a0', deep: '#692312' },
  { main: '#8fc93a', dark: '#4f7d1f', lit: '#d9f29a', deep: '#22380e' },
];
export const paint = (g: Ctx, list: [string, number, number, number, number][]) => { for (const [c, x, y, w, h] of list) { g.fillStyle = c; g.fillRect(x, y, w, h); } };

// ---- the floor --------------------------------------------------------------------------------
/** From one's own evening to the other's: the floor by how far along the diagonal it is. */
const FLOORS = [
  { ground: '#4c4a7c', mark: '#5b5a90', edge: '#383765' },
  { ground: '#5c4877', mark: '#6b5688', edge: '#46355f' },
  { ground: '#6b4668', mark: '#7d5579', edge: '#55344f' },
  { ground: '#7d4a5c', mark: '#905a6c', edge: '#653746' },
  { ground: '#8d504c', mark: '#a2625b', edge: '#713b39' },
];
const PATHS = ['#7c84b8', '#8a7dac', '#a2809a', '#b28686', '#bd8a74'];
const floorAt = (x: number, y: number) => Math.max(0, Math.min(4, Math.floor(((x / W + 1 - y / H) / 2) * 5 + (chance((x / 40) | 0, (y / 40) | 0, 9) - 0.5) * 0.22)));
export const TILE = 480;
const around = (x: number, y: number, X: number, Y: number, more: number) => x > X - more && x < X + TILE + more && y > Y - more && y < Y + TILE + more;

function trace(g: Ctx, lane: number, dx = 0, dy = 0): void { g.beginPath(); LANES[lane].forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy))); }

/** One square of the floor. Whatever stands is not on it. */
export function floorArt(cx: number, cy: number, res: number, texts: string[], us = 0): HTMLCanvasElement {
  const [c, g] = canvas(TILE * res, TILE * res), X = cx * TILE, Y = cy * TILE;
  g.scale(res, res); g.translate(-X, -Y);
  for (let y = Y; y < Y + TILE; y += CELL) for (let x = X; x < X + TILE; x += CELL) {
    const k = FLOORS[floorAt(x, y)], a = x / CELL, b = y / CELL;
    g.fillStyle = k.ground; g.fillRect(x, y, CELL + 0.5, CELL + 0.5);
    if (chance(a, b) > 0.3) continue;
    // The page's own small print, worn into the floor.
    const q = y + 6 + Math.floor(chance(a, b, 2) * 3) * 9;
    g.fillStyle = k.mark; g.fillRect(x + 2, q, 12 + chance(a, b, 1) * 26, 4);
    if (chance(a, b, 3) > 0.5) g.fillRect(x + 2, q + 9, 8 + chance(a, b, 4) * 18, 4);
  }
  // Big words in the open.
  g.textAlign = 'center'; g.textBaseline = 'middle';
  ([[0, 860, 560, 84], [1, W - 860, H - 560, 84], [2, 760, 2330, 64], [3, W - 760, 230, 64]] as const).forEach(([i, x, y, z]) => {
    if (!around(x, y, X, Y, 500)) return;
    g.font = `900 ${z}px ${FONT}`; g.fillStyle = FLOORS[floorAt(x, y)].mark; g.fillText(texts[i], x, y);
  });
  // Home: a tab of one's own.
  SPAWNS.forEach(([x, y], t) => {
    if (!around(x, y, X, Y, HOME + 20)) return;
    g.fillStyle = SIDE[t ^ us].dark; g.globalAlpha = 0.5; g.beginPath(); g.arc(x, y, HOME, 0, 7); g.fill();
    g.globalAlpha = 1; g.strokeStyle = SIDE[t ^ us].main; g.lineWidth = 7; g.setLineDash([26, 16]); g.stroke(); g.setLineDash([]);
  });
  // The three lanes, a lit strip with a rim.
  g.lineJoin = g.lineCap = 'round';
  for (const [wide, look] of [[164, 0], [150, 1]] as const) for (let l = 0; l < 3; l++) {
    const s = g.createLinearGradient(0, H, W, 0);
    (look ? PATHS : FLOORS.map((f) => f.edge)).forEach((v, i) => s.addColorStop(i / 4, v));
    g.strokeStyle = s; g.lineWidth = wide; trace(g, l); g.stroke();
  }
  // Small marks on them, going across.
  for (let l = 0; l < 3; l++) LANES[l].forEach(([x, y], i) => {
    if (!around(x, y, X, Y, 120)) return;
    for (let k = 0; k < 4; k++) { const a = chance(l * 40 + i, k) * 6.3, d = 20 + chance(l * 40 + i, k, 1) * 44; g.fillStyle = k % 2 ? '#ffffff22' : '#1a0b2418'; g.fillRect(Math.round((x + Math.cos(a) * d) / 4) * 4, Math.round((y + Math.sin(a) * d) / 4) * 4, 10 + chance(i, k, 5) * 20, 4); }
  });
  // The scrollbar.
  if (X + TILE > BELT.x - BELT.half - 12 && X < BELT.x + BELT.half + 12) {
    const [x, w] = [BELT.x - BELT.half, BELT.half * 2];
    g.fillStyle = '#35203a'; g.beginPath(); g.roundRect(x - 8, BELT.top - 8, w + 16, BELT.end - BELT.top + 16, 26); g.fill();
    g.fillStyle = '#58405e'; g.beginPath(); g.roundRect(x, BELT.top, w, BELT.end - BELT.top, 20); g.fill();
    g.fillStyle = '#66496b'; g.fillRect(x + 12, BELT.top + 20, w - 24, BELT.end - BELT.top - 40);
  }
  // Folded text.
  FOLDS.forEach(([x, y]) => {
    if (!around(x, y, X, Y, 90)) return;
    g.fillStyle = '#2b1a3088'; g.beginPath(); g.roundRect(x - FOLD.w - 6, y - FOLD.h - 6, FOLD.w * 2 + 12, FOLD.h * 2 + 12, 12); g.fill();
  });
  // Blocks and computers throw a shade.
  g.fillStyle = '#1a0b2455';
  for (const [x, y, w, d] of WALLS) g.fillRect(x * CELL + 6, y * CELL + 6, w * CELL + 8, d * CELL + 6);
  for (const [x, y] of CORES) { g.beginPath(); g.ellipse(x, y + 74, 104, 34, 0, 0, 7); g.fill(); }
  return c;
}

// ---- blocks of the page -------------------------------------------------------------------------
export const BLOCK_H = 38;
/** One of the blocks of WALLS, with its front. */
export function blockArt(n: number, res: number, labels: string[]): HTMLCanvasElement {
  const [, , cw, cd, kind] = WALLS[n], w = cw * CELL, d = cd * CELL, h = BLOCK_H, [img, g] = canvas(w * res, (d + h) * res);
  g.scale(res, res);
  const face = (top: string, side: string, r = 6) => {
    g.fillStyle = side; g.beginPath(); g.roundRect(1, 6, w - 2, d + h - 7, r); g.fill();
    g.fillStyle = '#0003'; g.fillRect(1, d + h - 7, w - 2, 5);
    g.fillStyle = top; g.beginPath(); g.roundRect(1, 1, w - 2, d - 1, r); g.fill();
    // Little windows in the front, some of them lit.
    for (let x = 14; x < w - 20; x += 22) if (chance(n, x) < 0.5) { g.fillStyle = '#ffd98a'; g.globalAlpha = 0.25 + 0.6 * chance(n, x, 1); g.fillRect(x, d + 12, 9, 12); g.globalAlpha = 1; }
  };
  const text = (s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center') => { g.font = `900 ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, w - 20); };
  const bar = (x: number, y: number, bw: number, color: string, bh = 6) => { g.fillStyle = color; g.fillRect(x, y, bw, bh); };
  const label = labels[n % labels.length];
  if (kind === 0) {
    // A picture.
    face('#fffdf5', '#a8957c');
    const hues = [['#8fd0d8', '#f7f0c8', '#3c8f7c', '#2b6d66'], ['#ffc3a0', '#fff0c0', '#d0566a', '#8f3a5c'], ['#b9c7f2', '#ffffff', '#6a74c9', '#474e97'], ['#f2b6cf', '#fff3c4', '#a457a0', '#653b7c']][n % 4];
    g.save(); g.beginPath(); g.rect(8, 8, w - 16, d - 16); g.clip();
    g.fillStyle = hues[0]; g.fillRect(0, 0, w, d);
    g.fillStyle = hues[1]; g.beginPath(); g.arc(w * 0.74, d * 0.32, d * 0.14, 0, 7); g.fill();
    g.fillStyle = hues[2]; g.beginPath(); g.moveTo(-10, d); g.lineTo(w * 0.32, d * 0.3); g.lineTo(w * 0.68, d); g.fill();
    g.fillStyle = hues[3]; g.beginPath(); g.moveTo(w * 0.34, d); g.lineTo(w * 0.68, d * 0.5); g.lineTo(w * 1.05, d); g.fill();
    g.restore();
  } else if (kind === 1) {
    // A video.
    face('#1d1722', '#0d0a10');
    g.fillStyle = '#3a2d42'; g.fillRect(8, 8, w - 16, d - 30);
    for (let i = 0; i < 5; i++) bar(8, 8 + i * ((d - 30) / 5), w - 16, i % 2 ? '#40324a' : '#352940', (d - 30) / 5);
    g.fillStyle = '#ff3d4d'; g.beginPath(); g.roundRect(w / 2 - 28, d / 2 - 26, 56, 38, 10); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2 - 8, d / 2 - 17); g.lineTo(w / 2 + 12, d / 2 - 7); g.lineTo(w / 2 - 8, d / 2 + 3); g.fill();
    bar(10, d - 14, w - 20, '#5a4d62'); bar(10, d - 14, w * (0.2 + chance(n, 3) * 0.5), '#ff3d4d');
  } else if (kind === 2) {
    // An advertisement.
    face('#ffcf33', '#a5371f');
    g.save(); g.beginPath(); g.rect(3, 3, w - 6, d - 6); g.clip(); g.fillStyle = '#ffb21f';
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; g.beginPath(); g.moveTo(w / 2, d / 2); g.lineTo(w / 2 + Math.cos(a) * w, d / 2 + Math.sin(a) * w); g.lineTo(w / 2 + Math.cos(a + 0.35) * w, d / 2 + Math.sin(a + 0.35) * w); g.fill(); }
    g.restore();
    text(label, w / 2, d / 2 + 1, Math.min(44, d * 0.42), '#c4212f');
    g.fillStyle = '#fff'; g.fillRect(w - 24, 7, 16, 16); g.strokeStyle = '#777'; g.lineWidth = 2; g.beginPath(); g.moveTo(w - 20, 11); g.lineTo(w - 12, 19); g.moveTo(w - 12, 11); g.lineTo(w - 20, 19); g.stroke();
  } else {
    // A comment.
    face('#fff6e2', '#a98a66');
    g.fillStyle = ['#2f7de1', '#e8483f', '#8a5bd0', '#2f9e77'][n % 4]; g.beginPath(); g.arc(30, 32, 17, 0, 7); g.fill();
    g.fillStyle = '#fff6e2'; g.beginPath(); g.arc(30, 28, 6, 0, 7); g.fill(); g.beginPath(); g.arc(30, 45, 11, Math.PI, 0); g.fill();
    bar(58, 18, w * 0.3, '#d9bd98', 7); text(label, 58, 50, 26, '#43292c', 'left');
    bar(18, d - 24, w * 0.6, '#ead3b0'); bar(18, d - 38, w * 0.8, '#ead3b0');
  }
  return img;
}

// ---- popups that walk -----------------------------------------------------------------------------
/** Frames: step, step, claws up. They look to the right. `far` is the one that shoots. */
export function mobArt(team: number, far: boolean, strong: boolean): HTMLCanvasElement[] {
  const k = SIDE[team];
  return [0, 1, 2].map((f) => {
    const [c, g] = canvas(42, 42);
    paint(g, [[INK, 13, 33, 4, f ? 4 : 6], [INK, 22, 33, 4, f ? 6 : 4], [INK, 13, f ? 36 : 38, 6, 2], [INK, 22, f ? 38 : 36, 6, 2]]);
    if (far) paint(g, [
      // A notification with something to throw.
      [INK, 11, 17, 19, 16], [INK, 10, 19, 21, 12], [k.lit, 12, 18, 17, 13], [k.main, 12, 27, 17, 4], [INK, 16, 21, 3, 4], [INK, 24, 21, 3, 4], [INK, 19, 27, 7, 2],
      [INK, 23, 9, 12, 11], ['#ff3d4d', 24, 10, 10, 9], ['#fff', 28, 11, 2, 4], ['#fff', 28, 16, 2, 2],
    ]); else paint(g, [
      [INK, 6, 11, 27, 23], [k.lit, 7, 12, 25, 21], [k.dark, 7, 12, 25, 6], ['#ff5a5f', 27, 13, 4, 4], ['#fff', 9, 14, 7, 2],
      [INK, 13, 21, 3, 4], [INK, 23, 21, 3, 4], ['#fff', 13, 21, 1, 1], ['#fff', 23, 21, 1, 1], [INK, 14, 28, 12, 3], ['#fff', 16, 28, 2, 1], ['#fff', 21, 28, 2, 1], [k.main, 7, 31, 25, 2],
    ]);
    const x = far ? 27 : 30;
    if (f === 2) paint(g, [[INK, x, 16, 5, 10], [k.main, x + 1, 17, 3, 8], [INK, x + 2, 12, 8, 5], ['#fff', x + 5, 13, 2, 3]]);
    else paint(g, [[INK, x, 24, 8, 5], [k.main, x, 25, 7, 3]]);
    if (strong) paint(g, [[INK, 11, 5, 18, 7], ['#ffd447', 12, 8, 16, 3], ['#ffd447', 12, 5, 3, 4], ['#ffd447', 19, 4, 3, 5], ['#ffd447', 25, 5, 3, 4]]);
    return c;
  });
}
/** Those in the background: a cookie, a check of who is human, a video that plays by itself. */
export function wildArt(kind: 'cookie' | 'captcha' | 'video'): HTMLCanvasElement[] {
  return [0, 1, 2].map((f) => {
    const [c, g] = canvas(48, 48);
    paint(g, [[INK, 14, 38, 5, f ? 5 : 8], [INK, 28, 38, 5, f ? 8 : 5], [INK, 14, f ? 42 : 44, 8, 2], [INK, 28, f ? 44 : 42, 8, 2]]);
    if (kind === 'cookie') {
      g.fillStyle = INK; g.beginPath(); g.arc(24, 23, 18, 0, 7); g.fill();
      g.fillStyle = '#d6954f'; g.beginPath(); g.arc(24, 23, 16, 0, 7); g.fill();
      g.fillStyle = '#eab36e'; g.beginPath(); g.arc(22, 20, 12, 0, 7); g.fill();
      paint(g, [['#5a3018', 14, 12, 5, 4], ['#5a3018', 28, 10, 5, 5], ['#5a3018', 35, 24, 4, 4], ['#5a3018', 12, 30, 4, 4], ['#5a3018', 24, 34, 5, 3], [INK, 18, 20, 4, 5], [INK, 30, 20, 4, 5], ['#fff', 18, 20, 2, 2], ['#fff', 30, 20, 2, 2], [INK, 20, 28, 13, f === 2 ? 5 : 3], ['#fff', 22, 28, 2, 2], ['#fff', 28, 28, 2, 2]]);
    } else if (kind === 'captcha') paint(g, [[INK, 3, 9, 42, 30], ['#fffdf5', 5, 11, 38, 26], ['#c9b89a', 5, 34, 38, 3], [INK, 8, 16, 14, 14], ['#fff', 10, 18, 10, 10], ['#2f9e77', 12, 22, 3, 4], ['#2f9e77', 15, 23, 3, 3], ['#2f9e77', 17, 19, 3, 4], [INK, 27, 17, 3, 5], [INK, 36, 17, 3, 5], [INK, 27, 26, 12, f === 2 ? 6 : 3], ['#ff5a5f', 29, 27, 8, f === 2 ? 3 : 1]]);
    else paint(g, [[INK, 3, 8, 42, 32], ['#33283c', 5, 10, 38, 24], ['#ff3d4d', 16, 14, 16, 12], ['#fff', 21, 16, 3, 8], ['#fff', 24, 18, 3, 4], ['#e9eef7', 8, 13, 4, 4], ['#e9eef7', 36, 13, 4, 4], [INK, 9, 14, 2, 3], [INK, 37, 14, 2, 3], ['#8d7a96', 6, 36, 36, 2], ['#ff3d4d', 6, 36, 14, 2], [INK, 18, 28, 12, f === 2 ? 5 : 3], ['#fff', 20, 28, 2, 2], ['#fff', 26, 28, 2, 2]]);
    return c;
  });
}

// ---- buildings ------------------------------------------------------------------------------------
/** A firewall: a thick window of bricks, with its feet at the bottom of the picture. */
export function towerArt(team: Team, res: number): HTMLCanvasElement {
  const k = SIDE[team], [c, g] = canvas(104 * res, 150 * res);
  g.scale(res, res);
  g.fillStyle = '#1a0b2466'; g.beginPath(); g.ellipse(52, 134, 50, 15, 0, 0, 7); g.fill();
  paint(g, [[k.deep, 4, 112, 96, 24], [k.dark, 4, 106, 96, 20], [k.main, 4, 104, 96, 8]]);
  // The front, brick by brick.
  g.fillStyle = k.deep; g.fillRect(12, 32, 80, 78);
  for (let r = 0; r < 6; r++) for (let q = -1; q < 4; q++) {
    const x = Math.max(14, 14 + q * 26 + (r % 2) * 13), e = Math.min(90, 14 + q * 26 + (r % 2) * 13 + 24);
    if (e - x < 4) continue;
    g.fillStyle = chance(r, q, team) < 0.3 ? k.main : k.dark; g.fillRect(x, 34 + r * 12.5, e - x, 10.5); g.fillStyle = '#fff3'; g.fillRect(x, 34 + r * 12.5, e - x, 2);
  }
  // The top of it, a title bar.
  paint(g, [[INK, 6, 12, 92, 24], ['#e9eef7', 8, 14, 88, 18], [k.main, 8, 14, 88, 11], ['#ff5a5f', 84, 16, 7, 7], ['#fff', 14, 18, 30, 3]]);
  // A shield.
  g.fillStyle = PAPER; g.beginPath(); g.moveTo(52, 46); g.lineTo(72, 53); g.quadraticCurveTo(72, 84, 52, 96); g.quadraticCurveTo(32, 84, 32, 53); g.fill();
  g.fillStyle = k.main; g.beginPath(); g.moveTo(52, 52); g.lineTo(67, 57); g.quadraticCurveTo(66, 80, 52, 89); g.quadraticCurveTo(38, 80, 37, 57); g.fill();
  g.fillStyle = PAPER; g.fillRect(48, 61, 8, 13); g.fillRect(48, 77, 8, 5);
  return c;
}
export function ruinArt(team: Team): HTMLCanvasElement {
  const k = SIDE[team], [c, g] = canvas(104, 60);
  g.fillStyle = '#1a0b2455'; g.beginPath(); g.ellipse(52, 44, 50, 14, 0, 0, 7); g.fill();
  for (let i = 0; i < 13; i++) { const x = 8 + chance(i, team) * 74, y = 14 + chance(i, team, 1) * 26; paint(g, [[k.deep, x, y + 6, 18, 6], [i % 3 ? k.dark : k.main, x, y, 18, 8], ['#fff3', x, y, 18, 2]]); }
  return c;
}
/** The main computer: an old big box with a screen. The screen stays free for what it shows. */
export const SCREEN = { x: 42, y: 44, w: 116, h: 78 } as const;
export function coreArt(team: Team, res: number): HTMLCanvasElement {
  const k = SIDE[team], [c, g] = canvas(200 * res, 230 * res);
  g.scale(res, res);
  paint(g, [[INK, 14, 154, 172, 60], ['#b9a88c', 18, 156, 164, 54], ['#e6d8bd', 18, 156, 164, 22], ['#8b7a62', 18, 200, 164, 10], [k.main, 28, 184, 60, 8], [INK, 128, 182, 42, 5], [INK, 128, 191, 42, 5], ['#7dff9a', 100, 184, 8, 8]]);
  paint(g, [[INK, 70, 138, 60, 20], ['#a8957c', 74, 138, 52, 18]]);
  g.fillStyle = INK; g.beginPath(); g.roundRect(18, 18, 164, 126, 14); g.fill();
  g.fillStyle = '#b9a88c'; g.beginPath(); g.roundRect(22, 26, 156, 114, 11); g.fill();
  g.fillStyle = '#efe3cb'; g.beginPath(); g.roundRect(22, 22, 156, 110, 11); g.fill();
  g.fillStyle = INK; g.beginPath(); g.roundRect(34, 36, 132, 92, 9); g.fill();
  paint(g, [[k.main, 22, 22, 156, 7]]);
  return c;
}
/** The update that comes by itself, as large as it is. */
export function bossArt(): HTMLCanvasElement[] {
  return [0, 1, 2].map((f) => {
    const [c, g] = canvas(84, 80);
    paint(g, [[INK, 20, 64, 9, f ? 9 : 13], [INK, 52, 64, 9, f ? 13 : 9], [INK, 18, f ? 71 : 75, 15, 4], [INK, 50, f ? 75 : 71, 15, 4]]);
    paint(g, [[INK, 6, 10, 70, 56], ['#0f6e8a', 8, 12, 66, 52], ['#169cbd', 8, 12, 66, 44], ['#e9eef7', 8, 12, 66, 9], ['#ff5a5f', 65, 13, 7, 7], ['#7a8aa8', 11, 15, 26, 3]]);
    paint(g, [[INK, 20, 27, 12, 10], ['#fff', 22, 29, 8, 7], [INK, 26, 31, 4, 5], [INK, 50, 27, 12, 10], ['#fff', 52, 29, 8, 7], [INK, 56, 31, 4, 5], [INK, 18, 24, 14, 3], [INK, 50, 24, 14, 3]]);
    paint(g, [[INK, 20, 43, 42, f === 2 ? 15 : 9], ['#fff', 23, 43, 5, 4], ['#fff', 32, 43, 5, 4], ['#fff', 45, 43, 5, 4], ['#fff', 54, 43, 5, 4]]);
    if (f === 2) paint(g, [[INK, 0, 22, 9, 22], ['#169cbd', 2, 24, 5, 18], [INK, 74, 22, 9, 22], ['#169cbd', 76, 24, 5, 18]]);
    else paint(g, [[INK, 0, 36, 9, 18], ['#169cbd', 2, 38, 5, 14], [INK, 74, 36, 9, 18], ['#169cbd', 76, 38, 5, 14]]);
    return c;
  });
}

// ---- signs ---------------------------------------------------------------------------------------
/** What a skill or a plug-in looks like on its button: strokes and shapes in a field of 24 by 24. */
type Part = [d: string, fill: string] | [d: string, stroke: string, width: number];
const C = { p: PAPER, y: '#ffd447', r: '#ff5a5f', b: '#7cc4ff', g: '#a8e05a', v: '#c8a2ff', o: '#ff9d4a', t: '#5fe0d0', d: '#3a2a44' };
const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
const SIGNS: Record<string, Part[]> = {
  elephant0: [['M4 5c9-2 14 3 12 9-1 4-6 5-7 2-1-2 1-4 3-3', C.b, 3], ['M2 20l5-5M8 21l4-4', C.p, 2]],
  elephant1: [['M3 6h5v12H3zM9.500 4h5v14h-5zM16 6h5v12h-5z', C.o], ['M2 20h20', C.p, 2]],
  elephant2: [['M8 3h8v9l2 3H6l2-3z', C.b], ['M3 18l3 3M21 18l-3 3M12 18v4', C.y, 2.500]],
  turtle0: [['M9 17a7 7 0 0 1 13 0z', C.g], ['M2 9h8M1 13h6M2 17h5', C.p, 2]],
  turtle1: [['M12 2l9 3c0 9-3 14-9 17C6 19 3 14 3 5z', C.g], ['M12 6v12M7 11h10', C.d, 2]],
  turtle2: [['M3 20a9 9 0 0 1 18 0z', C.g], [ring(12, 14, 9.500), C.y, 2]],
  badger0: [['M4 4h9v7H4z', C.r], ['M12 10l8 9', C.p, 3], ['M3 16l3-1M5 20l3-2', C.y, 2]],
  badger1: [['M2 20c3-8 6-8 10-8s7 0 10 8z', '#b87a4a'], ['M12 11V3M8 7l4-4 4 4', C.p, 2.500]],
  badger2: [['M2 3h6v5H2zM9 3h6v5H9zM16 3h6v5h-6z', C.r], ['M5 8v6M12 8v6M19 8v6', C.p, 2.500], ['M3 19h18', C.y, 3]],
  croc0: [['M2 6h20l-3 5-3-3-3 3-3-3-3 3-3-3zM2 19h20l-3-5-3 3-3-3-3 3-3-3-3 3z', C.g]],
  croc1: [['M4 19c0-10 8-15 17-13-7 1-11 6-11 13z', C.g], ['M14 20c4-1 6-3 7-6', C.p, 2]],
  croc2: [['M2 4h20v7l-3-3-3 4-4-4-4 4-3-4-3 3zM2 21h20v-6l-3 3-3-3-4 3-4-3-3 3-3-3z', C.r]],
  penguin0: [['M3 3h18v18H3z', C.r], ['M8 8l8 8M16 8l-8 8', C.p, 3]],
  penguin1: [['M3 8h8M2 12h7M3 16h6', C.p, 2], ['M12 5l9 7-9 7z', C.b]],
  penguin2: [['M12 2v20M3 7l18 10M21 7L3 17', C.b, 2.500], [ring(12, 12, 3), C.p, 2]],
  flamingo0: [['M12 21v-7M9 21h6', C.p, 2], ['M12 13C4 9 5 3 9 3c2 0 3 2 3 3 0-1 1-3 3-3 4 0 5 6-3 10z', '#ff8fb8']],
  flamingo1: [['M3 19c3-14 13-14 16-3', C.p, 2.500], ['M15 15l4 2 2-5', C.p, 2.500], ['M4 21h7', '#ff8fb8', 3]],
  flamingo2: [['M2 9h20v6H2z', '#ff8fb8'], ['M2 11h20v2H2z', C.p], ['M7 4v3M7 17v3M15 4v3M15 17v3', '#ff8fb8', 2]],
  octopus0: [['M12 3c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12z', C.v], ['M9 15a3 3 0 0 0 3 3', C.p, 2]],
  octopus1: [['M12 12L4 4M12 12l8-8M12 12L3 14M12 12l9 2M12 12l-5 9M12 12l5 9', C.v, 2.500], [ring(12, 12, 2.500), C.p, 3]],
  octopus2: [['M20 8C17 3 8 3 5 9s2 12 8 11 7-8 2-10-7 3-4 5', C.v, 3]],
  fox0: [['M2 6h20v13H2z', C.p], ['M2 6l10 8 10-8', C.r, 2.500]],
  fox1: [['M3 20V9l4 3h3l4-3v11z', C.o], ['M13 20V9l3 3h2l4-3v11z', '#ff9d4a88']],
  fox2: [['M2 3h9v6H2zM13 5h9v6h-9zM4 13h9v6H4z', C.p], ['M2 3l4.500 4L11 3M13 5l4.500 4L22 5M4 13l4.500 4 4.500-4', C.r, 1.500]],
  squirrel0: [['M12 21C3 15 3 8 7 7c3 0 5 2 5 4 0-2 2-4 5-4 4 1 4 8-5 14z', C.o], ['M4 4l3 1M20 4l-3 1M12 2v3', C.p, 2]],
  squirrel1: [['M12 2c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', C.o], ['M9 13a3 3 0 0 0 3 3', C.p, 2], ['M3 21h18', C.o, 3]],
  squirrel2: [['M6 9c0 5 2 7 6 10 4-3 6-5 6-10z', '#e0a04a'], ['M4 9c0-4 3-6 8-6s8 2 8 6z', '#a8602f'], ['M12 3V1', C.p, 2], ['M9 13l2 3', C.p, 2]],
  capybara0: [['M12 3a9 9 0 1 1-8 5', C.g, 3], ['M12 8v8M8 12h8', C.p, 2.500]],
  capybara1: [[ring(12, 12, 3), C.p, 3], ['M12 6V1M12 18v5M6 12H1M18 12h5M8 8L4 4M16 16l4 4M16 8l4-4M8 16l-4 4', C.o, 2]],
  capybara2: [['M3 15h18a9 7 0 0 1-18 0z', C.b], ['M8 11c-2-3 2-4 0-8M12 11c-2-3 2-4 0-8M16 11c-2-3 2-4 0-8', C.p, 2]],
  double: [['M7 2h10v5H7zM7 9h10v13H7z', C.r], ['M12 2v8', C.p, 2]],
  boost: [['M14 2L4 13h6l-2 9 11-13h-6z', C.y]],
  cache: [['M3 4h18v5H3zM3 11h18v4H3zM3 17h18v4H3z', C.g], ['M6 6.500h2M6 13h2M6 19h2', C.d, 2]],
  virus: [['M12 2l9 3c0 9-3 14-9 17C6 19 3 14 3 5z', C.b], ['M8 12l3 3 5-6', C.p, 2.500]],
  compute: [['M5 5h14v14H5z', C.v], ['M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4', C.p, 2], ['M9 9h6v6H9z', C.d]],
  saver: [['M2 7h18v10H2z', C.p], ['M20 10h2v4h-2z', C.p], ['M4 9h8v6H4z', C.g]],
  shortcut: [['M4 20C4 11 9 8 15 8', C.b, 3], ['M13 2l8 6-8 6z', C.b]],
  autosave: [['M3 3h15l3 3v15H3z', C.b], ['M7 3h9v6H7zM6 13h12v8H6z', C.p]],
  download: [['M12 2v12M6 9l6 6 6-6', C.g, 3], ['M3 20h18', C.p, 3]],
  backup: [['M7 19a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8z', C.b], ['M12 17v-6M9 13l3-3 3 3', C.p, 2.500]],
  adblock: [[ring(12, 12, 9), C.r, 3], ['M6 6l12 12', C.r, 3]],
  cleaner: [['M13 2l3 1-4 10-3-1z', C.o], ['M5 13l9 3-2 6H3z', C.y]],
  crack: [['M3 3h18v18H3z', C.o], ['M13 3l-4 7 5 3-4 8', C.d, 2.500]],
  lag: [[ring(12, 12, 9), C.t, 3], ['M12 6v6l4 3', C.p, 2.500]],
  echo: [['M20 18c1-8-5-10-13-9', C.v, 3], ['M10 3L3 9l7 6z', C.v]],
  pierce: [['M2 22L15 9', C.p, 3], ['M11 4l10-1-1 10z', C.r]],
  hit: [['M4 20l9-9', C.p, 3.500], ['M12 4l8 8 2-10z', C.r], ['M3 14l7 7', C.y, 2.500]],
  shop: [['M4 8h16l-1 13H5z', C.y], ['M8 10V7a4 4 0 0 1 8 0v3', C.p, 2]],
  home: [['M2 12L12 3l10 9-2 2-8-7-8 7z', C.b], ['M5 14l7-6 7 6v7H5z', C.p]],
  call: [['M3 9h5l9-6v18l-9-6H3z', C.y], ['M20 8c2 2 2 6 0 8', C.p, 2]],
  come: [['M12 21v-8M12 13L5 6M12 13l7-7', C.g, 3], ['M12 2v5', C.g, 3]],
  back: [['M20 12H6M12 5l-7 7 7 7', C.r, 3.500]],
  boss: [['M3 4h18v14H3z', C.t], ['M7 8l3 2M17 8l-3 2', C.d, 2.500], ['M7 14h10', C.d, 2.500], ['M7 18v4M17 18v4', C.t, 3]],
};
const paths = new Map<string, Path2D>();
export function sign(g: Ctx, id: string, x: number, y: number, size: number): void {
  g.save(); g.translate(x - size / 2, y - size / 2); g.scale(size / 24, size / 24); g.lineCap = g.lineJoin = 'round';
  for (const [d, color, wide] of SIGNS[id] ?? SIGNS.hit) {
    let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d)));
    if (wide) { g.strokeStyle = color; g.lineWidth = wide; g.stroke(p); } else { g.fillStyle = color; g.fill(p); }
  }
  g.restore();
}
export const signOf = (id: PluginId | string, px: number): HTMLCanvasElement => { const [c, g] = canvas(px * 2, px * 2); sign(g, id, px, px, px * 2 - 4); c.setAttribute('aria-hidden', 'true'); return c; };
/** A byte, the money of our games. */
export function byteIcon(g: Ctx, x: number, y: number, z: number, one: boolean): void {
  const q = z / 8;
  g.fillStyle = '#5b3a00'; g.fillRect(x - 4 * q, y - 4 * q, 8 * q, 8 * q);
  g.fillStyle = '#ffd447'; g.fillRect(x - 3 * q, y - 3 * q, 6 * q, 6 * q);
  g.fillStyle = '#7a4d00';
  if (one) g.fillRect(x - 0.6 * q, y - 1.6 * q, 1.3 * q, 4 * q); else { g.fillRect(x - 1.5 * q, y - 1.6 * q, 3 * q, 4 * q); g.fillStyle = '#ffd447'; g.fillRect(x - 0.5 * q, y - 0.6 * q, q, 2 * q); }
}
