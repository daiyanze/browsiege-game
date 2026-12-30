// All art is drawn in code as small pixel sprites, then cached on offscreen canvases.
// The camera looks down at a slant: people stand upright and are drawn once per facing,
// anchored at their feet. Cars turn freely, so they are small voxel models that get
// projected for each of 32 headings.
import { NpcKind } from './types';
import { ART_CHARS, PlayerArt } from './pack';
import { PLAYER_ART } from './generated/player-art';

const S = 2; // screen pixels per sprite pixel

type Px = (x: number, y: number, w: number, h: number, c: string) => void;

function make(w: number, h: number, draw: (px: Px) => void): HTMLCanvasElement {
  const raw = document.createElement('canvas');
  raw.width = w * S;
  raw.height = h * S;
  const c = raw.getContext('2d')!;
  draw((x, y, pw, ph, col) => {
    c.fillStyle = col;
    c.fillRect(x * S, y * S, pw * S, ph * S);
  });
  // Dark outline so sprites read on both light and dark pages.
  const out = document.createElement('canvas');
  out.width = raw.width + 4;
  out.height = raw.height + 4;
  const o = out.getContext('2d')!;
  for (const [dx, dy] of [[0, 2], [4, 2], [2, 0], [2, 4], [1, 1], [3, 1], [1, 3], [3, 3]]) o.drawImage(raw, dx, dy);
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = '#0b0f1a';
  o.fillRect(0, 0, out.width, out.height);
  o.globalCompositeOperation = 'source-over';
  o.drawImage(raw, 2, 2);
  return out;
}

const ART_PX = 4; // canvas pixels per art pixel; the frame is scaled to its real size when drawn

// Turns one frame of palette-indexed text (see build.mjs) into a canvas.
function fromArt(rows: string[], palette: string[]): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = rows[0].length * ART_PX;
  cv.height = rows.length * ART_PX;
  const c = cv.getContext('2d')!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      let n = 1;
      while (x + n < row.length && row[x + n] === ch) n++;
      if (ch !== '.') {
        c.fillStyle = palette[ART_CHARS.indexOf(ch)];
        c.fillRect(x * ART_PX, y * ART_PX, n * ART_PX, ART_PX);
      }
      x += n;
    }
  });
  return cv;
}

export type Dir = 'down' | 'right' | 'left' | 'up';

/** Facing for an angle. The previous facing sticks a little so it does not flicker on diagonals. */
export function dirOf(angle: number, prev: Dir | undefined): Dir {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  if (prev) {
    const along = prev === 'right' ? c : prev === 'left' ? -c : prev === 'down' ? s : -s;
    if (along > 0.6) return prev;
  }
  return Math.abs(c) > Math.abs(s) ? (c > 0 ? 'right' : 'left') : s > 0 ? 'down' : 'up';
}

