// What the third batch of heroes does by itself. See heroes.ts, which calls this.
import { COLORS, angDiff, dist } from '../types';
import { HAND_Z } from '../render';
import { COOKIES, CROW, DAM, HIDE, LOADER, SHRIEK, SMASH, SNIP, SURF, SWARM, VACUUM, WHIP } from './data';
import { INK, Rect, thrown } from './arms';
import type { Add, HeroAct } from './heroes';
import type { Foe, Tide } from './tide';
import { hyp } from '../../../../shared/content/hyp';

const COOKIE: Rect[] = [['#d49049', 2, 0, 5, 9], ['#d49049', 0, 2, 9, 5], ['#d49049', 1, 1, 7, 7], ['#5a2f16', 2, 2, 2, 2], ['#5a2f16', 5, 4, 2, 2], ['#5a2f16', 3, 6, 1, 1]];
// A squirrel that glides, with its head to the left and its tail behind.
const MINI: Rect[] = [['#8a4f24', 12, 0, 5, 7], ['#c98a52', 13, 1, 3, 4], ['#b5713a', 4, 4, 11, 4], ['#f6e3c4', 5, 7, 9, 2], ['#b5713a', 0, 2, 6, 6], ['#8a4f24', 2, 0, 2, 2], ['#f6e3c4', 0, 6, 3, 2], ['#25232d', 1, 4, 2, 2], ['#8a4f24', 5, 9, 2, 2], ['#8a4f24', 12, 8, 2, 2]];

interface Dam {
  x: number;
  y: number;
  t: number;
}

interface Mini {
  x: number;
  y: number;
  cd: number;
  left: boolean;
}

export class MoreActs {
  private cd = 0;
  /** Beaver. */
  dams: Dam[] = [];
  private spared = new Map<number, number>();
  /** Opossum: seconds left of playing dead, and until it may again. */
  private deadT = 0;
  private restT = 0;
  /** Capybara: how far the ring is, from 0 to 1. */
  private load = 0;
  /** Hamster: cookies in its cheeks, and whether it is spitting. */
  private cheeks = 0;
  private spits = false;
  /** Sloth, crab and chameleon: the last blow, only a look. */
  private lash: { a: number; t: number; x: number; y: number } | null = null;
  /** Elephant: seconds left of breathing in. */
  private suckT = 0;
  /** Chameleon: seconds left unseen, and where it was seen last. */
  private hideT = 0;
  private hideCd = 0;
  seen: { x: number; y: number } | null = null;
  /** Shark: the dash, and where it was a step ago. */
  private surf: { a: number; t: number; hit: Set<number> } | null = null;
  private from = { x: 0, y: 0 };
  /** Squirrel. */
  minis: Mini[] = [];

  constructor(private m: Tide, private act: HeroAct) {}

  clear(): void {
    this.cd = 0.8;
    this.dams = [];
    this.minis = [];
    this.spared.clear();
    this.deadT = this.restT = this.load = this.suckT = this.hideT = 0;
    this.cheeks = COOKIES.cheeks;
    this.spits = false;
    this.lash = this.surf = this.seen = null;
    this.hideCd = HIDE.every / 2;
    const p = this.m.g.player;
    p.faint = p.lies = false;
  }

  /** Nothing hurts the player right now. */
  get safe(): boolean {
    return this.deadT > 0 || this.hideT > 0 || !!this.surf;
  }

  /** Extra speed. Whoever plays dead only crawls. */
  get rush(): number {
    return this.deadT > 0 ? -0.65 : 0;
  }

  get magnet(): number {
    return this.suckT > 0 ? 2 : 0;
  }

  /** The player took a blow. */
  hurt(): void {
    if (this.m.role !== 'opossum' || this.restT > 0 || this.m.hp <= 0) return;
    this.deadT = SHRIEK.dead;
    this.restT = SHRIEK.rest;
    this.m.g.player.lies = true;
    this.m.g.audio.play('fail');
  }

