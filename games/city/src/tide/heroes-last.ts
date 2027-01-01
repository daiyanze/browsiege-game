// What the fourth batch of heroes does by itself. See heroes.ts, which calls this.
import { COLORS, dist } from '../types';
import { HAND_Z } from '../render';
import { BANK, DECOY, FEATHERS, FIREWALL, HOPS, MADEUP, PINNED, RELOAD, SEARCH, TAIL, THEME, WEB } from './data';
import { INK, Rect, thrown } from './arms';
import type { Add, HeroAct } from './heroes';
import type { Foe, Tide } from './tide';

const RAINBOW = ['#ff5a5a', '#ff9a2f', '#e8c22f', '#6cc94a', '#28c3a2', '#7a6bff', '#ff6fb5'];
const FEATHER = RAINBOW.map((c): Rect[] => [[c, 0, 2, 9, 3], [c, 7, 0, 6, 7], ['#fffaf2', 9, 2, 3, 3], ['#1b3a8f', 10, 3, 1, 1]]);
const SPIT: Rect[] = [['#8fe3ff', 1, 0, 5, 7], ['#8fe3ff', 0, 1, 7, 5], ['#e4f9ff', 1, 1, 2, 2]];
const WORD: Rect[] = [['#6a4df5', 0, 0, 11, 7], ['#6a4df5', 2, 7, 3, 2], ['#fffaf2', 2, 3, 1, 1], ['#fffaf2', 5, 3, 1, 1], ['#fffaf2', 8, 3, 1, 1]];
const CARD: Rect[] = [['#4a5cff', 0, 0, 13, 9], ['#25232d', 0, 2, 13, 2], ['#fffaf2', 2, 6, 4, 1]];
const DUCK: Rect[] = [['#ffd21f', 5, 0, 7, 7], ['#ffd21f', 0, 5, 2, 4], ['#ffd21f', 1, 7, 14, 6], ['#e09c00', 2, 11, 12, 2], ['#ff7a1f', 12, 3, 4, 2], ['#25232d', 9, 2, 2, 2]];

interface Web {
  x: number;
  y: number;
  t: number;
  /** Where its lines are tied. */
  ends: [number, number][];
}

interface Jump {
  /** From, to, and how far along. The last jump leads home and has no foe. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  foe: Foe | null;
  left: number;
  home: { x: number; y: number };
  seen: Set<number>;
}

export class LastActs {
  private cd = 0;
  /** Seconds until a blow can be answered again. */
  private restT = 0;
  /** When each foe may be hit again by what lies around. */
  private spared = new Map<number, number>();
  /** Panda. */
  private dark = false;
  /** Rabbit: where it was and how well, a few times a second. */
  private past: { x: number; y: number; hp: number }[] = [];
  private pastT = 0;
  /** Turtle: seconds left of the fire. */
  private wallT = 0;
  /** Frog. */
  private jump: Jump | null = null;
  /** Owl: whom it has found, and for how long. */
  private mark: Foe | null = null;
  private markT = 0;
  /** Otter. */
  webs: Web[] = [];
  /** Snake: its body, the bytes it has eaten in this wave, and the way it came. */
  tail: { x: number; y: number }[] = [];
  private eaten = 0;
  private way: { x: number; y: number }[] = [];
  /** Duck. */
  private decoy: { x: number; y: number; t: number } | null = null;
  /** Llama: what it did last, so it never does the same twice. */
  private trick = -1;
  /** Lion: until it bites, and the last bite. */
  private biteCd = 0;
  private claw: { x: number; y: number; t: number } | null = null;

  constructor(private m: Tide, private act: HeroAct) {}

  clear(): void {
    this.cd = 0.8;
    this.restT = this.pastT = this.wallT = this.markT = this.eaten = this.biteCd = 0;
    this.spared.clear();
    this.dark = false;
    this.past = [];
    this.webs = [];
    this.tail = [];
    this.way = [];
    this.jump = this.mark = this.decoy = this.claw = null;
    this.trick = -1;
    this.m.g.player.lift = 0;
  }

