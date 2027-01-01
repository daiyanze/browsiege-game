// The one-of-a-kind foes: every wave has one, and every fifth an elite or a boss. Each breaks a
// rule of its own. They share a few dangers on the ground (`Danger`), so that all of them give
// the same warning. Numbers are in data.ts, pictures in content/bigfoes.ts.
import { BIG, BOSSES, SPECIALS, SpecialFoe, UPDATE } from './data';
import type { Foe, Tide } from './tide';
import { clamp, dist } from '../types';
import { specialPic } from './art';
import { PORTRAITS } from '../../../../shared/content/bigfoes';
import { NewSpecials, isNewSpecial } from './specials-new';
import { T } from '../../i18n/game';

const HAND_Z = 18;
const INK = '#0b0f1a';
const RED = '#ff3d64';
const APPS = ['appShot', 'appFast', 'appWall'];

/** Something on the ground or in the air that hurts the player, after a warning of `t` seconds. */
interface Danger {
  kind: 'tile' | 'letter' | 'gift' | 'slam' | 'post' | 'line' | 'copy' | 'puddle';
  x: number;
  y: number;
  /** Half its size. */
  rx: number;
  ry: number;
  /** Time until it strikes. Below zero it has done so. */
  t: number;
  /** How long it stays after that. */
  life: number;
  vx: number;
  vy: number;
  dmg: number;
  text: string;
  look: number;
}

export function isSpecial(kind: string): kind is SpecialFoe {
  return kind in SPECIALS;
}

export class Specials {
  private dangers: Danger[] = [];
  /** How fast the ground runs down the screen. */
  private flow = 0;
  /** Time since a red light came on, or below zero. */
  private red = -1;
  private burnT = 0;

  /** The second batch. */
  readonly fresh: NewSpecials;

  constructor(private readonly m: Tide) {
    this.fresh = new NewSpecials(m, this);
  }

  clear(): void {
    this.dangers = [];
    this.flow = 0;
    this.red = -1;
    this.fresh.clear();
  }

  born(f: Foe): void {
    f.n = 0;
    f.fireT = 1.6;
    if (isNewSpecial(f.kind)) return this.fresh.born(f);
    if (f.kind === 'tourGuide') f.t = BIG.tour.stay;
    if (f.kind === 'tabHoard') f.n = BIG.tabs.n;
    if (f.kind === 'unreadDot') f.size = BIG.unread.from;
    if (f.kind === 'textTrain') this.board(f);
    if (f.kind === 'setupWizard') this.install(f);
    if (f.kind === 'popKing') f.t = 1.2;
  }

  /** Everyone but the light itself waits while it is red. */
  get halt(): boolean {
    return this.red >= 0;
  }

  /** Weapons are dead inside the circle of the foe that cuts the line. */
  get mute(): boolean {
    const p = this.m.g.player;
    return this.m.foes.some((f) => f.kind === 'offLine' && !f.dead && f.state === 'open' && dist(f.x, f.y, p.x, p.y) < BIG.offline.r);
  }

  /** What is left of the player's speed. */
  get drag(): number {
    const p = this.m.g.player;
    return this.dangers.some((d) => d.kind === 'puddle' && dist(d.x, d.y * 1.4, p.x, p.y * 1.4) < d.rx) ? BIG.leak.slow : 1;
  }

  near(f: Foe, a: number, d: number, far: number, speed: number, dt: number): void {
    const way = d > far ? 1 : d < far - 70 ? -1 : 0;
    this.go(f, Math.cos(a) * way * speed * dt, Math.sin(a) * way * speed * dt);
  }

  go(f: Foe, dx: number, dy: number): void {
    const a = this.m.area;
    const w = Math.min(this.m.rules.foes[f.kind].rx, a.w / 2 - 10);
    f.x = clamp(f.x + dx, a.x + w, a.x + a.w - w);
    // Its head stays below the panels at the top.
    const tall = Math.min(PORTRAITS[f.kind as SpecialFoe].h + 20, a.h * 0.45);
    f.y = clamp(f.y + dy, a.y + this.m.top + tall, a.y + a.h - 14);
  }

