// Pictures of the escape, drawn once into canvases: the team, the popups, the blocks of the page
// and its ground. Sizes are in map pixels; `res` is how many canvas pixels go to one of them.
import { CELL, COLS, OPEN, STEP, TRAM, VOID, type GameMap, type Prop, type Rect } from './map';
import { armPic } from '../../../shared/content/arms';
import { FONT } from '../../../shared/engine';
import { fromShooter, shooterPic } from '../../../shared/content/shooter-arms';
import type { GunKind } from './guns';
import { T } from './words';

export const SHEET = { w: 58, h: 68, ax: 28, ay: 64 };

type Ctx = CanvasRenderingContext2D;
export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d')!];
}
/** A number from 0 to 1 that is always the same for the same place. */
export const chance = (a: number, b: number, c = 0) => {
  let h = Math.imul(a + 17, 374761393) ^ Math.imul(b + 31, 668265263) ^ Math.imul(c + 7, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** The way up leads out of the dark: from a plum footer to a page top in morning light. */
export interface Look { ground: string; mark: string; edge: string; top: string; rim: string; face: string; lit: string }
export const LOOKS: Look[] = [
  { ground: '#6b4668', mark: '#7d5579', edge: '#55344f', top: '#35203a', rim: '#5b3b60', face: '#241529', lit: '#f2a65a' },
  { ground: '#c9704a', mark: '#d8845c', edge: '#a95636', top: '#6d2c33', rim: '#93424a', face: '#4b1c26', lit: '#ffc46b' },
  { ground: '#e0a458', mark: '#ebb875', edge: '#c1853d', top: '#8a4b34', rim: '#b06a4a', face: '#623023', lit: '#ffe09a' },
  { ground: '#f6dca6', mark: '#e9c684', edge: '#dcb877', top: '#c4744c', rim: '#de9468', face: '#984f33', lit: '#fff3cf' },
];
export const WALL_H = 44;

// ---- people ---------------------------------------------------------------------
/** The heroes a while after the bite. Some of them are green to begin with, so what tells the
 * sick from the sound is a glowing rim, and colours gone murky. */
export function sicken(img: HTMLImageElement): HTMLCanvasElement {
  const [c, g] = canvas(img.width, img.height);
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  const { w, h } = SHEET;
  const rim: number[] = [];
  for (let i = 0; i < p.length; i += 4) {
    const n = i / 4;
    const x = n % c.width;
    const y = (n / c.width) | 0;
    if (!p[i + 3]) {
      // Only next to the figure in the same field of the sheet.
      if ((x % w && p[i - 1]) || (x % w < w - 1 && p[i + 7]) || (y % h && p[i - c.width * 4 + 3]) || (y % h < h - 1 && p[i + c.width * 4 + 3])) rim.push(i);
      continue;
    }
    const v = p[i] * 0.3 + p[i + 1] * 0.55 + p[i + 2] * 0.15;
    if (v < 45) continue;
    p[i] = (p[i] * 0.3 + v * 0.42) | 0;
    p[i + 1] = Math.min(255, p[i + 1] * 0.3 + v * 0.68 + 12) | 0;
    p[i + 2] = (p[i + 2] * 0.3 + v * 0.22) | 0;
  }
  for (const i of rim) { p[i] = 200; p[i + 1] = 255; p[i + 2] = 74; p[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  return c;
}
/** The part of a row's first picture that is not empty: x, y, width, height. */
export function outline(img: HTMLImageElement, row: number): [number, number, number, number] {
  const [c, g] = canvas(SHEET.w, SHEET.h);
  g.drawImage(img, 0, -row * SHEET.h);
  const p = g.getImageData(0, 0, c.width, c.height).data;
  let [x0, y0, x1, y1] = [c.width, c.height, 0, 0];
  for (let i = 3; i < p.length; i += 4) if (p[i]) {
    const n = (i - 3) / 4;
    const x = n % c.width;
    const y = (n / c.width) | 0;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
  }
  return [x0, row * SHEET.h + y0, x1 - x0, y1 - y0];
}

const paint = (g: Ctx, list: [string, number, number, number, number][]) => {
  for (const [c, x, y, w, h] of list) { g.fillStyle = c; g.fillRect(x, y, w, h); }
};
const INK = '#16210f';

/** Popups gone bad. Frames: step, step, claws up. They look to the right. */
export function popupArt(kind: number): HTMLCanvasElement[] {
  return [0, 1, 2].map((f) => {
    const [c, g] = canvas(40, 40);
    const legs = (x1: number, x2: number, y: number) => paint(g, [[INK, x1, y, 4, f === 0 ? 6 : 4], [INK, x2, y, 4, f === 0 ? 4 : 6], [INK, x1, y + (f === 0 ? 5 : 3), 6, 2], [INK, x2, y + (f === 0 ? 3 : 5), 6, 2]]);
    const arm = (x: number, y: number) => (f === 2
      ? paint(g, [[INK, x, y - 9, 4, 10], ['#8fc93a', x + 1, y - 8, 2, 8], [INK, x + 2, y - 12, 7, 4], ['#fff', x + 4, y - 11, 1, 2], ['#fff', x + 6, y - 11, 1, 2]])
      : paint(g, [[INK, x, y, 9, 4], ['#8fc93a', x, y + 1, 8, 2], [INK, x + 8, y - 1 + f, 3, 5]]));
    if (kind === 1) {
      // A notification that will not go away.
      legs(14, 21, 32);
      arm(24, 25);
      paint(g, [[INK, 11, 18, 18, 14], [INK, 10, 20, 20, 10], ['#d4f57a', 12, 19, 16, 12], ['#a8dc3f', 12, 27, 16, 4], [INK, 16, 22, 3, 3], [INK, 23, 22, 3, 3], [INK, 18, 27, 8, 2], ['#fff', 20, 27, 1, 1], ['#fff', 23, 27, 1, 1], [INK, 24, 12, 10, 9], ['#ff3d4d', 25, 13, 8, 7], ['#fff', 28, 14, 2, 3], ['#fff', 28, 18, 2, 1]]);
    } else if (kind === 2) {
      // A full banner ad.
      legs(9, 25, 34);
      paint(g, [[INK, 2, 8, 34, 27], ['#7fb832', 3, 9, 32, 25], ['#4f7d1f', 3, 9, 32, 5], ['#ff3d4d', 30, 10, 4, 3], ['#ffd447', 6, 16, 26, 15], ['#e08a1e', 6, 28, 26, 3], [INK, 11, 18, 5, 5], [INK, 23, 18, 5, 5], ['#fff', 13, 19, 1, 1], ['#fff', 25, 19, 1, 1], [INK, 11, 25, 17, 4], ['#fff', 13, 25, 2, 2], ['#fff', 18, 25, 2, 2], ['#fff', 23, 25, 2, 2]]);
      arm(32, 22);
    } else {
      legs(12, 21, 33);
      paint(g, [[INK, 6, 12, 25, 22], ['#b9e84d', 7, 13, 23, 20], ['#587f22', 7, 13, 23, 5], ['#ff3d4d', 26, 14, 3, 3], ['#d9f29a', 8, 14, 6, 2], [INK, 13, 21, 2, 1], [INK, 15, 21, 1, 1], [INK, 13, 23, 1, 1], [INK, 14, 22, 1, 1], [INK, 15, 23, 1, 1], [INK, 13, 21, 1, 1], [INK, 22, 21, 3, 3], ['#ff3d4d', 23, 22, 1, 1], [INK, 14, 27, 12, 3], ['#fff', 16, 27, 1, 1], ['#fff', 19, 27, 1, 1], ['#fff', 22, 29, 1, 1], ['#8fc93a', 7, 30, 23, 3]]);
      arm(26, 24);
    }
    return c;
  });
}

export interface GunPic { img: HTMLCanvasElement; w: number; h: number }
/** A gun as it is held, in map pixels, pointing right. Those from the popup tide bring their picture along. */
export function gunArt(kind: GunKind): GunPic {
  if (fromShooter(kind)) {
    const img = shooterPic(kind);
    return { img, w: img.width * 1.25, h: img.height * 1.25 };
  }
  if (kind !== 'rifle' && kind !== 'shotgun' && kind !== 'smg') {
    const { img } = armPic(kind);
    return { img, w: img.width * 1.4, h: img.height * 1.4 };
  }
  const [c, g] = canvas(30, 12);
  if (kind === 'shotgun') paint(g, [['#1b1420', 0, 3, 28, 6], ['#b8653a', 1, 4, 7, 4], ['#8d97a8', 8, 4, 19, 2], ['#d18550', 15, 6, 6, 2], ['#1b1420', 7, 8, 3, 3]]);
  else if (kind === 'smg') paint(g, [['#1b1420', 0, 2, 27, 7], ['#ffd447', 1, 3, 5, 4], ['#596377', 6, 3, 14, 5], ['#aeb8c8', 20, 4, 6, 2], ['#1b1420', 11, 8, 6, 4], ['#ffd447', 12, 8, 4, 3]]);
  else paint(g, [['#1b1420', 0, 2, 29, 6], ['#e8483f', 1, 3, 6, 4], ['#dfe5ee', 7, 3, 12, 3], ['#8d97a8', 19, 4, 9, 2], ['#1b1420', 11, 7, 4, 4], ['#8d97a8', 12, 7, 2, 3]]);
  return { img: c, w: 39, h: 15.6 };
}

// ---- the page -----------------------------------------------------------------------
const PROP_H: Record<Prop['kind'], number> = { image: 34, video: 36, button: 22, search: 20, comment: 26, ad: 42, chart: 30, cart: 38, text: 14, cookie: 26, box: 26, stair: 26, seat: 26, slit: WALL_H };

export function propArt(p: Prop, n: number, res: number): { img: HTMLCanvasElement; h: number } {
  const h = p.up ? p.up * STEP : PROP_H[p.kind];
  const label = T.labels[p.label] || p.label;
  const w = p.w * CELL;
  const d = p.h * CELL;
  const [img, g] = canvas(w * res, (d + h) * res);
  g.scale(res, res);
  const face = (top: string, side: string, r = 5) => {
    g.fillStyle = side;
    g.beginPath(); g.roundRect(1, 6, w - 2, d + h - 7, r); g.fill();
    g.fillStyle = '#0003';
    g.fillRect(1, d + h - 7, w - 2, 5);
    g.fillStyle = top;
    g.beginPath(); g.roundRect(1, 1, w - 2, d - 1, r); g.fill();
  };
  // Whatever can be jumped on has a bright rim and small arrows on its front.
  const steps = () => {
    if (!p.up) return;
    g.fillStyle = '#fff5dc';
    g.fillRect(4, d - 4, w - 8, 3);
    const n = Math.max(1, Math.round(w / 80));
    for (let i = 0; i < n; i++) for (let q = 0; q < p.up; q++) {
      const x = ((i + 0.5) * w) / n;
      const y = d + 7 + q * STEP;
      g.fillStyle = '#ffd447';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9, y + 9); g.lineTo(x + 3.5, y + 9); g.lineTo(x + 3.5, y + 14); g.lineTo(x - 3.5, y + 14); g.lineTo(x - 3.5, y + 9); g.lineTo(x - 9, y + 9); g.fill();
    }
  };
  const text = (s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', weight = 800) => {
    g.font = `${weight} ${size}px ${FONT}`;
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillText(s, x, y, w - 14);
  };
  const bar = (x: number, y: number, bw: number, color: string, bh = 5) => { g.fillStyle = color; g.fillRect(x, y, bw, bh); };
  if (p.kind === 'slit') {
    // Steel with dark slots right through it, one in every cell, across the thin side.
    const flat = p.w >= p.h;
    face('#aeb9d2', '#5f6b8c', 3);
    g.fillStyle = '#dfe6f5'; g.fillRect(1, flat ? d - 5 : 1, flat ? w - 2 : 4, flat ? 5 : d - 2);
    for (let i = 0; i < Math.max(p.w, p.h); i++) {
      g.fillStyle = '#1a1226';
      if (flat) { g.fillRect(i * CELL + 13, 2, 14, d - 5); g.fillRect(i * CELL + 7, d + 13, CELL - 14, 11); g.fillStyle = '#ffd447'; g.fillRect(i * CELL + 7, d + 24, CELL - 14, 3); }
      else g.fillRect(2, i * CELL + 13, w - 4, 14);
    }
  } else if (p.kind === 'seat') {
    // A bench as in a train: a cushion for each, with a yellow rail.
    face('#2f7de1', '#1b4a92', 7);
    for (let i = 0; i < p.w; i++) { g.fillStyle = '#5b9bf0'; g.beginPath(); g.roundRect(i * CELL + 5, 6, CELL - 10, d - 16, 6); g.fill(); }
    g.fillStyle = '#ffd447'; g.fillRect(3, d - 9, w - 6, 4);
  } else if (p.kind === 'image') {
    face('#fffdf5', '#c7b8a4');
    const hues = [['#8fd0d8', '#f7f0c8', '#3c8f7c', '#2b6d66'], ['#ffc3a0', '#fff0c0', '#d0566a', '#8f3a5c'], ['#b9c7f2', '#ffffff', '#6a74c9', '#474e97']][n % 3];
    g.save();
    g.beginPath(); g.rect(7, 7, w - 14, d - 14); g.clip();
    g.fillStyle = hues[0]; g.fillRect(0, 0, w, d);
    g.fillStyle = hues[1]; g.beginPath(); g.arc(w * 0.72, d * 0.32, Math.min(w, d) * 0.12, 0, 7); g.fill();
    g.fillStyle = hues[2]; g.beginPath(); g.moveTo(0, d); g.lineTo(w * 0.36, d * 0.34); g.lineTo(w * 0.72, d); g.fill();
    g.fillStyle = hues[3]; g.beginPath(); g.moveTo(w * 0.34, d); g.lineTo(w * 0.7, d * 0.52); g.lineTo(w * 1.05, d); g.fill();
    g.restore();
  } else if (p.kind === 'video') {
    face('#1d1722', '#0d0a10');
    g.fillStyle = '#322838'; g.fillRect(7, 7, w - 14, d - 26);
    g.fillStyle = '#ff3d4d'; g.beginPath(); g.roundRect(w / 2 - 26, d / 2 - 26, 52, 36, 9); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2 - 7, d / 2 - 17); g.lineTo(w / 2 + 11, d / 2 - 8); g.lineTo(w / 2 - 7, d / 2 + 1); g.fill();
    bar(9, d - 13, w - 18, '#5a4d62', 5); bar(9, d - 13, w * 0.4, '#ff3d4d', 5);
  } else if (p.kind === 'button') {
    const [a, b] = [['#e8483f', '#9c2430'], ['#2f7de1', '#1b4a92'], ['#fffdf5', '#bfae97'], ['#f0b429', '#a8741a']][n % 4];
    face(a, b, 12);
    g.strokeStyle = '#fff6'; g.lineWidth = 2; g.beginPath(); g.roundRect(4, 4, w - 8, d - 8, 9); g.stroke();
    text(label, w / 2, d / 2 + 1, p.w > 2 ? 19 : 16, n % 4 === 2 ? '#3a2a30' : '#fff');
  } else if (p.kind === 'search') {
    face('#fffdf5', '#bfae97', 16);
    g.strokeStyle = '#7d6d70'; g.lineWidth = 3.5; g.beginPath(); g.arc(22, 18, 7, 0, 7); g.moveTo(27, 23); g.lineTo(32, 29); g.stroke();
    text(label, 42, d / 2 + 1, 17, '#a2928f', 'left', 600);
  } else if (p.kind === 'comment') {
    face('#fff6e2', '#c9a985');
    g.fillStyle = ['#2f7de1', '#e8483f', '#8a5bd0', '#2f9e77'][n % 4]; g.beginPath(); g.arc(24, 25, 13, 0, 7); g.fill();
    g.fillStyle = '#fff6e2'; g.beginPath(); g.arc(24, 22, 5, 0, 7); g.fill(); g.beginPath(); g.arc(24, 35, 9, Math.PI, 0); g.fill();
    bar(45, 14, w * 0.3, '#d9bd98', 6);
    text(label, 45, 41, 24, '#43292c', 'left');
    bar(15, d - 16, w * 0.55, '#ead3b0');
  } else if (p.kind === 'ad') {
    face('#ffcf33', '#b93a2a');
    g.save(); g.beginPath(); g.rect(2, 2, w - 4, d - 4); g.clip();
    g.fillStyle = '#ffb21f';
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; g.beginPath(); g.moveTo(w / 2, d / 2); g.lineTo(w / 2 + Math.cos(a) * w, d / 2 + Math.sin(a) * w); g.lineTo(w / 2 + Math.cos(a + 0.35) * w, d / 2 + Math.sin(a + 0.35) * w); g.fill(); }
    g.restore();
    text(label, w / 2, d / 2 + 1, Math.min(38, d * 0.52), '#d32436', 'center', 900);
    g.fillStyle = '#fff'; g.fillRect(w - 20, 5, 14, 14); g.strokeStyle = '#777'; g.lineWidth = 2; g.beginPath(); g.moveTo(w - 17, 8); g.lineTo(w - 9, 16); g.moveTo(w - 9, 8); g.lineTo(w - 17, 16); g.stroke();
  } else if (p.kind === 'chart') {
    face('#fffdf5', '#bfae97');
    const m = p.w * 2;
    for (let i = 0; i < m; i++) { const v = (0.25 + 0.6 * chance(i, n)) * (d - 26); bar(12 + (i * (w - 24)) / m, d - 13 - v, (w - 24) / m - 5, i % 3 ? '#2f7de1' : '#e8483f', v); }
    bar(10, d - 12, w - 20, '#7d6d70', 2);
  } else if (p.kind === 'cart') {
    face('#d8995e', '#94582f');
    g.fillStyle = '#c07f45'; g.fillRect(w / 2 - 8, 1, 16, d - 1);
    g.fillStyle = '#7a4524'; g.fillRect(w / 2 - 8, d, 16, h - 6);
    g.fillStyle = '#fffdf5'; g.fillRect(9, d * 0.55, 26, 20); bar(12, d * 0.55 + 5, 20, '#43292c', 3); bar(12, d * 0.55 + 11, 12, '#43292c', 3);
  } else if (p.kind === 'cookie') {
    face('#7b4a2e', '#4a2a1a', 8);
    text(T.cookie, 12, d / 2 + 1, 15, '#ffe9c7', 'left');
    g.fillStyle = '#ffcf33'; g.beginPath(); g.roundRect(w - 46, 9, 37, 22, 6); g.fill();
    text(T.ok, w - 27, 21, 14, '#4a2a1a');
  } else if (p.kind === 'box') {
    // Parcels, taped shut.
    const [a, b] = p.up > 1 ? ['#e6b06f', '#a4683a'] : ['#d8995e', '#94582f'];
    for (let c = 0; c < p.w; c += 2) for (let r = 0; r < p.h; r += 2) {
      const bw = Math.min(2, p.w - c) * CELL;
      const bd = Math.min(2, p.h - r) * CELL;
      g.save(); g.translate(c * CELL, r * CELL);
      g.fillStyle = b; g.beginPath(); g.roundRect(1, 4, bw - 2, bd + h - 5, 4); g.fill();
      g.fillStyle = a; g.beginPath(); g.roundRect(1, 1, bw - 2, bd - 1, 4); g.fill();
      g.fillStyle = '#f3d29b'; g.fillRect(bw / 2 - 5, 1, 10, bd - 1);
      g.fillStyle = '#7a4524'; g.fillRect(bw / 2 - 5, bd, 10, h - 3);
      g.restore();
    }
  } else if (p.kind === 'stair') {
    face(p.up > 1 ? '#fffdf5' : '#e9dcc8', p.up > 1 ? '#bfae97' : '#a8957c', 2);
    g.fillStyle = '#0000000f';
    for (let x = 0; x < w; x += 80) g.fillRect(x, 1, 40, d - 2);
    if (label) text(label, w / 2, d / 2 + 1, 19, '#6d5a50');
  } else {
    face('#8d6b88', '#4c3049');
    text(label, w / 2, d / 2 + 1, 17, '#fff2e0', 'center', 700);
  }
  steps();
  return { img, h };
}

/** Which of its looks the block with this number has, so that those that look the same need only one picture. */
export const variant = (p: Prop, n: number): number => n % (({ button: 4, image: 3, comment: 4, chart: 4 } as Partial<Record<Prop['kind'], number>>)[p.kind] ?? 1);
export const sameAs = (p: Prop, n: number): string => `${p.kind} ${p.w} ${p.h} ${p.up} ${p.label} ${variant(p, n)}`;

/** A tram, or one car after the other of a train, from the side or from above: `d` is how deep and `h` how high it is. */
export function carArt(look: 'metro' | 'tram', d: number, h: number, res: number): HTMLCanvasElement {
  const w = TRAM.long, [c, g] = canvas(w * res, (d + h) * res);
  g.scale(res, res);
  const [main, dark, band] = look === 'tram' ? ['#e8483f', '#9c2430', '#fff6e2'] : ['#c9d3e2', '#7f8ba3', '#2f7de1'];
  g.fillStyle = dark; g.beginPath(); g.roundRect(0, 6, w, d + h - 6, 12); g.fill();
  g.fillStyle = main; g.beginPath(); g.roundRect(0, 0, w, d, 12); g.fill();
  g.fillStyle = '#0002'; for (let x = 40; x < w - 60; x += 95) { g.beginPath(); g.roundRect(x, d * 0.25, 60, d * 0.5, 6); g.fill(); }
  g.fillStyle = main; g.fillRect(0, d + 2, w, h - 14);
  g.fillStyle = band; g.fillRect(0, d + h * 0.6, w, h * 0.16);
  for (let x = 18, i = 0; x < w - 40; x += 53, i++) {
    const door = i % 4 === 2;
    g.fillStyle = '#22304a'; g.fillRect(x, d + 8, 41, door ? h - 20 : h * 0.4);
    g.fillStyle = '#ffe9a8'; g.fillRect(x + 4, d + 12, door ? 15 : 33, h * 0.4 - 8); if (door) g.fillRect(x + 22, d + 12, 15, h * 0.4 - 8);
  }
  g.fillStyle = '#1a0b24'; g.fillRect(6, d + h - 10, w - 12, 8);
  for (const x of [3, w - 9]) { g.fillStyle = '#fff3b0'; g.fillRect(x, d + h * 0.62, 6, 10); }
  return c;
}

export const CHUNK = 12;

/** The ground of twelve rows. Walls and blocks are not on it, they stand up. */
export function groundArt(map: GameMap, chunk: number, res: number): HTMLCanvasElement {
  const { rows: ROWS, plan } = map;
  const grid = map.grid();
  const [c, g] = canvas(COLS * CELL * res, CHUNK * CELL * res);
  g.scale(res, res);
  g.translate(0, -chunk * CHUNK * CELL);
  const solid = (x: number, y: number) => x < 0 || y < 0 || x >= COLS || y >= ROWS || (grid[y * COLS + x] !== OPEN && grid[y * COLS + x] !== VOID);
  for (let r = chunk * CHUNK - 1; r < (chunk + 1) * CHUNK + 1 && r < ROWS; r++) {
    if (r < 0) continue;
    const k = LOOKS[map.look(r)];
    g.fillStyle = k.ground;
    g.fillRect(0, r * CELL, COLS * CELL, CELL);
    // The page's own small print, worn into the floor.
    for (let x = 0; x < COLS; x++) {
      if (chance(x, r) > 0.34) continue;
      g.fillStyle = k.mark;
      const y = r * CELL + 8 + Math.floor(chance(x, r, 2) * 3) * 9;
      g.fillRect(x * CELL + 4, y, 16 + chance(x, r, 1) * 34, 4);
      if (chance(x, r, 3) > 0.5) g.fillRect(x * CELL + 4, y + 9, 10 + chance(x, r, 4) * 20, 4);
    }
  }
  for (const q of plan.trams ?? []) {
    // Sleepers and two rails, between yellow lines.
    const [y, h] = [q.r * CELL, q.h * CELL];
    g.fillStyle = q.look === 'tram' ? '#5d4a5c' : '#3b3048'; g.fillRect(0, y, COLS * CELL, h);
    g.fillStyle = '#0004'; for (let x = 6; x < COLS * CELL; x += 32) g.fillRect(x, y + 9, 13, h - 18);
    g.fillStyle = '#d5dbe6'; for (const e of [18, h - 25]) g.fillRect(0, y + e, COLS * CELL, 6);
    g.fillStyle = '#ffd447'; for (let x = 0; x < COLS * CELL; x += 48) for (const e of [0, h - 5]) g.fillRect(x, y + e, 30, 5);
  }
  for (const st of plan.stages) if (st.look) {
    // The floor of a train, with a stripe along the middle and doors at both ends.
    const [x, y, w, h] = [(st.zone.c + 5) * CELL, st.zone.r * CELL, (st.zone.w - 10) * CELL, st.zone.h * CELL];
    g.fillStyle = st.look === 'tram' ? '#a9794e' : '#8c98ae'; g.fillRect(x, y, w, h);
    g.fillStyle = '#0001'; for (let i = 0; i < h; i += 40) g.fillRect(x, y + i, w, 20);
    g.fillStyle = '#ffd44788'; for (const e of [w * 0.32, w * 0.66]) g.fillRect(x + e, y, 8, h);
    g.fillStyle = st.look === 'tram' ? '#e8483f' : '#2f7de1'; for (const e of [0, w - 10]) g.fillRect(x + e, y, 10, h);
    // What rides along beside it.
    for (const c of [st.zone.c, st.zone.c + st.zone.w - 3]) { g.fillStyle = '#6f7a90'; g.fillRect(c * CELL, y, 3 * CELL, h); g.fillStyle = '#8c98ae'; for (let i = 20; i < h; i += 130) { g.beginPath(); g.roundRect(c * CELL + 18, y + i, 3 * CELL - 36, 76, 8); g.fill(); } }
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [w, x, y, size] of plan.floor) {
    g.font = `900 ${size}px ${FONT}`;
    g.fillStyle = LOOKS[map.look(y)].mark;
    g.fillText(T.maps.floor[w], x * CELL, y * CELL, size * 3.4);
  }
  // Arrows along the way out.
  for (const [x, y, a] of plan.arrows) {
    g.save();
    g.translate(x * CELL, y * CELL);
    g.rotate((a * Math.PI) / 2);
    g.fillStyle = '#fff5dccc';
    g.beginPath(); g.moveTo(0, -26); g.lineTo(24, 2); g.lineTo(9, 2); g.lineTo(9, 24); g.lineTo(-9, 24); g.lineTo(-9, 2); g.lineTo(-24, 2); g.fill();
    g.restore();
  }
  for (let r = chunk * CHUNK - 1; r < (chunk + 1) * CHUNK + 1 && r < ROWS; r++) for (let x = 0; x < COLS; x++) {
    if (r < 0) continue;
    const v = grid[r * COLS + x];
    const k = LOOKS[map.look(r)];
    if (v === VOID) {
      // Where the picture is missing: the checks of nothing, going down.
      for (let i = 0; i < 4; i++) { g.fillStyle = ((i & 1) ^ (i >> 1)) ? '#2a1638' : '#22112f'; g.fillRect(x * CELL + (i & 1) * 20, r * CELL + (i >> 1) * 20, 20, 20); }
      if (grid[(r - 1) * COLS + x] !== VOID) { g.fillStyle = k.face; g.fillRect(x * CELL, r * CELL, CELL, 26); g.fillStyle = '#0005'; g.fillRect(x * CELL, r * CELL + 26, CELL, 14); }
    } else if (v === OPEN) {
      if (solid(x, r - 1)) { g.fillStyle = k.edge; g.fillRect(x * CELL, r * CELL, CELL, 9); }
      if (solid(x - 1, r)) { g.fillStyle = k.edge; g.fillRect(x * CELL, r * CELL, 6, CELL); }
      const hole = (q: number) => plan.holes.some((o) => q >= o.r && q < o.r + o.h && x >= o.c && x < o.c + o.w);
      for (const [q, y] of [[r + 1, 34], [r - 1, 0]]) {
        if (grid[q * COLS + x] !== VOID) continue;
        g.fillStyle = hole(q) ? '#ffd447' : '#fff5dc88';
        g.fillRect(x * CELL, r * CELL + y, CELL, 6);
      }
    }
  }
  return c;
}

/** One tile of the picture that loads into the gap. The whole of it shows a sunset. */
export function bridgeColor(of: Rect, c: number, r: number, q: number): string {
  const v = (of.r + of.h - r + (q >> 1) * 0.5) / of.h;
  const base = ['#ffe08a', '#ffc36b', '#ff9d5c', '#f77a5b', '#dd5a67', '#b8486f'];
  return base[Math.min(5, Math.floor(v * 5.2 + chance(c, r, q) * 0.8))];
}
