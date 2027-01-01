// The board and the planes. One unit is one cell; the middle of the board is [0, 0].
import { FLY, HOME, LAND, RING, TURN, cell } from './rules';
export type Spot = [x: number, y: number];
/** The seats: below, left, above, right. */
export const PAINT = [
  { main: '#e5344a', dark: '#a81a31', pale: '#ffd3d6' },
  { main: '#ffbf1f', dark: '#c77f00', pale: '#ffefbd' },
  { main: '#2878e6', dark: '#124b9e', pale: '#cfe2ff' },
  { main: '#16a35f', dark: '#0a6b3c', pale: '#c9f0d8' },
];
const INK = '#16315c', PAPER = '#fdfdf8';
/** A quarter of the way round, for the seat above, from three cells before its stretch. */
const SIDE: Spot[] = [[-3, -7], [-2, -7], [-1, -7], [0, -7], [1, -7], [2, -7], [3, -7], [3, -6], [3, -5], [3, -4], [4, -3], [5, -3], [6, -3]];
/** Turns what belongs to the seat above so that it belongs to this one. */
let chair = 0;
/** Whose side of the board is below. */
export const sitAt = (seat: number): void => { chair = seat; };
export function turned(who: number, [x, y]: Spot): Spot { const seat = (who - chair + 4) % 4; return seat === 2 ? [x, y] : seat === 3 ? [-y, x] : seat === 0 ? [-x, -y] : [y, -x]; }
export function place(c: number): Spot { const k = (c + 3) % RING; return turned(Math.floor(k / 13), SIDE[k % 13]); }
const BOX = 5.72;
const HANGAR: Spot[] = [[BOX - 0.68, -BOX - 0.58], [BOX + 0.68, -BOX - 0.58], [BOX - 0.68, -BOX + 0.78], [BOX + 0.68, -BOX + 0.78]];
const DOOR: Spot = [4.02, -6.9];
/** Two planes stand side by side, whichever way the hangar is turned. */
const aside = (seat: number, plane: number): Spot => { const [x, y] = turned(seat, [BOX, -BOX]); return [x + (plane ? 0.68 : -0.68), y + 0.1]; };
/** Where a plane stands. */
export function spot(seat: number, p: number, plane = 0, planes = 4): Spot {
  if (p < 0) return turned(seat, planes > 2 ? HANGAR[plane] : [BOX + (plane ? 0.68 : -0.68) * (seat % 2 ? 0 : 1), -BOX + 0.1 + (plane ? 0.68 : -0.68) * (seat % 2 ? 1 : 0)]);
  if (p === 0) return turned(seat, DOOR);
  return p <= TURN ? place(cell(seat, p)) : turned(seat, [0, -7 + p - TURN]);
}