  move(f: Foe, dt: number): void {
    const m = this.m;
    const g = m.g;
    const p = g.player;
    const area = m.area;
    const speed = m.rules.foes[f.kind].speed * m.foePace(f);
    const a = Math.atan2(p.y - f.y, p.x - f.x);
    const d = dist(f.x, f.y, p.x, p.y);
    if (isNewSpecial(f.kind)) return this.fresh.move(f, a, d, speed, dt);
    switch (f.kind as SpecialFoe) {
      case 'tourGuide': {
        // Three stops, then it is gone.
        const to = (f.to ||= this.spot(170));
        const far = dist(f.x, f.y, to.x, to.y);
        if (far > 8) return this.go(f, ((to.x - f.x) / far) * Math.min(far, speed * dt), ((to.y - f.y) / far) * Math.min(far, speed * dt));
        if ((f.t -= dt) > 0) return;
        f.t = BIG.tour.stay;
        f.to = undefined;
        g.audio.play('door');
        if (++f.n! < 3) return;
        f.dead = true;
        g.puff(f.x, f.y - 30, 'ring', 50, '#8f8fff', 0.4);
        return;
      }
      case 'unreadDot': {
        const { from, to, secs, hp } = BIG.unread;
        const was = f.size!;
        f.size = Math.min(to, was + ((to - from) / secs) * dt);
        const more = f.maxHp * hp * ((f.size - was) / (to - from));
        f.hp += more;
        f.maxHp += more;
        return this.near(f, a, d, 0, speed, dt);
      }
      case 'grabCart': {
        // Bytes first. With none in sight it runs away with what it has.
        let best = null;
        let bd = 1e9;
        for (const k of g.pickups) {
          const q = k.type === 'coin' ? dist(k.x, k.y, f.x, f.y) : 1e9;
          if (q < bd) [best, bd] = [k, q];
        }
        if (!best) return this.near(f, a, d, 300, speed * 0.7, dt);
        this.go(f, ((best.x - f.x) / (bd || 1)) * Math.min(bd, speed * dt), ((best.y - f.y) / (bd || 1)) * Math.min(bd, speed * dt));
        for (let i = g.pickups.length - 1; i >= 0; i--) {
          const k = g.pickups[i];
          if (k.type !== 'coin' || Math.abs(k.x - f.x) > 40 || Math.abs(k.y - f.y) > 24) continue;
          f.n! += k.value;
          g.pickups.splice(i, 1);
          g.audio.play('coin');
        }
        return;
      }
      case 'liveRoom': {
        if (f.state !== 'dash') {
          this.near(f, a, d, 270, speed, dt);
          if ((f.fireT -= dt) > 0) return;
          f.state = 'dash';
          f.t = BIG.live.secs;
          f.face = a;
          f.fireT = 0;
          return;
        }
        f.face = f.face! + BIG.live.turn * dt;
        if ((f.fireT -= dt) <= 0) {
          f.fireT = BIG.live.every;
          for (let i = 0; i < BIG.live.arms; i++) this.ball(f.x, f.y - 10, f.face + (i / BIG.live.arms) * 6.283, BIG.live.speed, BIG.live.dmg, true);
        }
        if ((f.t -= dt) > 0) return;
        f.state = 'chase';
        f.fireT = BIG.live.rest;
        return;
      }
      case 'slideLock':
        this.near(f, a, d, 250, speed, dt);
        if (!this.due(f, dt, BIG.slide.every)) return;
        this.dangers.push({ ...BLANK, kind: 'slam', x: p.x, y: p.y, rx: BIG.slide.half, ry: 30, t: BIG.slide.warn, life: 0.2, dmg: BIG.slide.dmg });
        return;
      case 'blueScreen':
        this.near(f, a, d, 200, speed, dt);
        if (this.due(f, dt, BIG.blue.every)) this.tiles(BIG.blue.n, BIG.blue.dmg);
        return;
      case 'hungWindow':
        this.near(f, a + Math.sin(m.t * 1.7) * 0.7, d, 0, speed, dt);
        if (this.due(f, dt, BIG.hung.every)) this.dangers.push({ ...BLANK, kind: 'copy', x: f.x, y: f.y, rx: 40, ry: 18, life: BIG.hung.secs, dmg: BIG.hung.dmg });
        return;
      case 'textTrain':
        f.t -= dt;
        if (f.state === 'aim') {
          if (f.t > 0) return;
          f.state = 'dash';
          g.audio.play('rocket');
        }
        f.x += f.dir * speed * dt;
        if (f.dir > 0 ? f.x < area.x + area.w + this.cars(f) * CAR + 30 : f.x > area.x - this.cars(f) * CAR - 30) return;
        return this.board(f);
      case 'stuckBar':
        if (!f.n) return this.near(f, a, d, 0, speed, dt);
        this.near(f, a, d, 0, BIG.stuck.speed, dt);
        if (this.due(f, dt, BIG.stuck.every)) m.ring(f.x, f.y - 10, 10, m.rng.next() * 6.283, 165, 8);
        if ((f.t -= dt) > 0) return;
        f.n = 2;
        return m.hit(f, 1e9, 0);
      case 'miniPlayer': {
        f.t -= dt;
        if (f.t <= 0 || !f.to) {
          // The next corner that is not the nearest to the player.
          f.n = (f.n! + 1 + m.rng.int(2)) % 4;
          f.to = { x: f.n % 2 ? area.x + area.w - 70 : area.x + 70, y: f.n > 1 ? area.y + area.h - 40 : area.y + m.top + 90 };
          f.t = BIG.mini.stay;
          g.puff(f.x, f.y - 30, 'ring', 50, '#37a8ff', 0.3);
        }
        const far = dist(f.x, f.y, f.to.x, f.to.y);
        if (far > 6) return this.go(f, ((f.to.x - f.x) / far) * Math.min(far, 900 * dt), ((f.to.y - f.y) / far) * Math.min(far, 900 * dt));
        if (this.due(f, dt, BIG.mini.every)) m.fan(f.x, f.y - 20, 3, a, 0.24, BIG.mini.speed, BIG.mini.dmg);
        return;
      }
      case 'stopLight': {
        this.near(f, a, d, 220, this.red >= 0 ? 0 : speed, dt);
        f.t -= dt;
        if (f.t <= 0) {
          f.n = (f.n! + 1) % 3;
          f.t = BIG.light.secs[f.n];
          this.red = f.n === 2 ? 0 : -1;
          g.audio.play(f.n === 2 ? 'siren' : 'hit');
        }
        if (this.red < 0) return;
        this.red += dt;
        if (this.red > BIG.light.grace && p.moving) m.hurt(BIG.light.dmg);
        return;
      }
      case 'tabHoard': {
        this.near(f, a, d, 0, speed, dt);
        const left = Math.ceil((f.hp / f.maxHp) * BIG.tabs.n);
        while (f.n! > left && f.hp > 0) {
          f.n!--;
          m.call(f.x, f.y, BIG.tabs.popups);
        }
        return;
      }
      case 'flyText': {
        this.near(f, a, d, 280, speed, dt);
        if (!this.due(f, dt, BIG.text.every)) return;
        const rows = Math.floor((area.h - m.top - 20) / BIG.text.row);
        // Two rows next to each other always stay free, not far from the player.
        const mine = Math.floor((p.y - area.y - m.top) / BIG.text.row);
        const gap = clamp(mine + m.rng.int(5) - 2, 0, rows - 2);
        for (let i = 0; i < rows; i++) {
          if (i === gap || i === gap + 1 || m.rng.next() > BIG.text.share) continue;
          const text = m.rng.pick(T.tide.comments);
          this.dangers.push({
            ...BLANK, kind: 'line', text, look: m.rng.int(4), x: area.x + area.w + 60 + m.rng.range(0, 160), y: area.y + m.top + (i + 0.7) * BIG.text.row,
            rx: 14 + text.length * (/[a-z]/i.test(text) ? 4.5 : 8), ry: 13, life: 9, vx: -BIG.text.speed, dmg: BIG.text.dmg,
          });
        }
        return;
      }
      case 'nightMode':
        return this.near(f, a, d, 230, speed, dt);
      case 'copyPaste': {
        this.near(f, a, d, 250, speed, dt);
        if (!this.due(f, dt, BIG.paste.every)) return;
        let best: Foe | null = null;
        for (const o of m.foes) if (!o.dead && !isSpecial(o.kind) && !m.rules.foes[o.kind].heavy && o.kind !== 'chatLine' && dist(o.x, o.y, f.x, f.y) < BIG.paste.range && (!best || o.maxHp > best.maxHp)) best = o;
        if (!best) return void (f.fireT = 0.5);
        g.puff(best.x, best.y - HAND_Z, 'ring', 34, '#8ff0d0', 0.4);
        for (let i = 0; i < BIG.paste.n; i++) m.summon(best.kind, f.x + (i ? 60 : -60), f.y + 20, false);
        g.audio.play('ok');
        return;
      }
      case 'offLine':
        this.near(f, a, d, 40, speed, dt);
        if ((f.t -= dt) > 0) return;
        f.state = f.state === 'open' ? 'rest' : 'open';
        f.t = f.state === 'open' ? BIG.offline.on : BIG.offline.off;
        g.audio.play(f.state === 'open' ? 'fail' : 'ok');
        return;
      case 'memLeak':
        this.near(f, a, d, 0, speed, dt);
        if (!this.due(f, dt, BIG.leak.every)) return;
        if (this.dangers.filter((q) => q.kind === 'puddle').length < BIG.leak.max)
          this.dangers.push({ ...BLANK, kind: 'puddle', x: f.x, y: f.y, rx: m.rng.range(38, 58), ry: 1, life: BIG.leak.secs, dmg: BIG.leak.dmg });
        return;
      case 'fakeScan':
        this.near(f, a, d, 300, speed, dt);
        if (!this.due(f, dt, 0.8)) return;
        for (const o of this.around(f, BIG.scan.r).slice(0, BIG.scan.n)) o.wardT = 1;
        return;
      case 'endlessFeed':
        return this.feed(f, a, speed, dt);
      case 'setupWizard':
        return this.wizard(f, a, d, speed, dt);
      case 'spamStorm':
        this.near(f, a, d, 240, speed, dt);
        f.t -= dt;
        if (f.t < -BIG.rain.secs) f.t = BIG.rain.rest;
        if (f.t < 0 && this.due(f, dt, BIG.rain.every)) this.letter(BIG.rain.bombs);
        return;
      case 'popKing':
        return this.king(f, a, d, speed, dt);
      case 'appShot':
        this.near(f, a, d, 250, speed, dt);
        if (this.due(f, dt, 1.7)) m.fan(f.x, f.y, 3, a, 0.4, 190, 9);
        return;
      case 'appFast':
        this.near(f, a, d, 200, speed, dt);
        if (this.due(f, dt, 1)) for (const o of this.around(f, 260)) o.fastT = UPDATE.secs / 2;
        return;
      case 'appWall':
        this.near(f, a, d, 170, speed, dt);
        for (const o of m.foes) if (o !== f && APPS.includes(o.kind)) o.wardT = 0.2;
        return;
      default:
        return this.near(f, a, d, 0, speed, dt);
    }
  }

