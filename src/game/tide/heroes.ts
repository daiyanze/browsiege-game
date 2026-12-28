// The heroes a run can be played with, and what each one does on its own beside the weapons.
// Their numbers are HEROES, BITE, HOOK and CLONE in data.ts, their texts T.tide.heroes, and
// their pictures assets/heroes.
import { COLORS, clamp, dist } from '../types';
import { HAND_Z } from '../render';
import { PlayerArt } from '../../pack';
import { Dir } from '../sprites';
import { HERO_ART } from '../generated/hero-art';
import { Pic } from './art';
import { BITE, CLONE, HOOK, HeroId } from './data';
import type { Foe, Tide } from './tide';

const CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const INK = '#0b0f1a';
const arts = new Map<string, PlayerArt>();

/** A hero's look. Null for the badger, who wears whatever the player has chosen. */
export function heroArt(id: HeroId): PlayerArt | null {
  if (id === 'badger') return null;
  let art = arts.get(id);
  if (!art) arts.set(id, (art = unpack(HERO_ART[id])));
  return art;
}

/** Undoes what genHeroArt() in build.mjs did: pairs of a colour and how often it follows. */
function unpack(a: (typeof HERO_ART)[keyof typeof HERO_ART]): PlayerArt {
  const rows = a.frames.map((s) => {
    let all = '';
    for (let i = 0; i < s.length; i += 2) all += s[i].repeat(CHARS.indexOf(s[i + 1]) + 1);
    return Array.from({ length: a.h }, (_, y) => all.slice(y * a.w, (y + 1) * a.w));
  });
  const { down, right, up } = a.dirs;
  const n = rows.length;
  const flip = (i: number) => rows.push(rows[i].map((r) => [...r].reverse().join(''))) - 1;
  const twin = new Map<number, number>();
  const left = (i: number) => twin.get(i) ?? (twin.set(i, flip(i)), rows.length - 1);
  const art = { w: a.w, h: a.h, scale: a.scale, anchor: a.anchor as [number, number], palette: a.palette, frames: rows, dirs: { down, right, up, left: { idle: left(right.idle), walk: right.walk.map(left), attack: left(right.attack) } } };
  if (rows.length <= n) throw new Error('hero without a side');
  return art as PlayerArt;
}

const portraits = new WeakMap<PlayerArt, Pic>();

/** The figure as it stands, cut out close, for its card. */
export function portrait(art: PlayerArt): Pic {
  let pic = portraits.get(art);
  if (pic) return pic;
  const rows = art.frames[art.dirs.down.idle];
  const used = rows.map((r, y) => (/[^.]/.test(r) ? y : -1)).filter((y) => y >= 0);
  const x0 = Math.min(...rows.map((r) => r.search(/[^.]/)).filter((x) => x >= 0));
  const x1 = Math.max(...rows.map((r) => r.trimEnd().replace(/\.+$/, '').length));
  const y0 = used[0];
  const img = document.createElement('canvas');
  img.width = x1 - x0;
  img.height = used[used.length - 1] - y0 + 1;
  const c = img.getContext('2d')!;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const ch = rows[y + y0][x + x0];
      if (ch === '.') continue;
      c.fillStyle = art.palette[CHARS.indexOf(ch)];
      c.fillRect(x, y, 1, 1);
    }
  }
  portraits.set(art, (pic = { img, w: img.width, h: img.height }));
  return pic;
}

interface Clone {
  x: number;
  y: number;
  t: number;
  cd: number;
  walk: number;
  moving: boolean;
  dir: Dir;
  swingT: number;
}

type Add = Parameters<Tide['standing']>[0];

/** What the chosen hero does by itself during a wave. */
export class HeroAct {
  private cd = 0;
  /** Crocodile: the last bites, only a look. */
  private bites: { x: number; y: number; t: number }[] = [];
  /** Fox: the mail on the line. Empty-handed on the way out, with a foe on the way in. */
  private hook: { foe: Foe; x: number; y: number; back: boolean; seen: Set<number> } | null = null;
  /** Kangaroo. */
  clones: Clone[] = [];

  constructor(private m: Tide) {}

  clear(): void {
    this.cd = 0.8;
    this.bites = [];
    this.hook = null;
    this.clones = [];
  }

  /** Damage of a blow, with the items for close or ranged weapons. It keeps up with the waves by itself. */
  private might(dmg: number, kind: 'melee' | 'far'): number {
    return dmg * (1 + BITE.growth * this.m.wave) * Math.max(0.2, 1 + this.m.power() + this.m.stat(kind));
  }

  step(dt: number): void {
    this.cd -= dt * (1 + this.m.stat('haste') + this.m.early());
    if (this.m.hero === 'croc') this.bite(dt);
    else if (this.m.hero === 'fox') this.fish(dt);
    else if (this.m.hero === 'kangaroo') this.copy(dt);
  }

