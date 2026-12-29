// The ground: pixels tinted by whose land it is, with hills and trees. Made anew only when a city changes hands.
import { CITIES, COLORS, LAND, NOBODY } from './data';
import { LINES } from './sim';

const S = 4, W = LAND.w / S, H = LAND.h / S;
const INK = '#141b4d', PAPER = '#fffaf0';
const spot = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g); return (spot(i, j) * (1 - s) + spot(i + 1, j) * s) * (1 - t) + (spot(i, j + 1) * (1 - s) + spot(i + 1, j + 1) * s) * t; };
const cloud = (x: number, y: number) => noise(x, y) * 0.6 + noise(x * 2.1, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3) * 0.13;
const parts = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number): string => { const A = parts(a), B = parts(b); return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };

/** Which city the ground belongs to, or -1 for the sea. */
const cells = new Int8Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const x = i * S + 2, y = j * S + 2, wx = x + (cloud(x / 60, y / 60) - 0.5) * 80, wy = y + (cloud(x / 60 + 9, y / 60) - 0.5) * 80;
  let near = 1e9, k = -1;
  CITIES.forEach((c, n) => { const d = Math.hypot(wx - c.x, wy - c.y); if (d < near) { near = d; k = n; } });
  // Land keeps close to the roads, so that no road crosses the sea.
  let road = 1e9;
  for (const l of LINES) for (const p of l) road = Math.min(road, Math.hypot(x - p[0], y - p[1]));
  const edge = Math.min(near, road + 70) + (cloud(x / 90 + 3, y / 90 + 7) - 0.5) * 90, rim = Math.min(x, y, LAND.w - x, LAND.h - y);
  cells[j * W + i] = edge < 132 && rim > 14 + cloud(x / 30, y / 30) * 22 ? k : -1;
}
// No ponds: whatever the sea cannot be reached from is land.
{
  const wet = new Uint8Array(W * H), open = [0];
  wet[0] = 1;
  while (open.length) { const c = open.pop()!, x = c % W; for (const n of [x ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c - W, c + W]) if (n >= 0 && n < W * H && !wet[n] && cells[n] < 0) { wet[n] = 1; open.push(n); } }
  for (let c = 1; c < W * H; c++) if (cells[c] < 0 && !wet[c]) cells[c] = cells[c - 1];
}
const at = (i: number, j: number) => (i < 0 || j < 0 || i >= W || j >= H ? -1 : cells[j * W + i]);
/** Close to a road: nothing grows there. */
const roomy = (x: number, y: number) => CITIES.every((c) => Math.hypot(c.x - x, (c.y - y - 4) * 1.1) > 56) && LINES.every((l) => l.every((p, i) => { if (!i) return true; const [ax, ay] = l[i - 1], dx = p[0] - ax, dy = p[1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(ax + dx * t - x, ay + dy * t - y) > 27; }));

const sprite = (rows: string[], pal: Record<string, string>): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; const g = c.getContext('2d')!; rows.forEach((r, y) => [...r].forEach((q, x) => { if (pal[q]) { g.fillStyle = pal[q]; g.fillRect(x, y, 1, 1); } })); return c; };
const TREE = sprite(['..kkk..', '.kggGk.', 'kgggGGk', 'kggGGGk', '.kGGGk.', '..kbk..', '..kbk..'], { k: '#1d4a3a', g: '#57c08a', G: '#349a68', b: '#7a5636' });
const HILL = sprite(['.....kk.......', '....kwwk......', '...kwwssk.....', '...kwsssk.kk..', '..kssssSkkwsk.', '..kssssSksssSk', '.kssssSSSsssSk', '.ksssSSSSssSSk', 'kkkkkkkkkkkkkk'], { k: '#3a4275', w: '#ffffff', s: '#b6bfe8', S: '#8791c9' });
const plants: [number, number, boolean][] = [];
for (let i = 0; i < 1500; i++) {
  const x = Math.round(spot(i, 1) * LAND.w), y = Math.round(spot(i, 2) * LAND.h), on = (a: number, b: number) => at(Math.floor((x + a) / S), Math.floor((y + b) / S)) >= 0;
  if (![[0, 0], [0, 14], [-24, 0], [24, 0], [0, -24]].every(([a, b]) => on(a, b)) || !roomy(x, y)) continue;
  const n = cloud(x / 110 + 20, y / 110);
  if (n > 0.6 && plants.every((p) => !p[2] || Math.hypot(p[0] - x, p[1] - y) > 24)) plants.push([x, y, true]); else if (n < 0.43 && plants.every((p) => Math.hypot(p[0] - x, p[1] - y) > 13)) plants.push([x, y, false]);
}
plants.sort((a, b) => a[1] - b[1]);

const pic = document.createElement('canvas');
pic.width = LAND.w;
pic.height = LAND.h;
let known = '';
export const SEA = '#24349c';
export function ground(sides: number[]): HTMLCanvasElement {
  if (known === sides.join()) return pic;
  known = sides.join();
  const g = pic.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = SEA;
  g.fillRect(0, 0, LAND.w, LAND.h);
  const color = (k: number) => (sides[k] < 0 ? NOBODY : COLORS[sides[k]]);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = at(i, j);
    let c = '';
    if (k < 0) { if ([1, 2, 3].some((n) => at(i, j - n) >= 0)) c = '#17226f'; else if ([[2, 0], [-2, 0], [0, 3], [3, 2], [-3, 2]].some(([a, b]) => at(i + a, j + b) >= 0)) c = '#4d63d8'; } else {
      const base = mix(PAPER, color(k), 0.3);
      c = cloud(i / 9, j / 9) > 0.56 ? mix(base, '#ffffff', 0.18) : base;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const n = at(i + a, j + b); return n >= 0 && sides[n] !== sides[k]; })) c = color(k); else if (at(i, j - 1) < 0) c = mix(base, '#ffffff', 0.6);
    }
    if (c) { g.fillStyle = c; g.fillRect(i * S, j * S, S, S); }
  }
  for (const [x, y, hill] of plants) if (hill) g.drawImage(HILL, x - 21, y - 24, 42, 27); else g.drawImage(TREE, x - 8, y - 15, 16, 16);
  return pic;
}
export { INK, PAPER };