  /** Counts down to a foe's next trick. */
  due(f: Foe, dt: number, every: number): boolean {
    if ((f.fireT -= dt) > 0) return false;
    f.fireT += every;
    return true;
  }

  /** The nearest ordinary foes. */
  around(f: Foe, r: number): Foe[] {
    return this.m.foes
      .filter((o) => !o.dead && !isSpecial(o.kind) && !this.m.rules.foes[o.kind].heavy && dist(o.x, o.y, f.x, f.y) < r)
      .sort((x, y) => dist(x.x, x.y, f.x, f.y) - dist(y.x, y.y, f.x, f.y));
  }

  /** A place on the page this far from the player. */
  spot(away: number): { x: number; y: number } {
    const { area: a, rng, g } = this.m;
    let best = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
    for (let i = 0; i < 12; i++) {
      const at = { x: rng.range(a.x + 60, a.x + a.w - 60), y: rng.range(a.y + this.m.top + 80, a.y + a.h - 30) };
      if (dist(at.x, at.y, g.player.x, g.player.y) > away) return at;
      best = at;
    }
    return best;
  }

  ball(x: number, y: number, a: number, speed: number, dmg: number, heart: boolean): void {
    const v = speed * this.m.calm();
    this.m.balls.push({ x: x + Math.cos(a) * 24, y: y + Math.sin(a) * 18, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1100 / v, dmg, heart });
  }