  step(dt: number): void {
    const m = this.m;
    const pace = 1 + m.stat('haste') + m.early();
    this.cd -= dt * pace;
    if (this.lash && (this.lash.t += dt) > 0.22) this.lash = null;
    switch (m.role) {
      case 'beaver':
        return this.dam(dt);
      case 'opossum':
        return this.shriek(dt);
      case 'capybara':
        return this.spin(dt * pace);
      case 'hamster':
        return this.spit(dt * pace);
      case 'sloth':
        return this.whip();
      case 'rooster':
        return this.crow();
      case 'elephant':
        return this.breathe(dt);
      case 'chameleon':
        return this.sneak(dt);
      case 'crab':
        return this.snip();
      case 'shark':
        return this.ride(dt);
      case 'squirrel':
        return this.swarm(dt);
      case 'gorilla':
        return this.smash();
    }
  }

  private range(r: number): number {
    return r * (1 + this.m.stat('range'));
  }

  /** Everyone around a point. Returns how many there were. */
  private around(x: number, y: number, r: number, dmg: number, push: number, then?: (f: Foe) => void): number {
    let n = 0;
    for (const f of this.m.foes) {
      if (f.dead || f.state === 'guard' || this.m.gap(f, x, y) > r) continue;
      n++;
      then?.(f);
      this.m.hit(f, dmg, push, f.x - x, f.y - y);
    }
    return n;
  }

  // ---- beaver -------------------------------------------------------------------------

  private dam(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    for (const d of this.dams) d.t += dt;
    this.dams = this.dams.filter((d) => d.t < DAM.secs);
    const foe = this.cd > 0 ? null : m.nearest(320, false);
    if (foe) {
      this.cd = DAM.every;
      const at = m.mark(foe, p.y);
      this.act.pose(at.x, at.y);
      const k = Math.min(DAM.ahead, dist(at.x, at.y, p.x, p.y) * 0.6);
      const d = { x: p.x + Math.cos(p.angle) * k, y: p.y + Math.sin(p.angle) * k, t: 0 };
      m.keepIn(d, 20);
      this.dams.push(d);
      if (this.dams.length > DAM.max) this.dams.shift();
      m.g.puff(d.x, d.y, 'smoke', 22, '#cdb189', 0.4);
      m.g.audio.play('door');
    }
    for (const d of this.dams) {
      for (const f of m.foes) {
        const s = m.rules.foes[f.kind];
        const dx = f.x - d.x;
        const dy = f.y - d.y;
        const w = DAM.w + s.rx * 0.6;
        const h = DAM.d + s.ry * 0.6;
        if (f.dead || f.state === 'guard' || Math.abs(dx) > w || Math.abs(dy) > h) continue;
        // Out by the nearest side. The heavy ones walk through, but feel the teeth.
        if (!s.heavy) {
          if (w - Math.abs(dx) < h - Math.abs(dy)) f.x = d.x + Math.sign(dx || 1) * w;
          else f.y = d.y + Math.sign(dy || 1) * h;
          // Slides along, so that nobody is stuck behind it for good.
          f.x += Math.sign(dx || 1) * 30 * dt;
        }
        if ((this.spared.get(f.id) || 0) > m.t) continue;
        this.spared.set(f.id, m.t + DAM.again);
        m.hit(f, this.act.might(DAM.dmg, 'melee'), 90, dx, dy);
      }
      for (const b of m.balls) {
        if (Math.abs(b.x - d.x) > DAM.w + 4 || Math.abs(b.y - d.y) > DAM.d + 6) continue;
        b.life = 0;
        m.g.burst(b.x, b.y - HAND_Z, 2, '#c3cad8', 110, 3);
      }
    }
  }

  // ---- opossum --------------------------------------------------------------------------

  private shriek(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    this.restT -= dt;
    if (this.deadT > 0) {
      this.deadT -= dt;
      if (this.deadT > 0) return;
      p.lies = false;
      this.cd = SHRIEK.every;
      return this.scream(SHRIEK.loud);
    }
    if (this.cd > 0 || !m.nearest(this.range(SHRIEK.range), false)) return;
    this.cd = SHRIEK.every;
    this.scream(1);
  }

