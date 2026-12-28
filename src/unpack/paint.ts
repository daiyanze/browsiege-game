// Everything that is painted into canvases before it goes onto the 3D shapes: the walls of the
// page, its floor, the covers, and the people with a rim in the colour of their team.
import { picOf } from './arsenal';
import type { GunId } from './data';
import * as THREE from 'three';
import { H, SITES, W, map } from './map';
import type { CoverKind } from './maps';

export const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","WenQuanYi Zen Hei",system-ui,sans-serif';
/** The player's team is always blue and the other one always red, whichever side they are on. Nothing else on the map has these two colours. */
export const TEAM_COLOR = ['#1f7bff', '#ff2b2b'] as const;

export function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, read = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  draw(c.getContext('2d', { willReadFrequently: read })!, c.width, c.height);
  return c;
}
export function texture(c: HTMLCanvasElement, crisp = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (crisp) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  return t;
}

const PX = 64;
export type Panel = 'picture' | 'text' | 'talk' | 'sale';

/** One element of the page, as tall as a wall. `rnd` gives numbers from 0 to 1. */
export function panel(len: number, tall: number, kind: Panel, rnd: () => number): HTMLCanvasElement {
  const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  return canvas(len * PX, tall * PX, (g, w, h) => {
    const { tints, paper, foot } = map.theme, [deep, light] = pick(tints), pad = 18;
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);
    if (kind === 'picture') {
      const sky = g.createLinearGradient(0, 0, w, h);
      sky.addColorStop(0, deep);
      sky.addColorStop(1, light);
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.beginPath();
      g.arc(w * 0.72, h * 0.26, h * 0.11, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.28)';
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += PX * 1.4) g.lineTo(x, h * (0.38 + rnd() * 0.34));
      g.lineTo(w, h);
      g.fill();
    } else if (kind === 'text') {
      g.fillStyle = '#1c2333';
      g.font = `bold 34px ${FONT}`;
      g.fillText(pick(['今日热门', '相关推荐', '编辑精选', '新品上架']), pad, 52, w - pad * 2);
      g.fillStyle = '#c3cad8';
      for (let y = 76; y < h - 50; y += 22) g.fillRect(pad, y, (w - pad * 2) * (0.62 + rnd() * 0.38), 9);
    } else if (kind === 'talk') {
      for (let y = 16; y < h - 60; y += 50) {
        g.fillStyle = pick(tints)[1];
        g.beginPath();
        g.arc(pad + 16, y + 18, 15, 0, 7);
        g.fill();
        g.fillStyle = '#55607a';
        g.fillRect(pad + 42, y + 4, Math.min(70, w - pad * 2 - 42), 9);
        g.fillStyle = '#c3cad8';
        g.fillRect(pad + 42, y + 20, (w - pad * 2 - 50) * (0.4 + rnd() * 0.6), 9);
      }
    } else {
      g.fillStyle = deep;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.font = `bold 46px ${FONT}`;
      g.fillText(pick(['-50%', 'NEW', 'SALE']), w / 2, h * 0.38);
      g.fillStyle = '#ffe14d';
      g.fillRect(w / 2 - 68, h * 0.48, 136, 40);
      g.fillStyle = '#1c2333';
      g.font = `bold 22px ${FONT}`;
      g.fillText('立即购买', w / 2, h * 0.48 + 28);
    }
    // The brick foot that page elements have in the city.
    g.fillStyle = foot[1];
    g.fillRect(0, h - 28, w, 28);
    g.fillStyle = foot[0];
    g.fillRect(0, h - 28, w, 4);
    g.fillStyle = 'rgba(20,28,50,.28)';
    for (let x = 0; x < w; x += 20) g.fillRect(x, h - 24, 2, 24);
    g.strokeStyle = '#8b93a5';
    g.lineWidth = 5;
    g.strokeRect(0, 0, w, h);
  });
}