  /** Tiles that turn blue and go off: one under the player, the others around. */
  tiles(n: number, dmg: number): void {
    const { player: p } = this.m.g;
    const { w, h, warn } = BIG.blue;
    const cx = Math.floor(p.x / w);
    const cy = Math.floor(p.y / h);
    const at = [[0, 0]];
    while (at.length < n) {
      const c = [this.m.rng.int(5) - 2, this.m.rng.int(5) - 2];
      if (!at.some((q) => q[0] === c[0] && q[1] === c[1])) at.push(c);
    }
    for (const [x, y] of at) this.dangers.push({ ...BLANK, kind: 'tile', x: (cx + x + 0.5) * w, y: (cy + y + 0.5) * h, rx: w / 2, ry: h / 2, t: warn, life: 0.18, dmg });
    this.m.g.audio.play('hit');
  }

  /** Falls near the player. Bombs have a red shadow, gifts a yellow one. */
  private letter(bombs: number): void {
    const { area: a, rng, g } = this.m;
    const bomb = rng.next() < bombs;
    const ang = rng.next() * 6.283;
    const far = Math.sqrt(rng.next()) * BIG.rain.spread;
    this.dangers.push({
      ...BLANK, kind: bomb ? 'letter' : 'gift', x: clamp(g.player.x + Math.cos(ang) * far, a.x + 20, a.x + a.w - 20), y: clamp(g.player.y + Math.sin(ang) * far * 0.7, a.y + this.m.top, a.y + a.h - 12),
      rx: BIG.rain.r, ry: BIG.rain.r * 0.75, t: BIG.rain.warn, life: 0.15, dmg: bomb ? BIG.rain.dmg : 0,
    });
  }

  // ---- the train ----------------------------------------------------------------------

  /** Cars that are left, the head not counted. */
  private cars(f: Foe): number {
    return Math.ceil((f.hp / f.maxHp) * BIG.train.cars);
  }

  /** Waits at the edge, at the player's height, for another ride. */
  private board(f: Foe): void {
    const a = this.m.area;
    f.dir = f.dir > 0 ? -1 : 1;
    f.x = f.dir > 0 ? a.x - 20 : a.x + a.w + 20;
    f.y = clamp(this.m.g.player.y, a.y + this.m.top + 40, a.y + a.h - 20);
    f.state = 'aim';
    f.t = BIG.train.warn;
  }

  /** Where the parts of a foe are. Only the train has more than one. */
  parts(f: Foe): { x: number; y: number }[] {
    if (f.kind !== 'textTrain') return [f];
    return Array.from({ length: this.cars(f) + 1 }, (_, i) => ({ x: f.x - f.dir * i * CAR, y: f.y + Math.sin(f.walk * 9 - i * 0.9) * 5 }));
  }

  // ---- elites and bosses --------------------------------------------------------------

  /** Rests at the top, then swipes: the ground runs down and posts fall. */
  private feed(f: Foe, a: number, speed: number, dt: number): void {
    const { area, g, top } = this.m;
    const tx = clamp(g.player.x, area.x + 90, area.x + area.w - 90);
    this.go(f, clamp(tx - f.x, -speed * dt, speed * dt), clamp(area.y + top + 200 - f.y, -speed * dt, speed * dt));
    f.t -= dt;
    if (f.state !== 'dash') {
      if (this.due(f, dt, 1.6)) this.m.fan(f.x, f.y - 20, 5, a, 0.8, 170, 9);
      if (f.t > 0) return;
      f.state = 'dash';
      f.t = BIG.feed.secs;
      f.fireT = 0.2;
      g.audio.play('siren');
      return;
    }
    this.flow = BIG.feed.flow;
    if (this.due(f, dt, BIG.feed.every)) this.post();
    if (f.t > 0) return;
    f.state = 'chase';
    f.t = BIG.feed.rest;
    f.fireT = 1;
  }