export interface PlayerPose {
  img: HTMLCanvasElement;
  // Where to draw the frame around the point between the player's feet.
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

interface Pal {
  body: string;
  body2: string;
  hair: string;
  skin: string;
  leg: string;
  shoe: string;
  mark?: string;
  cap?: string;
  mohawk?: string;
  shades?: boolean;
}

// People are drawn facing down, up or right. Left is the mirror image of right.
function person(p: Pal, d: Dir, frame: number): HTMLCanvasElement {
  const side = d === 'right' || d === 'left';
  const dark = '#1b1b22';
  return make(12, 21, (px) => {
    const a = frame === 1 ? 1 : 0;
    const b = frame === 2 ? 1 : 0;
    if (side) {
      const spread = frame ? 1 : 0;
      px(4 - spread, 16, 2, 4 - a, p.leg);
      px(6 + spread, 16, 2, 4 - b, p.leg);
      px(4 - spread, 19 - a, 3, 1, p.shoe);
      px(6 + spread, 19 - b, 3, 1, p.shoe);
    } else {
      px(3, 16, 3, 4 - a, p.leg);
      px(6, 16, 3, 4 - b, p.leg);
      px(3, 19 - a, 3, 1, p.shoe);
      px(6, 19 - b, 3, 1, p.shoe);
    }
    px(2, 10, 8, 7, p.body);
    px(2, 15, 8, 1, p.body2);
    if (side) {
      const swing = frame === 1 ? 1 : frame === 2 ? -1 : 0;
      px(5 + swing, 11, 3, 4, p.body2);
      px(5 + swing, 15, 3, 1, p.skin);
    } else {
      px(0, 10, 2, 5 - a, p.body2);
      px(10, 10, 2, 5 - b, p.body2);
      px(0, 15 - a, 2, 1, p.skin);
      px(10, 15 - b, 2, 1, p.skin);
    }
    px(1, 3, 10, 6, p.skin);
    px(2, 9, 8, 1, p.skin);
    px(1, 1, 10, d === 'up' ? 7 : 3, p.hair);
    px(2, 0, 8, 1, p.hair);
    if (d === 'down') {
      px(1, 3, 1, 3, p.hair);
      px(10, 3, 1, 3, p.hair);
      if (p.shades) {
        px(2, 5, 8, 2, '#1b1030');
        px(3, 5, 1, 1, '#ffffff');
      } else {
        px(3, 5, 2, 3, dark);
        px(7, 5, 2, 3, dark);
        px(3, 5, 1, 1, '#ffffff');
        px(7, 5, 1, 1, '#ffffff');
      }
      if (p.mark) px(7, 11, 2, 2, p.mark);
    } else if (side) {
      px(1, 3, 4, 5, p.hair);
      if (p.shades) px(7, 5, 4, 2, '#1b1030');
      else px(8, 5, 2, 3, dark);
    }
    if (p.cap) {
      px(1, 0, 10, 3, p.cap);
      px(side ? 5 : 1, 3, side ? 7 : 10, 1, d === 'up' ? p.cap : '#10182c');
      if (d !== 'up' && p.mark) px(side ? 8 : 5, 1, 2, 1, p.mark);
    }
    if (p.mohawk) {
      px(1, 1, 10, d === 'up' ? 6 : 2, p.skin);
      px(5, 0, 2, d === 'up' ? 8 : 4, p.mohawk);
      px(4, 0, 4, 2, p.mohawk);
    }
  });
}

function bot(body: string, eye: string, d: Dir, frame: number): HTMLCanvasElement {
  return make(12, 20, (px) => {
    const a = frame === 1 ? 1 : 0;
    const b = frame === 2 ? 1 : 0;
    px(5, 0, 2, 2, '#aab3c5');
    px(3, 16, 2, 4 - a, '#39414f');
    px(7, 16, 2, 4 - b, '#39414f');
    px(1, 2, 10, 8, body);
    if (d === 'up') {
      px(3, 4, 6, 1, '#39414f');
      px(3, 6, 6, 1, '#39414f');
    } else {
      px(2, 3, 8, 6, '#1b2130');
      if (d === 'down') px(3, 5, 2, 2, eye);
      px(7, 5, 2, 2, eye);
    }
    px(3, 10, 6, 6, body);
    px(3, 14, 6, 2, '#7d879a');
    px(1, 11 + a, 2, 4, '#39414f');
    px(9, 11 + b, 2, 4, '#39414f');
  });
}

function mirror(img: HTMLCanvasElement): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = img.width;
  cv.height = img.height;
  const c = cv.getContext('2d')!;
  c.translate(img.width, 0);
  c.scale(-1, 1);
  c.drawImage(img, 0, 0);
  return cv;
}

// ---- cars -------------------------------------------------------------------

export const CAR_HEADINGS = 32;
const CAR_L = 26; // length, width and height of the model in sprite pixels
const CAR_W = 13;
const CAR_H = 10;