  /** Nothing hurts the player right now. */
  get safe(): boolean {
    return !!this.jump;
  }

  /** Where the foes run instead of to the player. */
  get seen(): { x: number; y: number } | null {
    return this.decoy;
  }

  /** On top of how fast all weapons fire. */
  get haste(): number {
    return this.m.role === 'panda' && !this.dark ? THEME.light : 0;
  }

  /** On top of the damage of all weapons. */
  get power(): number {
    if (this.m.role === 'panda') return this.dark ? THEME.dark : 0;
    return this.m.role === 'pig' ? BANK.power * this.savings : 0;
  }

  /** How many times the damage a foe takes. */
  found(f: Foe): number {
    return f === this.mark && this.markT > 0 ? 1 + SEARCH.more : 1;
  }

  /** Bytes were picked up. */
  eat(n: number): void {
    this.eaten += n;
  }

  /** The player took a blow, perhaps the last one. */
  hurt(): void {
    const m = this.m;
    if (m.role !== 'rabbit' || this.restT > 0 || !this.past.length) return;
    const p = m.g.player;
    const to = this.past[0];
    this.restT = RELOAD.rest;
    m.g.puff(p.x, p.y - HAND_Z, 'ring', 40, '#2fd6a0', 0.3);
    p.x = to.x;
    p.y = to.y;
    m.hp = Math.max(m.hp, to.hp);
    m.graceT = Math.max(m.graceT, RELOAD.grace);
    this.past = [];
    this.reload();
  }

  step(dt: number): void {
    const m = this.m;
    this.cd -= dt * (1 + m.stat('haste') + m.early());
    this.restT -= dt;
    switch (m.role) {
      case 'panda':
        return this.flip();
      case 'rabbit':
        return this.remember(dt);
      case 'turtle':
        return this.burn(dt);
      case 'frog':
        return this.hop(dt);
      case 'owl':
        return this.search(dt);
      case 'peacock':
        return this.fan();
      case 'otter':
        return this.weave(dt);
      case 'snake':
        return this.slither();
      case 'duck':
        return this.lure(dt);
      case 'llama':
        return this.makeUp();
      case 'pig':
        return this.pay();
      case 'lion':
        return this.pin(dt);
    }
  }

  private range(r: number): number {
    return r * (1 + this.m.stat('range'));
  }

  private open(f: Foe): boolean {
    return !f.dead && f.state !== 'guard';
  }

  /** Everyone around a point. */
  private around(x: number, y: number, r: number, dmg: number, push: number): void {
    for (const f of this.m.foes) if (this.open(f) && this.m.gap(f, x, y) < r) this.m.hit(f, dmg, push, f.x - x, f.y - y);
  }

  /** Whether a foe may be hit again by what lies around. If so, it is spared for a while. */
  private due(f: Foe, again: number): boolean {
    if ((this.spared.get(f.id) || 0) > this.m.t) return false;
    this.spared.set(f.id, this.m.t + again);
    return true;
  }

  // ---- panda ---------------------------------------------------------------------------

  private flip(): void {
    const { g } = this.m;
    const p = g.player;
    const r = this.range(THEME.range);
    if (this.cd > 0 || !this.m.foes.length) return;
    this.cd = THEME.every;
    this.dark = !this.dark;
    p.swingT = g.time;
    g.puff(p.x, p.y - HAND_Z, 'ring', r, this.dark ? '#6d5cf0' : COLORS.white, 0.35);
    g.puff(p.x, p.y - HAND_Z, 'ring', r * 0.6, this.dark ? '#33313f' : '#ffe9a8', 0.3);
    g.audio.play('door');
    this.around(p.x, p.y, r, this.act.might(THEME.dmg, 'far'), THEME.push);
  }

  // ---- rabbit --------------------------------------------------------------------------

