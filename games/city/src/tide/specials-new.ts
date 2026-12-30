// The second batch of one-of-a-kind foes: a run brings one of two in every wave. As in
// specials.ts, whatever they put on the ground warns in the same way before it hurts. Numbers are
// in data.ts, pictures in content/foes.ts. specials.ts calls this.
import { BOSSES, NewSpecial, ODD, SpecialFoe } from './data';
import type { Foe, Tide } from './tide';
import { angDiff, clamp, dist } from '../types';
import { specialPic } from './art';
import { NEW_SPECIAL } from '../../../../shared/content/foes';
import type { Specials } from './specials';
import { T } from '../../i18n/game';

const HAND_Z = 18;
const INK = '#0b0f1a';
const RED = '#ff3d64';
const GREEN = '#28c36a';

/** Something on the ground that strikes after `t` seconds and stays for `life`. */
interface Danger {
  kind: 'round' | 'strip' | 'abc';
  /** The middle of a circle, or where a strip begins. */
  x: number;
  y: number;
  /** How far it reaches. A strip is `len` long in direction `a` and twice `r` wide. */
  r: number;
  len: number;
  a: number;
  t: number;
  secs: number;
  life: number;
  dmg: number;
  /** What falls or lies there. */
  look: '' | 'bolt' | 'paper' | 'fire' | 'chain' | 'pin' | 'car';
}
interface Wave { x: number; y: number; r: number; a: number }
interface Bubble { x: number; y: number; vx: number; vy: number; t: number }
interface Gate { x: number; y: number }
interface Route { pts: { x: number; y: number }[]; t: number; way: number }
interface Quiz { spots: { x: number; y: number }[]; good: number; t: number }

export function isNewSpecial(kind: string): kind is NewSpecial {
  return kind in NEW_SPECIAL;
}

export class NewSpecials {
  private dangers: Danger[] = [];
  private waves: Wave[] = [];
  private bubbles: Bubble[] = [];
  private gates: Gate[] = [];
  private routes: Route[] = [];
  private quiz: Quiz | null = null;
  /** A frame around the player: seconds left. */
  private cell: { x: number; y: number; t: number } | null = null;
  /** Left and right are swapped for so long. */
  private mixT = 0;
  /** What the trash can remembers. */
  private bin: string[] = [];
  /** Who has a medal, and which. */
  private medals = new Map<number, number>();
  /** The health of the undo arrow, every half second. */
  private past: number[] = [];
  /** When a foe may go through a gate again. */
  private went = new Map<number, number>();

  constructor(private readonly m: Tide, private readonly s: Specials) {}

  clear(): void {
    this.dangers = [];
    this.waves = [];
    this.bubbles = [];
    this.gates = [];
    this.routes = [];
    this.quiz = this.cell = null;
    this.mixT = 0;
    this.bin = [];
    this.medals.clear();
    this.past = [];
    this.went.clear();
    for (const a of this.m.arms) a.lockT = 0;
  }

  /** The player walks left for right. */
  get mixed(): boolean {
    return this.mixT > 0;
  }

  private of(kind: NewSpecial): Foe[] {
    return this.m.foes.filter((f) => f.kind === kind && !f.dead);
  }

  born(f: Foe): void {
    f.t = 0;
    if (f.kind === 'weakPass') f.n = ODD.pass.stars;
    if (f.kind === 'jamPrint') f.fireT = 1.2;
    if (f.kind === 'adWall') f.t = ODD.wall.down;
    if (f.kind === 'botNet') this.wire(f);
    if (f.kind === 'trapSub') {
      f.state = 'guard';
      f.addsT = ODD.trap.adds;
      f.fireT = 1.4;
      const b = this.m.addFoe('appQuit', f.x + 130, f.y + 40, true);
      b.mate = f;
      b.t = ODD.trap.jump;
    }
    if (f.kind === 'dataHall') f.n = 3;
    if (f.kind === 'lockGang') {
      f.t = 4;
      f.addsT = 3;
      f.n = 0;
    }
  }

  /** Nothing aims at it, and it is not there to be hit. */
  hidden(f: Foe): boolean {
    return f.state === 'guard' && (f.kind === 'brokeDisk' || f.kind === 'mapPin');
  }

  /** How high above its shadow it is. */
  lift(f: Foe): number {
    if (f.kind !== 'mapPin' || f.state !== 'guard') return 0;
    const k = clamp(1 - f.t / ODD.pin.up, 0, 1);
    return Math.sin(k * Math.PI) * 240;
  }