  private pose(x: number, y: number): void {
    const p = this.m.g.player;
    p.swingT = this.m.g.time;
    if (dist(x, y, p.x, p.y) > 1) p.angle = Math.atan2(y - p.y, x - p.x);
  }

  // ---- crocodile ----------------------------------------------------------------

  private bite(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    for (const b of this.bites) b.t += dt;
    this.bites = this.bites.filter((b) => b.t < 0.22);
    if (this.cd > 0) return;
    const f = m.nearest(BITE.range * (1 + m.stat('range')), false);
    if (!f) return;
    this.cd = BITE.cd;
    const at = m.mark(f, p.y);
    this.pose(at.x, at.y);
    this.bites.push({ x: at.x, y: at.y, t: 0 });
    m.g.audio.play('crash');
    m.hit(f, this.might(BITE.dmg, 'melee'), 60);
    if (!f.dead || m.hp >= m.maxHp) return;
    m.hp = Math.min(m.maxHp, m.hp + BITE.heal);
    m.number(p.x, p.y - 58, '+' + BITE.heal, COLORS.green);
  }

  // ---- fox ------------------------------------------------------------------------

  /** The farthest foe the line reaches. Countdowns are left alone: nobody wants those closer. */
  private catch(): Foe | null {
    const { foes, rules, g } = this.m;
    const reach = HOOK.range * (1 + this.m.stat('range'));
    let best: Foe | null = null;
    let bd = HOOK.min;
    let big: Foe | null = null;
    for (const f of foes) {
      if (f.dead || f.state === 'guard' || f.kind === 'timer') continue;
      const d = this.m.gap(f, g.player.x, g.player.y);
      if (d > reach) continue;
      if (rules.foes[f.kind].heavy) big = f;
      else if (d > bd) {
        bd = d;
        best = f;
      }
    }
    // Those too heavy to be pulled only feel the hook.
    return best || big;
  }

  private fish(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    const h = this.hook;
    if (!h) {
      const foe = this.cd > 0 ? null : this.catch();
      if (!foe) return;
      this.cd = HOOK.cd;
      this.pose(foe.x, foe.y);
      this.hook = { foe, x: p.x, y: p.y, back: false, seen: new Set([foe.id]) };
      m.g.audio.play('door');
      return;
    }
    p.swingT = m.g.time;
    const f = h.foe;
    if (f.dead) {
      this.hook = null;
      return;
    }
    const step = HOOK.speed * dt;
    if (!h.back) {
      const at = m.mark(f, h.y);
      const d = dist(h.x, h.y, at.x, at.y);
      if (d > step) {
        h.x += ((at.x - h.x) / d) * step;
        h.y += ((at.y - h.y) / d) * step;
        return;
      }
      [h.x, h.y] = [at.x, at.y];
      m.g.audio.play('punch');
      if (m.rules.foes[f.kind].heavy) {
        this.hook = null;
        m.hit(f, this.might(HOOK.dmg, 'far'), 0);
        return;
      }
      h.back = true;
    }
    const d = dist(f.x, f.y, p.x, p.y);
    // It hangs on the line, so it can neither walk nor bite.
    f.cd = Math.max(f.cd, 0.5);
    f.vx = f.vy = 0;
    if (d > HOOK.near + step) {
      f.x += ((p.x - f.x) / d) * step;
      f.y += ((p.y - f.y) / d) * step;
      [h.x, h.y] = [f.x, f.y];
      for (const o of m.foes) {
        if (o.dead || h.seen.has(o.id) || m.gap(o, f.x, f.y) > 16) continue;
        h.seen.add(o.id);
        m.hit(o, this.might(HOOK.dmg * HOOK.sweep, 'far'), 200, o.x - f.x, o.y - f.y);
      }
      return;
    }
    const free = m.g.world.findFree(f.x, f.y, 12, 80);
    if (free) [f.x, f.y] = [free.x, free.y];
    f.lagT = Math.max(f.lagT, HOOK.stun);
    this.hook = null;
    m.g.puff(f.x, f.y - 8, 'ring', 26, COLORS.white, 0.2);
    m.hit(f, this.might(HOOK.dmg, 'far'), 0);
  }

  // ---- kangaroo -------------------------------------------------------------------