export const floor = (): HTMLCanvasElement => canvas(W * 48, H * 48, (g, w, h) => {
  g.fillStyle = map.theme.floor;
  g.fillRect(0, 0, w, h);
  g.fillStyle = map.theme.line;
  for (let x = 0; x < w; x += 96) g.fillRect(x, 0, 2, h);
  for (let y = 0; y < h; y += 96) g.fillRect(0, y, w, 2);
  for (const [name, r] of Object.entries(SITES)) {
    g.fillStyle = 'rgba(224,150,0,.2)';
    g.fillRect(r.x * 48, r.z * 48, r.w * 48, r.d * 48);
    g.strokeStyle = '#c98500';
    g.lineWidth = 7;
    g.setLineDash([26, 16]);
    g.strokeRect(r.x * 48, r.z * 48, r.w * 48, r.d * 48);
    g.fillStyle = '#c98500';
    g.font = `bold 130px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(name, (r.x + r.w / 2) * 48, (r.z + r.d / 2) * 48 + 46);
  }
  // The way to the sites, painted on the ground of the start and the crossings.
  g.fillStyle = map.theme.sign;
  g.font = `bold 44px ${FONT}`;
  for (const [s, x, z] of map.signs) g.fillText(s, x * 48, z * 48);
});

export const coverSide = (len: number, tall: number, kind: CoverKind): HTMLCanvasElement => canvas(len * 96, tall * 96, (g, w, h) => {
  if (kind === 'parcel') {
    g.fillStyle = '#d79a5a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#b5793f';
    g.fillRect(0, h - 12, w, 12);
    g.fillStyle = '#f3dcae';
    g.fillRect(w / 2 - 9, 0, 18, h);
    g.fillStyle = '#fff';
    g.fillRect(10, h * 0.5, 40, 28);
    g.fillStyle = '#1c2333';
    for (let i = 0; i < 6; i++) g.fillRect(14 + i * 6, h * 0.5 + 5, 3, 18);
  } else if (kind === 'banner') {
    // A strip of slides, with the arrow and the dots of a carousel.
    const [deep, light] = map.theme.tints[Math.round(len * 3) % map.theme.tints.length];
    g.fillStyle = deep;
    g.fillRect(0, 0, w, h);
    for (let x = 0, n = 0; x < w; x += 192, n++) {
      const [a, b] = map.theme.tints[(n + Math.round(len)) % map.theme.tints.length];
      const s = g.createLinearGradient(x, 0, x + 180, h);
      s.addColorStop(0, a);
      s.addColorStop(1, b);
      g.fillStyle = s;
      g.fillRect(x + 6, 12, Math.min(180, w - x - 12), h - 64);
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.fillRect(x + 22, 30, 74, 13);
      g.fillRect(x + 22, 52, 46, 9);
    }
    g.fillStyle = light;
    for (let i = 0, n = Math.max(1, Math.round(len)); i < n; i++) { g.globalAlpha = i ? 0.45 : 1; g.fillRect(w / 2 - n * 11 + i * 22, h - 40, 13, 13); }
    g.globalAlpha = 1;
    g.fillStyle = '#1c2333';
    g.fillRect(0, h - 16, w, 16);
  } else {
    g.fillStyle = '#7b4fe0';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#54309f';
    g.fillRect(0, h - 14, w, 14);
    g.fillStyle = '#fff';
    g.font = `bold 30px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(len > 1 ? '加入购物车' : '确定', w / 2, h * 0.55);
  }
  g.strokeStyle = '#0b0f1a';
  g.lineWidth = 5;
  g.strokeRect(0, 0, w, h);
});

/** The bomb: a folder with a zip, whose bar fills while it unpacks. */
export const zipFace = (full: number): HTMLCanvasElement => canvas(96, 72, (g, w, h) => {
  g.fillStyle = '#ffcf4d';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#d99a1c';
  g.fillRect(0, 0, w, 8);
  g.fillStyle = '#5b4313';
  for (let y = 4; y < h - 22; y += 8) g.fillRect(w / 2 - (y % 16 < 8 ? 8 : 0), y, 8, 5);
  g.fillStyle = '#1c2333';
  g.fillRect(10, h - 22, w - 20, 14);
  g.fillStyle = full > 0.75 ? '#ff4d4d' : '#5dff8f';
  g.fillRect(12, h - 20, (w - 24) * full, 10);
  g.strokeStyle = '#0b0f1a';
  g.lineWidth = 5;
  g.strokeRect(0, 0, w, h);
});

