// The heroes a run can be played with, and what each one does on its own beside the weapons.
// Their numbers are HEROES and the tables below it in data.ts, their texts T.tide.heroes, and
// their pictures assets/heroes.
import { COLORS, angDiff, clamp, dist } from '../types';
import { HAND_Z } from '../render';
import { PlayerArt } from '../../pack';
import { Dir } from '../sprites';
import { HERO_ART } from '../generated/hero-art';
import { Pic } from './art';
import { BITE, BOUNCE, CLONE, CRY, HOOK, HeroId, LIKES, RAM, SLIME, SPIKES, TRASH } from './data';
import { Rect, thrown } from './arms';
import { LastActs } from './heroes-last';
import { MoreActs } from './heroes-more';
import type { Foe, Shot, Tide } from './tide';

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

/** What some of them throw. */
const BAG: Rect[] = [['#3b4358', 2, 4, 10, 9], ['#3b4358', 1, 6, 12, 6], ['#565f78', 3, 5, 3, 3], ['#3b4358', 5, 1, 4, 3], ['#e5484d', 5, 4, 4, 1]];
const HEART: Rect[] = [['#ff3b5c', 1, 0, 3, 5], ['#ff3b5c', 6, 0, 3, 5], ['#ff3b5c', 0, 1, 10, 4], ['#ff3b5c', 2, 5, 6, 2], ['#ff3b5c', 4, 7, 2, 1], ['#ffd0dc', 1, 1, 2, 2]];

export type Add = Parameters<Tide['standing']>[0];

/** What the chosen hero does by itself during a wave. */
export class HeroAct {
  private cd = 0;
  /** Crocodile: the last bites, only a look. */
  private bites: { x: number; y: number; t: number }[] = [];
  /** Fox: the mail on the line. Empty-handed on the way out, with a foe on the way in. */
  private hook: { foe: Foe; x: number; y: number; back: boolean; seen: Set<number> } | null = null;
  /** Raccoon: bytes since the last bag. */
  private bytes = 0;
  /** Goat: how long it has walked, where it was, and whom it hit when. */
  private run = 0;
  private from = { x: 0, y: 0 };
  /** Goat and snail: when each foe may be hit again. */
  private spared = new Map<number, number>();
  /** Penguin: the button on its way. Without a foe it comes back. */
  private button: { x: number; y: number; foe: Foe | null; left: number; seen: Set<number>; turn: number } | null = null;
  /** Bat: the last cries, only a look. */
  private cries: { a: number; t: number; r: number }[] = [];
  /** Flamingo: how long it has stood still. */
  private still = 0;
  /** Snail. */
  private trail: { x: number; y: number; t: number }[] = [];
  /** Kangaroo. */
  clones: Clone[] = [];

  /** The third batch of heroes. */
  readonly more: MoreActs;
  /** The fourth. */
  readonly last: LastActs;

  constructor(private m: Tide) {
    this.more = new MoreActs(m, this);
    this.last = new LastActs(m, this);
  }

  clear(): void {
    this.cd = 0.8;
    this.bites = [];
    this.hook = null;
    this.clones = [];
    this.bytes = this.run = this.still = 0;
    this.spared.clear();
    this.button = null;
    this.cries = [];
    this.trail = [];
    this.more.clear();
    this.last.clear();
  }

  /** Extra speed right now. */
  get rush(): number {
    return (this.run >= RAM.after ? RAM.speed : 0) + this.more.rush;
  }

  /** The player took a blow. */
  hurt(): void {
    this.run = 0;
    if (this.m.hero === 'puffer') this.burst(SPIKES.hurt);
    this.more.hurt();
    this.last.hurt();
  }

  /** Bytes were picked up. */
  found(n: number): void {
    if (this.m.hero === 'raccoon') this.bytes = Math.min(TRASH.every * 3, this.bytes + n);
    this.last.eat(n);
  }

  /** Damage of a blow, with the items for close or ranged weapons. It keeps up with the waves by itself. */
  might(dmg: number, kind: 'melee' | 'far'): number {
    return dmg * (1 + BITE.growth * this.m.wave) * Math.max(0.2, 1 + this.m.power() + this.m.stat(kind));
  }