  private post(): void {
    const { area: a, rng, g, top } = this.m;
    const x = rng.next() < 0.4 ? g.player.x : rng.range(a.x + 60, a.x + a.w - 60);
    this.dangers.push({ ...BLANK, kind: 'post', look: rng.int(3), x: clamp(x, a.x + 56, a.x + a.w - 56), y: a.y + top - 30, rx: 52, ry: 22, life: 6, vy: BIG.feed.speed, dmg: BIG.feed.dmg });
  }

  private install(f: Foe): void {
    f.state = 'guard';
    f.addsT = 1;
    f.n = 0;
  }

  /** Behind a shield until its three apps are gone, then open for a while. */
  private wizard(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    this.near(f, a, d, f.state === 'guard' ? 260 : 120, speed, dt);
    if (f.state === 'guard') {
      if (!f.n) {
        if ((f.addsT -= dt) > 0) return;
        f.n = 1;
        APPS.forEach((kind, i) => {
          const at = { x: f.x + Math.cos(i * 2.1) * 120, y: f.y + Math.sin(i * 2.1) * 80 };
          m.keepIn(at, 30);
          m.addFoe(kind, at.x, at.y, true);
          m.g.puff(at.x, at.y - 20, 'ring', 40, '#8f8fff', 0.3);
        });
        m.g.audio.play('door');
        return;
      }
      if (this.due(f, dt, 3)) m.ring(f.x, f.y - 20, 14, m.rng.next() * 6.283, 145, 9);
      if ((f.addsT -= dt) <= -2.5) {
        f.addsT = 0;
        m.call(f.x, f.y, 3);
      }
      if (m.foes.some((o) => !o.dead && APPS.includes(o.kind)) || f.addsT > -0.2) return;
      f.state = 'open';
      f.t = BIG.wizard.open;
      m.g.audio.play('ok');
      return;
    }
    if (this.due(f, dt, 1.5)) m.fan(f.x, f.y - 20, 7, a, 1.1, 185, 9);
    if ((f.t -= dt) <= 0) this.install(f);
  }

  /** Three acts. Between two of them nothing hurts it for a moment. */
  private king(f: Foe, a: number, d: number, speed: number, dt: number): void {
    const m = this.m;
    const act = f.hp > (f.maxHp * 2) / 3 ? 0 : f.hp > f.maxHp / 3 ? 1 : 2;
    f.t -= dt;
    if (act > f.n!) {
      f.n = act;
      f.state = 'guard';
      f.t = BIG.king.pause;
      m.g.audio.play('siren');
      m.g.banner(T.tide.names.popKing, T.tide.kingActs[act - 1], true);
      return;
    }
    if (f.state === 'guard') {
      if (f.t > 0) return;
      f.state = 'chase';
      f.fireT = 0.5;
    }
    this.near(f, a, d, 170, speed, dt);
    if ((f.addsT -= dt) <= 0) {
      f.addsT = BIG.king.adds[act];
      m.call(f.x, f.y, 4);
    }
    if (act === 1) {
      // The ground runs for half of the time.
      if (m.t % 7 < 3.5) this.flow = BIG.feed.flow * 0.85;
      if (m.t % 0.7 < dt) this.post();
    }
    if (act === 2 && m.t % 0.36 < dt) this.letter(0.75);
    if ((f.fireT -= dt) > 0) return;
    const pick = act === 0 ? m.rng.int(3) : act === 1 ? 1 : m.rng.int(2);
    f.fireT = act === 0 ? 1.7 : 2.2;
    if (pick === 0) m.ring(f.x, f.y - 30, 20, m.rng.next() * 6.283, 150, 10);
    else if (pick === 1) m.fan(f.x, f.y - 30, 9, a, 1.3, 185, 10);
    else this.tiles(7, 14);
  }

  // ---- blows --------------------------------------------------------------------------

  /** What is left of a blow. */
  taken(f: Foe, dmg: number): number {
    if (f.wardT && f.wardT > 0) dmg *= BIG.scan.left;
    if (isNewSpecial(f.kind)) return this.fresh.taken(f, dmg);
    if (f.kind !== 'stuckBar' || f.n === 2) return dmg;
    if (f.n === 1) return 0;
    if (f.hp - dmg > f.maxHp * 0.01) return dmg;
    f.n = 1;
    f.t = BIG.stuck.secs;
    f.fireT = 0.4;
    this.m.g.audio.play('siren');
    return Math.max(0, f.hp - f.maxHp * 0.01);
  }

  /** After a blow that it survived. */
  struck(f: Foe): void {
    if (f.kind !== 'fakeClose' || f.cd > 0 || this.m.t < (f.t || 0)) return;
    f.t = this.m.t + BIG.fake.every;
    const g = this.m.g;
    g.puff(f.x, f.y - 30, 'smoke', 26, '#ff8b8b', 0.4);
    const to = this.spot(150);
    f.x = to.x;
    f.y = to.y;
    g.puff(f.x, f.y - 30, 'ring', 50, '#ff4d4d', 0.35);
    g.audio.play('door');
  }

