// Everything of "占线" that is painted into canvases before the engine puts it on the world: the
// blocks of the old portal page, its ground, and the people with a rim in the colour of their team.
import { T } from './words';
import { FONT } from '../../../shared/engine';
import { CAST } from '../../../shared/content/cast';
import type { Team } from './data';
import { H, HOME, NAMES, RUNWAY, Thing, W, WATER, World } from './world';

/** The player's team is always blue and the other one always red. Nothing else has these two colours. */
export const TEAM_COLOR = ['#1f7bff', '#ff2b2b'] as const;
export const FREE = '#e8ecf4', INK = '#0b0f1a';
/** On whose side one is: that one is blue on this page, whatever its number. */
let own: Team = 0;
export const setOwn = (team: Team): void => { own = team; };
export const hue = (team: Team): Team => (team === own ? 0 : 1);
export const colorOf = (team: Team | null): string => (team === null ? FREE : TEAM_COLOR[hue(team)]);

export function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, read = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  draw(c.getContext('2d', { willReadFrequently: read })!, c.width, c.height);
  return c;
}

/** Pixels for one cell of a wall. */
const PX = 40;
const TINTS = [['#1f6f63', '#7fd6c0'], ['#7a4a86', '#dcb1e6'], ['#8a5a1e', '#ffcf86'], ['#30685a', '#a9e0b0'], ['#6b5a3a', '#e6d3a0'], ['#5c4a92', '#c4b4f2']];
export type Look = 'picture' | 'list' | 'talk' | 'sale' | 'form';
export const LOOKS: Look[] = ['picture', 'list', 'sale', 'talk', 'list', 'form'];