  step(dt: number): void {
    this.cd -= dt * (1 + this.m.stat('haste') + this.m.early());
    switch (this.m.hero) {
      case 'croc':
        return this.bite(dt);
      case 'fox':
        return this.fish(dt);
      case 'kangaroo':
        return this.copy(dt);
      case 'raccoon':
        return this.litter();
      case 'goat':
        return this.ram(dt);
      case 'puffer':
        return this.prick();
      case 'penguin':
        return this.close(dt);
      case 'bat':
        return this.cry(dt);
      case 'flamingo':
        return this.like(dt);
      case 'snail':
        return this.smear(dt);
      default:
        this.more.step(dt);
        this.last.step(dt);
    }
  }

  /** Something thrown at angle a. */
  shoot(a: number, speed: number, range: number, dmg: number, more: Partial<Shot>): void {
    const { g, shots } = this.m;
    const p = g.player;
    shots.push({ kind: 'ball', x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, speed, life: range / speed, dmg, mult: 0.4, block: null, back: false, seen: new Set(), blast: 0, ...more });
  }

  pose(x: number, y: number): void {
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

  // ---- raccoon ----------------------------------------------------------------------

  private litter(): void {
    const m = this.m;
    if (this.bytes < TRASH.every || this.cd > 0) return;
    const range = TRASH.range * (1 + m.stat('range'));
    const f = m.nearest(range, true);
    if (!f) return;
    this.cd = 0.35;
    this.bytes -= TRASH.every;
    const p = m.g.player;
    const at = m.mark(f, p.y);
    this.pose(at.x, at.y);
    this.shoot(Math.atan2(at.y - p.y, at.x - p.x), 420, range + 40, this.might(TRASH.dmg, 'far'), { blast: TRASH.blast, pic: thrown(BAG, 14, 14), spin: true });
    m.g.audio.play('rocket');
  }

  // ---- goat -------------------------------------------------------------------------

  private ram(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    const dx = p.x - this.from.x;
    const dy = p.y - this.from.y;
    const way = Math.hypot(dx, dy);
    this.from = { x: p.x, y: p.y };
    // Running against a wall doesn't count.
    if (!p.moving || way < 40 * dt) {
      this.run = 0;
      return;
    }
    const before = this.run;
    this.run += dt * (1 + m.stat('haste') + m.early());
    if (this.run < RAM.after) return;
    if (before < RAM.after) m.g.audio.play('siren');
    p.angle = Math.atan2(dy, dx);
    p.swingT = m.g.time;
    if (Math.random() < dt * 24) m.g.puff(p.x - (dx / way) * 18, p.y + 6, 'smoke', 9, '#cdb189', 0.35);
    for (const f of m.foes) {
      if (f.dead || f.state === 'guard' || (this.spared.get(f.id) || 0) > m.t || m.gap(f, p.x, p.y) > RAM.reach) continue;
      this.spared.set(f.id, m.t + RAM.again);
      // Whoever is rammed has no chance to hit back.
      f.cd = Math.max(f.cd, 0.6);
      m.hit(f, this.might(RAM.dmg, 'melee'), RAM.push, dx + (f.x - p.x) * 0.02, dy + (f.y - p.y) * 0.02);
      m.g.audio.play('punch');
    }
  }

  // ---- puffer fish --------------------------------------------------------------------

  private prick(): void {
    if (this.cd > 0 || !this.m.nearest(SPIKES.range * (1 + this.m.stat('range')), false)) return;
    this.cd = SPIKES.every;
    this.burst(SPIKES.shots);
  }

  private burst(n: number): void {
    const m = this.m;
    const p = m.g.player;
    const from = m.rng.next() * 6.283;
    p.swingT = m.g.time;
    for (let i = 0; i < n; i++) this.shoot(from + (i / n) * 6.283, SPIKES.speed, SPIKES.range * (1 + m.stat('range')), this.might(SPIKES.dmg, 'far'), { color: '#14c9bb', pierce: true });
    m.g.puff(p.x, p.y - HAND_Z, 'ring', 46, '#14c9bb', 0.25);
    m.g.audio.play('crash');
  }

  // ---- penguin ---------------------------------------------------------------------------

  private close(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    let b = this.button;
    if (!b) {
      const foe = this.cd > 0 ? null : m.nearest(BOUNCE.range * (1 + m.stat('range')), false);
      if (!foe) return;
      this.cd = BOUNCE.cd;
      this.pose(foe.x, foe.y);
      b = this.button = { x: p.x, y: p.y, foe, left: BOUNCE.hits + m.stat('multi'), seen: new Set(), turn: 0 };
      m.g.audio.play('shot');
    }
    b.turn += dt * 16;
    if (b.foe?.dead) b.foe = this.next(b);
    const to = b.foe ? m.mark(b.foe, b.y) : p;
    const d = dist(b.x, b.y, to.x, to.y);
    const step = BOUNCE.speed * dt;
    if (d > step + (b.foe ? 6 : 14)) {
      b.x += ((to.x - b.x) / d) * step;
      b.y += ((to.y - b.y) / d) * step;
      return;
    }
    if (!b.foe) {
      this.button = null;
      return;
    }
    const f = b.foe;
    b.seen.add(f.id);
    b.left--;
    m.hit(f, this.might(BOUNCE.dmg, 'far'), 120, to.x - p.x, to.y - p.y);
    b.foe = b.left > 0 ? this.next(b) : null;
  }

  private next(b: { x: number; y: number; seen: Set<number> }): Foe | null {
    let best: Foe | null = null;
    let bd: number = BOUNCE.hop;
    for (const f of this.m.foes) {
      const d = f.dead || f.state === 'guard' || b.seen.has(f.id) ? 1e9 : this.m.gap(f, b.x, b.y);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  // ---- bat ---------------------------------------------------------------------------------

  private cry(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    for (const c of this.cries) c.t += dt;
    this.cries = this.cries.filter((c) => c.t < 0.35);
    const range = CRY.range * (1 + m.stat('range'));
    const foe = this.cd > 0 ? null : m.nearest(range, false);
    if (!foe) return;
    this.cd = CRY.cd;
    const at = m.mark(foe, p.y);
    this.pose(at.x, at.y);
    const a = Math.atan2(at.y - p.y, at.x - p.x);
    this.cries.push({ a, t: 0, r: range });
    m.g.audio.play('siren');
    const within = (x: number, y: number) => Math.abs(angDiff(Math.atan2(y - p.y, x - p.x), a)) < CRY.half;
    let heard = 0;
    for (const f of m.foes) {
      const q = m.mark(f, p.y);
      if (f.dead || m.gap(f, p.x, p.y) > range || (f !== foe && !within(q.x, q.y))) continue;
      heard++;
      m.hit(f, this.might(CRY.dmg, 'far'), CRY.push);
    }
    for (const b of m.balls) if (dist(b.x, b.y, p.x, p.y) < range && within(b.x, b.y)) b.life = 0;
    const heal = Math.min(CRY.most, heard * CRY.heal, m.maxHp - m.hp);
    if (heal <= 0) return;
    m.hp += heal;
    m.number(p.x, p.y - 58, '+' + Math.ceil(heal), COLORS.green);
  }

  // ---- flamingo ------------------------------------------------------------------------------

  /** From 0 to 1 while it stands still. */
  private get calm(): number {
    return clamp(this.still / LIKES.full, 0, 1);
  }

  private like(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    // A step or two costs some of the pose, not all of it.
    this.still = p.moving ? Math.max(0, this.still - dt * 4) : Math.min(LIKES.full, this.still + dt);
    if (this.cd > 0) return;
    const range = LIKES.range * (1 + m.stat('range'));
    const f = m.nearest(range, true);
    if (!f) return;
    this.cd = LIKES.slow + (LIKES.fast - LIKES.slow) * this.calm;
    const at = m.mark(f, p.y);
    this.pose(at.x, at.y);
    this.shoot(Math.atan2(at.y - p.y, at.x - p.x) + m.rng.range(-0.05, 0.05), LIKES.speed, range + 40, this.might(LIKES.dmg, 'far'), { pic: thrown(HEART, 10, 8) });
    m.g.audio.play('shot');
  }

  // ---- snail -----------------------------------------------------------------------------------

  private smear(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    for (const s of this.trail) s.t += dt;
    this.trail = this.trail.filter((s) => s.t < SLIME.secs);
    const last = this.trail[this.trail.length - 1];
    if (!last || dist(last.x, last.y, p.x, p.y) > SLIME.step) this.trail.push({ x: p.x, y: p.y + 4, t: 0 });
    // Standing still keeps the puddle fresh.
    else last.t = 0;
    for (const f of m.foes) {
      // What flies stays clean, except for the big ones, who hang low.
      const s = m.rules.foes[f.kind];
      if (f.dead || f.state === 'guard' || (s.flies && !s.up) || !this.trail.some((q) => m.gap(f, q.x, q.y) < SLIME.r)) continue;
      if (!s.heavy) f.lagT = Math.max(f.lagT, SLIME.lag);
      if ((this.spared.get(f.id) || 0) > m.t) continue;
      this.spared.set(f.id, m.t + SLIME.again);
      m.hit(f, this.might(SLIME.dmg, 'melee'), 0);
    }
  }

  // ---- drawing ----------------------------------------------------------------------

  ground(c: CanvasRenderingContext2D): void {
    this.more.ground(c);
    this.last.ground(c);
    for (const s of this.trail) {
      const k = Math.min(1, (SLIME.secs - s.t) / 1.2);
      c.globalAlpha = 0.62 * k;
      c.fillStyle = '#b4e84a';
      c.beginPath();
      c.ellipse(s.x, s.y, SLIME.r * (0.6 + 0.4 * k), SLIME.r * 0.6 * (0.6 + 0.4 * k), 0, 0, 6.283);
      c.fill();
    }
    c.globalAlpha = 0.9;
    c.fillStyle = '#efffc0';
    for (let i = 0; i < this.trail.length; i += 3) c.fillRect(this.trail[i].x - 7 + ((i * 5) % 11), this.trail[i].y - 5, 5, 3);
    c.globalAlpha = 1;
    if (this.m.hero !== 'flamingo' || !this.calm) return;
    // The spotlight fills up while it poses.
    const p = this.m.g.player;
    c.strokeStyle = '#ff5c9e';
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(p.x, p.y + 6, 34, 15, 0, -1.571, -1.571 + 6.283 * this.calm);
    c.stroke();
  }

  standing(add: Add): void {
    const { g } = this.m;
    this.more.standing(add);
    this.last.standing(add);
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
    this.more.above(c);
    this.last.above(c);
    this.drawCries(c);
    this.drawButton(c);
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

  private drawCries(c: CanvasRenderingContext2D): void {
    const p = this.m.g.player;
    for (const w of this.cries) {
      const k = w.t / 0.35;
      c.globalAlpha = 1 - k * 0.8;
      for (let i = 0; i < 3; i++) {
        const r = w.r * clamp(k * 1.3 - i * 0.16, 0, 1);
        if (r < 12) continue;
        for (const [width, color] of [[9, INK], [5, '#22e0d0']] as const) {
          c.strokeStyle = color;
          c.lineWidth = width;
          c.beginPath();
          c.arc(p.x, p.y - HAND_Z, r, w.a - CRY.half, w.a + CRY.half);
          c.stroke();
        }
      }
      c.globalAlpha = 1;
    }
  }

  private drawButton(c: CanvasRenderingContext2D): void {
    const b = this.button;
    if (!b) return;
    c.fillStyle = 'rgba(0,0,0,.2)';
    c.fillRect(b.x - 8, b.y - 1, 16, 4);
    c.save();
    c.translate(b.x, b.y - HAND_Z);
    c.rotate(b.turn);
    for (const [r, color] of [[12, INK], [10, '#ff3b4e']] as const) {
      c.fillStyle = color;
      c.fillRect(-r, -r, r * 2, r * 2);
    }
    c.strokeStyle = '#fffaf2';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-5, -5);
    c.lineTo(5, 5);
    c.moveTo(5, -5);
    c.lineTo(-5, 5);
    c.stroke();
    c.restore();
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