  move(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    const p = m.g.player;
    const s = this.s;
    f.t -= dt;
    switch (f.kind as NewSpecial) {
      case 'dateBook':
        s.near(f, a, d, 230, speed, dt);
        if (!s.due(f, dt, ODD.date.every)) return;
        f.n = 1 + m.rng.int(ODD.date.max);
        m.call(f.x, f.y, f.n);
        m.g.audio.play('door');
        return;
      case 'mapPin':
        if (f.state === 'guard') {
          // In the air, on its way to where the player stood.
          const k = Math.min(1, dt / Math.max(dt, f.t + dt));
          f.x += (f.to!.x - f.x) * k;
          f.y += (f.to!.y - f.y) * k;
          if (f.t > 0) return;
          f.state = 'rest';
          f.t = 0.9;
          return;
        }
        if (f.state === 'rest') {
          if (f.t <= 0) f.state = 'chase';
          return;
        }
        s.near(f, a, d, 180, speed * 0.6, dt);
        if (!s.due(f, dt, ODD.pin.every)) return;
        f.state = 'guard';
        f.t = ODD.pin.up;
        f.to = { x: p.x, y: p.y };
        this.round(p.x, p.y, ODD.pin.r, ODD.pin.up, ODD.pin.dmg, 'pin');
        m.g.audio.play('rocket');
        return;
      case 'weakPass':
        s.near(f, a, d, 0, speed, dt);
        if (s.due(f, dt, ODD.pass.every)) m.fan(f.x, f.y - 20, 4, a, 0.7, 165, ODD.pass.dmg);
        return;
      case 'trashCan':
        s.near(f, a, d, 240, speed, dt);
        if (!s.due(f, dt, ODD.trash.every)) return;
        for (let i = 0; i < ODD.trash.n && this.bin.length; i++) m.summon(this.bin.pop()!, f.x + (i - 1) * 46, f.y + 26, false);
        m.g.puff(f.x, f.y - 60, 'ring', 40, '#8fd4fa', 0.35);
        m.g.audio.play('ok');
        return;
      case 'rainApp':
        s.near(f, a, d, 0, speed, dt);
        if (!s.due(f, dt, ODD.rain.every)) return;
        this.round(p.x, p.y, ODD.rain.r, ODD.rain.warn, ODD.rain.dmg, 'bolt');
        for (let i = 0; i < ODD.rain.more; i++) this.round(p.x + m.rng.range(-190, 190), p.y + m.rng.range(-130, 130), ODD.rain.r, ODD.rain.warn, ODD.rain.dmg, 'bolt');
        return;
      case 'survey':
        s.near(f, a, d, 260, speed, dt);
        if (this.quiz || !s.due(f, dt, ODD.survey.every)) return;
        return this.ask();
      case 'brokeDisk':
        return this.disk(f, a, d, speed, dt);
      case 'jamPrint':
        if (f.state === 'open') {
          if (f.t <= 0) {
            f.state = 'chase';
            f.n = 0;
            f.fireT = 0.7;
          }
          return;
        }
        s.near(f, a, d, 250, speed, dt);
        if (!s.due(f, dt, ODD.paper.every)) return;
        if (f.n! >= ODD.paper.n) {
          f.state = 'open';
          f.t = ODD.paper.jam;
          m.g.audio.play('fail');
          return;
        }
        f.n!++;
        this.strip(f.x, f.y, a, ODD.paper.len, ODD.paper.half, ODD.paper.warn, ODD.paper.stay, ODD.paper.dmg, 'paper');
        return;
      case 'voiceBot':
        s.near(f, a, d, 200, speed, dt);
        if (!s.due(f, dt, ODD.voice.every)) return;
        this.waves.push({ x: f.x, y: f.y - 14, r: 20, a: a + m.rng.range(-1.1, 1.1) });
        m.g.audio.play('siren');
        return;
      case 'zoomLens': {
        s.near(f, a, d, 270, speed, dt);
        if (!s.due(f, dt, ODD.zoom.every)) return;
        const o = s.around(f, ODD.zoom.range).find((q) => !q.size || q.size === 1);
        // The sun burns through the glass where the player stands.
        this.round(p.x, p.y, 40, 1, ODD.zoom.dmg, 'fire');
        if (!o) return;
        this.grow(o, ODD.zoom.hp, ODD.zoom.size);
        f.to = { x: o.x, y: o.y };
        f.t = 0.5;
        return;
      }
      case 'zipPack': {
        const k = f.hp / f.maxHp;
        if (!f.n) f.size = 1 - (1 - ODD.zip.small) * clamp((1 - k) * 2, 0, 1);
        if (!f.n && k <= 0.5) {
          f.n = 1;
          f.size = ODD.zip.big;
          f.hp += f.maxHp * ODD.zip.hp;
          m.ring(f.x, f.y - 20, 16, m.rng.next() * 6.283, 160, 9);
          m.g.puff(f.x, f.y - 40, 'ring', 110, '#ffcf3a', 0.4);
          m.g.audio.play('boom');
        }
        s.near(f, a, d, 0, speed * (f.n ? ODD.zip.speed : 1), dt);
        if (f.n && s.due(f, dt, ODD.zip.every)) m.fan(f.x, f.y - 20, 8, a, 1, 185, 9);
        return;
      }
      case 'groupCall': {
        s.near(f, a, d, 240, speed, dt);
        if (!s.due(f, dt, ODD.call.every)) return;
        const left = Math.max(1, Math.ceil((f.hp / f.maxHp) * 4));
        const on = (f.n = (f.n! + 1) % left);
        const dmg = ODD.call.dmg;
        if (on === 0) m.fan(f.x, f.y - 20, 3, a, 0.5, 200, dmg);
        else if (on === 1) m.ring(f.x, f.y - 20, 9, m.rng.next() * 6.283, 145, dmg);
        else if (on === 2) m.fan(f.x, f.y - 20, 2, a, 0.08, 300, dmg);
        else m.fan(f.x, f.y - 20, 5, a, 1.6, 165, dmg);
        return;
      }
      case 'mixLang':
        s.near(f, a, d, 220, speed, dt);
        if (!s.due(f, dt, ODD.mix.every)) return;
        for (const k of [-0.3, 0, 0.3]) this.bubbles.push({ x: f.x, y: f.y - 10, vx: Math.cos(a + k) * ODD.mix.speed * m.calm(), vy: Math.sin(a + k) * ODD.mix.speed * m.calm(), t: 0 });
        m.g.audio.play('door');
        return;
      case 'topThree':
        s.near(f, a, d, 280, speed, dt);
        if (!s.due(f, dt, ODD.medal.every)) return;
        s.around(f, 700).filter((o) => !this.medals.has(o.id)).slice(0, ODD.medal.n).forEach((o, i) => {
          this.medals.set(o.id, i + 1);
          this.grow(o, ODD.medal.hp, ODD.medal.size);
          o.fastT = 9;
        });
        return;
      case 'adWall':
        s.near(f, a, d, 130, f.state === 'dash' ? speed * 0.5 : speed, dt);
        if (f.t > 0) return;
        f.state = f.state === 'dash' ? 'chase' : 'dash';
        f.t = f.state === 'dash' ? ODD.wall.up : ODD.wall.down;
        m.g.audio.play('door');
        return;
      case 'hotServer':
        if (f.state === 'open') {
          s.near(f, a, d, 200, speed * 0.4, dt);
          if (s.due(f, dt, ODD.heat.every)) {
            m.ring(f.x, f.y - 30, 12, m.rng.next() * 6.283, 160, ODD.heat.dmg);
            this.round(p.x, p.y, 40, 0.9, ODD.heat.dmg, 'fire');
          }
          if (f.t > 0) return;
          f.state = 'chase';
          f.n = 0;
          return;
        }
        s.near(f, a, d, 0, speed, dt);
        if (f.n! < 1) return void (f.n = Math.max(0, f.n! - ODD.heat.cool * dt));
        f.state = 'open';
        f.t = ODD.heat.secs;
        f.fireT = 0.35;
        m.g.audio.play('siren');
        return;
      case 'badCert':
        s.near(f, a, d, 260, speed, dt);
        if (this.cell) {
          if (s.due(f, dt, ODD.cert.shot)) s.ball(f.x, f.y - 20, a, 210, ODD.cert.dmg, false);
          return;
        }
        if ((f.addsT -= dt) > 0) return;
        f.addsT = ODD.cert.every;
        f.fireT = 0.6;
        this.cell = { x: p.x, y: p.y - 6, t: ODD.cert.secs };
        m.g.audio.play('fail');
        return;
      case 'sendAway':
        return this.redirect(f, a, d, speed, dt);
      case 'undoArrow':
        s.near(f, a, d, 170, speed, dt);
        if (s.due(f, dt, 1.7)) m.fan(f.x, f.y - 20, 5, a, 0.8, 190, 9);
        return this.undo(f, dt);
      case 'lootBox':
        return this.loot(f, a, d, speed, dt);
      case 'lostRoute':
        s.near(f, a, d, 270, speed, dt);
        if (s.due(f, dt, ODD.route.every)) this.plan(f);
        return;
      case 'botNet':
        s.near(f, a, d, 0, speed, dt);
        if (!this.of('appNode').length) {
          if ((f.addsT -= dt) <= 0) this.wire(f);
          if (s.due(f, dt, 1.6)) m.fan(f.x, f.y - 30, 7, a, 1.1, 185, 10);
        } else if (s.due(f, dt, 3.4)) m.ring(f.x, f.y - 30, 12, m.rng.next() * 6.283, 150, 8);
        return;
      case 'trapSub':
        return this.trap(f, a, d, speed, dt);
      case 'dataHall':
        return this.hall(f, a, d, speed, dt);
      case 'lockGang':
        return this.gang(f, a, d, speed, dt);
      case 'appQuit':
        return this.flee(f, a, d, speed, dt);
      case 'appKey':
        f.n! -= dt;
        if (f.n! <= 0) f.dead = true;
        return this.flee(f, a, d, speed, dt);
      case 'appNode': {
        // On its place around the middle.
        const o = f.mate!;
        const at = f.n! * (6.283 / ODD.net.n) + m.t * ODD.net.turn;
        f.x += (o.x + Math.cos(at) * ODD.net.r - f.x) * Math.min(1, dt * 6);
        f.y += (o.y - 14 + Math.sin(at) * ODD.net.r * 0.72 - f.y) * Math.min(1, dt * 6);
        return;
      }
      case 'appBit':
        // Out at first, then after the player.
        if (f.t > 0) return s.go(f, Math.cos(f.face!) * 190 * dt * f.t, Math.sin(f.face!) * 150 * dt * f.t);
        return s.near(f, a, d, 0, speed, dt);
    }
  }