/** One side of a building: a block of an old page, framed like a small window. `rnd` gives numbers from 0 to 1. */
export function front(len: number, tall: number, look: Look, rnd: () => number): HTMLCanvasElement {
  const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  return canvas(len * PX, tall * PX, (g, w, h) => {
    const [deep, light] = pick(TINTS), top = 36, foot = 20;
    // What the house says stands in its bar: below it are windows, and they would cut through it.
    let says = '';
    g.fillStyle = '#f4f1ea';
    g.fillRect(0, 0, w, h);
    g.textBaseline = 'middle';
    if (look === 'picture') {
      const sky = g.createLinearGradient(0, 0, w, h);
      sky.addColorStop(0, deep);
      sky.addColorStop(1, light);
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.beginPath(); g.arc(w * 0.72, h * 0.4, h * 0.09, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w + PX; x += PX * 1.3) g.lineTo(x, h * (0.45 + rnd() * 0.32));
      g.lineTo(w, h);
      g.fill();
    } else if (look === 'list') {
      // Columns of links, as portals had them.
      says = pick(T.heads);
      const cols = Math.max(1, Math.round(w / 120));
      for (let c = 0; c < cols; c++) for (let y = top + 12, n = 0; y < h - foot - 12; y += 18, n++) {
        const x = 14 + (c * (w - 20)) / cols;
        g.fillStyle = n % 5 ? '#8c93a8' : deep;
        g.fillRect(x, y, ((w - 20) / cols - 16) * (0.5 + rnd() * 0.5), 7);
      }
    } else if (look === 'talk') {
      for (let y = top + 10; y < h - foot - 36; y += 40) {
        g.fillStyle = pick(TINTS)[1];
        g.fillRect(12, y, 28, 28);
        g.fillStyle = '#55607a';
        g.fillRect(50, y + 2, Math.min(70, w - 62), 8);
        g.fillStyle = '#c3cad8';
        g.fillRect(50, y + 16, (w - 62) * (0.4 + rnd() * 0.6), 8);
      }
    } else if (look === 'form') {
      for (let y = top + 16; y < h - foot - 60; y += 44) {
        g.fillStyle = '#55607a';
        g.fillRect(16, y, 54, 7);
        g.fillStyle = '#fff';
        g.strokeStyle = '#8b93a5';
        g.lineWidth = 3;
        g.fillRect(16, y + 12, w - 32, 20);
        g.strokeRect(16, y + 12, w - 32, 20);
      }
      g.fillStyle = '#e5b93c';
      g.fillRect(16, h - foot - 38, Math.min(110, w - 32), 28);
      g.fillStyle = '#1c2333';
      g.font = `900 17px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(T.send, 16 + Math.min(110, w - 32) / 2, h - foot - 24, Math.min(100, w - 40));
    } else {
      g.fillStyle = deep;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.28;
      g.fillStyle = light;
      for (let x = -h; x < w; x += 60) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineTo(x + h + 9, 0); g.lineTo(x + 9, h); g.fill(); }
      g.globalAlpha = 1;
      says = pick(['-50%', 'NEW', 'FREE', 'HOT']);
    }
    // The bar of an old window, and a foot of bricks.
    g.fillStyle = '#4d5a78';
    g.fillRect(0, 0, w, top - 6);
    for (let i = 0; i < 3; i++) { g.fillStyle = '#d5dbe8'; g.fillRect(w - 22 - i * 20, 8, 14, 14); }
    g.fillStyle = '#a8adba';
    g.fillRect(0, h - foot, w, foot);
    g.fillStyle = 'rgba(20,28,50,.28)';
    for (let x = 0; x < w; x += 20) g.fillRect(x, h - foot, 2, foot);
    g.textAlign = 'left';
    g.fillStyle = '#fff';
    g.font = `900 25px ${FONT}`;
    if (says) g.fillText(says, 12, top / 2 - 2, w - 90);
    g.strokeStyle = '#39435c';
    g.lineWidth = 5;
    g.strokeRect(0, 0, w, h);
  });
}

/** The roofs, quiet, because from above one sees them most of all. */
export const ROOFS = ['#8f9bb3', '#a3ab9c', '#b0a591', '#9c96b3'];
export const roof = (w: number, d: number, color: string): HTMLCanvasElement => canvas(w * 20, d * 20, (g, a, b) => {
  g.fillStyle = color;
  g.fillRect(0, 0, a, b);
  g.strokeStyle = 'rgba(255,255,255,.4)';
  g.lineWidth = 3;
  g.strokeRect(7, 7, a - 14, b - 14);
  g.fillStyle = 'rgba(20,28,50,.18)';
  g.fillRect(a * 0.3, b * 0.35, 18, 14);
});

/** One side of the lower things. */
export const side = (kind: Exclude<Thing, 'rubble'>, len: number, tall: number): HTMLCanvasElement => canvas(len * 72, tall * 72, (g, w, h) => {
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  if (kind === 'parcel') {
    g.fillStyle = '#d79a5a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b5793f'; g.fillRect(0, h - 9, w, 9);
    g.fillStyle = '#f3dcae'; g.fillRect(w / 2 - 7, 0, 14, h);
    g.fillStyle = '#fff'; g.fillRect(8, h * 0.5, 30, 21);
    g.fillStyle = '#1c2333';
    for (let i = 0; i < 5; i++) g.fillRect(11 + i * 5, h * 0.5 + 4, 2, 13);
  } else if (kind === 'button') {
    g.fillStyle = '#7b4fe0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#54309f'; g.fillRect(0, h - 10, w, 10);
    g.fillStyle = '#fff';
    g.font = `900 22px ${FONT}`;
    g.fillText(len > 1 ? T.enter : T.ok, w / 2, h * 0.45, w - 8);
  } else if (kind === 'wall') {
    // A bar to scroll with, laid on its side.
    g.fillStyle = '#c6ccd9'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8791a8'; g.fillRect(Math.min(40, w / 5), 14, w - Math.min(80, (w * 2) / 5), h - 28);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(Math.min(40, w / 5), 14, w - Math.min(80, (w * 2) / 5), 10);
    if (len > 1) {
      g.fillStyle = '#39435c';
      for (const [x, s] of [[20, 1], [w - 20, -1]]) { g.beginPath(); g.moveTo(x - 9 * s, h / 2); g.lineTo(x + 8 * s, h / 2 - 14); g.lineTo(x + 8 * s, h / 2 + 14); g.fill(); }
      for (let i = -1; i <= 1; i++) g.fillRect(w / 2 + i * 12 - 2, h / 2 - 20, 4, 40);
    }
  } else if (kind === 'cover') {
    // The barrier of a page that is still being built.
    g.fillStyle = '#ffd21f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a3145';
    for (let x = -h; x < w + h; x += 36) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 18, h); g.lineTo(x + 18 + h * 0.6, 0); g.lineTo(x + h * 0.6, 0); g.fill(); }
    g.fillStyle = '#f4f7ff'; g.fillRect(w * 0.06, h * 0.27, w * 0.88, h * 0.46);
    g.fillStyle = '#1c2333';
    g.font = `900 24px ${FONT}`;
    g.fillText(len > 1 ? T.building : '404', w / 2, h * 0.5, w * 0.8);
  } else {
    // A strip of pictures that takes turns.
    g.fillStyle = '#2f4a56'; g.fillRect(0, 0, w, h);
    for (let x = 0, n = 0; x < w; x += 144, n++) {
      const [a, b] = TINTS[(n + Math.round(len)) % TINTS.length], s = g.createLinearGradient(x, 0, x + 140, h);
      s.addColorStop(0, a);
      s.addColorStop(1, b);
      g.fillStyle = s;
      g.fillRect(x + 5, 9, Math.min(134, w - x - 10), h - 46);
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.fillRect(x + 16, 24, Math.min(56, w - x - 30), 10);
    }
    g.fillStyle = '#fff';
    for (let i = 0, n = Math.max(1, Math.round(len)); i < n; i++) { g.globalAlpha = i ? 0.45 : 1; g.fillRect(w / 2 - n * 8 + i * 16, h - 28, 10, 10); }
    g.globalAlpha = 1;
  }
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.strokeRect(0, 0, w, h);
});

/** The ground: lawn in the squares of a page, darker where it is low, streets, runways, and the starts of both teams. Rings of the points come on top. */
export const ground = (px: number, world: World): HTMLCanvasElement => canvas(W * px, H * px, (g, w, h) => {
  // The tint of the lawn follows the height, on a small picture that is then drawn large.
  const tint = canvas(W, H, (t) => {
    const d = t.createImageData(W, H);
    for (let c = 0; c < W * H; c++) {
      const y = world.ground((c % W) + 0.5, Math.floor(c / W) + 0.5), k = Math.max(0, Math.min(1, (y + 1) / 6)), wet = y < WATER;
      const v = wet ? [196, 184, 140] : [186 + k * 38, 212 + k * 14, 164 + k * 34];
      for (let i = 0; i < 3; i++) d.data[c * 4 + i] = v[i];
      d.data[c * 4 + 3] = 255;
    }
    t.putImageData(d, 0, 0);
  });
  g.drawImage(tint, 0, 0, w, h);
  g.strokeStyle = 'rgba(120,150,100,.2)';
  g.lineWidth = 1.5;
  for (let x = 0; x < w; x += px * 2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += px * 2) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.lineJoin = g.lineCap = 'round';
  const line = (p: [number, number][]): void => { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x * px, z * px) : g.moveTo(x * px, z * px))); g.stroke(); };
  for (const [color, wide] of [['#aab3c2', 5], ['#d9dee7', 4.4]] as const) for (const p of world.roads) { g.strokeStyle = color; g.lineWidth = wide * px; line(p); }
  for (const f of world.flags) { g.fillStyle = '#d9dee7'; g.beginPath(); g.arc(f.x * px, f.z * px, 5.6 * px, 0, 7); g.fill(); }
  g.setLineDash([px * 1.2, px * 0.9]);
  g.lineCap = 'butt';
  g.strokeStyle = '#fff';
  g.lineWidth = px * 0.16;
  for (const p of world.roads) line(p);
  g.setLineDash([]);
  for (const [a, b] of RUNWAY) {
    const top = Math.min(a[1], b[1]) - 3, long = Math.abs(a[1] - b[1]) + 6;
    g.fillStyle = '#9aa5b8';
    g.fillRect((a[0] - 2.6) * px, top * px, 5.2 * px, long * px);
    g.strokeStyle = '#fff';
    g.strokeRect((a[0] - 2.4) * px, (top + 0.2) * px, 4.8 * px, (long - 0.4) * px);
    g.fillStyle = '#fff';
    for (let z = top + 3; z < top + long - 3; z += 4) g.fillRect((a[0] - 0.12) * px, z * px, 0.24 * px, 2 * px);
  }
  HOME.forEach((r, t) => {
    g.fillStyle = colorOf(t as Team) + '33';
    g.fillRect(r.x * px, r.z * px, r.w * px, r.d * px);
    g.strokeStyle = colorOf(t as Team);
    g.lineWidth = px * 0.2;
    g.strokeRect(r.x * px, r.z * px, r.w * px, r.d * px);
    // Where the helicopter stands.
    const x = (t ? W - 12 : 12) * px, z = (t ? H - 33 : 33) * px;
    g.fillStyle = '#9aa5b8';
    g.beginPath(); g.arc(x, z, 3.2 * px, 0, 7); g.fill();
    g.strokeStyle = '#fff';
    g.beginPath(); g.arc(x, z, 2.7 * px, 0, 7); g.stroke();
  });
});
/** What a point shows on the ground: how far it reaches, and whose it is. */
export const reachRing = (color: string): HTMLCanvasElement => canvas(320, 320, (g) => {
  g.beginPath(); g.arc(160, 160, 152, 0, 7);
  g.fillStyle = color + (color === FREE ? '55' : '30');
  g.fill();
  g.lineWidth = 9;
  g.setLineDash([36, 23.7]);
  g.strokeStyle = color === FREE ? '#ffffff' : color;
  g.stroke();
});

/** A flag, shaped like a tab. */
export const cloth = (name: string, color: string): HTMLCanvasElement => canvas(200, 118, (g, w, h) => {
  g.beginPath();
  g.moveTo(5, h - 5); g.lineTo(5, 20); g.quadraticCurveTo(5, 5, 20, 5); g.lineTo(156, 5); g.quadraticCurveTo(172, 5, 179, 22); g.lineTo(w - 5, h - 5);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = color === FREE ? '#1c2333' : '#fff';
  g.font = `900 80px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, 90, 64);
});
/** The letter of a point, to be seen from anywhere. */
export const letter = (n: number, color: string): HTMLCanvasElement => canvas(72, 72, (g) => {
  g.fillStyle = color;
  g.beginPath(); g.roundRect(4, 4, 64, 64, 12); g.fill();
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = color === FREE ? '#1c2333' : '#fff';
  g.font = `900 48px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(NAMES[n], 36, 39);
});
/** Over the head: an arrow for one's own team, a diamond with a cross for the others, so that the shape alone tells them apart. The own squad has a yellow rim. */
export const mark = (team: Team, squad = false): HTMLCanvasElement => canvas(64, 64, (g) => {
  g.beginPath();
  if (team) { g.moveTo(32, 5); g.lineTo(59, 32); g.lineTo(32, 59); g.lineTo(5, 32); } else { g.moveTo(6, 12); g.lineTo(58, 12); g.lineTo(32, 55); }
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = squad ? 12 : 8;
  g.strokeStyle = squad ? '#ffe14d' : '#fff';
  g.stroke();
  g.fillStyle = TEAM_COLOR[team];
  g.fill();
  if (!team) return;
  g.lineWidth = 7;
  g.beginPath(); g.moveTo(23, 23); g.lineTo(41, 41); g.moveTo(41, 23); g.lineTo(23, 41); g.stroke();
});
/** Over a team-mate who is down and can still be helped up. */
export const help = (): HTMLCanvasElement => canvas(64, 64, (g) => {
  g.beginPath(); g.arc(32, 32, 26, 0, 7);
  g.fillStyle = TEAM_COLOR[0]; g.fill();
  g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.fillRect(27, 15, 10, 34); g.fillRect(15, 27, 34, 10);
});
/** On the ground: a shadow within a ring. */
export const ring = (color: string, wide = 11): HTMLCanvasElement => canvas(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 8, 64, 64, 58);
  r.addColorStop(0, 'rgba(20,28,50,.5)');
  r.addColorStop(1, 'rgba(20,28,50,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  g.lineWidth = wide;
  g.strokeStyle = color;
  g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke();
});
export const glow = (color: string): HTMLCanvasElement => canvas(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, '#ffffff');
  r.addColorStop(0.45, color);
  r.addColorStop(0.8, color + 'cc');
  r.addColorStop(1, color + '00');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});

export const FRAME = { w: 64, h: 104, foot: 100, neck: 49, top: 48, low: 30, views: 5, frames: 4 };

/**
 * One hero in the colour of the team: seen from the front, from the front and the side, from the side, from the
 * back and the side, and from the back, each standing, with two steps and the blow. Head and legs are of its own, but
 * all are as wide and as tall, so that nobody is easier to hit than another. The sheet is made by games/busyline/tools/folk.py.
 */
export function figure(sheet: CanvasImageSource, hero: number, team: string): HTMLCanvasElement {
  const { w, h, foot, neck, top, low, views, frames } = FRAME, all = views * frames, cut = foot - low, tall = h - cut;
  // Below the bodies are the heads, and below those the legs: three frames each, because the blow stands still.
  const legs = h + Math.ceil((CAST.length * views) / all) * top;
  const whole = canvas(w * all, h, (g) => {
    g.drawImage(sheet, 0, 0, w * all, h, 0, 0, w * all, h);
    const band = g.getImageData(0, 0, w * all, h), d = band.data, tones = [team, furOf(sheet, hero)].map((c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; });
    for (let i = 0; i < d.length; i += 4) {
      // Magenta is cloth in the colour of the team, cyan is fur; how bright it is says how much light falls there.
      const tone = d[i] === d[i + 2] && d[i + 1] < d[i] * 0.2 ? tones[0] : d[i + 1] === d[i + 2] && d[i] < d[i + 1] * 0.2 ? tones[1] : null, light = d[i + 2] / 214;
      if (tone) for (let k = 0; k < 3; k++) d[i + k] = tone[k] * light;
    }
    g.putImageData(band, 0, 0);
    for (let i = 0; i < all; i++) {
      const leg = (hero * views + Math.floor(i / frames)) * 3 + (i % frames) % 3;
      g.clearRect(i * w, cut, w, tall);
      g.drawImage(sheet, (leg % all) * w, legs + Math.floor(leg / all) * tall, w, tall, i * w, cut, w, tall);
      const at = hero * views + Math.floor(i / frames), step = i % frames === 1 || i % frames === 2 ? 1 : 0;
      g.drawImage(sheet, (at % all) * w, h + Math.floor(at / all) * top, w, top, i * w, foot - neck - top + step, w, top);
    }
  }, true);
  const flat = canvas(w * all, h, (g, a, b) => { g.drawImage(whole, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = team; g.fillRect(0, 0, a, b); });
  return canvas(w * all, h, (g) => {
    // Clipped frame by frame, or the rim of one would show at the edge of the next.
    for (let i = 0; i < all; i++) {
      g.save();
      g.beginPath();
      g.rect(i * w, 0, w, h);
      g.clip();
      for (const [x, y] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) g.drawImage(flat, i * w, 0, w, h, i * w + x, y, w, h);
      g.restore();
    }
    g.drawImage(whole, 0, 0);
  });
}
/** The colour that covers most of a hero, for the paws. It stands in the last line of the sheet. */
export function furOf(sheet: CanvasImageSource, hero: number): string {
  const [r, g, b] = canvas(1, 1, (c) => c.drawImage(sheet, hero, (sheet as HTMLImageElement).naturalHeight - 1, 1, 1, 0, 0, 1, 1), true).getContext('2d')!.getImageData(0, 0, 1, 1).data;
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

/** The map from straight above, for the corner of the screen and for choosing where to come back. */
export const plan = (k: number, world: World): HTMLCanvasElement => canvas(W * k, H * k, (g, w, h) => {
  g.drawImage(canvas(W, H, (t) => {
    const d = t.createImageData(W, H);
    for (let c = 0; c < W * H; c++) {
      const y = world.ground((c % W) + 0.5, Math.floor(c / W) + 0.5), v = y < WATER ? [46, 110, 122] : [44 + y * 7, 58 + y * 8, 86 + y * 8];
      for (let i = 0; i < 3; i++) d.data[c * 4 + i] = v[i];
      d.data[c * 4 + 3] = 255;
    }
    t.putImageData(d, 0, 0);
  }), 0, 0, w, h);
  g.strokeStyle = '#5b6a8c';
  g.lineWidth = 3 * k;
  g.lineJoin = 'round';
  for (const p of world.roads) { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x * k, z * k) : g.moveTo(x * k, z * k))); g.stroke(); }
  HOME.forEach((r, t) => { g.fillStyle = colorOf(t as Team) + '55'; g.fillRect(r.x * k, r.z * k, r.w * k, r.d * k); });
  // The higher a house, the lighter.
  for (const c of world.houses) if (c.floors) { g.fillStyle = ['#6d7b9e', '#8290b2', '#96a3c2', '#abb7d1', '#c2ccdf'][c.floors - 1]; g.fillRect(c.x * k, c.z * k, c.w * k, c.d * k); }
  for (const c of world.pieces) if (!c.gone) { g.fillStyle = c.h > 1.5 ? '#7785a8' : '#4e5c7d'; g.fillRect(c.x * k, c.z * k, c.w * k, c.d * k); }
});
