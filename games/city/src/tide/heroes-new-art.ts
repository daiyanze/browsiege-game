// What the second half of the heroes throws, drops and leaves behind. Nothing here decides anything.
// Yellow is for bytes and red for what hurts the player, so neither is used for them.
import { HAND_Z } from '../render';
import { INK, Rect } from './arms';

type Ctx = CanvasRenderingContext2D;
const F = '#fffaf2';

export const DISC: Rect[] = [['#2a58ad', 2, 5, 22, 6], ['#3f7be0', 1, 3, 24, 5], ['#3f7be0', 5, 1, 16, 9], ['#7fb0ff', 7, 3, 12, 3], [F, 10, 4, 6, 1]];
export const LETTER: Rect[] = [[F, 0, 0, 15, 11], ['#3f7be0', 1, 1, 2, 1], ['#3f7be0', 3, 2, 2, 1], ['#3f7be0', 5, 3, 2, 1], ['#3f7be0', 7, 4, 1, 2], ['#3f7be0', 8, 3, 2, 1], ['#3f7be0', 10, 2, 2, 1], ['#3f7be0', 12, 1, 2, 1]];
/** What the hippo makes of a popup: a ball of it. */
export const MAIL: Rect[] = [['#3f7be0', 4, 0, 10, 18], ['#3f7be0', 0, 4, 18, 10], ['#3f7be0', 2, 2, 14, 14], [F, 4, 6, 8, 3], [F, 8, 11, 7, 3], ['#9fc0ff', 5, 2, 5, 2]];
export const SPIT: Rect[] = [['#6fd3ff', 2, 0, 7, 9], ['#6fd3ff', 0, 2, 11, 5], ['#e4f9ff', 3, 2, 3, 2]];
export const SHARD: Rect[] = [[F, 0, 2, 12, 4], [F, 2, 0, 7, 8], ['#3f8be0', 3, 2, 3, 2], ['#3f8be0', 7, 4, 2, 2], ['#b9d4ee', 2, 7, 7, 1]];
export const WIND: Rect[] = [['#2f6fd6', 0, 0, 11, 11], ['#ff9a3d', 2, 2, 7, 7], [F, 2, 2, 7, 2]];
export const RAIN: Rect[] = [['#ff7ab8', 0, 0, 22, 2], ['#ff9a3d', 0, 2, 24, 2], ['#5df2a0', 0, 4, 26, 2], ['#6fd3ff', 0, 6, 24, 2], ['#a06be0', 0, 8, 22, 2]];
export const ANTLER: Rect[] = [['#c9ccd8', 0, 4, 9, 3], ['#c9ccd8', 7, 2, 3, 2], ['#c9ccd8', 7, 7, 3, 2], ['#5df2a0', 9, 0, 4, 3], ['#9a8bff', 9, 8, 4, 3]];
export const HORSE: Rect[] = [['#c98a4f', 1, 8, 15, 7], ['#c98a4f', 12, 2, 5, 8], ['#c98a4f', 14, 1, 7, 5], ['#e5484d', 10, 1, 3, 8], ['#8c5629', 1, 11, 15, 1], ['#8c5629', 0, 8, 1, 5], ['#17151c', 6, 9, 4, 4], ['#ff9a3d', 7, 10, 1, 1], ['#17151c', 17, 2, 2, 2], ['#4b5267', 2, 15, 4, 4], ['#4b5267', 11, 15, 4, 4]];
export const RIDER: Rect[] = [['#e5484d', 3, 0, 5, 2], ['#c3cad8', 2, 2, 7, 3], ['#ffd9ae', 3, 5, 5, 3], ['#17151c', 6, 5, 1, 2], ['#8c5629', 2, 8, 6, 4], ['#c3cad8', 9, 3, 1, 8], ['#17151c', 2, 12, 2, 2], ['#17151c', 6, 12, 2, 2]];
export const BALL = ['#ff7a5a', '#ffb01f', '#c8f25a', '#5df2a0', '#3fb4f2', '#9b6cf0'];

/** A line with a dark rim. */
export function line(c: Ctx, pts: number[][], w: number, color: string): void {
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = INK;
  c.lineWidth = w + 5;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
  c.lineCap = 'butt';
}

export function pointer(c: Ctx, x: number, y: number, k: number, turn = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(k, k);
  c.beginPath();
  for (const [i, [px, py]] of [[0, 0], [0, 23], [6, 18], [10, 27], [15, 25], [11, 16], [19, 15]].entries()) i ? c.lineTo(px, py) : c.moveTo(px, py);
  c.closePath();
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = 6;
  c.stroke();
  c.fillStyle = F;
  c.fill();
  c.restore();
}

export function keycap(c: Ctx, x: number, y: number, ch: number): void {
  c.fillStyle = INK;
  c.fillRect(x - 19, y - 20, 38, 38);
  c.fillStyle = '#8f97ad';
  c.fillRect(x - 17, y - 18, 34, 34);
  c.fillStyle = F;
  c.fillRect(x - 17, y - 18, 34, 27);
  c.fillStyle = INK;
  c.font = '900 19px ui-monospace,Menlo,monospace';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('ASDFJK'[ch], x, y - 3);
}