type G = CanvasRenderingContext2D;
/** A paper plane seen from the side, nose to the right, about one unit long. */
function paper(g: G, c: (typeof PAINT)[0], edge = 0.05): void {
  const shape = (pts: Spot[], fill: string) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
  g.lineJoin = 'round';
  g.beginPath(); for (const [i, [x, y]] of ([[0.6, 0.02], [-0.56, -0.2], [-0.4, 0.06], [-0.5, 0.3], [-0.14, 0.14]] as Spot[]).entries()) i ? g.lineTo(x, y) : g.moveTo(x, y);
  g.closePath(); g.strokeStyle = INK; g.lineWidth = edge * 2; g.stroke();
  shape([[0.6, 0.02], [-0.56, -0.2], [-0.4, 0.06]], c.main);
  shape([[0.6, 0.02], [-0.4, 0.06], [-0.5, 0.3], [-0.14, 0.14]], c.dark);
  shape([[0.6, 0.02], [-0.56, -0.2], [-0.5, -0.12]], '#ffffff66');
}
/** The same from above, for what is painted on the board. */
export function dart(g: G, x: number, y: number, size: number, angle: number, fill: string): void {
  g.save(); g.translate(x, y); g.rotate(angle); g.scale(size, size);
  g.beginPath(); g.moveTo(0.5, 0); g.lineTo(-0.42, -0.4); g.lineTo(-0.2, 0); g.lineTo(-0.42, 0.4); g.closePath(); g.fillStyle = fill; g.fill();
  g.restore();
}
function wifi(g: G, x: number, y: number, r: number, paint: string, n = 3): void {
  g.strokeStyle = g.fillStyle = paint; g.lineWidth = r * 0.17; g.lineCap = 'round';
  for (let i = 1; i <= n; i++) { g.beginPath(); g.arc(x, y + r * 0.62, r * 0.4 * i, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke(); }
  g.beginPath(); g.arc(x, y + r * 0.58, r * 0.13, 0, 7); g.fill();
}
/** What never changes. */
export function board(g: G, seats: number[], planes: number): void {
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  box(-7.7, -7.5, 15.4, 15.4, 0.7, '#0c4f8c55');
  box(-7.7, -7.7, 15.4, 15.4, 0.7, INK);
  box(-7.58, -7.58, 15.16, 15.16, 0.6, PAPER);
  // The quarters of the field inside the ring, and the hangars in the corners.
  for (let s = 0; s < 4; s++) {
    const c = PAINT[s], [hx, hy] = turned(s, [BOX, -BOX]), here = seats.includes(s);
    g.globalAlpha = here ? 1 : 0.28;
    box(hx - 1.5, hy - 1.5, 3, 3, 0.55, c.main);
    g.globalAlpha = 1;
    // A runway from the hangar to the ring.
    const [dx, dy] = turned(s, DOOR);
    g.beginPath(); g.arc(dx, dy, 0.44, 0, 7); g.fillStyle = here ? c.main : c.pale; g.fill();
    g.beginPath(); g.arc(dx, dy, 0.33, 0, 7); g.fillStyle = PAPER; g.fill();
    const [ax, ay] = turned(s, [-1, 0]);
    dart(g, dx, dy, 0.42, Math.atan2(ay, ax), c.main);
    if (here) for (let i = 0; i < planes; i++) { const [x, y] = spot(s, -1, i, planes); g.beginPath(); g.arc(x, y + 0.06, 0.56, 0, 7); g.fillStyle = '#ffffff40'; g.fill(); }
  }
  // The flights lie below the cells.
  for (let s = 0; s < 4; s++) {
    const [x1, y1] = spot(s, FLY), [x2, y2] = spot(s, LAND), a = Math.atan2(y2 - y1, x2 - x1);
    g.strokeStyle = PAINT[s].main; g.lineWidth = 0.13; g.lineCap = 'butt'; g.setLineDash([0.3, 0.2]);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
    for (const k of [0.3, 0.72]) dart(g, x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, 0.55, a, PAINT[s].main);
  }
  const tile = (x: number, y: number, c: (typeof PAINT)[0]) => {
    box(x - 0.47, y - 0.47, 0.94, 0.94, 0.24, c.dark);
    box(x - 0.47, y - 0.47, 0.94, 0.88, 0.24, c.main);
    g.beginPath(); g.arc(x, y - 0.03, 0.29, 0, 7); g.fillStyle = '#ffffffd9'; g.fill();
  };
  for (let c = 0; c < RING; c++) { const [x, y] = place(c); tile(x, y, PAINT[c % 4]); }
  for (let s = 0; s < 4; s++) {
    const c = PAINT[s], [fx, fy] = spot(s, FLY), [lx, ly] = spot(s, LAND), [tx, ty] = turned(s, [0, 1]), a = Math.atan2(ty, tx);
    dart(g, fx, fy - 0.03, 0.48, Math.atan2(ly - fy, lx - fx), c.main);
    const [ex, ey] = spot(s, TURN); dart(g, ex, ey - 0.03, 0.44, a, c.main);
    for (let p = TURN + 1; p < HOME; p++) { const [x, y] = spot(s, p); tile(x, y, c); }
  }
  // Home: everybody gets their network back.
  g.beginPath(); g.arc(0, 0, 1.62, 0, 7); g.fillStyle = INK; g.fill();
  for (let s = 0; s < 4; s++) {
    const [x, y] = turned(s, [0, -1]), a = Math.atan2(y, x);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1.5, a - Math.PI / 4, a + Math.PI / 4); g.closePath(); g.fillStyle = PAINT[s].main; g.fill();
  }
  g.beginPath(); g.arc(0, 0, 0.74, 0, 7); g.fillStyle = PAPER; g.fill();
  wifi(g, 0, -0.06, 0.62, INK);
}
export interface Flyer { x: number; y: number; /** How high it is, in units. */ up: number; left: boolean; tilt: number; lit: boolean; at: boolean; seat: number; hit: boolean; size: number }
/** A plane with its pilot. `t` is in seconds. */
export function flyer(g: G, f: Flyer, face: HTMLImageElement, t: number): void {
  const c = PAINT[f.seat], bob = f.lit ? Math.sin(t * 6) * 0.05 + 0.08 : 0;
  g.save(); g.translate(f.x, f.y);
  g.fillStyle = '#0b234a40'; g.beginPath(); g.ellipse(0, 0.3, 0.42 - f.up * 0.05, 0.13, 0, 0, 7); g.fill();
  if (f.lit) {
    g.strokeStyle = f.at ? '#fff' : INK; g.lineWidth = f.at ? 0.15 : 0.1; g.beginPath(); g.arc(0, -0.05, 0.62 + Math.sin(t * 6) * 0.03, 0, 7);
    if (f.at) { g.save(); g.lineWidth = 0.27; g.strokeStyle = INK; g.stroke(); g.restore(); }
    g.stroke();
  }
  g.translate(0, -f.up - bob); g.rotate(f.tilt); g.scale((f.left ? -1 : 1) * f.size, f.size);
  const h = 1.02, w = h * 58 / 68;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  // The picture is cut where the plane begins.
  g.save(); g.beginPath(); g.rect(-1, -2, 2, 2.17); g.clip(); g.drawImage(face, -w / 2 - 0.02, -0.84, w, h); g.restore();
  g.translate(0, 0.14); paper(g, c);
  g.restore();
}
/** Clouds that drift behind the board. */
export function sky(g: G, w: number, h: number, t: number): void {
  g.fillStyle = '#62bdf2'; g.fillRect(0, 0, w, h);
  const u = Math.max(w, h) / 10;
  for (const [x, y, s, v] of [[0.1, 0.12, 1.2, 1], [0.55, 0.3, 0.8, 0.7], [0.85, 0.08, 1, 1.2], [0.3, 0.62, 0.7, 0.8], [0.02, 0.84, 1.3, 1.1], [0.72, 0.9, 1.1, 0.9]]) {
    const r = u * s * 0.55, px = ((x * (w + 6 * r) + t * 5 * v) % (w + 6 * r)) - 3 * r, py = y * h;
    g.fillStyle = '#ffffff8c'; g.beginPath();
    for (const [dx, dy, k] of [[-1.2, 0.15, 0.6], [-0.4, -0.25, 0.9], [0.55, -0.05, 0.75], [1.25, 0.2, 0.5]]) { g.moveTo(px + dx * r + k * r, py + dy * r); g.arc(px + dx * r, py + dy * r, k * r, 0, 7); }
    g.fill();
  }
}