  // ---- tricks ------------------------------------------------------------------------------

  private round(x: number, y: number, r: number, t: number, dmg: number, look: Danger['look']): void {
    const a = this.m.area;
    this.dangers.push({ kind: 'round', x: clamp(x, a.x + 20, a.x + a.w - 20), y: clamp(y, a.y + this.m.top, a.y + a.h - 12), r, len: 0, a: 0, t, secs: t, life: 0.15, dmg, look });
  }

  private strip(x: number, y: number, a: number, len: number, half: number, t: number, life: number, dmg: number, look: Danger['look']): void {
    this.dangers.push({ kind: 'strip', x, y, r: half, len, a, t, secs: t, life, dmg, look });
  }

  private grow(o: Foe, hp: number, size: number): void {
    o.hp *= hp;
    o.maxHp *= hp;
    o.size = size;
    this.m.g.puff(o.x, o.y - HAND_Z, 'ring', 46, '#6fd3ff', 0.4);
    this.m.g.audio.play('ok');
  }

  /** Three circles, one of them green. */
  private ask(): void {
    const { m } = this;
    const { area: ar, g, rng } = m;
    const from = rng.next() * 6.283;
    const r = ODD.survey.r;
    const spots = [0, 1, 2].map((i) => {
      const a = from + i * 2.094;
      return { x: clamp(g.player.x + Math.cos(a) * 135, ar.x + r, ar.x + ar.w - r), y: clamp(g.player.y + Math.sin(a) * 110, ar.y + m.top + r, ar.y + ar.h - r) };
    });
    this.quiz = { spots, good: rng.int(3), t: ODD.survey.secs };
    g.audio.play('ok');
  }

  /** Twice it falls into eight pieces. Those that are left heal it when it comes back together. */
  private disk(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    if (f.state === 'guard') {
      const bits = this.of('appBit');
      if (bits.length && f.t > 0) {
        // The middle of all pieces is where it will be.
        const x = bits.reduce((n, b) => n + b.x, 0) / bits.length;
        const y = bits.reduce((n, b) => n + b.y, 0) / bits.length;
        f.x += (x - f.x) * Math.min(1, dt * 3);
        f.y += (y - f.y) * Math.min(1, dt * 3);
        return;
      }
      f.state = 'chase';
      f.fireT = 1;
      for (const b of bits) {
        b.dead = true;
        m.g.puff(b.x, b.y - HAND_Z, 'ring', 26, '#8fb0ff', 0.3);
      }
      m.g.puff(f.x, f.y - 40, 'ring', 80, '#8fb0ff', 0.4);
      if (bits.length) {
        f.hp = Math.min(f.maxHp, f.hp + f.maxHp * ODD.disk.heal * bits.length);
        m.g.audio.play('ok');
      } else m.hit(f, f.maxHp * ODD.disk.lose, 0);
      return;
    }
    this.s.near(f, a, d, 190, speed, dt);
    if (this.s.due(f, dt, 2)) m.ring(f.x, f.y - 30, 10, m.rng.next() * 6.283, 155, 9);
    if (f.hp > f.maxHp * (f.n ? 0.33 : 0.67) || f.n! > 1) return;
    f.n!++;
    f.state = 'guard';
    f.t = ODD.disk.secs;
    for (let i = 0; i < ODD.disk.bits; i++) {
      const b = m.addFoe('appBit', f.x, f.y - 14, true);
      b.face = (i / ODD.disk.bits) * 6.283;
      b.n = i;
      b.t = 1.1;
      b.cd = 0.5;
    }
    m.g.burst(f.x, f.y - 40, 24, '#4a7dff', 320, 6);
    m.g.audio.play('crash');
  }

  /** One gate near the player, one near itself. Whatever goes into one comes out of the other. */
  private redirect(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    this.s.near(f, a, d, 290, speed, dt);
    if ((f.addsT -= dt) <= 0) {
      f.addsT = ODD.send.every;
      const away = m.rng.next() * 6.283;
      const near = { x: m.g.player.x + Math.cos(away) * 170, y: m.g.player.y + Math.sin(away) * 130 };
      const far = { x: f.x + Math.cos(a) * 60, y: f.y + 10 };
      for (const q of [near, far]) {
        m.keepIn(q, 30);
        q.y = Math.max(q.y, m.area.y + m.top + 40);
      }
      this.gates = [near, far];
      m.g.audio.play('door');
    }
    if (!this.gates.length || !this.s.due(f, dt, ODD.send.shot)) return;
    const [q] = this.gates;
    m.fan(f.x, f.y - 20, 3, a, 0.5, 190, ODD.send.dmg);
    m.fan(q.x, q.y - 16, 3, Math.atan2(m.g.player.y - q.y, m.g.player.x - q.x), 0.5, 160, ODD.send.dmg);
  }

  private undo(f: Foe, dt: number): void {
    const m = this.m;
    if ((f.addsT -= dt) > 0) return;
    // `addsT` counts half seconds. `past` holds the last five seconds.
    f.addsT = 0.5;
    this.past.push(f.hp);
    f.to = undefined;
    if (this.past.length <= ODD.undo.every * 2) return;
    const then = this.past[0];
    this.past = [];
    if (f.n! >= ODD.undo.times || then - f.hp < f.maxHp * 0.02) return;
    f.n!++;
    const more = Math.min(then - f.hp, f.maxHp * ODD.undo.most);
    f.hp += more;
    m.number(f.x, f.y - 110, '+' + Math.round(more), '#c9a8ff');
    m.g.puff(f.x, f.y - 40, 'ring', 90, '#9b6cf0', 0.45);
    m.g.audio.play('fail');
  }

