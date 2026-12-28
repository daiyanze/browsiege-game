// One fixed canvas over the viewport draws every game entity. The page's DOM is never
// used for sprites, so the cost per frame does not depend on how big the page is.
//
// The camera looks down at a slant. The page lies flat and is the ground; people, cars and
// the walls below raised elements stand on it and are painted from back to front. Someone
// behind a block is partly hidden by it: the canvas lies above the page, so instead of
// painting the roof over them, the part of them that overlaps the roof is left out.
import { Block, Bullet, Car, COLORS, Decal, MTarget, Npc, Particle, Pickup, clamp, rectDist } from './types';
import { Dir, Sprites, dirOf } from './sprites';
import { Walls } from '../engine';
import { FACADE } from './facade';
import { World } from './world';
import { T } from '../i18n/game';

export interface PlayerView {
  x: number;
  y: number;
  angle: number;
  walk: number;
  moving: boolean;
  hitT: number;
  dead: boolean;
  weapon: number;
  fireT: number;
  swingT: number;
  car: Car | null;
  /** Passes over blocks, so none of them hides it. */
  flies?: boolean;
  /** Hard to see. */
  faint?: boolean;
  /** On its side, as if it were dead. */
  lies?: boolean;
  /** In the middle of a jump, so many px above its shadow. */
  lift?: number;
}

/** What a game mode adds to the picture. All positions are page coordinates. */
export interface ModeLayer {
  /** Marks on the ground, below everything that stands. */
  ground(c: CanvasRenderingContext2D): void;
  /** Things that stand on the ground or hover over it. They are sorted with walls and people. */
  standing(
    add: (x: number, y: number, half: number, tall: number, flies: boolean, draw: (c: CanvasRenderingContext2D, flash: (img: HTMLCanvasElement) => HTMLCanvasElement) => void) => void,
  ): void;
  /** Shots and swings, over everything that stands. */
  above(c: CanvasRenderingContext2D): void;
}

export interface View {
  time: number;
  world: World;
  player: PlayerView;
  npcs: Npc[];
  cars: Car[];
  bullets: Bullet[];
  pickups: Pickup[];
  particles: Particle[];
  decals: Decal[];
  target: MTarget | null;
  checkpoints: { pts: MTarget[]; i: number } | null;
  focus: Block | null;
  holdProg: number;
  nextPortal: Block | null;
  /** Set while a mode other than the city runs. City-only hints are left out then. */
  layer: ModeLayer | null;
}

/** Hands, guns and bullets are this far above the ground. */
export const HAND_Z = 16;
/** From the middle of someone's footprint to the lower edge of their sprite. */
const FOOT = 8;

interface Standing {
  /** Where it touches the ground. Things further down the page are nearer to the camera. */
  z: number;
  draw(): void;
}

const KIND_COLOR: Record<string, string> = {
  building: '#c9d2e6',
  facility: COLORS.green,
  vault: COLORS.yellow,
  landmark: COLORS.cyan,
  ad: COLORS.magenta,
  portal: COLORS.cyan,
};