export function cloud(c: Ctx, x: number, y: number, r: number, a: number, t: number): void {
  c.globalAlpha = a * 0.82;
  const puffs = [[-0.62, 0.05, 0.42], [-0.2, -0.28, 0.5], [0.28, -0.2, 0.46], [0.64, 0.06, 0.38], [0, 0.14, 0.62]];
  for (const [grow, color] of [[3, '#7f93bd'], [0, '#f4f7ff']] as const) {
    c.fillStyle = color;
    c.beginPath();
    for (const [px, py, pr] of puffs) {
      c.moveTo(x + px * r + pr * r, y - HAND_Z + py * r);
      c.arc(x + px * r, y - HAND_Z + py * r + Math.sin(t * 3 + px * 5) * 2, pr * r + grow, 0, 6.283);
    }
    c.fill();
  }
  c.globalAlpha = a;
  line(c, [[x, y - HAND_Z + 16], [x, y - HAND_Z - 12]], 5, '#3f9bff');
  line(c, [[x - 10, y - HAND_Z - 3], [x, y - HAND_Z - 14], [x + 10, y - HAND_Z - 3]], 5, '#3f9bff');
  c.globalAlpha = 1;
}

export function zed(c: Ctx, x: number, y: number, t: number): void {
  const k = (t * 0.9) % 1;
  c.globalAlpha = 1 - k;
  const s = 5 + k * 5;
  const [zx, zy] = [x + 8 + k * 8, y - k * 20];
  line(c, [[zx - s, zy - s], [zx + s, zy - s], [zx - s, zy + s], [zx + s, zy + s]], 3, F);
  c.globalAlpha = 1;
}

export function iceOn(c: Ctx, x: number, y: number, r: number): void {
  c.fillStyle = 'rgba(159,228,255,.5)';
  c.fillRect(x - r, y - 38, r * 2, 44);
  c.strokeStyle = '#3fb4f2';
  c.lineWidth = 3;
  c.strokeRect(x - r, y - 38, r * 2, 44);
  c.fillStyle = F;
  c.fillRect(x - r + 5, y - 33, 4, 14);
  c.fillRect(x - r + 11, y - 33, 4, 7);
}

export function bubble(c: Ctx, x: number, y: number, t: number): void {
  for (let i = 0; i < 3; i++) {
    const k = (t * 1.1 + i / 3) % 1;
    const [bx, by, r] = [x + Math.sin(i * 2.4 + t) * 13, y + 16 - k * 26, 5 * (1 - k * 0.6)];
    c.fillStyle = INK;
    c.fillRect(bx - r - 2, by - r - 2, r * 2 + 4, r * 2 + 4);
    c.fillStyle = '#8dff5a';
    c.fillRect(bx - r, by - r, r * 2, r * 2);
  }
}

/** The corners of a frame. `k` above 0 is a white flash of the piece that is cut out. */
export function crop(c: Ctx, x: number, y: number, w: number, h: number, k: number): void {
  const [l, t, r, b] = [x - w, y - HAND_Z - h, x + w, y - HAND_Z + h];
  c.fillStyle = k ? `rgba(255,255,255,${0.55 * k})` : 'rgba(126,217,87,.12)';
  c.fillRect(l, t, w * 2, h * 2);
  if (!k) {
    c.strokeStyle = F;
    c.lineWidth = 2;
    c.setLineDash([8, 7]);
    c.strokeRect(l, t, w * 2, h * 2);
    c.setLineDash([]);
  }
  c.globalAlpha = k || 1;
  for (const [cx, cy, sx, sy] of [[l, t, 1, 1], [r, t, -1, 1], [l, b, 1, -1], [r, b, -1, -1]]) line(c, [[cx + sx * 20, cy], [cx, cy], [cx, cy + sy * 20]], 5, '#7ed957');
  c.globalAlpha = 1;
}

/** Water that throws everyone up. */
export function splash(c: Ctx, x: number, y: number, r: number, k: number): void {
  const h = 120 * Math.sin(Math.min(1, k * 1.15) * Math.PI);
  const w = r * 0.5;
  c.globalAlpha = 0.85;
  for (const [g, color] of [[3, '#2a549f'], [0, '#8fe3ff']] as const) {
    c.fillStyle = color;
    c.fillRect(x - w - g, y - h - g, w * 2 + g * 2, h + 6 + g);
    c.beginPath();
    c.ellipse(x, y + 4, r + g, r * 0.42 + g, 0, 0, 6.283);
    c.ellipse(x, y - h, w * 1.5 + g, 12 + g, 0, 0, 6.283);
    c.fill();
  }
  c.fillStyle = '#e4f9ff';
  for (const s of [-0.5, 0.1, 0.55]) c.fillRect(x + w * s, y - h + 14, 5, Math.max(0, h - 24));
  c.globalAlpha = 1;
}