  private copy(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.cd <= 0 && this.clones.length < CLONE.max && m.foes.length) {
      this.cd = CLONE.every;
      const side = this.clones.some((c) => c.x < p.x) ? 1 : -1;
      const c: Clone = { x: p.x + side * 30, y: p.y + 4, t: CLONE.secs, cd: 0.15, walk: 0, moving: false, dir: 'down', swingT: -9 };
      this.clones.push(c);
      p.swingT = m.g.time;
      m.g.puff(c.x, c.y - HAND_Z, 'ring', 34, COLORS.cyan, 0.3);
      m.g.audio.play('ok');
    }
    let taken: Foe | null = null;
    for (const c of this.clones) {
      c.t -= dt;
      c.cd -= dt;
      let foe: Foe | null = null;
      let bd = 1e9;
      for (const f of m.foes) {
        if (f.dead || f.state === 'guard') continue;
        // Two of them look for different ones, and neither runs far from the player.
        const d = m.gap(f, c.x, c.y) + dist(f.x, f.y, p.x, p.y) * 0.4 + (f === taken ? 160 : 0);
        if (d < bd) {
          bd = d;
          foe = f;
        }
      }
      taken ||= foe;
      const to = foe ? m.mark(foe, c.y) : { x: p.x + 34, y: p.y + 6 };
      const d = dist(c.x, c.y, to.x, to.y);
      const close = foe ? m.gap(foe, c.x, c.y) < CLONE.reach : d < 8;
      c.moving = !close;
      const dx = to.x - c.x;
      const dy = to.y - c.y;
      if (d > 4) c.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      if (!close) {
        const step = Math.min(d, CLONE.speed * dt);
        c.x += (dx / d) * step;
        c.y += (dy / d) * step;
        c.walk += dt;
        m.keepIn(c, 12);
      } else if (foe && c.cd <= 0) {
        c.cd = CLONE.cd / (1 + m.stat('haste') + m.early());
        c.swingT = m.g.time;
        m.g.audio.play('punch');
        const dmg = this.might(CLONE.dmg, 'melee');
        for (const f of m.foes) if (!f.dead && m.gap(f, to.x, to.y) < CLONE.splash) m.hit(f, dmg, 260, f.x - c.x, f.y - c.y);
      }
      if (c.t <= 0) m.g.burst(c.x, c.y - HAND_Z, 10, COLORS.cyan, 150, 4);
    }
    this.clones = this.clones.filter((c) => c.t > 0);
  }

  // ---- drawing ----------------------------------------------------------------------

  standing(add: Add): void {
    const { g } = this.m;
    for (const c of this.clones) {
      // The last second blinks.
      if (c.t < 1 && Math.floor(c.t * 10) % 2) continue;
      const pose = g.figure(c.dir, c.moving, c.walk, g.time - c.swingT < 0.18);
      const k = CLONE.size;
      add(c.x, c.y, 34, 80, true, (ctx) => {
        ctx.fillStyle = 'rgba(8,8,24,.24)';
        ctx.fillRect(c.x - 14, c.y + 1, 28, 5);
        ctx.drawImage(tinted(pose.img), Math.round(c.x + pose.dx * k), Math.round(c.y + 5 + pose.dy * k), pose.dw * k, pose.dh * k);
      });
    }
  }

  above(c: CanvasRenderingContext2D): void {
    for (const b of this.bites) this.drawBite(c, b.x, b.y - HAND_Z + 4, b.t / 0.22);
    const h = this.hook;
    if (!h) return;
    const p = this.m.g.player;
    const x = p.x + Math.cos(p.angle) * 34;
    const y = p.y - 50 + Math.sin(p.angle) * 16;
    const ey = h.y - HAND_Z;
    for (const [w, color] of [[5, INK], [2, '#ffffff']] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo((x + h.x) / 2, (y + ey) / 2 + (h.back ? 0 : 18), h.x, ey);
      c.stroke();
    }
    c.fillStyle = INK;
    c.fillRect(h.x - 13, ey - 10, 26, 20);
    c.fillStyle = '#fffaf2';
    c.fillRect(h.x - 11, ey - 8, 22, 16);
    c.strokeStyle = '#e5484d';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(h.x - 10, ey - 7);
    c.lineTo(h.x, ey + 1);
    c.lineTo(h.x + 10, ey - 7);
    c.stroke();
  }

  /** Two rows of teeth that snap shut. */
  private drawBite(c: CanvasRenderingContext2D, x: number, y: number, k: number): void {
    const open = 26 * (1 - clamp(k * 2.4, 0, 1));
    c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    for (const s of [-1, 1]) {
      c.fillStyle = INK;
      c.fillRect(x - 27, y + s * (open + 12) - 6, 54, 12);
      c.fillStyle = '#35b04a';
      c.fillRect(x - 25, y + s * (open + 12) - 4, 50, 8);
      for (let i = 0; i < 5; i++) {
        const tx = x - 25 + i * 10;
        const top = y + s * (open + 9);
        c.beginPath();
        c.moveTo(tx, top);
        c.lineTo(tx + 10, top);
        c.lineTo(tx + 5, top - s * 13);
        c.closePath();
        c.fillStyle = '#fffaf2';
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 1.5;
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }
}

const tints = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

/** Copies are bluish, so that nobody takes one for the player. */
function tinted(img: HTMLCanvasElement): HTMLCanvasElement {
  let t = tints.get(img);
  if (t) return t;
  t = document.createElement('canvas');
  t.width = img.width;
  t.height = img.height;
  const c = t.getContext('2d')!;
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(61,200,255,.5)';
  c.fillRect(0, 0, t.width, t.height);
  tints.set(img, t);
  return t;
}