  private remember(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if ((this.pastT -= dt) <= 0) {
      this.pastT = 0.25;
      this.past.push({ x: p.x, y: p.y, hp: m.hp });
      if (this.past.length > RELOAD.back / 0.25) this.past.shift();
    }
    if (this.cd > 0 || !m.nearest(this.range(RELOAD.range), false)) return;
    this.reload();
  }

  private reload(): void {
    const m = this.m;
    const { g } = m;
    const p = g.player;
    const r = this.range(RELOAD.range);
    this.cd = RELOAD.every;
    p.swingT = g.time;
    m.rearm();
    g.puff(p.x, p.y - HAND_Z, 'ring', r, '#2fd6a0', 0.35);
    g.puff(p.x, p.y - HAND_Z, 'ring', r * 0.7, '#0b8f6b', 0.3);
    g.audio.play('ok');
    this.around(p.x, p.y, r, this.act.might(RELOAD.dmg, 'melee'), 160);
  }

  // ---- turtle ----------------------------------------------------------------------------

  private burn(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.wallT <= 0) {
      if (this.cd > 0 || !m.nearest(this.range(FIREWALL.r + 60), false)) return;
      this.cd = FIREWALL.every;
      this.wallT = FIREWALL.secs;
      p.swingT = m.g.time;
      m.g.audio.play('rocket');
    }
    this.wallT -= dt;
    const r = this.range(FIREWALL.r);
    for (const f of m.foes) {
      const d = this.open(f) ? m.gap(f, p.x, p.y) : 1e9;
      if (d > r + FIREWALL.thick / 2 || !this.due(f, FIREWALL.again)) continue;
      m.hit(f, this.act.might(FIREWALL.dmg, 'melee'), FIREWALL.push);
    }
    for (const b of m.balls) {
      const d = dist(b.x, b.y, p.x, p.y);
      if (d > r + 8 || d < r - FIREWALL.thick) continue;
      b.life = 0;
      m.g.burst(b.x, b.y - HAND_Z, 3, '#ff8a1f', 120, 3);
    }
  }

  // ---- frog --------------------------------------------------------------------------------

  private hop(dt: number): void {
    const m = this.m;
    const { g } = m;
    const p = g.player;
    let j = this.jump;
    if (!j) {
      if (this.cd > 0) return;
      const seen = new Set<number>();
      const foe = this.next(p.x, p.y, this.range(HOPS.near), seen);
      if (!foe) return;
      this.cd = HOPS.cd;
      const left = HOPS.jumps + m.stat('multi');
      j = this.jump = { x0: p.x, y0: p.y, x1: foe.x, y1: foe.y, t: 0, foe, left, home: { x: p.x, y: p.y }, seen };
      g.audio.play('door');
    }
    j.t += dt;
    if (j.foe && !j.foe.dead) [j.x1, j.y1] = [j.foe.x, j.foe.y];
    const k = Math.min(1, j.t / HOPS.secs);
    p.x = j.x0 + (j.x1 - j.x0) * k;
    p.y = j.y0 + (j.y1 - j.y0) * k;
    p.lift = Math.sin(k * Math.PI) * 46;
    p.swingT = g.time;
    if (Math.abs(j.x1 - j.x0) + Math.abs(j.y1 - j.y0) > 2) p.angle = Math.atan2(j.y1 - j.y0, j.x1 - j.x0);
    if (k < 1) return;
    if (!j.foe) {
      this.jump = null;
      p.lift = 0;
      m.keepIn(p, p.r);
      g.world.resolve(p, p.r);
      m.graceT = Math.max(m.graceT, HOPS.after);
      return;
    }
    j.seen.add(j.foe.id);
    g.puff(p.x, p.y, 'ring', this.range(HOPS.r), '#2f6fff', 0.25);
    g.audio.play('punch');
    this.around(p.x, p.y, this.range(HOPS.r), this.act.might(HOPS.dmg, 'melee'), HOPS.push);
    const foe = --j.left > 0 ? this.next(p.x, p.y, this.range(HOPS.hop), j.seen) : null;
    const to = foe || j.home;
    this.jump = { ...j, x0: p.x, y0: p.y, x1: to.x, y1: to.y, t: 0, foe };
  }

  /** The nearest foe to jump on. Countdowns are left alone. */
  private next(x: number, y: number, reach: number, seen: Set<number>): Foe | null {
    let best: Foe | null = null;
    for (const f of this.m.foes) {
      const d = this.open(f) && f.kind !== 'timer' && !seen.has(f.id) ? this.m.gap(f, x, y) : 1e9;
      if (d < reach) {
        reach = d;
        best = f;
      }
    }
    return best;
  }

  // ---- owl -----------------------------------------------------------------------------------

  private search(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    this.markT -= dt;
    if (this.mark?.dead || this.markT <= 0) this.mark = null;
    if (this.cd > 0) return;
    let best: Foe | null = null;
    for (const f of m.foes) if (this.open(f) && m.gap(f, p.x, p.y) < this.range(SEARCH.range) && (!best || f.hp > best.hp)) best = f;
    if (!best) return;
    this.cd = SEARCH.every;
    this.mark = best;
    this.markT = SEARCH.secs;
    this.act.pose(best.x, best.y);
    m.g.audio.play('ok');
    m.hit(best, this.act.might(SEARCH.dmg, 'far'), 0);
  }

  // ---- peacock --------------------------------------------------------------------------------

  private fan(): void {
    const m = this.m;
    const p = m.g.player;
    const range = this.range(FEATHERS.range);
    const foe = this.cd > 0 ? null : m.nearest(range, true);
    if (!foe) return;
    this.cd = FEATHERS.cd;
    const at = m.mark(foe, p.y);
    this.act.pose(at.x, at.y);
    const n = FEATHERS.n;
    for (let i = 0; i < n; i++) {
      this.act.shoot(p.angle + FEATHERS.width * (i / (n - 1) - 0.5), FEATHERS.speed, range, this.act.might(FEATHERS.dmg, 'far'), { pic: thrown(FEATHER[i % FEATHER.length], 13, 7), pierce: true });
    }
    m.g.audio.play('shot');
  }

  // ---- otter ------------------------------------------------------------------------------------

  private weave(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    for (const w of this.webs) w.t += dt;
    this.webs = this.webs.filter((w) => w.t < WEB.secs);
    const near = this.cd > 0 ? [] : m.foes.filter((f) => this.open(f) && !m.rules.foes[f.kind].heavy && m.gap(f, p.x, p.y) < this.range(WEB.range));
    if (near.length) {
      this.cd = WEB.every;
      // Where most of them are, and not over a web that hangs already.
      const crowd = (f: Foe) => near.filter((o) => dist(o.x, o.y, f.x, f.y) < WEB.r).length - (this.webs.some((w) => dist(w.x, w.y, f.x, f.y) < WEB.r) ? 5 : 0);
      const foe = near.reduce((a, b) => (crowd(b) > crowd(a) ? b : a));
      this.act.pose(foe.x, foe.y);
      this.webs.push({ x: foe.x, y: foe.y, t: 0, ends: this.anchors(foe.x, foe.y) });
      if (this.webs.length > WEB.max) this.webs.shift();
      m.g.audio.play('door');
    }
    const r = this.range(WEB.r);
    for (const f of m.foes) {
      if (!this.open(f) || !this.webs.some((w) => m.gap(f, w.x, w.y) < r)) continue;
      if (!m.rules.foes[f.kind].heavy) f.lagT = Math.max(f.lagT, WEB.lag);
      if (this.due(f, WEB.again)) m.hit(f, this.act.might(WEB.dmg, 'far'), 0);
    }
  }

  /** Corners of the nearest pictures and boxes on the page. Without any, the web is pegged to the ground. */
  private anchors(x: number, y: number): [number, number][] {
    const ends: [number, number][] = [];
    const r = WEB.line;
    for (const b of this.m.g.world.query(x - r, y - r, x + r, y + r, [])) {
      if (!b.solid || !b.alive) continue;
      const cx = Math.max(b.x, Math.min(b.x + b.w, x));
      const cy = Math.max(b.y, Math.min(b.y + b.h, y));
      if (dist(cx, cy, x, y) < r && dist(cx, cy, x, y) > 20) ends.push([cx, cy]);
    }
    ends.sort((a, b) => dist(a[0], a[1], x, y) - dist(b[0], b[1], x, y));
    ends.length = Math.min(4, ends.length);
    for (let i = ends.length; i < 3; i++) ends.push([x + Math.cos(i * 2.1 + 0.6) * WEB.r * 1.3, y + Math.sin(i * 2.1 + 0.6) * WEB.r * 0.9]);
    return ends;
  }

  // ---- snake -----------------------------------------------------------------------------------------

  private slither(): void {
    const m = this.m;
    const p = m.g.player;
    const last = this.way[0];
    if (!last || dist(last.x, last.y, p.x, p.y) > 5) this.way.unshift({ x: p.x, y: p.y });
    const want = Math.min(TAIL.max, TAIL.first + Math.floor(m.wave / TAIL.waves) + Math.floor(this.eaten / TAIL.bytes));
    // Each square lies a fixed way behind the one before.
    this.tail = [];
    let from = { x: p.x, y: p.y };
    let need = TAIL.step + 6;
    let used = 0;
    for (; used < this.way.length && this.tail.length < want; used++) {
      const at = this.way[used];
      const d = dist(from.x, from.y, at.x, at.y);
      if (d >= need) {
        from = { x: from.x + ((at.x - from.x) / d) * need, y: from.y + ((at.y - from.y) / d) * need };
        this.tail.push(from);
        need = TAIL.step;
        used--;
      } else {
        need -= d;
        from = at;
      }
    }
    if (this.tail.length >= want) this.way.length = Math.min(this.way.length, used + 2);
    for (const q of this.tail) {
      for (const f of m.foes) {
        if (!this.open(f) || m.gap(f, q.x, q.y) > TAIL.r || !this.due(f, TAIL.again)) continue;
        m.hit(f, this.act.might(TAIL.dmg, 'melee'), TAIL.push, f.x - q.x, f.y - q.y);
      }
    }
  }

  // ---- duck --------------------------------------------------------------------------------------------

  private lure(dt: number): void {
    const m = this.m;
    const { g } = m;
    const p = g.player;
    const d = this.decoy;
    if (!d) {
      if (this.cd > 0 || !m.nearest(this.range(260), false)) return;
      this.cd = DECOY.every;
      this.decoy = { x: p.x, y: p.y + 2, t: 0 };
      p.swingT = g.time;
      g.puff(p.x, p.y, 'ring', 40, COLORS.white, 0.25);
      g.audio.play('ok');
      return;
    }
    if ((d.t += dt) < DECOY.secs) return;
    this.decoy = null;
    const r = this.range(DECOY.r);
    g.puff(d.x, d.y - 10, 'ring', r, '#ff7a1f', 0.35);
    g.puff(d.x, d.y - 10, 'flash', r * 0.6, '#fff6a8', 0.12);
    g.burst(d.x, d.y - HAND_Z, 14, '#ff7a1f', 280, 5);
    g.audio.play('boom');
    this.around(d.x, d.y, r, this.act.might(DECOY.dmg, 'far'), DECOY.push);
  }

  // ---- llama ----------------------------------------------------------------------------------------------

  private makeUp(): void {
    const m = this.m;
    const { g } = m;
    const p = g.player;
    const range = this.range(MADEUP.range);
    const foe = this.cd > 0 ? null : m.nearest(range, true);
    if (!foe) return;
    this.cd = MADEUP.cd;
    const at = m.mark(foe, p.y);
    this.act.pose(at.x, at.y);
    this.trick = (this.trick + 1 + m.rng.int(3)) % 4;
    if (this.trick === 0) {
      for (let i = -2; i <= 2; i++) this.act.shoot(p.angle + i * 0.16, MADEUP.speed, range, this.act.might(MADEUP.spit, 'far'), { pic: thrown(SPIT, 7, 7), lag: true });
      g.audio.play('shot');
    } else if (this.trick === 1) {
      const all = m.foes.filter((f) => this.open(f) && m.gap(f, p.x, p.y) < range);
      const f = all[m.rng.int(all.length)] || foe;
      g.puff(f.x, f.y - 10, 'ring', MADEUP.blastR, '#6a4df5', 0.35);
      g.puff(f.x, f.y - 10, 'flash', MADEUP.blastR * 0.6, COLORS.white, 0.12);
      g.audio.play('boom');
      this.around(f.x, f.y, MADEUP.blastR, this.act.might(MADEUP.blast, 'far'), 200);
    } else if (this.trick === 2) {
      const r = this.range(MADEUP.stunR);
      for (const k of [1, 0.7]) g.puff(p.x, p.y - HAND_Z, 'ring', r * k, '#b7a6ff', 0.35);
      g.audio.play('siren');
      for (const f of m.foes) if (this.open(f) && m.gap(f, p.x, p.y) < r) f.stunT = MADEUP.stun;
      this.around(p.x, p.y, r, this.act.might(MADEUP.words, 'far'), 0);
    } else {
      for (let i = 0; i < MADEUP.ring; i++) this.act.shoot((i / MADEUP.ring) * 6.283, MADEUP.speed * 0.8, range * 0.8, this.act.might(MADEUP.words, 'far'), { pic: thrown(WORD, 11, 9), pierce: true });
      g.audio.play('rocket');
    }
  }

  // ---- pig ----------------------------------------------------------------------------------------------------

  /** How full the bank is, from 0 to 1. */
  private get savings(): number {
    return Math.min(1, this.m.bytes / BANK.full);
  }

  private pay(): void {
    const m = this.m;
    const p = m.g.player;
    const range = this.range(BANK.range);
    const foe = this.cd > 0 ? null : m.nearest(range, true);
    if (!foe) return;
    this.cd = BANK.cd;
    const at = m.mark(foe, p.y);
    this.act.pose(at.x, at.y);
    this.act.shoot(p.angle, BANK.speed, range + 40, this.act.might(BANK.dmg * (1 + BANK.more * this.savings), 'far'), { pic: thrown(CARD, 13, 9), spin: true, pierce: true });
    m.g.audio.play('shot');
  }

  // ---- lion ------------------------------------------------------------------------------------------------------

  private pin(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.claw && (this.claw.t += dt) > 0.22) this.claw = null;
    this.biteCd -= dt * (1 + m.stat('haste') + m.early());
    if (this.cd <= 0) {
      const near = m.foes.filter((f) => this.open(f) && m.gap(f, p.x, p.y) < this.range(PINNED.range));
      near.sort((a, b) => m.gap(a, p.x, p.y) - m.gap(b, p.x, p.y));
      for (const f of near.slice(0, PINNED.n + m.stat('multi'))) {
        f.stunT = PINNED.secs;
        m.hit(f, this.act.might(PINNED.dmg, 'far'), 0);
      }
      if (near.length) {
        this.cd = PINNED.every;
        p.swingT = m.g.time;
        m.g.audio.play('door');
      }
    }
    const foe = this.biteCd > 0 ? null : m.nearest(this.range(PINNED.reach), false);
    if (!foe) return;
    this.biteCd = PINNED.cd;
    const at = m.mark(foe, p.y);
    this.act.pose(at.x, at.y);
    this.claw = { x: at.x, y: at.y, t: 0 };
    m.g.audio.play('punch');
    m.hit(foe, this.act.might(PINNED.bite * ((foe.stunT || 0) > 0 ? PINNED.more : 1), 'melee'), 80);
  }

  // ---- drawing -----------------------------------------------------------------------------------------------------

  ground(c: CanvasRenderingContext2D): void {
    const m = this.m;
    const p = m.g.player;
    if (m.role === 'panda' && m.phase !== 'pick') {
      c.globalAlpha = 0.5;
      c.fillStyle = this.dark ? '#33313f' : '#fff3c4';
      c.beginPath();
      c.ellipse(p.x, p.y + 6, 40, 18, 0, 0, 6.283);
      c.fill();
      c.globalAlpha = 1;
    }
    for (const w of this.webs) {
      c.globalAlpha = Math.min(1, w.t * 6, (WEB.secs - w.t) * 2);
      const r = this.range(WEB.r);
      // A fishing net: a rope round the edge, meshes inside of it, and floats on the rope.
      const trace = () => {
        c.beginPath();
        for (const [x, y] of w.ends) {
          c.moveTo(w.x, w.y);
          c.lineTo(x, y);
        }
        for (let k = -3; k <= 3; k++) {
          const at = (k / 4) * r, half = Math.sqrt(r * r - at * at);
          for (const s of [-1, 1]) {
            c.moveTo(w.x + (at - half) * 0.707, w.y + s * (at + half) * 0.566);
            c.lineTo(w.x + (at + half) * 0.707, w.y + s * (at - half) * 0.566);
          }
        }
        c.moveTo(w.x + r, w.y);
        c.ellipse(w.x, w.y, r, r * 0.8, 0, 0, 6.283);
      };
      for (const [width, color] of [[4.5, '#20586b'], [2, '#d9f6f2']] as const) {
        c.strokeStyle = color;
        c.lineWidth = width;
        trace();
        c.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const x = Math.round(w.x + Math.cos(i * 0.785 + 0.3) * r), y = Math.round(w.y + Math.sin(i * 0.785 + 0.3) * r * 0.8);
        c.fillStyle = INK;
        c.fillRect(x - 6, y - 5, 12, 10);
        c.fillStyle = '#ff9a3d';
        c.fillRect(x - 4, y - 3, 8, 6);
      }
      c.globalAlpha = 1;
    }
  }

  standing(add: Add): void {
    const m = this.m;
    const p = m.g.player;
    if (this.wallT > 0) {
      const r = this.range(FIREWALL.r);
      const n = 14;
      const tall = Math.min(1, this.wallT * 4, (FIREWALL.secs - this.wallT) * 6);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + 0.2;
        const x = Math.round(p.x + Math.cos(a) * r);
        const y = Math.round(p.y + 4 + Math.sin(a) * r * 0.8);
        const lick = 9 + ((i * 7 + Math.floor(m.t * 12)) % 4) * 3;
        add(x, y, 14, 46, true, (c) => {
          const h = Math.round(15 * tall);
          c.fillStyle = INK;
          c.fillRect(x - 13, y - h - 1, 26, h + 2);
          c.fillStyle = '#e2603a';
          c.fillRect(x - 11, y - h + 1, 22, h - 2);
          c.fillStyle = '#ffd0a6';
          if (h > 9) {
            c.fillRect(x - 11, y - 8, 22, 2);
            c.fillRect(x - 1, y - h + 1, 2, h - 9);
          }
          for (const [w, k, color] of [[9, 1, INK], [7, 0.85, '#ff8a1f'], [3, 0.5, '#ffe14d']] as const) {
            c.fillStyle = color;
            c.beginPath();
            c.moveTo(x - w, y - h);
            c.lineTo(x, y - h - lick * 1.5 * k * tall);
            c.lineTo(x + w, y - h);
            c.fill();
          }
        });
      }
    }
    // From the end, so that the squares near the head lie on top.
    for (let i = this.tail.length - 1; i >= 0; i--) {
      const q = this.tail[i];
      const s = i === this.tail.length - 1 ? 7 : 10;
      const x = Math.round(q.x);
      const y = Math.round(q.y);
      add(x, y, 14, 30, false, (c) => {
        c.fillStyle = INK;
        c.fillRect(x - s - 2, y + 4 - s * 2 - 2, s * 2 + 4, s * 2 + 6);
        c.fillStyle = i % 2 ? '#c96a10' : '#d89b00';
        c.fillRect(x - s, y + 3, s * 2, 3);
        c.fillStyle = i % 2 ? '#f08a1f' : '#ffcf2f';
        c.fillRect(x - s, y + 4 - s * 2, s * 2, s * 2);
      });
    }
    const d = this.decoy;
    if (d) {
      const pic = thrown(DUCK, 16, 13);
      add(d.x, d.y, 24, 60, false, (c, flash) => {
        c.fillStyle = 'rgba(8,8,24,.24)';
        c.fillRect(d.x - 16, d.y - 1, 32, 5);
        // It blinks faster and faster, and swells.
        const k = d.t / DECOY.secs;
        const img = Math.floor(d.t * (4 + k * 10)) % 2 && k > 0.4 ? flash(pic.img) : pic.img;
        const z = 1.15 + k * 0.35 + Math.sin(d.t * 14) * 0.04;
        c.drawImage(img, Math.round(d.x - (pic.w * z) / 2), Math.round(d.y + 3 - pic.h * z), pic.w * z, pic.h * z);
      });
    }
  }

  above(c: CanvasRenderingContext2D): void {
    const m = this.m;
    const f = this.mark;
    if (f && !f.dead && this.markT > 0) {
      const y = f.y - HAND_Z - m.rules.foes[f.kind].up * 0.5;
      const r = Math.max(22, m.rules.foes[f.kind].rx + 6) * (1 + Math.max(0, 0.5 - (SEARCH.secs - this.markT)) * 1.6);
      for (const [w, color] of [[10, INK], [6, '#ff5a7a']] as const) {
        c.strokeStyle = color;
        c.lineWidth = w;
        c.beginPath();
        c.arc(f.x, y, r, 0, 6.283);
        c.moveTo(f.x + r * 0.71, y + r * 0.71);
        c.lineTo(f.x + r * 0.71 + 20, y + r * 0.71 + 20);
        c.stroke();
      }
    }
    if (m.role === 'lion') {
      for (const f of m.foes) if ((f.stunT || 0) > 0 && !f.dead && !m.rules.foes[f.kind].heavy) this.drawPin(c, Math.round(f.x), Math.round(f.y - 34));
    }
    const s = this.claw;
    if (!s) return;
    const k = s.t / 0.22;
    c.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1;
    for (const [w, color] of [[8, INK], [4, '#ffffff']] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      for (const i of [-1, 0, 1]) {
        const x = s.x + i * 14 + 12;
        const y = s.y - HAND_Z - 22;
        const l = Math.min(1, k * 2.4);
        c.moveTo(x, y);
        c.lineTo(x - 24 * l, y + 44 * l);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  private drawPin(c: CanvasRenderingContext2D, x: number, y: number): void {
    c.fillStyle = INK;
    c.fillRect(x - 9, y - 17, 18, 9);
    c.fillRect(x - 6, y - 9, 12, 8);
    c.fillRect(x - 11, y - 4, 22, 7);
    c.fillRect(x - 2, y, 4, 14);
    c.fillStyle = '#ff3b56';
    c.fillRect(x - 7, y - 15, 14, 5);
    c.fillRect(x - 4, y - 10, 8, 8);
    c.fillRect(x - 9, y - 2, 18, 3);
    c.fillStyle = '#ff9aa8';
    c.fillRect(x - 7, y - 15, 14, 2);
    c.fillStyle = '#c4ccdf';
    c.fillRect(x - 1, y + 3, 2, 9);
  }
}