  /** Opens again and again: bullets, popups, bombs, bytes, or nothing at all. Then it stands open. */
  private loot(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    if (f.state === 'open') {
      if (f.t > 0) return;
      f.state = 'chase';
      f.prize = 0;
      f.fireT = 1;
      return;
    }
    this.s.near(f, a, d, 90, speed, dt);
    if (f.state === 'aim') {
      if (f.t > 0) return;
      f.state = 'chase';
      m.g.puff(f.x, f.y - 90, 'ring', 60, '#b07cff', 0.4);
      if (f.prize === 1) m.ring(f.x, f.y - 60, 20, m.rng.next() * 6.283, 155, 10);
      if (f.prize === 2) m.call(f.x, f.y, 5);
      if (f.prize === 3) m.drop(f.x + 60, f.y + 20, 4);
      if (f.prize === 4) for (let i = 0; i < 6; i++) this.round(m.g.player.x + (i ? m.rng.range(-170, 170) : 0), m.g.player.y + (i ? m.rng.range(-120, 120) : 0), 46, 1, 12, 'fire');
      if (f.prize === 5) {
        f.state = 'open';
        f.t = ODD.loot.open;
        m.g.audio.play('fail');
      }
      return;
    }
    if (!this.s.due(f, dt, ODD.loot.every)) return;
    // Every fourth time at the latest it is empty.
    f.n = f.n! >= 3 ? 0 : f.n! + 1;
    f.prize = f.n === 0 ? 5 : 1 + m.rng.int(5);
    if (f.prize === 5) f.n = 0;
    f.state = 'aim';
    f.t = 0.9;
    m.g.audio.play('ok');
  }

  /** A way through the page with three turns that passes the player. */
  private plan(f: Foe): void {
    const { m } = this;
    const { area: a, g, rng } = m;
    const p = g.player;
    const left = rng.next() < 0.5;
    const top = a.y + m.top + 30;
    const low = a.y + a.h - 26;
    const x1 = clamp(p.x + rng.range(-150, 150), a.x + 60, a.x + a.w - 60);
    const y1 = rng.range(top, low);
    const pts = [{ x: left ? a.x - 30 : a.x + a.w + 30, y: y1 }, { x: x1, y: y1 }, { x: x1, y: clamp(p.y, top, low) }, { x: left ? a.x + a.w + 30 : a.x - 30, y: clamp(p.y, top, low) }];
    this.routes.push({ pts, t: ODD.route.warn, way: 0 });
    f.face = 0;
    g.audio.play('siren');
  }

  private wire(f: Foe): void {
    for (let i = 0; i < ODD.net.n; i++) {
      const o = this.m.addFoe('appNode', f.x, f.y - 14, true);
      o.n = i;
      o.mate = f;
      o.cd = 0.8;
    }
    f.addsT = ODD.net.back;
  }

  /** The boss of wave 10 has no health to hit. The button that ends it runs away. */
  private trap(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    const low = f.hp < f.maxHp / 2;
    this.s.near(f, a, d, 190, speed, dt);
    if ((f.addsT -= dt) <= 0) {
      f.addsT = ODD.trap.adds * (low ? 0.8 : 1);
      m.call(f.x, f.y, 4);
    }
    if (!this.s.due(f, dt, low ? 1.5 : 1.9)) return;
    const pick = (f.n = (f.n! + 1) % 3);
    if (pick === 0) m.ring(f.x, f.y - 40, 15, m.rng.next() * 6.283, 145, 8);
    else if (pick === 1) m.fan(f.x, f.y - 40, 5, a, 1, 180, 8);
    else for (const k of [-1, 0, 1]) this.strip(f.x, f.y - 10, a + k * 0.42, 560, 15, 1, 0.22, 11, 'chain');
  }

  private flee(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    const ar = m.area;
    if (f.kind === 'appQuit' && f.t <= 0) {
      f.t = ODD.trap.jump;
      f.n = (f.n ?? 0) + 1;
      m.g.puff(f.x, f.y - 14, 'smoke', 24, '#e9e2e6', 0.35);
      const to = this.s.spot(ODD.trap.away);
      f.x = to.x;
      f.y = to.y;
      m.g.puff(f.x, f.y - 14, 'ring', 40, '#ffffff', 0.35);
      m.g.audio.play('door');
      return;
    }
    // Away from the player, but rather along an edge than into it.
    const mid = Math.atan2(ar.y + ar.h * 0.55 - f.y, ar.x + ar.w / 2 - f.x);
    const edge = Math.min(f.x - ar.x, ar.x + ar.w - f.x, f.y - ar.y - m.top, ar.y + ar.h - f.y);
    const run = a + Math.PI + (edge < 90 ? angDiff(mid, a + Math.PI) * 0.55 : Math.sin(m.t * 1.3 + f.id) * 0.5);
    // The button tires with every jump, so that one with nothing but a hammer gets it too.
    const tired = f.kind === 'appQuit' ? Math.max(ODD.trap.least, 1 - Math.max(0, (f.n ?? 0) - ODD.trap.fresh) * ODD.trap.tire) : 1;
    const k = (d < 260 ? 1 : 0.35) * tired;
    this.s.go(f, Math.cos(run) * speed * k * dt, Math.sin(run) * speed * k * dt);
  }

  /** Three racks take turns. Each third of its health is one of them. */
  private hall(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    const left = Math.max(1, Math.ceil((f.hp / f.maxHp) * 3));
    if (f.state === 'guard') {
      if (f.t > 0) return;
      f.state = 'chase';
      f.fireT = 0.6;
    }
    if (left < f.n!) {
      f.n = left;
      f.state = 'guard';
      f.t = ODD.hall.pause;
      m.g.burst(f.x + (left - 1) * 56, f.y - 60, 26, '#7a86a0', 320, 6);
      m.g.audio.play('boom');
      m.call(f.x, f.y, 5);
      return;
    }
    this.s.near(f, a, d, 210, speed, dt);
    if (!this.s.due(f, dt, [0, 1.45, 1.6, 1.8][left])) return;
    f.prize = (f.prize + 1) % left;
    if (f.prize === 0) this.s.tiles(7, 13);
    else if (f.prize === 1) m.fan(f.x, f.y - 50, 9, a, 1.4, 185, 10);
    else m.ring(f.x, f.y - 50, 22, m.rng.next() * 6.283, 150, 10);
    if (left === 1) m.ring(f.x, f.y - 50, 12, m.rng.next() * 6.283, 130, 10);
  }