/** Colour of one voxel, or null for air. u runs from tail to nose, v from left to right, z upwards. */
function carVoxel(u: number, v: number, z: number, body: string, roof: string): string | null {
  if (u < 0 || v < 0 || u >= CAR_L || v >= CAR_W) return null;
  const edgeV = v === 0 || v === CAR_W - 1;
  const corner = (u === 0 || u === CAR_L - 1) && edgeV;
  if (z < 4) {
    const wheel = (u >= 3 && u <= 7) || (u >= 18 && u <= 22);
    if (wheel && (v < 2 || v >= CAR_W - 2)) return edgeV && z === 2 && (u === 5 || u === 20) ? '#aab3c5' : '#151821';
    if (z < 2) return null;
  }
  if (z < 6) {
    if (corner) return null;
    if (z === 4 && u === CAR_L - 1 && (v < 4 || v >= CAR_W - 4)) return '#fff6a8';
    if (z === 4 && u === 0 && (v < 4 || v >= CAR_W - 4)) return '#ff5a5a';
    if (z === 3 && (u === 0 || u === CAR_L - 1)) return '#c9d2e6';
    return z < 4 ? roof : body;
  }
  // The cabin narrows towards the roof.
  const back = z < 8 ? 4 : 6;
  const front = z < 8 ? 19 : 17;
  if (u < back || u > front || edgeV) return null;
  if (z === CAR_H - 1) return body;
  const pillar = (u === back || u === front || u === 11) && (v === 1 || v === CAR_W - 2);
  return pillar ? body : '#9fe8ff';
}

// Looks along the slanted view line of every sprite pixel, from the ground up. The highest
// voxel on that line is the one the camera sees.
function carSprite(body: string, roof: string, heading: number): HTMLCanvasElement {
  const ang = (heading / CAR_HEADINGS) * Math.PI * 2;
  // Rounded so that the straight headings stay perfectly symmetrical.
  const ca = Math.round(Math.cos(ang) * 1e6) / 1e6;
  const sa = Math.round(Math.sin(ang) * 1e6) / 1e6;
  const R = 15;
  return make(R * 2, R * 2 + CAR_H, (px) => {
    for (let y = 0; y < R * 2 + CAR_H; y++) {
      for (let x = 0; x < R * 2; x++) {
        for (let z = CAR_H - 1; z >= 0; z--) {
          const gx = x + 0.5 - R;
          const gy = y + 0.5 - CAR_H + z - R;
          const u = Math.floor(gx * ca + gy * sa + CAR_L / 2);
          const v = Math.floor(-gx * sa + gy * ca + CAR_W / 2);
          const col = carVoxel(u, v, z, body, roof);
          if (!col) continue;
          const above = z < CAR_H - 1 && carVoxel(u, v, z + 1, body, roof) !== null;
          px(x, y, 1, 1, col[0] === '#' ? shade(col, above ? 0.82 : z === CAR_H - 1 ? 1.12 : 1) : col);
          break;
        }
      }
    }
  });
}

const SKINS = ['#f2c9a0', '#e0a878', '#c68a5b', '#8d5a3b'];
const SHIRTS = ['#e86a5c', '#5c9de8', '#63c77a', '#e8c15c', '#b07ae8', '#e88fb8', '#5cc9c9', '#f2f2f2', '#8a93a6'];
const HAIRS = ['#2b2118', '#5a3a22', '#c9a24a', '#1a1a1f', '#8a8f99', '#b5482f'];
const CAR_COLORS: [string, string][] = [
  ['#e0483c', '#b6372e'], ['#3c8fe0', '#2e70b6'], ['#f2c230', '#caa022'], ['#4fbf6b', '#3c9a54'], ['#ececf2', '#c5c7d1'], ['#7d5ce0', '#6247b6'],
];

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

const MOD: Pal = { body: '#2f5fd0', body2: '#2448a3', hair: '#16233f', skin: '#e0a878', leg: '#1b2747', shoe: '#10141f', cap: '#2f5fd0', mark: '#ffe14d' };
const ADMIN: Pal = { body: '#2a2d3a', body2: '#1b1d27', hair: '#c42b2b', skin: '#e0a878', leg: '#1b1d27', shoe: '#10141f', mark: '#ffffff', shades: true };
const GOON: Pal = { body: '#ff3d9a', body2: '#c92876', hair: '#f2c9a0', skin: '#f2c9a0', leg: '#3a1a48', shoe: '#1b1024', mohawk: '#ffe14d', shades: true };