  died(f: Foe): void {
    if (isNewSpecial(f.kind)) return this.fresh.died(f);
    if (f.kind === 'grabCart') this.m.drop(f.x, f.y, f.n!);
    if (f.kind === 'stopLight') this.red = -1;
    if (f.kind === 'memLeak') for (const d of this.dangers) if (d.kind === 'puddle') d.life = Math.min(d.life, 1);
    this.dangers = this.dangers.filter((d) => d.kind !== 'copy' || f.kind !== 'hungWindow');
    // The end of a boss takes its helpers along.
    if (f.kind === 'setupWizard') for (const o of this.m.foes) if (APPS.includes(o.kind)) o.dead = true;
  }

  // ---- dangers ------------------------------------------------------------------------

  step(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    for (const f of m.foes) if (f.wardT) f.wardT = Math.max(0, f.wardT - dt);
    if (this.flow) {
      p.y += this.flow * dt;
      m.keepIn(p, p.r);
      if (!p.flies) m.g.world.resolve(p, p.r);
      for (const k of m.g.pickups) k.y = Math.min(k.y + this.flow * dt * 0.7, m.area.y + m.area.h - 12);
    }
    this.burnT -= dt;
    for (const d of this.dangers) {
      const before = d.t;
      if (d.t > 0) d.t -= dt;
      else d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (before > 0 && d.t <= 0) this.strike(d);
      if (d.t > 0 || !d.dmg) continue;
      if (d.kind === 'puddle') {
        if (this.burnT > 0 || p.flies || dist(d.x, d.y * 1.4, p.x, p.y * 1.4) > d.rx) continue;
        this.burnT = BIG.leak.again;
        m.hurt(d.dmg);
      } else if (Math.abs(p.x - d.x) < d.rx + 6 && Math.abs(p.y - d.y) < d.ry + 5) m.hurt(d.dmg);
      if (m.phase !== 'fight') return;
    }
    const a = m.area;
    this.dangers = this.dangers.filter((d) => d.life > 0 && d.x > a.x - 200 && d.y < a.y + a.h + 40);
    this.fresh.step(dt);
  }

  /** The moment a warning is over. */
  private strike(d: Danger): void {
    const { g } = this.m;
    if (d.kind === 'gift') {
      this.m.drop(d.x, d.y, BIG.rain.bytes);
      g.puff(d.x, d.y - 10, 'ring', 30, '#ffd23f', 0.3);
      return;
    }
    if (d.kind === 'letter') {
      g.puff(d.x, d.y - 8, 'ring', d.rx, '#ff9a3d', 0.3);
      g.burst(d.x, d.y - 12, 10, '#e5343c', 220, 5);
    } else if (d.kind === 'tile') g.burst(d.x, d.y - 8, 6, '#7ab4ff', 180, 5);
    else if (d.kind === 'slam') g.burst(d.x, d.y - 12, 14, '#ff9a3d', 260, 5);
    g.audio.play(d.kind === 'tile' ? 'crash' : 'boom');
  }

  /** The ground stands still again unless a foe keeps it going. Called before the foes move. */
  calmDown(): void {
    this.flow = 0;
  }

  // ---- pictures -----------------------------------------------------------------------

  /** What a foe's picture shows, see content/bigfoes.ts. */
  look(f: Foe): number {
    if (isNewSpecial(f.kind)) return this.fresh.look(f);
    switch (f.kind as SpecialFoe) {
      case 'tourGuide':
        return Math.min(3, f.n! + 1);
      case 'unreadDot':
        return Math.min(100, Math.max(1, Math.round(((f.size! - BIG.unread.from) / (BIG.unread.to - BIG.unread.from)) * 20) * 5));
      case 'stuckBar':
      case 'stopLight':
      case 'tabHoard':
        return f.n!;
      default:
        return 0;
    }
  }

  words(f: Foe): string[] {
    return f.kind === 'flyText' ? T.tide.comments : f.kind === 'trapSub' || f.kind === 'appQuit' ? T.tide.trap : [...T.tide.train];
  }