  /** The last boss: takes the player's weapons away, one by one. The key brings one back. */
  private gang(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    const p = m.g.player;
    const act = f.hp > (f.maxHp * 2) / 3 ? 0 : f.hp > f.maxHp / 3 ? 1 : 2;
    if (act > f.n!) {
      f.n = act;
      f.state = 'guard';
      f.t = ODD.lock.pause;
      m.g.audio.play('siren');
      m.g.banner(T.tide.names.lockGang, T.tide.gangActs[act - 1], true);
      return;
    }
    if (f.state === 'guard') {
      if (f.t > 0) return;
      f.state = 'chase';
      f.fireT = 0.5;
      f.t = 1;
    }
    this.s.near(f, a, d, 170, speed, dt);
    if (f.t <= 0) {
      f.t = ODD.lock.every - act;
      this.lock(f);
    }
    if ((f.addsT -= dt) <= 0) {
      f.addsT = ODD.lock.adds;
      m.call(f.x, f.y, 4);
    }
    if (act === 2 && m.t % 1.7 < dt) this.round(p.x, p.y, 44, 1, 13, 'fire');
    if (!this.s.due(f, dt, 1.9)) return;
    f.prize = (f.prize + 1) % (act ? 3 : 2);
    if (f.prize === 0) m.ring(f.x, f.y - 50, 20, m.rng.next() * 6.283, 150, 10);
    else if (f.prize === 1) {
      // Links of a chain hit the ground one after the other, right through the player.
      const n = ODD.lock.chain;
      for (const k of act ? [-0.35, 0.35] : [0])
        for (let i = 1; i <= n; i++) this.round(f.x + Math.cos(a + k) * i * 62, f.y + Math.sin(a + k) * i * 62, ODD.lock.r, ODD.lock.warn + i * 0.07, ODD.lock.dmg, 'chain');
      m.g.audio.play('hit');
    } else m.fan(f.x, f.y - 50, 9, a, 1.3, 190, 10);
  }

  private lock(f: Foe): void {
    const m = this.m;
    // One always stays.
    const open = m.arms.filter((w) => !(w.lockT! > 0));
    if (open.length < 2) return;
    const w = m.rng.pick(open);
    w.lockT = ODD.lock.secs;
    const at = this.s.spot(200);
    const k = m.addFoe('appKey', at.x, at.y, true);
    k.n = ODD.lock.secs;
    k.arm = w;
    m.g.puff(at.x, at.y - 14, 'ring', 50, '#6fd3ff', 0.4);
    m.bolts.push({ x1: f.x, y1: f.y - 40, x2: m.g.player.x, y2: m.g.player.y, color: '#ff5a6e', t: 0.3 });
    m.g.audio.play('fail');
  }

  // ---- blows --------------------------------------------------------------------------------

  /** What is left of a blow. */
  taken(f: Foe, dmg: number): number {
    const m = this.m;
    switch (f.kind as NewSpecial) {
      case 'weakPass': {
        if (!f.n) return dmg;
        // The blow lands on an asterisk.
        f.t = Math.max(f.t, 0);
        f.face = (f.face ?? f.maxHp * ODD.pass.share) - dmg;
        if (f.face <= 0) {
          f.n--;
          f.face = undefined;
          m.g.burst(f.x, f.y - 22, 8, '#ffffff', 220, 5);
          m.g.audio.play('crash');
        }
        return 0;
      }
      case 'jamPrint':
        return f.state === 'open' ? dmg * (1 + ODD.paper.more) : dmg;
      case 'lootBox':
        return f.state === 'open' ? dmg * (1 + ODD.loot.more) : dmg;
      case 'adWall':
        if (f.state !== 'dash') return dmg;
        if (m.t > (f.face ?? 0)) {
          f.face = m.t + ODD.wall.every;
          this.s.ball(f.x, f.y - 24, Math.atan2(m.g.player.y - f.y + 24, m.g.player.x - f.x) + m.rng.range(-0.2, 0.2), ODD.wall.speed, ODD.wall.dmg, false);
        }
        return 0;
      case 'hotServer':
        if (f.state !== 'open') f.n = Math.min(1, f.n! + (ODD.heat.per * dmg) / f.maxHp);
        return f.state === 'open' ? dmg * 0.6 : dmg;
      case 'botNet':
        return this.of('appNode').length ? dmg * ODD.net.left : dmg;
      case 'appQuit': {
        const boss = f.mate!;
        boss.hp -= dmg;
        boss.hitT = m.g.time;
        // The last click ends it all.
        if (boss.hp <= 0) {
          boss.state = 'open';
          boss.hp = 1;
          m.hit(boss, 1e9, 0);
        }
        return 0;
      }
      default:
        return dmg;
    }
  }

  died(f: Foe): void {
    const m = this.m;
    switch (f.kind as NewSpecial) {
      case 'survey':
        this.quiz = null;
        return;
      case 'badCert':
        this.cell = null;
        return;
      case 'sendAway':
        this.gates = [];
        return;
      case 'lostRoute':
        this.routes = this.routes.filter((r) => r.t <= 0);
        return;
      case 'brokeDisk':
        for (const o of m.foes) if (o.kind === 'appBit') o.dead = true;
        return;
      case 'botNet':
        for (const o of m.foes) if (o.kind === 'appNode') o.dead = true;
        return;
      case 'topThree':
        this.medals.clear();
        return;
      case 'trapSub':
        for (const o of m.foes) if (o.kind === 'appQuit') o.dead = true;
        return;
      case 'lockGang':
        for (const o of m.foes) if (o.kind === 'appKey') o.dead = true;
        for (const w of m.arms) w.lockT = 0;
        return;
      case 'appKey':
        if (f.arm) f.arm.lockT = 0;
        m.g.puff(m.g.player.x, m.g.player.y - HAND_Z, 'ring', 60, '#6fd3ff', 0.4);
        m.g.audio.play('ok');
    }
  }

  /** An ordinary foe is gone. */
  gone(f: Foe): void {
    this.medals.delete(f.id);
    if (this.m.rules.foes[f.kind].heavy || f.kind === 'chatLine' || f.kind === 'picBit' || f.kind === 'crumb' || !this.of('trashCan').length) return;
    this.bin.push(f.kind);
    if (this.bin.length > ODD.trash.keeps) this.bin.shift();
  }

  // ---- dangers ------------------------------------------------------------------------------

  step(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    this.mixT -= dt;
    for (const w of m.arms) if (w.lockT) w.lockT = Math.max(0, w.lockT - dt);
    for (const d of this.dangers) {
      const before = d.t;
      if (d.t > 0) d.t -= dt;
      else d.life -= dt;
      if (before > 0 && d.t <= 0) this.strike(d);
      if (d.t > 0) continue;
      if (this.within(d, p.x, p.y, 5)) m.hurt(d.dmg);
      if (m.phase !== 'fight') return;
    }
    this.dangers = this.dangers.filter((d) => d.life > 0);
    this.sounds(dt);
    if (m.phase !== 'fight') return;
    this.drift(dt);
    if (m.phase !== 'fight') return;
    this.drive(dt);
    if (m.phase !== 'fight') return;
    this.sparks();
    if (m.phase !== 'fight') return;
    const q = this.quiz;
    if (q && (q.t -= dt) <= 0) {
      this.quiz = null;
      const good = q.spots[q.good];
      m.g.puff(good.x, good.y, 'ring', ODD.survey.r, GREEN, 0.3);
      m.g.audio.play('boom');
      if (dist(p.x, p.y, good.x, good.y) > ODD.survey.r + 8) {
        m.g.burst(p.x, p.y - HAND_Z, 12, RED, 240, 5);
        m.hurt(ODD.survey.dmg);
      }
    }
    const box = this.cell;
    if (box) {
      if ((box.t -= dt) <= 0) this.cell = null;
      p.x = clamp(p.x, box.x - ODD.cert.w + p.r, box.x + ODD.cert.w - p.r);
      p.y = clamp(p.y, box.y - ODD.cert.h + p.r, box.y + ODD.cert.h - p.r);
      m.keepIn(p, p.r);
    }
    if (this.gates.length) this.pass();
  }