export function pigeon(c: Ctx, x: number, y: number, left: boolean, t: number, mail: boolean): void {
  c.fillStyle = 'rgba(8,8,24,.2)';
  c.fillRect(x - 12, y + 1, 24, 4);
  c.save();
  c.translate(x, y - 34);
  if (left) c.scale(-1, 1);
  const up = Math.floor(t * 12) % 2 ? -16 : 4;
  for (const [g, body, wing, beak] of [[2, INK, INK, INK], [0, '#a9b4cf', '#6c7899', '#ff9a6a']] as const) {
    c.fillStyle = body;
    c.fillRect(-13 - g, -6 - g, 24 + g * 2, 13 + g * 2);
    c.fillRect(5 - g, -14 - g, 13 + g * 2, 13 + g * 2);
    c.fillRect(-21 - g, -4 - g, 10 + g * 2, 6 + g * 2);
    c.fillStyle = beak;
    c.fillRect(17, -9 - g, 6 + g, 4 + g * 2);
    c.fillStyle = wing;
    c.fillRect(-9 - g, up - g, 13 + g * 2, 14 + g * 2);
  }
  c.fillStyle = '#3f7be0';
  c.fillRect(5, -16, 13, 5);
  c.fillStyle = INK;
  c.fillRect(12, -10, 3, 4);
  if (mail) {
    c.fillStyle = INK;
    c.fillRect(-7, 8, 20, 15);
    c.fillStyle = F;
    c.fillRect(-5, 10, 16, 11);
    c.fillStyle = '#3f7be0';
    c.fillRect(-3, 12, 12, 2);
  }
  c.restore();
}

export function wheel(c: Ctx, x: number, y: number, k: number, turn: number): void {
  c.fillStyle = 'rgba(8,8,24,.26)';
  c.beginPath();
  c.ellipse(x, y + 4, 18 * k, 6 * k, 0, 0, 6.283);
  c.fill();
  c.fillStyle = INK;
  c.beginPath();
  c.arc(x, y - 18, 23 * k, 0, 6.283);
  c.fill();
  for (let i = 0; i < 6; i++) {
    c.fillStyle = BALL[i];
    c.beginPath();
    c.moveTo(x, y - 18);
    c.arc(x, y - 18, 20 * k, turn + i * 1.047, turn + (i + 1) * 1.047);
    c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,.75)';
  c.fillRect(x - 10 * k, y - 18 - 11 * k, 7 * k, 5 * k);
}

/** The angler's lamp on its rod. */
export function lampOn(c: Ctx, x: number, y: number, t: number, p: { x: number; y: number }): void {
  const [lx, ly] = [x, y - 34 + Math.sin(t * 5) * 4];
  line(c, [[p.x, p.y - 84], [(p.x + lx) / 2, Math.min(p.y - 84, ly) - 34], [lx, ly - 14]], 4, '#5a60a0');
  c.globalAlpha = 0.28 + 0.1 * Math.sin(t * 12);
  c.fillStyle = '#fff3b0';
  c.beginPath();
  c.arc(lx, ly, 46, 0, 6.283);
  c.fill();
  c.globalAlpha = 1;
  for (const [r, color] of [[17, INK], [14, '#fff3b0']] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(lx, ly, r, 0, 6.283);
    c.fill();
  }
  c.fillStyle = '#5a60a0';
  c.fillRect(lx - 2.5, ly - 9, 5, 11);
  c.fillRect(lx - 2.5, ly + 4, 5, 5);
}

/** Earth that moves. */
export function mound(c: Ctx, x: number, y: number, t: number): void {
  const w = Math.sin(t * 30) * 2;
  for (const [g, color] of [[3, '#4a2a14'], [0, '#a86f42']] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x + w, y + 3, 28 + g, 13 + g, 0, 0, 6.283);
    c.ellipse(x - w, y - 5, 18 + g, 10 + g, 0, 0, 6.283);
    c.fill();
  }
  c.fillStyle = '#6d3f1c';
  c.fillRect(x - 12, y - 2, 6, 4);
  c.fillRect(x + 6, y + 4, 7, 4);
}

/** A cloth patch that waits for a blow. */
export function patchOn(c: Ctx, x: number, y: number, t: number): void {
  c.save();
  c.translate(x, y + Math.sin(t * 4) * 2);
  c.rotate(0.2);
  c.fillStyle = INK;
  c.fillRect(-13, -12, 26, 24);
  c.fillStyle = '#28c3a2';
  c.fillRect(-11, -10, 22, 20);
  c.strokeStyle = F;
  c.lineWidth = 2;
  c.setLineDash([4, 3]);
  c.strokeRect(-7, -6, 14, 12);
  c.setLineDash([]);
  c.restore();
}

/** How full the camel's two humps are. */
export function humps(c: Ctx, x: number, y: number, k: number): void {
  for (const i of [0, 1]) {
    const full = Math.max(0, Math.min(1, k * 2 - i));
    const px = x - 24 + i * 26;
    c.fillStyle = INK;
    c.fillRect(px, y, 22, 9);
    c.fillStyle = '#3b4358';
    c.fillRect(px + 2, y + 2, 18, 5);
    c.fillStyle = '#6fd3ff';
    c.fillRect(px + 2, y + 2, 18 * full, 5);
  }
}