export class Sprites {
  private cache = new Map<string, HTMLCanvasElement>();
  private playerArt: PlayerArt = PLAYER_ART;
  private playerFrames: HTMLCanvasElement[] | null = null;
  private flashes = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
  readonly carCount = CAR_COLORS.length;

  private get(key: string, build: () => HTMLCanvasElement): HTMLCanvasElement {
    let img = this.cache.get(key);
    if (!img) this.cache.set(key, (img = build()));
    return img;
  }

  /** Changes how the player looks. */
  wear(art: PlayerArt): void {
    this.playerArt = art;
    this.playerFrames = null;
  }

  // The player's art comes from shared/assets/player (see shared/assets/README.md) or from an art pack.
  player(dir: Dir, moving: boolean, walk: number, swinging: boolean): PlayerPose {
    const art = this.playerArt;
    if (!this.playerFrames) this.playerFrames = art.frames.map((rows) => fromArt(rows, art.palette));
    const set = art.dirs[dir];
    const i = swinging ? set.attack : moving ? set.walk[Math.floor(walk * 8) % set.walk.length] : set.idle;
    const k = art.scale;
    return { img: this.playerFrames[i], dx: -art.anchor[0] * k, dy: -art.anchor[1] * k, dw: art.w * k, dh: art.h * k };
  }

  npc(kind: NpcKind, look: number, dir: Dir, frame: number): HTMLCanvasElement {
    if (dir === 'left') return this.get(`L${kind}${this.look(kind, look)}${frame}`, () => mirror(this.npc(kind, look, 'right', frame)));
    const id = `${kind}${this.look(kind, look)}${dir}${frame}`;
    return this.get(id, () => {
      switch (kind) {
        case 'mod':
          return person(MOD, dir, frame);
        case 'admin':
          return person(ADMIN, dir, frame);
        case 'goon':
          return person(GOON, dir, frame);
        case 'target':
          return bot('#8f5cf0', '#ff4d4d', dir, frame);
        case 'bot':
          return bot(['#aab3c5', '#c9c29a', '#9ac9b4'][look % 3], '#5dff8f', dir, frame);
        default: {
          const shirt = SHIRTS[look % SHIRTS.length];
          const skin = SKINS[(look >> 4) % SKINS.length];
          const hair = HAIRS[(look >> 7) % HAIRS.length];
          return person({ body: shirt, body2: shade(shirt, 0.78), hair, skin, leg: '#39415c', shoe: '#1b1f2c' }, dir, frame);
        }
      }
    });
  }

  /** A whitened copy, shown for a moment when someone is hit. */
  flash(img: HTMLCanvasElement): HTMLCanvasElement {
    let f = this.flashes.get(img);
    if (!f) {
      f = document.createElement('canvas');
      f.width = img.width;
      f.height = img.height;
      const c = f.getContext('2d')!;
      c.drawImage(img, 0, 0);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(255,255,255,.7)';
      c.fillRect(0, 0, f.width, f.height);
      this.flashes.set(img, f);
    }
    return f;
  }

  /** The part of `look` that changes a sprite, so equal looking people share one. */
  private look(kind: NpcKind, look: number): string {
    if (kind === 'bot') return String(look % 3) + '/';
    if (kind !== 'visitor') return '/';
    return `${look % SHIRTS.length}.${(look >> 4) % SKINS.length}.${(look >> 7) % HAIRS.length}/`;
  }

  /** Car sprite for a heading. The middle of the car's footprint is at (width / 2, height - width / 2). */
  car(color: number, angle: number): HTMLCanvasElement {
    const n = color % CAR_COLORS.length;
    const h = ((Math.round((angle / (Math.PI * 2)) * CAR_HEADINGS) % CAR_HEADINGS) + CAR_HEADINGS) % CAR_HEADINGS;
    return this.get(`car${n}/${h}`, () => carSprite(CAR_COLORS[n][0], CAR_COLORS[n][1], h));
  }
}