  private within(d: Danger, x: number, y: number, room: number): boolean {
    if (d.kind === 'round') return dist(d.x, d.y * 1.25, x, y * 1.25) < d.r + room;
    const [dx, dy] = [x - d.x, y - d.y];
    const along = dx * Math.cos(d.a) + dy * Math.sin(d.a);
    const out = d.look === 'paper' ? d.len * Math.min(1, (ODD.paper.stay - d.life) * 6) : d.len;
    return along > 0 && along < out && Math.abs(dy * Math.cos(d.a) - dx * Math.sin(d.a)) < d.r + room;
  }

  private strike(d: Danger): void {
    const { g } = this.m;
    if (d.kind === 'round') {
      g.puff(d.x, d.y - 8, 'ring', d.r, '#ff9a3d', 0.3);
      g.burst(d.x, d.y - 12, d.look === 'chain' ? 4 : 10, d.look === 'bolt' ? '#ffffff' : d.look === 'pin' ? '#ff4d4d' : d.look === 'chain' ? '#8f97ad' : '#ff7a1f', 230, 5);
    }
    if (d.look !== 'chain' || Math.random() < 0.4) g.audio.play(d.look === 'paper' ? 'door' : d.look === 'bolt' ? 'crash' : 'boom');
  }

  /** Rings of sound with a gap. */
  private sounds(dt: number): void {
    const { m } = this;
    const p = m.g.player;
    for (const w of this.waves) {
      w.r += ODD.voice.speed * m.calm() * dt;
      const d = dist(p.x, p.y, w.x, w.y);
      if (Math.abs(d - w.r) < 9 && Math.abs(angDiff(Math.atan2(p.y - w.y, p.x - w.x), w.a)) > ODD.voice.gap) m.hurt(ODD.voice.dmg);
      if (m.phase !== 'fight') return;
    }
    this.waves = this.waves.filter((w) => w.r < ODD.voice.far);
  }