export const letter = (s: string, color: string): HTMLCanvasElement => canvas(128, 128, (g) => {
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(6, 6, 116, 116, 20);
  g.fill();
  g.fillStyle = '#fff';
  g.font = `bold 88px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(s, 64, 95);
});
/** Over the head: an arrow for one's own team, a diamond with a cross for the others, so that the shape alone tells them apart. */
export const teamMark = (team: 0 | 1): HTMLCanvasElement => canvas(64, 64, (g) => {
  g.beginPath();
  if (team) { g.moveTo(32, 4); g.lineTo(60, 32); g.lineTo(32, 60); g.lineTo(4, 32); } else { g.moveTo(5, 12); g.lineTo(59, 12); g.lineTo(32, 56); }
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 8;
  g.strokeStyle = '#fff';
  g.stroke();
  g.fillStyle = TEAM_COLOR[team];
  g.fill();
  if (!team) return;
  g.lineWidth = 7;
  g.beginPath(); g.moveTo(23, 23); g.lineTo(41, 41); g.moveTo(41, 23); g.lineTo(23, 41); g.stroke();
});
/** On the ground: a shadow within a ring. */
export const teamRing = (team: 0 | 1): HTMLCanvasElement => canvas(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 8, 64, 64, 60);
  r.addColorStop(0, 'rgba(20,28,50,.5)');
  r.addColorStop(1, 'rgba(20,28,50,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  g.lineWidth = 11;
  g.strokeStyle = TEAM_COLOR[team];
  g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke();
});

export const FRAME = { w: 58, h: 68, foot: 64 };

/** Rows of a frame that the vest covers. */
const VEST = [45, 57];

/** One hero's twelve frames with a rim and a vest in the colour of the team: down, right and up, each with 0 1 2 and the blow. */
export function figure(sheet: CanvasImageSource, row: number, rim: string): HTMLCanvasElement {
  const { w, h } = FRAME;
  const cut = canvas(w * 12, h, (g) => g.drawImage(sheet, 0, row * h, w * 12, h, 0, 0, w * 12, h));
  const flat = canvas(w * 12, h, (g, a, b) => { g.drawImage(cut, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = rim; g.fillRect(0, 0, a, b); });
  return canvas(w * 12, h, (g) => {
    // Clipped frame by frame, or the rim of one would show at the edge of the next.
    for (let i = 0; i < 12; i++) {
      g.save();
      g.beginPath();
      g.rect(i * w, 0, w, h);
      g.clip();
      for (const [x, y] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) g.drawImage(flat, i * w, 0, w, h, i * w + x, y, w, h);
      g.restore();
    }
    // The vest keeps the dark lines and the shades of what it covers.
    const c = cut.getContext('2d')!, band = c.getImageData(0, VEST[0], w * 12, VEST[1] - VEST[0]), d = band.data;
    const n = parseInt(rim.slice(1), 16), tone = [n >> 16, (n >> 8) & 255, n & 255];
    for (let i = 0; i < d.length; i += 4) {
      const light = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
      if (d[i + 3] > 128 && light > 0.16) for (let k = 0; k < 3; k++) d[i + k] = tone[k] * (0.72 + light * 0.4);
    }
    c.putImageData(band, 0, VEST[0]);
    g.drawImage(cut, 0, 0);
  });
}

/** The colour that covers most of a figure, for its paws. */
export function furOf(fig: HTMLCanvasElement): string {
  const d = fig.getContext('2d')!.getImageData(0, 24, FRAME.w, 40).data, n = new Map<number, number>();
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128 && d[i] + d[i + 1] + d[i + 2] > 130) { const c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; n.set(c, (n.get(c) ?? 0) + 1); }
  const best = [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0x888888;
  return '#' + best.toString(16).padStart(6, '0');
}

const solids = new Map<string, THREE.BufferGeometry>();
export const paintMat = new THREE.MeshLambertMaterial({ vertexColors: true });

/** A weapon's pixel picture from the popup tide, each pixel grown into a block. It points along x. */
export function solid(id: string, inked = true): THREE.BufferGeometry {
  const key = id + inked;
  const known = solids.get(key);
  if (known) return known;
  const img = picOf(id as GunId).img, { width: w, height: h } = img;
  const d = img.getContext('2d')!.getImageData(0, 0, w, h).data;
  const color = new THREE.Color();
  // Depth of each pixel. The dark rim is thinner than what it surrounds.
  const depth = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= w || y >= h) return 0;
    const o = (y * w + x) * 4;
    if (d[o + 3] < 128) return 0;
    return d[o] + d[o + 1] + d[o + 2] < 60 ? (inked ? 1.3 : 0) : 2.2;
  };
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  const quad = (a: number[], b: number[], c: number[], e: number[], n: number[]): void => {
    for (const v of [a, b, c, a, c, e]) { pos.push(...v); nor.push(...n); col.push(color.r, color.g, color.b); }
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = depth(x, y);
      if (!t) continue;
      const o = (y * w + x) * 4;
      color.setRGB(d[o] / 255, d[o + 1] / 255, d[o + 2] / 255, THREE.SRGBColorSpace);
      const l = x - w / 2, r = l + 1, u = h / 2 - y, b = u - 1;
      quad([l, b, t], [r, b, t], [r, u, t], [l, u, t], [0, 0, 1]);
      quad([r, b, -t], [l, b, -t], [l, u, -t], [r, u, -t], [0, 0, -1]);
      if (depth(x + 1, y) < t) quad([r, b, t], [r, b, -t], [r, u, -t], [r, u, t], [1, 0, 0]);
      if (depth(x - 1, y) < t) quad([l, b, -t], [l, b, t], [l, u, t], [l, u, -t], [-1, 0, 0]);
      if (depth(x, y - 1) < t) quad([l, u, t], [r, u, t], [r, u, -t], [l, u, -t], [0, 1, 0]);
      if (depth(x, y + 1) < t) quad([l, b, -t], [r, b, -t], [r, b, t], [l, b, t], [0, -1, 0]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  solids.set(key, g);
  return g;
}
export const picture = (id: string): HTMLCanvasElement => picOf(id as GunId).img;