  ground(c: CanvasRenderingContext2D): void {
    const { area: a, g } = this.m;
    this.fresh.ground(c);
    if (this.flow) {
      // Lines on the ground show which way it runs.
      c.fillStyle = 'rgba(43,51,80,.16)';
      const off = (this.m.t * this.flow) % 80;
      for (let y = a.y - 80 + off; y < a.y + a.h; y += 80) for (let i = 0; i < 7; i++) c.fillRect(a.x + ((i + 0.5) / 7) * a.w - 3, y + (i % 2) * 40, 6, 26);
    }
    for (const d of this.dangers) {
      const k = clamp(1 - d.t / 1, 0, 1);
      if (d.kind === 'puddle') {
        c.globalAlpha = clamp(d.life, 0, 1) * 0.75;
        for (const [grow, color] of [[3, INK], [0, '#8a4fd8'], [-12, '#a472e8']] as const) {
          c.fillStyle = color;
          c.beginPath();
          c.ellipse(d.x, d.y, d.rx + grow, (d.rx + grow) / 1.4, 0, 0, 6.283);
          c.fill();
        }
        c.globalAlpha = 1;
      } else if (d.kind === 'tile') {
        c.fillStyle = d.t > 0 ? `rgba(31,111,224,${0.2 + 0.35 * k})` : '#1f6fe0';
        c.fillRect(d.x - d.rx + 2, d.y - d.ry + 2, d.rx * 2 - 4, d.ry * 2 - 4);
        c.strokeStyle = d.t > 0 ? '#1f6fe0' : '#ffffff';
        c.lineWidth = 3;
        c.strokeRect(d.x - d.rx + 3, d.y - d.ry + 3, d.rx * 2 - 6, d.ry * 2 - 6);
        c.fillStyle = '#ffffff';
        c.font = '900 22px ui-monospace,Menlo,monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(':(', d.x, d.y);
      } else if (d.kind === 'letter' || d.kind === 'gift') {
        const bad = d.kind === 'letter';
        c.fillStyle = bad ? `rgba(255,61,100,${0.12 + 0.25 * k})` : `rgba(255,210,63,${0.2 + 0.25 * k})`;
        c.strokeStyle = bad ? RED : '#c99400';
        c.lineWidth = 2;
        c.setLineDash([7, 5]);
        c.beginPath();
        c.ellipse(d.x, d.y, d.rx * (bad ? 1 : 0.6), d.ry * (bad ? 1 : 0.6), 0, 0, 6.283);
        c.fill();
        c.stroke();
        c.setLineDash([]);
      } else if (d.kind === 'slam') {
        c.fillStyle = `rgba(255,61,100,${0.14 + 0.2 * k})`;
        c.fillRect(d.x - d.rx, d.y - d.ry, d.rx * 2, d.ry * 2);
        c.strokeStyle = RED;
        c.lineWidth = 2;
        c.setLineDash([10, 8]);
        c.strokeRect(d.x - d.rx, d.y - d.ry, d.rx * 2, d.ry * 2);
        c.setLineDash([]);
      }
    }
    for (const f of this.m.foes) {
      if (f.kind === 'textTrain' && f.state === 'aim') {
        c.fillStyle = `rgba(255,61,100,${0.14 + 0.2 * (1 - f.t / BIG.train.warn)})`;
        c.fillRect(a.x, f.y - 24, a.w, 34);
        c.strokeStyle = RED;
        c.lineWidth = 2;
        c.setLineDash([10, 8]);
        c.strokeRect(a.x, f.y - 24, a.w, 34);
        c.setLineDash([]);
      }
      if (f.kind === 'offLine') {
        const on = f.state === 'open';
        c.fillStyle = on ? 'rgba(58,66,96,.3)' : 'rgba(58,66,96,.06)';
        c.strokeStyle = on ? '#ff3b55' : '#7a86a0';
        c.lineWidth = 3;
        c.setLineDash(on ? [] : [6, 10]);
        c.beginPath();
        c.arc(f.x, f.y, BIG.offline.r, 0, 6.283);
        c.fill();
        c.stroke();
        c.setLineDash([]);
      }
      if (f.kind === 'fakeScan') {
        c.strokeStyle = '#4fd07f';
        c.lineWidth = 2;
        for (const o of this.m.foes) {
          if (!o.wardT) continue;
          c.beginPath();
          c.moveTo(f.x, f.y - 30);
          c.lineTo(o.x, o.y - 12);
          c.stroke();
        }
      }
    }
    if (this.red >= 0) {
      c.strokeStyle = '#ff3b3b';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(g.player.x, g.player.y, 34, 0, 6.283);
      c.stroke();
    }
  }

  /** Around a foe that someone protects. */
  over(c: CanvasRenderingContext2D, f: Foe, w: number, h: number): void {
    if (isNewSpecial(f.kind)) this.fresh.over(c, f, w, h);
    const shut = f.kind === 'setupWizard' && f.state === 'guard';
    if (!f.wardT && !shut) return;
    c.strokeStyle = shut ? '#9db8ff' : '#4fd07f';
    c.lineWidth = 3;
    c.fillStyle = shut ? 'rgba(157,184,255,.2)' : 'rgba(79,208,127,.18)';
    c.beginPath();
    c.ellipse(f.x, f.y - h / 2 + 6, w / 2 + 7, h / 2 + 7, 0, 0, 6.283);
    c.fill();
    c.stroke();
  }

  /** The name of a one-of-a-kind foe hovers over it. Bosses have it in their bar. */
  tag(c: CanvasRenderingContext2D, f: Foe, top: number): void {
    if (BOSSES.includes(f.kind) || f.kind.startsWith('app')) return;
    c.font = '800 12px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const name = T.tide.names[f.kind as SpecialFoe];
    const w = c.measureText(name).width + 12;
    c.fillStyle = INK;
    c.fillRect(f.x - w / 2, top - 17, w, 16);
    c.fillStyle = '#5df2c0';
    c.fillText(name, f.x, top - 8.5);
  }

  /** Over everything that stands. */
  above(c: CanvasRenderingContext2D): void {
    const { area: a, g } = this.m;
    this.fresh.above(c);
    for (const d of this.dangers) {
      if (d.kind === 'line') {
        c.font = '800 15px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = INK;
        c.fillRect(d.x - d.rx, d.y - d.ry, d.rx * 2, d.ry * 2);
        c.fillRect(d.x + d.rx - 18, d.y + d.ry, 8, 6);
        c.fillStyle = '#c22a4c';
        c.fillRect(d.x + d.rx - 16, d.y + d.ry - 2, 4, 5);
        c.fillRect(d.x - d.rx + 2, d.y - d.ry + 2, d.rx * 2 - 4, d.ry * 2 - 4);
        c.fillStyle = ['#ffffff', '#ffd9e2', '#c9f5e6', '#d6e6ff'][d.look];
        c.fillText(d.text, d.x, d.y + 1, d.rx * 2 - 10);
      } else if (d.kind === 'post') {
        c.fillStyle = INK;
        c.fillRect(d.x - d.rx, d.y - d.ry - 14, d.rx * 2, d.ry * 2 + 14);
        c.fillStyle = '#ffffff';
        c.fillRect(d.x - d.rx + 3, d.y - d.ry - 11, d.rx * 2 - 6, d.ry * 2 + 8);
        c.fillStyle = ['#ff5c8a', '#ff7a3d', '#d8405a'][d.look];
        c.fillRect(d.x - d.rx + 7, d.y - d.ry + 7, d.rx * 2 - 14, d.ry * 2 - 14);
        c.fillStyle = '#5b6478';
        c.fillRect(d.x - d.rx + 20, d.y - d.ry - 5, 44, 4);
        c.fillStyle = '#7c62d8';
        c.fillRect(d.x - d.rx + 7, d.y - d.ry - 7, 9, 9);
      } else if ((d.kind === 'letter' || d.kind === 'gift') && d.t > 0) {
        const y = d.y - 14 - d.t * 420;
        c.fillStyle = INK;
        c.fillRect(d.x - 17, y - 12, 34, 24);
        c.fillStyle = d.kind === 'gift' ? '#ffe9a8' : '#f4f6fc';
        c.fillRect(d.x - 15, y - 10, 30, 20);
        c.fillStyle = INK;
        for (let i = 0; i < 5; i++) {
          c.fillRect(d.x - 15 + i * 3, y - 10 + i * 2, 3, 2);
          c.fillRect(d.x + 12 - i * 3, y - 10 + i * 2, 3, 2);
        }
        c.fillStyle = d.kind === 'gift' ? '#ffd23f' : '#ff3b55';
        c.fillRect(d.x - 4, y - 2, 8, 8);
      } else if (d.kind === 'slam') {
        // Two pieces of a puzzle that meet in the middle.
        const open = d.t > 0.14 ? 1 : Math.max(0, d.t / 0.14);
        for (const s of [-1, 1]) {
          const x = d.x + s * (14 + open * (d.rx - 14));
          c.fillStyle = INK;
          c.fillRect(x - 17, d.y - 34, 34, 34);
          c.fillStyle = s < 0 ? '#ff9a3d' : '#22344d';
          c.fillRect(x - 14, d.y - 31, 28, 28);
          c.fillRect(x - s * 14 - 5, d.y - 22, 10, 10);
        }
      } else if (d.kind === 'copy') {
        const pic = specialPic('hungWindow', 0, 0, []);
        c.globalAlpha = clamp(d.life / BIG.hung.secs, 0, 1) * 0.6;
        c.drawImage(pic.img, Math.round(d.x - pic.w / 2), Math.round(d.y + 7 - pic.h), pic.w, pic.h);
        c.globalAlpha = 1;
      }
    }
    if (this.red >= 0) {
      c.strokeStyle = 'rgba(255,59,59,.55)';
      c.lineWidth = 14;
      c.strokeRect(a.x + 7, a.y + 7, a.w - 14, a.h - 14);
    }
    const night = this.m.foes.find((f) => f.kind === 'nightMode' && !f.dead);
    if (!night) return;
    // Dark but for a circle around the player and a glow around the moon.
    const p = g.player;
    const r = BIG.night.r;
    const dark = c.createRadialGradient(p.x, p.y - 14, r * 0.55, p.x, p.y - 14, r);
    dark.addColorStop(0, 'rgba(9,11,34,0)');
    dark.addColorStop(1, 'rgba(9,11,34,.9)');
    c.fillStyle = dark;
    c.fillRect(a.x - 4, a.y - 4, a.w + 8, a.h + 8);
    const glow = c.createRadialGradient(night.x, night.y - 40, 10, night.x, night.y - 40, 90);
    glow.addColorStop(0, 'rgba(150,160,255,.6)');
    glow.addColorStop(1, 'rgba(150,160,255,0)');
    c.fillStyle = glow;
    c.fillRect(night.x - 90, night.y - 130, 180, 180);
  }
}

/** Pixels from one car of the train to the next. */
const CAR = 36;
const BLANK: Danger = { kind: 'tile', x: 0, y: 0, rx: 0, ry: 0, t: 0, life: 0, vx: 0, vy: 0, dmg: 0, text: '', look: 0 };