  private drift(dt: number): void {
    const { m } = this;
    const p = m.g.player;
    for (const b of this.bubbles) {
      b.t += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.abs(b.x - p.x) > ODD.mix.r + 6 || Math.abs(b.y - p.y) > ODD.mix.r + 6) continue;
      b.t = 99;
      this.mixT = ODD.mix.secs;
      m.g.puff(p.x, p.y - HAND_Z, 'ring', 50, '#28c3a2', 0.4);
      m.hurt(ODD.mix.dmg);
      if (m.phase !== 'fight') return;
    }
    this.bubbles = this.bubbles.filter((b) => b.t < 6);
  }

  /** Where a car is that has come so far along a route, or null past its end. */
  private at(r: Route, way: number): { x: number; y: number; a: number } | null {
    for (let i = 1; i < r.pts.length; i++) {
      const [p, q] = [r.pts[i - 1], r.pts[i]];
      const d = dist(p.x, p.y, q.x, q.y);
      if (way < d) return { x: p.x + ((q.x - p.x) * way) / d, y: p.y + ((q.y - p.y) * way) / d, a: Math.atan2(q.y - p.y, q.x - p.x) };
      way -= d;
    }
    return null;
  }

  private cars(r: Route): { x: number; y: number; a: number }[] {
    const out = [];
    for (let i = 0; i < ODD.route.cars; i++) {
      const way = r.way - i * ODD.route.gap;
      const at = way > 0 ? this.at(r, way) : null;
      if (at) out.push(at);
    }
    return out;
  }

  private drive(dt: number): void {
    const { m } = this;
    const p = m.g.player;
    for (const r of this.routes) {
      if (r.t > 0) {
        if ((r.t -= dt) <= 0) m.g.audio.play('rocket');
        continue;
      }
      r.way += ODD.route.speed * dt;
      for (const q of this.cars(r)) if (Math.abs(q.x - p.x) < ODD.route.half + 6 && Math.abs(q.y - p.y) < ODD.route.half + 3) m.hurt(ODD.route.dmg);
      if (m.phase !== 'fight') return;
    }
    this.routes = this.routes.filter((r) => r.t > 0 || r.way < ODD.route.cars * ODD.route.gap || this.cars(r).length);
  }

  /** The wires between the machines of the bot net. */
  private wires(): [Foe, Foe][] {
    const nodes = this.of('appNode').sort((a, b) => a.n! - b.n!);
    const out: [Foe, Foe][] = [];
    nodes.forEach((f, i) => {
      const next = nodes.find((o) => o.n === (f.n! + 1) % ODD.net.n);
      if (next && next !== nodes[i]) out.push([f, next]);
    });
    return out;
  }

  private sparks(): void {
    const { m } = this;
    const p = m.g.player;
    for (const [a, b] of this.wires()) {
      const [vx, vy] = [b.x - a.x, b.y - a.y];
      const k = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
      if (dist(p.x, p.y, a.x + vx * k, a.y + vy * k) < 11) return m.hurt(ODD.net.dmg);
    }
  }

  /** Foes that step into the far gate come out near the player. */
  private pass(): void {
    const { m } = this;
    const [near, far] = this.gates;
    for (const f of m.foes) {
      if (f.dead || m.rules.foes[f.kind].heavy || dist(f.x, f.y, far.x, far.y) > 110 || (this.went.get(f.id) || 0) > m.t) continue;
      this.went.set(f.id, m.t + 6);
      m.g.puff(f.x, f.y - HAND_Z, 'ring', 26, '#3f9bff', 0.3);
      f.x = near.x;
      f.y = near.y;
      f.stunT = 0.5;
      m.g.puff(f.x, f.y - HAND_Z, 'ring', 30, '#ff9a3d', 0.3);
    }
  }

  // ---- pictures -----------------------------------------------------------------------------

  look(f: Foe): number {
    switch (f.kind as NewSpecial) {
      case 'dateBook':
      case 'weakPass':
      case 'dataHall':
      case 'appBit':
        return f.n!;
      case 'groupCall':
        return Math.max(1, Math.ceil((f.hp / f.maxHp) * 4)) + 10 * Math.min(f.n!, 3);
      case 'adWall':
        return f.state === 'dash' ? 1 : 0;
      case 'lootBox':
        return f.state === 'aim' || f.state === 'open' ? f.prize : 0;
      case 'lockGang':
        return Math.max(0, Math.min(59, Math.ceil(59 * (f.hp / f.maxHp))));
      default:
        return 0;
    }
  }

  ground(c: CanvasRenderingContext2D): void {
    const { m } = this;
    const dash = (color: string, w: number, on: number[]) => {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.setLineDash(on);
    };
    for (const d of this.dangers) {
      const k = clamp(1 - d.t / d.secs, 0, 1);
      if (d.kind === 'round') {
        c.fillStyle = `rgba(255,61,100,${0.12 + 0.28 * k})`;
        dash(RED, 2, [7, 5]);
        c.beginPath();
        c.ellipse(d.x, d.y, d.r, d.r * 0.8, 0, 0, 6.283);
        c.fill();
        c.stroke();
      } else {
        c.save();
        c.translate(d.x, d.y);
        c.rotate(d.a);
        if (d.t > 0) {
          c.fillStyle = `rgba(255,61,100,${0.14 + 0.2 * k})`;
          c.fillRect(0, -d.r, d.len, d.r * 2);
          dash(RED, 2, [10, 8]);
          c.strokeRect(0, -d.r, d.len, d.r * 2);
        } else if (d.look === 'paper') {
          const len = d.len * Math.min(1, (ODD.paper.stay - d.life) * 6);
          c.globalAlpha = Math.min(1, d.life * 4);
          c.fillStyle = INK;
          c.fillRect(0, -d.r - 2, len + 2, d.r * 2 + 4);
          c.fillStyle = '#ffffff';
          c.fillRect(0, -d.r, len, d.r * 2);
          c.fillStyle = '#ffb3c0';
          for (const s of [-1, 1]) c.fillRect(0, s * (d.r - 3) - 2, len, 4);
          c.fillStyle = '#c3cad8';
          for (let x = 20; x < len - 60; x += 74) {
            c.fillRect(x, -7, 52, 4);
            c.fillRect(x, 3, 34, 4);
          }
        } else {
          c.globalAlpha = Math.min(1, d.life * 8);
          c.fillStyle = INK;
          c.fillRect(0, -d.r, d.len, d.r * 2);
          c.fillStyle = '#ff5c8a';
          c.fillRect(0, -d.r + 3, d.len, d.r * 2 - 6);
          c.fillStyle = '#ffffff';
          c.fillRect(0, -3, d.len, 6);
        }
        c.restore();
        c.globalAlpha = 1;
      }
      c.setLineDash([]);
    }
    for (const r of this.routes) {
      if (r.t <= 0) continue;
      c.lineJoin = 'round';
      const k = 1 - r.t / ODD.route.warn;
      for (const [w, color] of [[ODD.route.half * 2, `rgba(255,61,100,${0.16 + 0.22 * k})`], [6, '#ff3d64']] as const) {
        c.strokeStyle = color;
        c.lineWidth = w;
        if (w === 6) {
          c.setLineDash([16, 12]);
          c.lineDashOffset = -m.t * 160;
        }
        c.beginPath();
        r.pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
        c.stroke();
      }
      c.setLineDash([]);
      c.lineDashOffset = 0;
    }
    const q = this.quiz;
    q?.spots.forEach((s, i) => {
      const good = i === q.good;
      const r = ODD.survey.r;
      c.fillStyle = good ? 'rgba(40,195,106,.3)' : 'rgba(255,61,100,.2)';
      c.strokeStyle = good ? GREEN : RED;
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(s.x, s.y, r, r, 0, 0, 6.283);
      c.fill();
      c.stroke();
      if (good) {
        // How much time is left.
        c.strokeStyle = '#ffffff';
        c.lineWidth = 6;
        c.beginPath();
        c.arc(s.x, s.y, r - 8, -1.571, -1.571 + (q.t / ODD.survey.secs) * 6.283);
        c.stroke();
      }
      c.font = '900 30px ui-monospace,Menlo,monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = good ? '#0f7a3f' : '#b3172f';
      c.fillText('ABC'[i], s.x, s.y);
    });
    this.gates.forEach((g, i) => {
      c.fillStyle = INK;
      c.beginPath();
      c.ellipse(g.x, g.y, 34, 20, 0, 0, 6.283);
      c.fill();
      c.fillStyle = i ? '#3f9bff' : '#ff9a3d';
      c.beginPath();
      c.ellipse(g.x, g.y, 31, 17, 0, 0, 6.283);
      c.fill();
      c.fillStyle = i ? '#c9e4ff' : '#ffd9ae';
      c.beginPath();
      c.ellipse(g.x, g.y, 20 + Math.sin(m.t * 6) * 3, 10 + Math.sin(m.t * 6) * 2, 0, 0, 6.283);
      c.fill();
    });
    const box = this.cell;
    if (box) {
      const { w, h } = ODD.cert;
      c.fillStyle = 'rgba(143,151,173,.14)';
      c.fillRect(box.x - w, box.y - h, w * 2, h * 2);
      for (const [t, color] of [[9, INK], [5, '#aab3cf']] as const) {
        c.strokeStyle = color;
        c.lineWidth = t;
        c.strokeRect(box.x - w, box.y - h, w * 2, h * 2);
      }
      c.fillStyle = '#aab3cf';
      c.fillRect(box.x - w, box.y - h - 14, w * 2 * (box.t / ODD.cert.secs), 5);
    }
    for (const f of m.foes) {
      if (f.kind === 'zoomLens' && f.t > 0 && f.to) {
        c.fillStyle = `rgba(111,211,255,${0.7 * f.t})`;
        c.beginPath();
        c.moveTo(f.x - 10, f.y - 56);
        c.lineTo(f.to.x - 36, f.to.y);
        c.lineTo(f.to.x + 36, f.to.y);
        c.lineTo(f.x + 10, f.y - 56);
        c.fill();
      }
    }
  }

  /** Over a foe's own picture, whose feet are at x, y. */
  over(c: CanvasRenderingContext2D, f: Foe, w: number, h: number): void {
    if (f.kind === 'adWall' && f.state === 'dash') {
      for (const [t, color] of [[11, INK], [7, '#8fb0ff'], [2, '#ffffff']] as const) {
        c.strokeStyle = color;
        c.lineWidth = t;
        c.beginPath();
        c.ellipse(f.x, f.y - h / 2 + 6, w / 2 + 14, h / 2 + 10, 0, 0, 6.283);
        c.stroke();
      }
    }
    if (f.kind === 'jamPrint' && f.state === 'open') {
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 5; i++) {
        const x = f.x - 40 + i * 18;
        const y = f.y - h - 4 + Math.sin(this.m.t * 18 + i * 2) * 5;
        c.fillStyle = INK;
        c.fillRect(x - 2, y - 2, 18, 14);
        c.fillStyle = '#ffffff';
        c.fillRect(x, y, 14, 10);
      }
    }
    if (f.kind === 'hotServer') {
      const k = f.state === 'open' ? 1 : f.n!;
      c.fillStyle = INK;
      c.fillRect(f.x - 38, f.y + 10, 76, 9);
      c.fillStyle = k > 0.75 ? '#ff7a1f' : '#6fd3ff';
      c.fillRect(f.x - 36, f.y + 12, 72 * k, 5);
    }
    if (f.kind === 'badCert' || f.kind === 'undoArrow') return;
    if (f.kind === 'botNet' && this.of('appNode').length) {
      c.strokeStyle = '#8dff5a';
      c.lineWidth = 3;
      c.fillStyle = 'rgba(141,255,90,.14)';
      c.beginPath();
      c.ellipse(f.x, f.y - h / 2 + 6, w / 2 + 10, h / 2 + 6, 0, 0, 6.283);
      c.fill();
      c.stroke();
    }
  }

  /** Over an ordinary foe. */
  medal(c: CanvasRenderingContext2D, f: Foe, top: number): void {
    const n = this.medals.get(f.id);
    if (!n) return;
    c.fillStyle = INK;
    c.fillRect(f.x - 11, top - 24, 22, 22);
    c.fillStyle = ['#ffcf3a', '#c9d2e6', '#e09a5a'][n - 1];
    c.fillRect(f.x - 9, top - 22, 18, 18);
    c.font = '900 13px ui-monospace,Menlo,monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = INK;
    c.fillText(String(n), f.x, top - 12.5);
  }

  above(c: CanvasRenderingContext2D): void {
    const { m } = this;
    const p = m.g.player;
    for (const d of this.dangers) {
      if (d.kind !== 'round') continue;
      if (d.look === 'bolt' && (d.t <= 0 || d.t < 0.08)) {
        for (const [w, color] of [[13, INK], [8, '#ffffff'], [3, '#9fe4ff']] as const) {
          c.strokeStyle = color;
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(d.x + 14, d.y - 250);
          c.lineTo(d.x - 16, d.y - 130);
          c.lineTo(d.x + 16, d.y - 110);
          c.lineTo(d.x, d.y);
          c.stroke();
        }
      }
      if (d.look === 'chain' && d.t > 0 && d.t < 0.35) {
        const y = d.y - 14 - d.t * 600;
        c.fillStyle = INK;
        c.fillRect(d.x - 17, y - 13, 34, 26);
        c.fillStyle = '#8f97ad';
        c.fillRect(d.x - 14, y - 10, 28, 20);
        c.fillStyle = INK;
        c.fillRect(d.x - 7, y - 4, 14, 8);
      }
      if (d.look === 'fire' && d.t < 0.5) {
        const y = d.y - 12 - Math.max(0, d.t) * 560;
        c.fillStyle = INK;
        c.fillRect(d.x - 14, y - 16, 28, 30);
        c.fillStyle = '#ff7a1f';
        c.fillRect(d.x - 11, y - 13, 22, 24);
        c.fillStyle = '#ffd9ae';
        c.fillRect(d.x - 5, y - 3, 10, 11);
      }
    }
    for (const w of this.waves) {
      const fade = clamp((ODD.voice.far - w.r) / 90, 0, 1);
      for (const [t, color] of [[11, INK], [7, RED], [2, '#ffffff']] as const) {
        c.globalAlpha = fade * (t === 11 ? 0.6 : 1);
        c.strokeStyle = color;
        c.lineWidth = t;
        c.beginPath();
        c.arc(w.x, w.y, w.r, w.a + ODD.voice.gap, w.a - ODD.voice.gap + 6.283);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    for (const b of this.bubbles) {
      const r = ODD.mix.r;
      c.fillStyle = INK;
      c.fillRect(b.x - r - 2, b.y - r - 2, r * 2 + 4, r * 2 + 4);
      c.fillRect(b.x - r + 3, b.y + r, 8, 8);
      c.fillStyle = '#ff5a7a';
      c.fillRect(b.x - r, b.y - r, r * 2, r * 2);
      c.font = '900 19px ui-monospace,Menlo,monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#ffffff';
      c.fillText(Math.floor(b.t * 3) % 2 ? '⇄' : 'Ω', b.x, b.y + 1);
    }
    for (const r of this.routes) {
      for (const q of r.t > 0 ? [] : this.cars(r)) {
        c.save();
        c.translate(q.x, q.y - 8);
        c.rotate(q.a);
        c.fillStyle = INK;
        c.fillRect(-26, -18, 52, 36);
        c.fillStyle = '#ff5c4d';
        c.fillRect(-23, -15, 46, 30);
        c.fillStyle = '#2b3042';
        c.fillRect(2, -11, 10, 22);
        c.fillStyle = '#ffffff';
        c.fillRect(17, -13, 5, 6);
        c.fillRect(17, 7, 5, 6);
        c.restore();
      }
    }
    for (const [a, b] of this.wires()) {
      for (const [w, color] of [[8, INK], [4, RED], [1.5, '#ffffff']] as const) {
        c.strokeStyle = color;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(a.x, a.y - 14);
        for (let i = 1; i < 7; i++) c.lineTo(a.x + ((b.x - a.x) * i) / 7, a.y - 14 + ((b.y - a.y) * i) / 7 + Math.sin(i * 7.3 + Math.floor(m.t * 20) * 2.3) * 7);
        c.lineTo(b.x, b.y - 14);
        c.stroke();
      }
    }
    if (this.mixT > 0) this.sign(c, p.x, p.y - 104, '⇄', '#28c3a2');
    const locked = m.arms.filter((w) => w.lockT! > 0).length;
    for (let i = 0; i < locked; i++) {
      const x = p.x + (i - (locked - 1) / 2) * 24;
      const y = p.y - 100;
      c.fillStyle = INK;
      c.fillRect(x - 8, y - 14, 16, 14);
      c.fillRect(x - 11, y - 5, 22, 18);
      c.fillStyle = '#aab3cf';
      c.fillRect(x - 5, y - 11, 10, 3);
      c.fillRect(x - 6, y - 11, 3, 8);
      c.fillRect(x + 3, y - 11, 3, 8);
      c.fillRect(x - 9, y - 3, 18, 14);
      c.fillStyle = INK;
      c.fillRect(x - 2, y + 1, 4, 6);
    }
    // A mark at the edge of the button that ends the boss, so that it is found in the crowd.
    for (const f of m.foes) {
      if (f.dead || (f.kind !== 'appQuit' && f.kind !== 'appKey')) continue;
      const y = f.y - 54 + Math.sin(m.t * 7) * 4;
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(f.x - 13, y - 13);
      c.lineTo(f.x + 13, y - 13);
      c.lineTo(f.x, y + 5);
      c.fill();
      c.fillStyle = '#5df2c0';
      c.beginPath();
      c.moveTo(f.x - 8, y - 10);
      c.lineTo(f.x + 8, y - 10);
      c.lineTo(f.x, y + 1);
      c.fill();
    }
  }

  private sign(c: CanvasRenderingContext2D, x: number, y: number, text: string, color: string): void {
    c.fillStyle = INK;
    c.fillRect(x - 18, y - 14, 36, 28);
    c.fillStyle = color;
    c.fillRect(x - 15, y - 11, 30, 22);
    c.font = '900 20px ui-monospace,Menlo,monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    c.fillText(text, x, y + 1);
  }

  /** Bosses have their name in the bar, and what comes along with them needs none. */
  nameless(kind: SpecialFoe): boolean {
    return BOSSES.includes(kind) || kind.startsWith('app');
  }

  /** The picture of a foe in the air is drawn by itself, over everyone. */
  flying(c: CanvasRenderingContext2D, f: Foe): void {
    const pic = specialPic('mapPin', 0, 0, []);
    c.drawImage(pic.img, Math.round(f.x - pic.w / 2), Math.round(f.y + 7 - pic.h - this.lift(f)), pic.w, pic.h);
  }
}