  private scream(k: number): void {
    const { g } = this.m;
    const p = g.player;
    const r = this.range(SHRIEK.range) * (k > 1 ? 1.3 : 1);
    p.swingT = g.time;
    for (const q of [1, 0.75, 0.5]) g.puff(p.x, p.y - HAND_Z, 'ring', r * q, k > 1 ? COLORS.white : '#aaa3c4', 0.3);
    g.audio.play('siren');
    this.around(p.x, p.y, r, this.act.might(SHRIEK.dmg * k, 'far'), 200, (f) => {
      if (k > 1) f.stunT = SHRIEK.stun;
    });
  }

  // ---- capybara ----------------------------------------------------------------------------

  private spin(dt: number): void {
    const m = this.m;
    const { g } = m;
    const p = g.player;
    this.load += dt / LOADER.secs;
    if (this.load < 1) return;
    // A full ring waits for someone to push, or something to heal.
    if (!m.nearest(this.range(LOADER.range), false) && m.hp >= m.maxHp) {
      this.load = 1;
      return;
    }
    this.load = 0;
    p.swingT = g.time;
    const r = this.range(LOADER.range);
    g.puff(p.x, p.y - 10, 'ring', r, '#1fb6ff', 0.35);
    g.puff(p.x, p.y - 10, 'ring', r * 0.6, COLORS.white, 0.3);
    g.audio.play('ok');
    this.around(p.x, p.y, r, this.act.might(LOADER.dmg, 'melee'), LOADER.push);
    const heal = Math.min(m.maxHp * LOADER.heal, m.maxHp - m.hp);
    if (heal <= 0) return;
    m.hp += heal;
    m.number(p.x, p.y - 58, '+' + Math.ceil(heal), COLORS.green);
  }

  // ---- hamster --------------------------------------------------------------------------------

  private spit(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (!this.spits) {
      this.cheeks = Math.min(COOKIES.cheeks, this.cheeks + (COOKIES.cheeks / COOKIES.refill) * dt);
      if (this.cheeks < COOKIES.cheeks || !m.nearest(this.range(COOKIES.range), true)) return;
      this.spits = true;
      this.cd = 0;
    }
    if (this.cd > 0) return;
    const foe = m.nearest(this.range(COOKIES.range), true);
    if (!foe || this.cheeks < 1) {
      this.spits = false;
      return;
    }
    this.cd = COOKIES.gap;
    this.cheeks--;
    const at = m.mark(foe, p.y);
    this.act.pose(at.x, at.y);
    this.act.shoot(p.angle + m.rng.range(-0.16, 0.16), COOKIES.speed, this.range(COOKIES.range) + 30, this.act.might(COOKIES.dmg, 'far'), { pic: thrown(COOKIE, 9, 9), spin: true });
    m.g.audio.play('shot');
  }

  // ---- sloth ------------------------------------------------------------------------------------

  private whip(): void {
    const m = this.m;
    const p = m.g.player;
    const r = this.range(WHIP.range);
    const foe = this.cd > 0 ? null : m.nearest(r, false);
    if (!foe) return;
    this.cd = WHIP.cd;
    const to = m.mark(foe, p.y);
    this.act.pose(to.x, to.y);
    const a = p.angle;
    this.lash = { a, t: 0, x: r, y: 0 };
    m.g.audio.play('door');
    for (const f of m.foes) {
      const at = m.mark(f, p.y);
      if (f.dead || f.state === 'guard' || m.gap(f, p.x, p.y) > r) continue;
      if (f !== foe && Math.abs(angDiff(Math.atan2(at.y - p.y, at.x - p.x), a)) > WHIP.half) continue;
      if (!m.rules.foes[f.kind].heavy) f.lagT = Math.max(f.lagT, WHIP.lag);
      m.hit(f, this.act.might(WHIP.dmg, 'melee'), WHIP.push);
    }
  }

  // ---- rooster --------------------------------------------------------------------------------------

  private crow(): void {
    const m = this.m;
    const { g } = m;
    const p = g.player;
    const r = this.range(CROW.range);
    if (this.cd > 0 || !m.nearest(r * 0.8, false)) return;
    this.cd = CROW.cd;
    p.swingT = g.time;
    for (const q of [1, 0.7, 0.4]) g.puff(p.x, p.y - HAND_Z, 'ring', r * q, '#ff7a1a', 0.35);
    g.audio.play('siren');
    this.around(p.x, p.y, r, this.act.might(CROW.dmg, 'far'), 0, (f) => (f.stunT = CROW.stun));
  }