export class Renderer {
  canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private w = 0;
  private h = 0;
  readonly sprites = new Sprites();
  private walls = new Walls<Block>(FACADE);
  private list: Block[] = [];
  private near: Block[] = [];
  private facing = new WeakMap<object, Dir>();
  private standing: Standing[] = [];
  readonly carColors: number;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('data-browsiege', '');
    this.canvas.style.cssText =
      'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:2147483646;pointer-events:none;margin:0;padding:0;border:0;background:none;';
    this.ctx = this.canvas.getContext('2d')!;
    this.carColors = this.sprites.carCount;
    this.resize();
  }

  resize(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    if (this.walls.dpr !== this.dpr) {
      this.walls.dpr = this.dpr;
      this.walls.clear();
    }
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  draw(v: View): void {
    const c = this.ctx;
    const sx = window.scrollX;
    const sy = window.scrollY;
    const W = this.w;
    const H = this.h;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    c.imageSmoothingEnabled = false;
    c.translate(-sx, -sy);
    const x0 = sx - 80;
    const y0 = sy - 80;
    const x1 = sx + W + 80;
    const y1 = sy + H + 80;
    const inView = (x: number, y: number) => x > x0 && x < x1 && y > y0 && y < y1;
    const t = v.time;
    const p = v.player;

    this.walls.begin();
    const stand = this.standing;
    stand.length = 0;

    for (const d of v.decals) {
      if (d.x + d.w < x0 || d.x > x1 || d.y + d.h < y0 || d.y > y1) continue;
      this.decal(d, t);
    }

    const blocks = v.world.query(sx, sy - 40, sx + W, sy + H, this.list);
    // Bars that float over the page also float over the walls.
    const bars = v.world.floatingBars();
    const open = bars.length ? new Path2D() : null;
    if (open) {
      open.rect(sx, sy, W, H);
      for (const q of bars) open.rect(q.left + sx, q.top + sy, q.width, q.height);
      c.save();
      c.clip(open, 'evenodd');
    }
    for (const b of blocks) {
      if (!b.alive || b.flat || !b.walled || b.wall === 0) continue;
      this.shadow(b, t);
      // Cards and buttons that are links are low steps people walk over, so those never cover anyone.
      stand.push({ z: b.solid ? b.y + b.h + b.wall : b.y - 1e4, draw: () => this.wall(b, t, open) });
    }
    if (open) c.restore();
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!b.alive || b.kind === 'card') continue;
      if (v.layer && (b.kind === 'portal' || (b.flat && b.kind !== 'facility'))) continue;
      if (b.x + b.w < x0 || b.x > x1 || b.y + b.h < y0 || b.y > y1) continue;
      const d = rectDist(p.x, p.y, b.x, b.y, b.w, b.h);
      if (b.kind === 'portal') {
        if (b === v.focus || b === v.nextPortal) this.portalBox(b, t, b === v.nextPortal ? COLORS.yellow : COLORS.cyan);
        else if (d < 200) {
          c.globalAlpha = 0.55 * (1 - d / 200);
          c.strokeStyle = COLORS.cyan;
          c.lineWidth = 2;
          c.setLineDash([4, 4]);
          c.lineDashOffset = -t * 12;
          c.beginPath();
          c.moveTo(b.x, b.y + b.h + 1);
          c.lineTo(b.x + b.w, b.y + b.h + 1);
          c.stroke();
          c.setLineDash([]);
          c.globalAlpha = 1;
        }
        continue;
      }
      const hot = t - b.hitT < 1.5;
      if (b.target) this.targetBox(b, t);
      else if (b === v.focus) this.brackets(b, KIND_COLOR[b.kind], 1, 3);
      else if (b.kind === 'ad') this.adBox(b, t, d);
      else if (hot || (b.flat && d < 160)) this.brackets(b, KIND_COLOR[b.kind], hot ? 1 : 0.6 * (1 - d / 160), 2);
      if (b.hp < b.maxHp) this.cracks(b);
      if (hot) {
        const f = clamp(b.hp / b.maxHp, 0, 1);
        const bw = clamp(b.w, 24, 90);
        const bx = b.x + b.w / 2 - bw / 2;
        c.fillStyle = 'rgba(11,15,26,.85)';
        c.fillRect(bx - 1, b.y - 9, bw + 2, 6);
        c.fillStyle = f > 0.5 ? COLORS.green : f > 0.25 ? COLORS.yellow : COLORS.red;
        c.fillRect(bx, b.y - 8, bw * f, 4);
        if (t - b.hitT < 0.08) {
          c.fillStyle = 'rgba(255,255,255,.35)';
          c.fillRect(b.x, b.y, b.w, b.h);
        }
      }
    }

    if (v.checkpoints) {
      const cp = v.checkpoints;
      for (let i = cp.i; i < cp.pts.length && i < cp.i + 3; i++) this.ring(cp.pts[i], t, i === cp.i ? COLORS.yellow : 'rgba(255,225,77,.4)', String(i + 1));
    } else if (v.target && !v.target.block) {
      this.ring(v.target, t, COLORS.yellow, '');
    }

    v.layer?.ground(c);

    for (const k of v.pickups) {
      if (!inView(k.x, k.y)) continue;
      this.pickup(k, t);
    }

    for (const car of v.cars) {
      if (!inView(car.x, car.y)) continue;
      stand.push({ z: car.y, draw: () => this.car(car, v) });
    }
    for (const n of v.npcs) {
      if (inView(n.x, n.y)) stand.push({ z: n.y, draw: () => this.npc(n, v) });
    }
    if (!p.dead && !p.car) stand.push({ z: p.flies || p.lift ? p.y + 1e3 : p.y, draw: () => this.player(v) });
    const flash = (img: HTMLCanvasElement) => this.sprites.flash(img);
    v.layer?.standing((x, y, half, tall, flies, draw) => {
      if (!inView(x, y)) return;
      const run = () => draw(c, flash);
      // What hovers passes in front of the blocks, so it is never cut off by a roof.
      stand.push({ z: flies ? y + 1e3 : y, draw: flies ? run : () => this.behind(v.world, x, y, half, tall, FOOT + 4, run) });
    });
    stand.sort((a, b) => a.z - b.z);
    for (const s of stand) s.draw();

    // Names, speech and health bars stay readable even when their owner is behind something.
    for (const n of v.npcs) {
      if (!inView(n.x, n.y)) continue;
      if (n.hp < n.maxHp) {
        c.fillStyle = 'rgba(11,15,26,.85)';
        c.fillRect(n.x - 13, n.y - 45, 26, 5);
        c.fillStyle = n.kind === 'visitor' || n.kind === 'bot' ? COLORS.white : COLORS.red;
        c.fillRect(n.x - 12, n.y - 44, 24 * clamp(n.hp / n.maxHp, 0, 1), 3);
      }
      if (n.name) this.tag(n.name, n.x, n.y - 55, COLORS.yellow);
      else if (n.say && n.sayT > 0) this.tag(n.say, n.x, n.y - 54, COLORS.white);
    }
    if (v.holdProg > 0 && !p.dead) {
      c.strokeStyle = 'rgba(11,15,26,.8)';
      c.lineWidth = 6;
      c.beginPath();
      c.arc(p.x, p.y - 22, 34, 0, 6.283);
      c.stroke();
      c.strokeStyle = COLORS.yellow;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(p.x, p.y - 22, 34, -1.571, -1.571 + 6.283 * v.holdProg);
      c.stroke();
    }

    v.layer?.above(c);

    for (const b of v.bullets) {
      if (!inView(b.x, b.y)) continue;
      const sp = Math.hypot(b.vx, b.vy) || 1;
      const len = b.rocket ? 10 : 12;
      const by = b.y - HAND_Z;
      c.fillStyle = 'rgba(0,0,0,.18)';
      c.fillRect(b.x - 3, b.y - 1, 6, 3);
      c.strokeStyle = b.rocket ? '#7bd47b' : b.mine ? '#fff6a8' : '#ff8f8f';
      c.lineWidth = b.rocket ? 5 : 2.5;
      c.beginPath();
      c.moveTo(b.x - (b.vx / sp) * len, by - (b.vy / sp) * len);
      c.lineTo(b.x, by);
      c.stroke();
    }

    for (const q of v.particles) {
      if (!inView(q.x, q.y)) continue;
      const a = clamp(q.life / q.max, 0, 1);
      switch (q.kind) {
        case 'sq':
          c.globalAlpha = Math.min(1, a * 2);
          c.fillStyle = q.color;
          c.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
          break;
        case 'smoke':
          c.globalAlpha = a * 0.45;
          c.fillStyle = q.color;
          c.beginPath();
          c.arc(q.x, q.y, q.size * (1.6 - a), 0, 6.283);
          c.fill();
          break;
        case 'flash':
          c.globalAlpha = a;
          c.fillStyle = q.color;
          c.beginPath();
          c.arc(q.x, q.y, q.size * (0.4 + 0.6 * a), 0, 6.283);
          c.fill();
          break;
        case 'ring':
          c.globalAlpha = a;
          c.strokeStyle = q.color;
          c.lineWidth = 3 + 5 * a;
          c.beginPath();
          c.arc(q.x, q.y, q.size * (1 - a), 0, 6.283);
          c.stroke();
          break;
        case 'text':
          c.globalAlpha = Math.min(1, a * 1.6);
          c.save();
          c.translate(q.x, q.y);
          c.rotate(q.rot);
          c.font = q.font || '14px sans-serif';
          c.textBaseline = 'middle';
          c.textAlign = 'center';
          if (q.edge) {
            c.strokeStyle = q.edge;
            c.lineWidth = 4;
            c.lineJoin = 'round';
            c.strokeText(q.text || '', 0, 0);
          }
          c.fillStyle = q.color;
          c.fillText(q.text || '', 0, 0);
          c.restore();
          break;
      }
    }
    c.globalAlpha = 1;

    // Edge arrow to the current objective when it is off screen.
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const tg = v.checkpoints ? v.checkpoints.pts[v.checkpoints.i] : v.target;
    if (tg) this.edgeArrow(tg.x - sx, tg.y - sy, Math.hypot(tg.x - p.x, tg.y - p.y), COLORS.yellow);
    else if (v.nextPortal) {
      const b = v.nextPortal;
      this.edgeArrow(b.x + b.w / 2 - sx, b.y + b.h / 2 - sy, Math.hypot(b.x + b.w / 2 - p.x, b.y + b.h / 2 - p.y), COLORS.cyan);
    }
  }

  private face(who: object, angle: number): Dir {
    const d = dirOf(angle, this.facing.get(who));
    this.facing.set(who, d);
    return d;
  }

  private spot(x: number, y: number, rx: number, ry: number): void {
    const c = this.ctx;
    c.fillStyle = 'rgba(8,8,24,.26)';
    c.beginPath();
    c.ellipse(x + 3, y, rx, ry, 0, 0, 6.283);
    c.fill();
  }

  /**
   * Runs `draw` for something standing at (x, y), leaving out what a block in front of it
   * covers. `half` and `tall` say how far the drawing reaches sideways and upwards.
   */
  private behind(world: World, x: number, y: number, half: number, tall: number, low: number, draw: () => void): void {
    const c = this.ctx;
    let clipped = false;
    const list = world.query(x - half, y - tall, x + half, y + low, this.near);
    for (const b of list) {
      if (!b.solid || b.flat || y >= b.y + b.wall) continue;
      if (b.x > x + half || b.x + b.w < x - half || b.y > y + low) continue;
      if (!clipped) c.save();
      clipped = true;
      const path = new Path2D();
      path.rect(x - half - 60, y - tall - 60, half * 2 + 120, tall + low + 120);
      path.roundRect(b.x, b.y, b.w, b.h, this.walls.peek(b.id)?.r || 0);
      c.clip(path, 'evenodd');
    }
    draw();
    if (clipped) c.restore();
  }

  private car(car: Car, v: View): void {
    const c = this.ctx;
    const img = this.sprites.car(car.color, car.angle);
    const x = Math.round(car.x - img.width / 2);
    const y = Math.round(car.y - img.height + img.width / 2);
    this.behind(v.world, car.x, car.y, img.width / 2, img.height - img.width / 2, img.width / 2, () => {
      const ca = Math.abs(Math.cos(car.angle));
      this.spot(car.x + 1, car.y + 4, 15 + 15 * ca, 27 - 13 * ca);
      c.drawImage(img, x, y);
      if (car.burnT > 0) {
        c.fillStyle = Math.floor(v.time * 12) % 2 ? '#ffb347' : '#ff5a3c';
        c.fillRect(car.x - 6, car.y - 28, 12, 12);
        c.fillStyle = '#fff6a8';
        c.fillRect(car.x - 3, car.y - 22, 6, 6);
      }
    });
  }

  private npc(n: Npc, v: View): void {
    const frame = n.moving ? 1 + (Math.floor(n.walk * 7) & 1) : 0;
    const img = this.sprites.npc(n.kind, n.look, this.face(n, n.angle), frame);
    this.behind(v.world, n.x, n.y, 16, 40, FOOT + 4, () => {
      this.spot(n.x, n.y + FOOT - 3, 12, 4.5);
      const x = Math.round(n.x - img.width / 2);
      const y = Math.round(n.y + FOOT - img.height);
      this.ctx.drawImage(v.time - n.hitT < 0.08 ? this.sprites.flash(img) : img, x, y);
    });
  }

  private player(v: View): void {
    const c = this.ctx;
    const p = v.player;
    const t = v.time;
    const dir = this.face(p, p.angle);
    const pose = this.sprites.player(dir, p.moving, p.walk, t - p.swingT < 0.18);
    const draw = () => {
      this.spot(p.x, p.y + FOOT - 3, 18, 6);
      c.strokeStyle = COLORS.cyan;
      c.globalAlpha = 0.6 + 0.25 * Math.sin(t * 5);
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(p.x, p.y + FOOT - 4, 24, 9, 0, 0, 6.283);
      c.stroke();
      c.globalAlpha = 1;
      if (dir === 'up') this.gun(p, t);
      const img = t - p.hitT < 0.1 ? this.sprites.flash(pose.img) : pose.img;
      if (p.faint) c.globalAlpha = 0.4;
      if (p.lies) {
        c.save();
        c.translate(p.x, p.y + FOOT - 12);
        c.rotate(1.571);
        c.drawImage(img, pose.dx, -pose.dh / 2, pose.dw, pose.dh);
        c.restore();
      } else c.drawImage(img, Math.round(p.x + pose.dx), Math.round(p.y + FOOT + pose.dy - (p.lift || 0)), pose.dw, pose.dh);
      c.globalAlpha = 1;
      if (dir !== 'up') this.gun(p, t);
    };
    if (p.flies || p.lift) draw();
    else this.behind(v.world, p.x, p.y, 46, 100, 16, draw);
  }

  private gun(p: PlayerView, t: number): void {
    if (p.weapon === 0) return;
    const c = this.ctx;
    const rocket = p.weapon === 2;
    const gl = rocket ? 19 : 13;
    const ca = Math.cos(p.angle);
    const sa = Math.sin(p.angle);
    const hx = p.x + ca * 10;
    const hy = p.y - HAND_Z + 2 + sa * 6;
    const line = (color: string, width: number) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(hx + ca * gl, hy + sa * gl);
      c.stroke();
    };
    line('#0b0f1a', rocket ? 11 : 8);
    line(rocket ? '#7bd47b' : '#c9d2e6', rocket ? 7 : 4);
    if (t - p.fireT < 0.05) {
      c.fillStyle = '#fff6a8';
      c.beginPath();
      c.arc(hx + ca * (gl + 5), hy + sa * (gl + 5), 6, 0, 6.283);
      c.fill();
    }
  }

  // ---- walls ------------------------------------------------------------------

  /** Shadow a block throws on the ground, to the right and below. */
  private shadow(b: Block, t: number): void {
    const art = this.walls.get(b, t);
    if (!art || art.cutout || b.wall < 5) return;
    const c = this.ctx;
    const s = Math.min(16, b.wall * 0.6);
    const right = b.x + b.w;
    const top = b.y + b.wall * 0.6 + art.r;
    const foot = b.y + b.h + b.wall;
    c.fillStyle = 'rgba(8,8,24,.18)';
    c.beginPath();
    c.moveTo(right, top);
    c.lineTo(right + s, top + s);
    c.lineTo(right + s, foot + s * 0.4);
    c.lineTo(b.x + s, foot + s * 0.4);
    c.lineTo(b.x + art.r * 0.5, foot);
    c.lineTo(right - art.r, foot);
    c.lineTo(right, foot - art.r);
    c.closePath();
    c.fill();
  }

  private wall(b: Block, t: number, open: Path2D | null): void {
    const art = this.walls.get(b, t);
    if (!art) return;
    const c = this.ctx;
    if (open) {
      c.save();
      c.clip(open, 'evenodd');
    }
    const shake = t - b.hitT < 0.13 ? Math.sin(t * 90) * 2 : 0;
    this.strip(art, b.x + shake, b.y, clamp((t - art.born) / 0.3, 0, 1));
    if (b.hp < b.maxHp && b.wall >= 8 && !art.cutout) this.bites(b);
    if (open) c.restore();
  }

  /** Draws a wall raised to the fraction k of its height. */
  private strip(art: { img: HTMLCanvasElement; dy: number; w: number; h: number; wall: number }, x: number, y: number, k: number): void {
    if (k >= 1) {
      this.ctx.drawImage(art.img, x, y + art.dy, art.w, art.h);
      return;
    }
    const hide = art.wall * (1 - k);
    const keep = art.h - hide;
    if (keep < 1) return;
    const q = art.img.height / art.h;
    this.ctx.drawImage(art.img, 0, hide * q, art.img.width, keep * q, x, y + art.dy, art.w, keep);
  }

  /** Holes that open up in the wall as the block takes damage. */
  private bites(b: Block): void {
    const c = this.ctx;
    const n = Math.min(Math.ceil((1 - b.hp / b.maxHp) * 5), Math.floor(b.w / 30) + 1);
    let s = (b.id * 4211 + 977) % 233280;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const top = b.y + b.h;
    for (let i = 0; i < n; i++) {
      const w = Math.min(b.w * 0.4, 24 + rnd() * 40);
      const x = b.x + rnd() * (b.w - w);
      const cols = Math.max(2, Math.round(w / 8));
      c.fillStyle = '#0b0a14';
      for (let k = 0; k < cols; k++) {
        const mid = 1 - Math.abs((k + 0.5) / cols - 0.5) * 1.3;
        c.fillRect(Math.round(x + k * 8), top, 8, Math.round((b.wall * (0.25 + 0.75 * mid * (0.6 + rnd() * 0.4))) / 2) * 2);
      }
      for (let k = 0; k < 4; k++) this.chunk(x + rnd() * w, top + b.wall + rnd() * 8, 4 + Math.floor(rnd() * 3) * 2, '#7d859e');
    }
  }

  /** A piece of rubble: a small block with a light top and a dark front. */
  private chunk(x: number, y: number, z: number, color: string): void {
    const c = this.ctx;
    x = Math.round(x);
    y = Math.round(y);
    c.fillStyle = '#0b0f1a';
    c.fillRect(x - 2, y - z - 2, z + 4, z + 6);
    c.fillStyle = '#3d4358';
    c.fillRect(x, y - z, z, z + 2);
    c.fillStyle = color;
    c.fillRect(x, y - z, z, Math.ceil(z * 0.55));
  }

  private tag(text: string, x: number, y: number, color: string): void {
    const c = this.ctx;
    c.font = '600 11px ui-monospace,Menlo,"PingFang SC","Microsoft YaHei",monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = c.measureText(text).width + 8;
    c.fillStyle = 'rgba(11,15,26,.88)';
    c.fillRect(x - w / 2, y - 8, w, 16);
    c.fillStyle = color;
    c.fillText(text, x, y + 0.5);
  }

  private brackets(b: Block, color: string, alpha: number, lw: number): void {
    if (alpha <= 0.02) return;
    const c = this.ctx;
    const l = Math.min(10, b.w / 3, b.h / 3);
    const x0 = b.x - 2;
    const y0 = b.y - 2;
    const x1 = b.x + b.w + 2;
    const y1 = b.y + b.h + b.wall + 2;
    c.globalAlpha = alpha;
    for (let pass = 0; pass < 2; pass++) {
      c.strokeStyle = pass ? color : 'rgba(11,15,26,.9)';
      c.lineWidth = pass ? lw : lw + 2;
      c.beginPath();
      c.moveTo(x0, y0 + l); c.lineTo(x0, y0); c.lineTo(x0 + l, y0);
      c.moveTo(x1 - l, y0); c.lineTo(x1, y0); c.lineTo(x1, y0 + l);
      c.moveTo(x1, y1 - l); c.lineTo(x1, y1); c.lineTo(x1 - l, y1);
      c.moveTo(x0 + l, y1); c.lineTo(x0, y1); c.lineTo(x0, y1 - l);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  private adBox(b: Block, t: number, d: number): void {
    const c = this.ctx;
    const a = d < 400 ? 0.9 : 0.5;
    c.globalAlpha = a * (0.7 + 0.3 * Math.sin(t * 4 + b.id));
    c.strokeStyle = COLORS.magenta;
    c.lineWidth = 2;
    c.setLineDash([8, 5]);
    c.lineDashOffset = t * 14;
    c.strokeRect(b.x - 2, b.y - 2, b.w + 4, b.h + b.wall + 4);
    c.setLineDash([]);
    c.globalAlpha = 1;
    this.tag(T.adTurf, b.x + 38, b.y - 10, COLORS.magenta);
  }

  private targetBox(b: Block, t: number): void {
    const c = this.ctx;
    const g = 3 + 2 * Math.sin(t * 6);
    c.strokeStyle = 'rgba(11,15,26,.9)';
    c.lineWidth = 5;
    c.strokeRect(b.x - g, b.y - g, b.w + g * 2, b.h + b.wall + g * 2);
    c.strokeStyle = COLORS.yellow;
    c.lineWidth = 3;
    c.strokeRect(b.x - g, b.y - g, b.w + g * 2, b.h + b.wall + g * 2);
    this.chevron(b.x + b.w / 2, b.y - 16 - g, t, COLORS.yellow);
  }

  private portalBox(b: Block, t: number, color: string): void {
    const c = this.ctx;
    c.strokeStyle = 'rgba(11,15,26,.85)';
    c.lineWidth = 4;
    c.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + b.wall + 6);
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.setLineDash([6, 4]);
    c.lineDashOffset = -t * 20;
    c.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + b.wall + 6);
    c.setLineDash([]);
  }

  private chevron(x: number, y: number, t: number, color: string): void {
    const c = this.ctx;
    const o = Math.sin(t * 6) * 3;
    c.fillStyle = 'rgba(11,15,26,.9)';
    c.beginPath();
    c.moveTo(x - 9, y - 9 + o); c.lineTo(x + 9, y - 9 + o); c.lineTo(x, y + 5 + o);
    c.fill();
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - 6, y - 7 + o); c.lineTo(x + 6, y - 7 + o); c.lineTo(x, y + 2 + o);
    c.fill();
  }

  private ring(m: MTarget, t: number, color: string, label: string): void {
    const c = this.ctx;
    const r = m.r * (0.85 + 0.1 * Math.sin(t * 5));
    c.strokeStyle = 'rgba(11,15,26,.8)';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(m.x, m.y, r, 0, 6.283);
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.setLineDash([10, 6]);
    c.lineDashOffset = t * 20;
    c.beginPath();
    c.arc(m.x, m.y, r, 0, 6.283);
    c.stroke();
    c.setLineDash([]);
    if (label) this.tag(label, m.x, m.y, color);
    else this.chevron(m.x, m.y - r - 12, t, color);
  }

  private cracks(b: Block): void {
    const c = this.ctx;
    const dmg = 1 - b.hp / b.maxHp;
    const n = Math.ceil(dmg * 6);
    let s = (b.id * 9301 + 49297) % 233280;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    c.strokeStyle = 'rgba(11,15,26,.7)';
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      let x = b.x + rnd() * b.w;
      let y = b.y + rnd() * b.h;
      c.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        x = clamp(x + (rnd() - 0.5) * Math.min(60, b.w * 0.5), b.x, b.x + b.w);
        y = clamp(y + (rnd() - 0.5) * Math.min(60, b.h * 0.5), b.y, b.y + b.h);
        c.lineTo(x, y);
      }
    }
    c.stroke();
  }

  private decal(d: Decal, t: number): void {
    const c = this.ctx;
    let s = d.seed % 233280;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    if (d.type === 'scorch') {
      c.fillStyle = 'rgba(24,18,14,.16)';
      const cx = d.x + d.w / 2;
      const cy = d.y + d.h / 2;
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.arc(cx + (rnd() - 0.5) * d.w * 0.4, cy + (rnd() - 0.5) * d.h * 0.4, d.w * (0.2 + rnd() * 0.22), 0, 6.283);
        c.fill();
      }
      return;
    }
    if (d.wall > 0) {
      const foot = d.y + d.h + d.wall;
      // The wall sinks into the ground while the element above it collapses.
      const k = 1 - (t - d.born) / 0.3;
      const art = k > 0 ? this.walls.peek(d.seed / 7919) : undefined;
      if (art) this.strip(art, d.x + Math.sin(t * 80) * 2, d.y, k);
      c.fillStyle = 'rgba(18,18,32,.12)';
      c.fillRect(d.x, d.y + d.wall, d.w, d.h);
      // Stumps of the walls: low at the back, a little higher at the front.
      for (const [y, max] of [[d.y + d.wall + 4, 4], [foot, Math.max(4, d.wall * 0.4)]]) {
        for (let x = 0; x < d.w - 4; x += 8) {
          const z = Math.round((max * rnd()) / 2) * 2;
          if (z < 2) continue;
          const w = Math.min(8, d.w - x);
          c.fillStyle = '#3d4358';
          c.fillRect(d.x + x, y - z, w, z);
          c.fillStyle = '#8a91a8';
          c.fillRect(d.x + x, y - z - 2, w, 3);
        }
      }
      const n = clamp(Math.floor((d.w * d.h) / 900), 5, 30);
      for (let i = 0; i < n; i++) {
        const z = 4 + Math.floor(rnd() * 4) * 2;
        this.chunk(d.x + rnd() * Math.max(1, d.w - z), d.y + d.wall + ((i + rnd()) / n) * d.h, z, i % 4 ? '#8a91a8' : d.color);
      }
      return;
    }
    c.strokeStyle = 'rgba(120,128,150,.55)';
    c.lineWidth = 1.5;
    c.setLineDash([5, 5]);
    c.strokeRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);
    c.setLineDash([]);
    const n = clamp(Math.floor((d.w * d.h) / 1400), 3, 26);
    for (let i = 0; i < n; i++) {
      const z = 3 + rnd() * 5;
      c.fillStyle = i % 3 ? 'rgba(90,96,112,.5)' : d.color;
      c.fillRect(d.x + rnd() * (d.w - z), d.y + rnd() * (d.h - z), z, z);
    }
  }

  private pickup(k: Pickup, t: number): void {
    const c = this.ctx;
    const bob = Math.sin(t * 6 + k.x) * 2;
    const x = k.x;
    const y = k.y + bob - 8;
    this.spot(x - 3, k.y + 3, 7, 3);
    c.fillStyle = '#0b0f1a';
    if (k.type === 'coin') {
      const w = 4 + Math.abs(Math.sin(t * 5 + k.y)) * 4;
      c.fillRect(x - w / 2 - 2, y - 7, w + 4, 14);
      c.fillStyle = COLORS.yellow;
      c.fillRect(x - w / 2, y - 5, w, 10);
      return;
    }
    c.fillRect(x - 9, y - 9, 18, 18);
    c.fillStyle = k.type === 'health' ? '#f2f5ff' : k.type === 'rocket' ? '#7bd47b' : '#c9a24a';
    c.fillRect(x - 7, y - 7, 14, 14);
    if (k.type === 'health') {
      c.fillStyle = COLORS.red;
      c.fillRect(x - 2, y - 5, 4, 10);
      c.fillRect(x - 5, y - 2, 10, 4);
    } else {
      c.fillStyle = '#0b0f1a';
      c.fillRect(x - 4, y - 2, 8, 4);
    }
  }

  private edgeArrow(vx: number, vy: number, distance: number, color: string): void {
    const m = 46;
    if (vx > m && vx < this.w - m && vy > m && vy < this.h - m) return;
    const c = this.ctx;
    const cx = this.w / 2;
    const cy = this.h / 2;
    const a = Math.atan2(vy - cy, vx - cx);
    const k = Math.min((cx - m) / Math.abs(Math.cos(a) || 1e-6), (cy - m) / Math.abs(Math.sin(a) || 1e-6));
    const x = cx + Math.cos(a) * k;
    const y = cy + Math.sin(a) * k;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = 'rgba(11,15,26,.9)';
    c.beginPath();
    c.moveTo(18, 0); c.lineTo(-10, -13); c.lineTo(-10, 13);
    c.fill();
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(13, 0); c.lineTo(-7, -9); c.lineTo(-7, 9);
    c.fill();
    c.restore();
    this.tag(Math.round(distance / 10) + 'm', x - Math.cos(a) * 30, y - Math.sin(a) * 30, color);
  }
}