  // ---- elephant ---------------------------------------------------------------------------------------

  private breathe(dt: number): void {
    const m = this.m;
    const { g } = m;
    const p = g.player;
    const r = this.range(VACUUM.range);
    if (this.suckT <= 0) {
      if (this.cd > 0 || !m.nearest(r, false)) return;
      this.cd = VACUUM.cd;
      this.suckT = VACUUM.secs;
      g.audio.play('rocket');
      return;
    }
    p.swingT = g.time;
    this.suckT -= dt;
    let caught = 0;
    for (const f of m.foes) {
      // Nobody wants a countdown any closer.
      if (f.dead || m.rules.foes[f.kind].heavy || f.kind === 'timer' || m.gap(f, p.x, p.y) > r) continue;
      const d = dist(f.x, f.y, p.x, p.y);
      caught++;
      // Whoever is being pulled can't bite.
      f.cd = Math.max(f.cd, 0.35);
      if (d < VACUUM.near) continue;
      const step = Math.min(d - VACUUM.near, VACUUM.pull * dt);
      f.x += ((p.x - f.x) / d) * step;
      f.y += ((p.y - f.y) / d) * step;
      if (!m.rules.foes[f.kind].flies) g.world.resolve(f, 12);
    }
    if (this.suckT > 0) return;
    const b = this.range(VACUUM.blast);
    g.puff(p.x, p.y - 10, 'ring', b, '#ffd23f', 0.35);
    g.burst(p.x, p.y - HAND_Z, 16, '#93b7e6', 320, 5);
    g.audio.play('boom');
    this.around(p.x, p.y, b, this.act.might(VACUUM.dmg + VACUUM.each * Math.min(VACUUM.most, caught), 'melee'), VACUUM.push);
  }

  // ---- chameleon -----------------------------------------------------------------------------------------

  private sneak(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.hideT > 0) {
      this.hideT -= dt;
      if (this.hideT <= 0) {
        this.seen = null;
        p.faint = false;
        m.g.puff(p.x, p.y - HAND_Z, 'ring', 34, '#c3e02c', 0.25);
      }
    } else if ((this.hideCd -= dt) <= 0 && m.foes.length) {
      this.hideCd = HIDE.every;
      this.hideT = HIDE.secs;
      this.seen = { x: p.x, y: p.y };
      p.faint = true;
      m.g.puff(p.x, p.y - HAND_Z, 'smoke', 26, '#c4ccdf', 0.4);
      m.g.audio.play('door');
    }
    const foe = this.cd > 0 ? null : m.nearest(this.range(HIDE.range), true);
    if (!foe) return;
    this.cd = HIDE.cd;
    const at = m.mark(foe, p.y);
    this.act.pose(at.x, at.y);
    this.lash = { a: p.angle, t: 0, x: at.x, y: at.y };
    m.g.audio.play('punch');
    m.hit(foe, this.act.might(HIDE.dmg * (this.hideT > 0 ? HIDE.sneak : 1), 'melee'), 120);
  }

  // ---- crab ------------------------------------------------------------------------------------------------

  private snip(): void {
    const m = this.m;
    const p = m.g.player;
    const reach = this.range(SNIP.reach);
    const near = (f: Foe) => {
      const s = m.rules.foes[f.kind];
      const at = m.mark(f, p.y);
      return !f.dead && f.state !== 'guard' && Math.abs(at.x - p.x) - s.rx < reach && Math.abs(at.y - p.y) - s.ry < SNIP.tall;
    };
    if (this.cd > 0 || !m.foes.some(near)) return;
    this.cd = SNIP.cd;
    p.swingT = m.g.time;
    this.lash = { a: 0, t: 0, x: reach, y: 0 };
    m.g.audio.play('punch');
    for (const f of m.foes) if (near(f)) m.hit(f, this.act.might(SNIP.dmg, 'melee'), SNIP.push, f.x - p.x, 0);
  }

  // ---- shark -------------------------------------------------------------------------------------------------

  private ride(dt: number): void {
    const m = this.m;
    const { g } = m;
    const p = g.player;
    const s = this.surf;
    if (!s) {
      const dx = p.x - this.from.x;
      const dy = p.y - this.from.y;
      this.from = { x: p.x, y: p.y };
      if (this.cd > 0 || !p.moving || hyp(dx, dy) < 0.2) return;
      // Only where the player is going anyway, and only for someone to bite.
      const a = Math.atan2(dy, dx);
      const ahead = (f: Foe) => !f.dead && f.state !== 'guard' && f.kind !== 'timer' && m.gap(f, p.x, p.y) < SURF.sight && Math.abs(angDiff(Math.atan2(f.y - p.y, f.x - p.x), a)) < 0.6;
      if (!m.foes.some(ahead)) return;
      this.cd = SURF.cd;
      this.surf = { a, t: SURF.secs, hit: new Set() };
      g.audio.play('rocket');
      return;
    }
    s.t -= dt;
    p.angle = s.a;
    p.swingT = g.time;
    p.x += Math.cos(s.a) * SURF.speed * dt;
    p.y += Math.sin(s.a) * SURF.speed * dt;
    m.keepIn(p, p.r);
    g.world.resolve(p, p.r);
    this.from = { x: p.x, y: p.y };
    if (Math.random() < dt * 60) g.puff(p.x - Math.cos(s.a) * 20, p.y + 6, 'smoke', 11, '#6fd3ff', 0.35);
    for (const f of m.foes) {
      if (f.dead || f.state === 'guard' || s.hit.has(f.id) || m.gap(f, p.x, p.y) > SURF.reach) continue;
      s.hit.add(f.id);
      f.cd = Math.max(f.cd, 0.7);
      m.hit(f, this.act.might(SURF.dmg, 'melee'), SURF.push, Math.cos(s.a) + (f.x - p.x) * 0.03, Math.sin(s.a) + (f.y - p.y) * 0.03);
      g.audio.play('crash');
    }
    if (s.t > 0) return;
    this.surf = null;
    m.graceT = Math.max(m.graceT, SURF.after);
  }

  // ---- squirrel ------------------------------------------------------------------------------------------------------

  private swarm(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    const n = SWARM.first + Math.floor(m.wave / SWARM.waves);
    while (this.minis.length < n) this.minis.push({ x: p.x + (this.minis.length % 2 ? 24 : -24), y: p.y, cd: 0, left: false });
    const taken: Foe[] = [];
    this.minis.forEach((b, i) => {
      b.cd -= dt * (1 + m.stat('haste') + m.early());
      let foe: Foe | null = null;
      let bd = 1e9;
      for (const f of m.foes) {
        if (f.dead || f.state === 'guard') continue;
        // Each for one of its own, and none far from the squirrel.
        const d = m.gap(f, b.x, b.y) + dist(f.x, f.y, p.x, p.y) * 0.5 + (taken.includes(f) ? 160 : 0);
        if (d < bd) {
          bd = d;
          foe = f;
        }
      }
      if (foe) taken.push(foe);
      const turn = m.t * 3 + (i / n) * 6.283;
      const to = foe ? m.mark(foe, b.y) : { x: p.x + Math.cos(turn) * 44, y: p.y + Math.sin(turn) * 26 };
      const d = dist(b.x, b.y, to.x, to.y);
      if (foe && m.gap(foe, b.x, b.y) < SWARM.reach) {
        if (b.cd > 0) return;
        b.cd = SWARM.cd;
        m.hit(foe, this.act.might(SWARM.dmg, 'far'), 30, foe.x - b.x, foe.y - b.y);
      } else if (d > 4) {
        const step = Math.min(d, SWARM.speed * dt);
        b.left = to.x < b.x;
        b.x += ((to.x - b.x) / d) * step;
        b.y += ((to.y - b.y) / d) * step;
      }
    });
  }

  // ---- gorilla -----------------------------------------------------------------------------------------------------

  private smash(): void {
    const m = this.m;
    const { g } = m;
    const p = g.player;
    const foe = this.cd > 0 ? null : m.nearest(this.range(SMASH.near), false);
    if (!foe) return;
    this.cd = SMASH.cd;
    const at = m.mark(foe, p.y);
    this.act.pose(at.x, at.y);
    const x = p.x + Math.cos(p.angle) * SMASH.ahead;
    const y = p.y + Math.sin(p.angle) * SMASH.ahead;
    const r = this.range(SMASH.range);
    g.puff(x, y, 'ring', r, '#b0a89e', 0.35);
    g.puff(x, y, 'flash', r * 0.5, '#fff6a8', 0.1);
    for (let i = 0; i < 6; i++) g.puff(x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r * 0.6, 'smoke', 13, '#aab3c5', 0.4);
    for (let i = 0; i < 6; i++) g.knock(x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r, (Math.random() - 0.5) * 300, -160, true);
    g.audio.play('boom');
    this.around(x, y, r, this.act.might(SMASH.dmg, 'melee'), SMASH.push);
  }

  // ---- drawing --------------------------------------------------------------------------------------------------------

  ground(c: CanvasRenderingContext2D): void {
    const m = this.m;
    const p = m.g.player;
    if (m.role === 'capybara') {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const a = -1.571 + (i / n) * 6.283;
        c.fillStyle = i / n < this.load ? '#1fb6ff' : 'rgba(11,15,26,.22)';
        c.beginPath();
        c.ellipse(p.x + Math.cos(a) * 38, p.y + 4 + Math.sin(a) * 19, 5, 3.5, 0, 0, 6.283);
        c.fill();
      }
    }
    if (this.suckT > 0) {
      // Rings that close in.
      for (let i = 0; i < 3; i++) {
        const k = (this.suckT * 2.4 + i / 3) % 1;
        const r = 30 + k * (this.range(VACUUM.range) - 30);
        c.globalAlpha = 1 - k * 0.8;
        c.strokeStyle = '#6690c8';
        c.lineWidth = 4;
        c.beginPath();
        c.ellipse(p.x, p.y, r, r * 0.8, 0, 0, 6.283);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
  }

  standing(add: Add): void {
    for (const d of this.dams) {
      // Blinks before it goes.
      if (d.t > DAM.secs - 1 && Math.floor(d.t * 10) % 2) continue;
      add(d.x, d.y + DAM.d, DAM.w + 6, 40, false, (c) => {
        const x = Math.round(d.x - DAM.w);
        const y = Math.round(d.y - 14);
        const w = DAM.w * 2;
        c.fillStyle = 'rgba(8,8,24,.24)';
        c.fillRect(x + 4, y + 25, w, 6);
        c.fillStyle = INK;
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          c.moveTo(x + i * (w / 8), y);
          c.lineTo(x + (i + 0.5) * (w / 8), y - 11);
          c.lineTo(x + (i + 1) * (w / 8), y);
        }
        c.fill();
        c.fillRect(x - 2, y - 2, w + 4, 28);
        c.fillStyle = '#c3cad8';
        c.fillRect(x, y, w, 24);
        c.fillStyle = '#8f99ad';
        c.fillRect(x, y + 17, w, 7);
        c.fillStyle = '#4a7dff';
        c.fillRect(x + w * 0.3, y + 4, w * 0.4, 9);
        c.fillStyle = INK;
        for (const s of [0, 1]) {
          c.beginPath();
          c.moveTo(s ? x + w - 7 : x + 7, y + 8);
          c.lineTo(s ? x + w - 14 : x + 14, y + 3);
          c.lineTo(s ? x + w - 14 : x + 14, y + 13);
          c.fill();
        }
      });
    }
    const pic = thrown(MINI, 17, 11);
    for (const b of this.minis) {
      const up = 30 + Math.sin(this.m.t * 16 + b.x) * 2;
      add(b.x, b.y, 14, 50, true, (c) => {
        c.fillStyle = 'rgba(8,8,24,.22)';
        c.fillRect(b.x - 6, b.y - 1, 12, 3);
        c.save();
        c.translate(b.x, b.y - up);
        // Drawn with its head to the left.
        if (!b.left) c.scale(-1, 1);
        c.drawImage(pic.img, -pic.w / 2, -pic.h / 2, pic.w, pic.h);
        c.restore();
      });
    }
  }

  above(c: CanvasRenderingContext2D): void {
    const m = this.m;
    const p = m.g.player;
    this.drawStuns(c);
    const l = this.lash;
    if (!l) return;
    const k = l.t / 0.22;
    if (m.role === 'sloth') {
      // The cable comes round from one side to the other.
      const a = l.a - WHIP.half + k * WHIP.half * 2;
      const x = p.x + Math.cos(a) * l.x;
      const y = p.y - HAND_Z + Math.sin(a) * l.x;
      const bend = a - 0.7;
      for (const [w, color] of [[9, INK], [5, '#4fa8ff']] as const) {
        c.strokeStyle = color;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(p.x, p.y - HAND_Z);
        c.quadraticCurveTo(p.x + Math.cos(bend) * l.x * 0.6, p.y - HAND_Z + Math.sin(bend) * l.x * 0.6, x, y);
        c.stroke();
      }
      c.fillStyle = INK;
      c.fillRect(x - 9, y - 9, 18, 18);
      c.fillStyle = '#dbe7f2';
      c.fillRect(x - 7, y - 7, 14, 14);
      c.fillStyle = '#e8a100';
      c.fillRect(x - 5, y - 4, 3, 8);
      c.fillRect(x + 2, y - 4, 3, 8);
    } else if (m.role === 'chameleon') {
      const out = Math.sin(Math.min(1, k) * Math.PI);
      const sx = p.x + Math.cos(l.a) * 14;
      const sy = p.y - HAND_Z - 14;
      const x = sx + (l.x - sx) * out;
      const y = sy + (l.y - HAND_Z - sy) * out;
      for (const [w, color, r] of [[10, INK, 9], [6, '#ff5f86', 7]] as const) {
        c.strokeStyle = c.fillStyle = color;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(x, y);
        c.stroke();
        c.beginPath();
        c.arc(x, y, r, 0, 6.283);
        c.fill();
      }
    } else if (m.role === 'crab') {
      for (const s of [-1, 1]) this.drawBlades(c, p.x + s * (l.x - 34), p.y - HAND_Z + 6, s, Math.max(0, 1 - k * 2.2), k > 0.7 ? (1 - k) / 0.3 : 1);
    }
  }

  /** A pair of blades that point away from the crab and snap shut. */
  private drawBlades(c: CanvasRenderingContext2D, x: number, y: number, side: number, open: number, alpha: number): void {
    c.globalAlpha = Math.max(0, alpha);
    for (const s of [-1, 1]) {
      c.save();
      c.translate(x - side * 22, y);
      c.scale(side, s);
      c.rotate(open * 0.7);
      for (const [grow, color] of [[3, INK], [0, s < 0 ? '#f2432b' : '#b8240f']] as const) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(-grow, -grow);
        c.quadraticCurveTo(26, -grow, 58 + grow * 2, -grow);
        c.quadraticCurveTo(40, 20 + grow, 6, 18 + grow);
        c.lineTo(-grow, 10 + grow);
        c.fill();
      }
      c.restore();
    }
    c.globalAlpha = 1;
  }

  /** Stars over everyone who stands stunned. */
  private drawStuns(c: CanvasRenderingContext2D): void {
    for (const f of this.m.foes) {
      if (!f.stunT || f.stunT <= 0 || f.dead || this.m.rules.foes[f.kind].heavy) continue;
      for (let i = 0; i < 3; i++) {
        const a = this.m.t * 6 + i * 2.094;
        const x = Math.round(f.x + Math.cos(a) * 16);
        const y = Math.round(f.y - 52 + Math.sin(a) * 5);
        c.fillStyle = INK;
        c.fillRect(x - 5, y - 2, 10, 4);
        c.fillRect(x - 2, y - 5, 4, 10);
        c.fillStyle = '#ff7a1a';
        c.fillRect(x - 3, y - 1, 6, 2);
        c.fillRect(x - 1, y - 3, 2, 6);
      }
    }
  }
}
