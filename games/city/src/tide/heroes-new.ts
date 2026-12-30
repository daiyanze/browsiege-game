// What the second half of the heroes does by itself. See heroes.ts, which calls this, and
// heroes-new-art.ts for how it looks.
import { COLORS, angDiff, dist } from '../types';
import { HAND_Z } from '../render';
import {
  BRANCH, CAPS, CHAIN, CLICKS, CLOUD, CRACK, CROP, DIG, DRAG, ECHO, FETCH, FORMS, FREEZE, FUNDING, GULP, HEROES, HUMPS, HeroId, INBOX, JET, KEYS, KICK, LAMP, NECK, PACK, PATCH, PECK, POST, REGROW, ROLL, SAVER,
  SCAN, SPIN, STRIKE, TONGUE, TROJAN, VENOM,
} from './data';
import { INK, thrown } from './arms';
import { artOf } from './hero-looks';
import type { Add, HeroAct } from './heroes';
import type { Foe, Tide } from './tide';
import { ANTLER, BALL, DISC, HORSE, LETTER, MAIL, RAIN, RIDER, SILK, SPIT, WIND, bubble, cloud, crop, humps, iceOn, keycap, lampOn, line, mound, patchOn, pigeon, pointer, splash, wheel, zed } from './heroes-new-art';

/** Whom the platypus can be for a wave: everyone whose trick needs no body of its own. */
const BORROWED: HeroId[] = [
  'croc', 'fox', 'kangaroo', 'goat', 'puffer', 'penguin', 'snail', 'beaver', 'capybara', 'hamster', 'sloth', 'rooster', 'elephant', 'shark', 'gorilla', 'turtle', 'frog', 'peacock', 'spider', 'duck', 'llama', 'lion',
  'cat', 'dog', 'sheep', 'horse', 'wolf', 'tiger', 'monkey', 'mouse', 'giraffe', 'zebra', 'hippo', 'polar', 'pangolin', 'mole', 'anteater', 'moose', 'walrus', 'woodpecker', 'pigeon', 'seal', 'whale', 'angler', 'scorpion', 'mantis',
];

type Paint = (c: CanvasRenderingContext2D, k: number) => void;
interface Spot { x: number; y: number; t: number }
interface Rider extends Spot { cd: number; left: boolean }
interface Runner extends Spot { vx: number; vy: number }
interface Bird extends Spot { tx: number; ty: number; back: boolean; seen: Set<number> }
interface Horn extends Spot { a: number; n: number; seen: Set<number> }
interface Sick { t: number; next: number; pass: number }

export class NewActs {
  private cd = 0;
  /** A second clock, for whoever does two things. */
  private cd2 = 0;
  private restT = 0;
  /** When each foe may be hit again by what lies around. */
  private spared = new Map<number, number>();
  /** Only looks: strokes and splashes that are over soon. Below and above everything that stands. */
  private low: { t: number; secs: number; draw: Paint }[] = [];
  private high: { t: number; secs: number; draw: Paint }[] = [];
  /** Pieces of ice about to hit. */
  private booms: { x: number; y: number }[] = [];
  /** Cat, mantis, whale: what comes down soon. */
  private keys: (Spot & { ch: number })[] = [];
  private crops: Spot[] = [];
  private jets: Spot[] = [];
  /** Sheep, horse, seal, pigeon, moose, monkey. */
  private clouds: Runner[] = [];
  private horses: Runner[] = [];
  private riders: Rider[] = [];
  private balls: Runner[] = [];
  private birds: Bird[] = [];
  private horns: Horn[] = [];
  private clicks: (Spot & { foe: Foe })[] = [];
  /** Cow. */
  private patched = false;
  /** Wolf: how many are around. */
  private pack = 0;
  /** Mouse. */
  private held: { foe: Foe; t: number; a: number } | null = null;
  /** Rhino: seconds left of being big. */
  private capsT = 0;
  /** Hippo: seconds left of chewing. */
  private chewT = -1;
  /** Camel. */
  private hump = 0;
  private dryT = 9;
  /** Polar bear and scorpion: who is frozen until when, and who is poisoned. */
  private frozen = new Map<number, number>();
  private sick = new Map<number, Sick>();
  /** Koala: 0 to 1. */
  private charge = 0;
  /** Pangolin and mole. */
  private roll: { t: number; vx: number; vy: number } | null = null;
  private digT = 0;
  /** Anteater. */
  private bugs = 0;
  /** Butterfly: 0 caterpillar, 1 pupa, 2 with wings. */
  private form = 0;
  /** Pelican: bullets in the bag, and since when. */
  private bag = 0;
  private bagT = 0;
  /** Parrot: the weapon that went off last. */
  private last: object | null = null;
  /** Woodpecker: whom it pecks, and how fast by now. */
  private prey: Foe | null = null;
  private pace = 0;
  /** Ostrich: seconds of run-up. */
  private run = 0;
  /** Angler and axolotl: what the foes go for. */
  private bait: Spot | null = null;

  constructor(private m: Tide, private act: HeroAct) {}

  clear(): void {
    this.cd = 0.8;
    this.cd2 = this.restT = this.capsT = this.charge = this.digT = this.bag = this.bagT = this.run = this.pack = 0;
    this.chewT = -1;
    this.dryT = 9;
    this.spared.clear();
    this.frozen.clear();
    this.sick.clear();
    this.low = [];
    this.high = [];
    this.booms = [];
    this.keys = [];
    this.crops = [];
    this.jets = [];
    this.clouds = [];
    this.horses = [];
    this.riders = [];
    this.balls = [];
    this.birds = [];
    this.horns = [];
    this.clicks = [];
    this.held = this.roll = this.last = this.prey = this.bait = null;
    this.pace = PECK.slow;
    const p = this.m.g.player;
    p.big = p.spin = undefined;
    p.gone = false;
  }

  /** A wave starts. */
  begin(): void {
    const m = this.m;
    const p = m.g.player;
    this.patched = m.role === 'cow';
    if (m.hero === 'platypus') {
      m.role = m.rng.pick(BORROWED.filter((id) => id !== m.role));
      this.show(3, (c, k) => {
        const pic = m.face(m.role);
        c.globalAlpha = Math.min(1, (1 - k) * 5);
        c.drawImage(pic.img, Math.round(p.x - pic.w / 2), Math.round(p.y - 112 - pic.h - Math.min(1, k * 8) * 6), pic.w, pic.h);
        c.globalAlpha = 1;
      });
    }
    if (m.hero === 'unicorn' && m.wave <= FUNDING.waves) {
      const n = m.wave ? -Math.min(m.bytes, FUNDING.back) : FUNDING.start;
      m.bytes += n;
      if (n) this.show(2.4, (c, k) => {
        c.globalAlpha = Math.min(1, (1 - k) * 4);
        c.font = '900 22px ui-monospace,Menlo,monospace';
        c.textAlign = 'center';
        c.lineWidth = 6;
        c.lineJoin = 'round';
        c.strokeStyle = INK;
        const text = (n > 0 ? '+' : '') + n + ' B';
        c.strokeText(text, p.x, p.y - 118 - k * 18);
        c.fillStyle = COLORS.yellow;
        c.fillText(text, p.x, p.y - 118 - k * 18);
        c.globalAlpha = 1;
      });
    }
    if (m.hero === 'butterfly') {
      const before = this.form;
      this.form = m.wave < FORMS.pupa ? 0 : m.wave < FORMS.wings ? 1 : 2;
      m.g.dress(artOf((['grub', 'pupa', 'butterfly'] as const)[this.form]));
      if (this.form !== before && m.wave) {
        m.g.puff(p.x, p.y - HAND_Z, 'ring', 120, '#28c3a2', 0.5);
        m.g.burst(p.x, p.y - HAND_Z, 24, '#7450d6', 240, 5);
      }
    }
    if (m.wave === 0) this.hump = 0;
  }

  // ---- what the rest of the game asks ------------------------------------------------------------

  /** Nothing hurts the player right now. */
  get safe(): boolean {
    return !!this.roll || this.digT > 0;
  }

  /** Where the foes run instead of to the player. */
  get seen(): { x: number; y: number } | null {
    return this.bait;
  }

  get winged(): boolean {
    return this.m.hero === 'butterfly' && this.form === 2 && this.m.phase !== 'pick';
  }

  /** On top of the player's speed. */
  get rush(): number {
    if (this.digT > 0) return DIG.speed;
    return this.m.hero === 'butterfly' && this.form === 1 ? -FORMS.slow * 0.6 : 0;
  }

  get haste(): number {
    return this.m.role === 'wolf' ? Math.min(PACK.most, PACK.each * this.pack) : 0;
  }

  /** On top of how far all weapons reach. */
  get reach(): number {
    return this.capsT > 0 ? CAPS.reach : 0;
  }

  /** How many times the damage a foe takes. */
  found(f: Foe): number {
    return this.frozen.size && (this.frozen.get(f.id) || 0) > this.m.t ? 1 + FREEZE.more : 1;
  }

  /** A blow is coming. True if it does nothing. */
  block(): boolean {
    if (!this.patched) return false;
    this.patched = false;
    this.cd2 = PATCH.every;
    this.moo(PATCH.r, PATCH.dmg);
    return true;
  }

  /** What is left of a blow for the player to feel. */
  soak(dmg: number): number {
    const m = this.m;
    this.dryT = 0;
    if (m.hero === 'butterfly' && this.form === 1) return Math.max(1, Math.round(dmg * (1 - FORMS.soft)));
    if (m.role !== 'camel') return dmg;
    const wet = Math.min(this.hump, dmg);
    this.hump -= wet;
    if (wet) m.g.burst(m.g.player.x, m.g.player.y - 40, 6, '#6fd3ff', 160, 4);
    return dmg - wet;
  }

  /** The player took a blow, perhaps the last one. */
  hurt(): void {
    const m = this.m;
    this.run = 0;
    if (m.role !== 'axolotl' || this.restT > 0 || m.hp <= 0) return;
    this.restT = REGROW.rest;
    this.bait = { x: m.g.player.x, y: m.g.player.y, t: 0 };
    m.graceT = Math.max(m.graceT, 1);
    m.g.audio.play('door');
  }

  /** A foe is gone. */
  died(f: Foe): void {
    if (this.frozen.delete(f.id)) this.booms.push({ x: f.x, y: f.y });
    this.sick.delete(f.id);
    if (this.m.role === 'anteater') this.bugs++;
  }

  /** A weapon went off. */
  heard(arm: object): void {
    this.last = arm;
  }

  /** The weapon that goes off once more right now. */
  echo(arm: object): boolean {
    return this.m.role === 'parrot' && this.cd <= 0 && arm === this.last;
  }

  echoed(): void {
    const p = this.m.g.player;
    this.cd = ECHO.every;
    this.last = null;
    p.swingT = this.m.g.time;
    this.show(0.4, (c, k) => {
      c.globalAlpha = 1 - k;
      for (const s of [1, -1]) {
        line(c, [[p.x - 26 * s, p.y - 112], [p.x + 18 * s, p.y - 112]].map(([x, y]) => [x, y - s * 7]), 5, '#5df2a0');
        line(c, [[p.x + 10 * s, p.y - 120 - s * 7], [p.x + 20 * s, p.y - 112 - s * 7], [p.x + 10 * s, p.y - 104 - s * 7]], 5, '#5df2a0');
      }
      c.globalAlpha = 1;
    });
  }

  // ---- tools -----------------------------------------------------------------------------------------

  private range(r: number): number {
    return r * (1 + this.m.stat('range'));
  }

  private open(f: Foe): boolean {
    return !f.dead && f.state !== 'guard';
  }

  private light(f: Foe): boolean {
    return !this.m.rules.foes[f.kind].heavy;
  }

  private near(range: number): Foe[] {
    const p = this.m.g.player;
    return this.m.foes.filter((f) => this.open(f) && this.m.gap(f, p.x, p.y) < range);
  }

  /** Whoever has the most others around, within range. */
  private crowd(range: number, r: number): Foe | null {
    let best: Foe | null = null;
    let most = 0;
    const near = this.near(range);
    for (const f of near) {
      let n = 1 + Math.random() * 0.5;
      for (const o of near) if (Math.abs(o.x - f.x) < r && Math.abs(o.y - f.y) < r) n++;
      if (n > most) [most, best] = [n, f];
    }
    return best;
  }

  private around(x: number, y: number, r: number, dmg: number, push: number, stun = 0): void {
    for (const f of this.m.foes) {
      if (!this.open(f) || this.m.gap(f, x, y) >= r) continue;
      if (stun) f.stunT = Math.max(f.stunT || 0, stun);
      this.m.hit(f, dmg, push, f.x - x, f.y - y);
    }
  }

  /** Whether a foe may be hit again by what lies around. If so, it is spared for a while. */
  private due(f: Foe, again: number): boolean {
    if ((this.spared.get(f.id) || 0) > this.m.t) return false;
    this.spared.set(f.id, this.m.t + again);
    return true;
  }

  /** Everyone along a line from the player. */
  private along(a: number, len: number, wide: number, fn: (f: Foe) => void): void {
    const p = this.m.g.player;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    for (const f of this.m.foes) {
      if (!this.open(f)) continue;
      const at = this.m.mark(f, p.y);
      const k = Math.max(0, Math.min(len, (at.x - p.x) * dx + (at.y - p.y) * dy));
      if (this.m.gap(f, p.x + dx * k, p.y + dy * k) < wide) fn(f);
    }
  }

  private show(secs: number, draw: Paint, below = false): void {
    (below ? this.low : this.high).push({ t: 0, secs, draw });
  }

  private aim(f: Foe): number {
    const p = this.m.g.player;
    const at = this.m.mark(f, p.y);
    this.act.pose(at.x, at.y);
    return Math.atan2(at.y - p.y, at.x - p.x);
  }

  private melee(dmg: number): number {
    return this.act.might(dmg, 'melee');
  }

  private far(dmg: number): number {
    return this.act.might(dmg, 'far');
  }

  private heal(n: number): void {
    const m = this.m;
    if (m.hp > 0) m.hp = Math.min(m.maxHp, m.hp + n);
  }

  // ---- step --------------------------------------------------------------------------------------------

  step(dt: number): void {
    const m = this.m;
    const pace = dt * (1 + m.stat('haste') + m.early());
    this.cd -= pace;
    this.cd2 -= pace;
    this.restT -= dt;
    this.dryT += dt;
    for (const list of [this.low, this.high]) {
      for (const e of list) e.t += dt;
      for (let i = list.length - 1; i >= 0; i--) if (list[i].t >= list[i].secs) list.splice(i, 1);
    }
    if (this.booms.length) {
      const booms = this.booms;
      this.booms = [];
      for (const b of booms) {
        m.g.burst(b.x, b.y - HAND_Z, 10, '#9fe4ff', 230, 5);
        this.around(b.x, b.y, FREEZE.r, this.far(FREEZE.shards), 60);
      }
    }
    switch (m.role) {
      case 'cat': return this.type(dt);
      case 'dog': return this.fetch();
      case 'sheep': return this.drift(dt);
      case 'cow': return this.mend();
      case 'horse': return this.trojan(dt);
      case 'wolf': return this.hunt();
      case 'tiger': return this.strike();
      case 'monkey': return this.click(dt);
      case 'mouse': return this.drag(dt);
      case 'rhino': return this.caps(dt);
      case 'giraffe': return this.sweep();
      case 'zebra': return this.scan();
      case 'hippo': return this.gulp(dt);
      case 'camel': return this.store(dt);
      case 'polar': return this.freeze();
      case 'koala': return this.save(dt);
      case 'pangolin': return this.wheel(dt);
      case 'mole': return this.dig(dt);
      case 'anteater': return this.lick();
      case 'moose': return this.branch(dt);
      case 'walrus': return this.crack();
      case 'unicorn': return this.invest();
      case 'butterfly': return this.grow();
      case 'pelican': return this.sort(dt);
      case 'parrot': return this.squawk();
      case 'woodpecker': return this.peck();
      case 'ostrich': return this.kick(dt);
      case 'pigeon': return this.post(dt);
      case 'seal': return this.spin(dt);
      case 'jellyfish': return this.chain();
      case 'whale': return this.upload(dt);
      case 'angler': return this.lure(dt);
      case 'scorpion': return this.sting(dt);
      case 'mantis': return this.cut(dt);
      case 'axolotl': return this.regrow(dt);
    }
  }

  // ---- cat ------------------------------------------------------------------------------------------------

  private type(dt: number): void {
    const m = this.m;
    if (this.cd <= 0) {
      const near = this.near(this.range(KEYS.range));
      if (near.length) {
        this.cd = KEYS.cd;
        m.g.player.swingT = m.g.time;
        m.g.audio.play('hit');
        for (let i = 0; i < KEYS.n + m.stat('multi'); i++) {
          const f = m.rng.pick(near);
          this.keys.push({ x: f.x + m.rng.range(-14, 14), y: f.y + m.rng.range(-10, 10), t: KEYS.fall + i * 0.11, ch: m.rng.int(6) });
        }
      }
    }
    for (const k of this.keys) {
      if ((k.t -= dt) > 0) continue;
      const r = this.range(KEYS.r);
      m.g.puff(k.x, k.y - 6, 'ring', r, '#ffffff', 0.22);
      m.g.burst(k.x, k.y - HAND_Z, 6, '#c3cad8', 200, 5);
      m.g.audio.play('punch');
      this.around(k.x, k.y, r, this.far(KEYS.dmg), KEYS.push);
    }
    this.keys = this.keys.filter((k) => k.t > 0);
  }

  // ---- dog ------------------------------------------------------------------------------------------------

  private fetch(): void {
    const m = this.m;
    const range = this.range(FETCH.range);
    if (this.cd > 0 || m.shots.some((b) => b.kind === 'dart' && b.pic)) return;
    const f = m.nearest(range, false);
    if (!f) return;
    this.cd = FETCH.cd * 0.4;
    const a = this.aim(f);
    const n = 1 + m.stat('multi');
    for (let i = 0; i < n; i++) this.act.shoot(a + (i - (n - 1) / 2) * 0.35, FETCH.speed, range, this.far(FETCH.dmg), { kind: 'dart', pic: thrown(DISC, 26, 12), over: true });
    m.g.audio.play('shot');
  }

  // ---- sheep ------------------------------------------------------------------------------------------------

  private drift(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.cd <= 0) {
      const f = this.crowd(this.range(CLOUD.near), CLOUD.r);
      if (f) {
        this.cd = CLOUD.every;
        const a = this.aim(f);
        this.clouds.push({ x: p.x + Math.cos(a) * 26, y: p.y + Math.sin(a) * 26, vx: Math.cos(a) * CLOUD.speed, vy: Math.sin(a) * CLOUD.speed, t: 0 });
        m.g.audio.play('door');
      }
    }
    const r = this.range(CLOUD.r);
    for (const q of this.clouds) {
      q.t += dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      for (const f of m.foes) {
        if (!this.open(f) || m.gap(f, q.x, q.y) > r || !this.due(f, CLOUD.again)) continue;
        if (this.light(f)) f.stunT = Math.max(f.stunT || 0, CLOUD.sleep);
        m.hit(f, this.far(CLOUD.dmg), 0);
      }
    }
    this.clouds = this.clouds.filter((q) => q.t < CLOUD.secs);
  }

  // ---- cow ------------------------------------------------------------------------------------------------

  private mend(): void {
    if (!this.patched && this.cd2 <= 0) {
      this.patched = true;
      this.m.g.audio.play('ok');
    }
    if (this.cd > 0 || !this.m.nearest(this.range(PATCH.softR), false)) return;
    this.cd = PATCH.moo;
    this.moo(PATCH.softR, PATCH.soft);
  }

  private moo(r0: number, dmg: number): void {
    const m = this.m;
    const p = m.g.player;
    const r = this.range(r0);
    p.swingT = m.g.time;
    m.g.puff(p.x, p.y - HAND_Z, 'ring', r, '#fffaf2', 0.35);
    m.g.puff(p.x, p.y - HAND_Z, 'ring', r * 0.7, '#ff9a3d', 0.3);
    m.g.audio.play('siren');
    this.around(p.x, p.y, r, this.melee(dmg), PATCH.push);
  }

  // ---- horse ------------------------------------------------------------------------------------------------

  private trojan(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.cd <= 0) {
      const f = this.crowd(this.range(300), 70);
      if (f) {
        this.cd = TROJAN.every;
        const a = this.aim(f);
        this.horses.push({ x: p.x, y: p.y, vx: Math.cos(a) * TROJAN.speed, vy: Math.sin(a) * TROJAN.speed, t: Math.min(TROJAN.secs, dist(p.x, p.y, f.x, f.y) / TROJAN.speed + 0.12) });
        m.g.audio.play('door');
      }
    }
    for (const h of this.horses) {
      h.t -= dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      m.keepIn(h, 12);
      for (const f of m.foes) if (this.open(f) && m.gap(f, h.x, h.y) < 24 && this.due(f, 0.6)) m.hit(f, this.melee(TROJAN.dmg), 260, h.vx, h.vy);
      if (h.t > 0) continue;
      m.g.burst(h.x, h.y - HAND_Z, 12, '#c98a4f', 200, 5);
      m.g.audio.play('crash');
      const n = TROJAN.n + m.stat('multi');
      for (let i = 0; i < n; i++) this.riders.push({ x: h.x + Math.cos((i / n) * 6.283) * 14, y: h.y + Math.sin((i / n) * 6.283) * 9, t: TROJAN.stay, cd: i * 0.12, left: h.vx < 0 });
    }
    this.horses = this.horses.filter((h) => h.t > 0);
    const taken: Foe[] = [];
    for (const r of this.riders) {
      r.t -= dt;
      r.cd -= dt;
      let foe: Foe | null = null;
      let bd = 330;
      for (const f of m.foes) {
        if (!this.open(f)) continue;
        const d = m.gap(f, r.x, r.y) + (taken.includes(f) ? 120 : 0);
        if (d < bd) [bd, foe] = [d, f];
      }
      if (!foe) continue;
      taken.push(foe);
      const at = m.mark(foe, r.y);
      const d = dist(r.x, r.y, at.x, at.y);
      if (m.gap(foe, r.x, r.y) < TROJAN.reach) {
        if (r.cd > 0) continue;
        r.cd = TROJAN.cd / (1 + m.stat('haste') + m.early());
        m.hit(foe, this.melee(TROJAN.bite), 90, foe.x - r.x, foe.y - r.y);
      } else if (d > 4) {
        const step = Math.min(d, TROJAN.walk * dt);
        r.x += ((at.x - r.x) / d) * step;
        r.y += ((at.y - r.y) / d) * step;
        r.left = at.x < r.x;
      }
    }
    for (const r of this.riders) if (r.t <= 0) m.g.burst(r.x, r.y - HAND_Z, 5, '#e5484d', 130, 4);
    this.riders = this.riders.filter((r) => r.t > 0);
  }

  // ---- wolf ------------------------------------------------------------------------------------------------

  private hunt(): void {
    const m = this.m;
    this.pack = this.near(this.range(PACK.r)).length;
    const f = this.cd > 0 ? null : m.nearest(this.range(PACK.reach), false);
    if (!f) return;
    this.cd = PACK.cd;
    this.aim(f);
    m.g.audio.play('punch');
    const at = m.mark(f, m.g.player.y);
    this.slash(at.x, at.y, '#dfe6f5', 2);
    m.hit(f, this.melee(PACK.dmg), 90);
  }

  /** Marks of claws. */
  private slash(x: number, y: number, color: string, n: number): void {
    this.show(0.22, (c, k) => {
      c.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1;
      const l = Math.min(1, k * 2.4);
      for (let i = 0; i < n; i++) {
        const sx = x + (i - (n - 1) / 2) * 15 + 13;
        line(c, [[sx, y - HAND_Z - 22], [sx - 26 * l, y - HAND_Z - 22 + 44 * l]], 4, color);
      }
      c.globalAlpha = 1;
    });
  }

  // ---- tiger ------------------------------------------------------------------------------------------------

  private strike(): void {
    const m = this.m;
    const p = m.g.player;
    const len = this.range(STRIKE.len);
    const f = this.cd > 0 ? null : m.nearest(len, false);
    if (!f) return;
    this.cd = STRIKE.cd;
    const a = this.aim(f);
    const x = p.x;
    const y = p.y - HAND_Z;
    this.show(0.26, (c, k) => {
      const l = Math.min(1, k * 3) * len;
      c.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1;
      for (const s of [-9, 0, 9]) line(c, [[x + Math.cos(a) * 18 - Math.sin(a) * s, y + Math.sin(a) * 18 + Math.cos(a) * s], [x + Math.cos(a) * (l - Math.abs(s) * 2) - Math.sin(a) * s, y + Math.sin(a) * (l - Math.abs(s) * 2) + Math.cos(a) * s]], s ? 3 : 5, s ? '#ffffff' : '#ff9a2e');
      c.globalAlpha = 1;
    });
    m.g.audio.play('punch');
    this.along(a, len, STRIKE.wide, (o) => {
      m.hit(o, this.melee(STRIKE.dmg), 110, Math.cos(a), Math.sin(a));
      if (o.dead || !this.light(o) || o.hp > o.maxHp * STRIKE.end) return;
      this.show(0.35, (c) => line(c, [[o.x - 26, o.y - HAND_Z + 3], [o.x + 26, o.y - HAND_Z - 3]], 5, '#ffffff'));
      m.hit(o, o.hp * 4 + 1, 0);
    });
  }

  // ---- monkey ------------------------------------------------------------------------------------------------

  private click(dt: number): void {
    const m = this.m;
    if (this.cd <= 0) {
      const near = this.near(this.range(CLICKS.range));
      if (near.length) {
        this.cd = CLICKS.cd;
        for (let i = 0; i <= m.stat('multi'); i++) {
          const foe = m.rng.pick(near);
          this.clicks.push({ x: foe.x, y: foe.y, t: 0.1 + i * 0.05, foe });
          if (m.rng.next() < CLICKS.twice) this.clicks.push({ x: foe.x, y: foe.y, t: 0.1 + CLICKS.gap, foe });
        }
      }
    }
    for (const k of this.clicks) {
      k.t -= dt;
      if (!k.foe.dead) [k.x, k.y] = [k.foe.x, k.foe.y];
      if (k.t > 0) continue;
      const r = this.range(CLICKS.r);
      m.g.player.swingT = m.g.time;
      m.g.puff(k.x, k.y - HAND_Z, 'ring', r, '#6fd3ff', 0.2);
      m.g.audio.play('hit');
      const { x, y } = k;
      this.show(0.25, (c) => pointer(c, x, y - HAND_Z, 1));
      this.around(x, y, r, this.far(CLICKS.dmg), 70);
    }
    this.clicks = this.clicks.filter((k) => k.t > 0);
  }

  // ---- mouse ------------------------------------------------------------------------------------------------

  private drag(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    const h = this.held;
    if (!h) {
      if (this.cd > 0) return;
      const near = this.near(this.range(DRAG.range));
      let foe: Foe | null = null;
      for (const f of near) if (this.light(f) && f.kind !== 'timer' && (!foe || f.hp > foe.hp)) foe = f;
      if (foe) {
        this.cd = DRAG.every;
        this.held = { foe, t: 0, a: Math.atan2(foe.y - p.y, foe.x - p.x) };
        m.g.audio.play('door');
      } else {
        const f = m.nearest(this.range(90), false);
        if (!f) return;
        this.cd = DRAG.every * 0.4;
        this.aim(f);
        m.hit(f, this.melee(DRAG.peck), 60);
      }
      return;
    }
    const f = h.foe;
    p.swingT = m.g.time;
    if (f.dead) {
      this.held = null;
      return;
    }
    h.t += dt;
    h.a += dt * DRAG.turns * 6.283;
    f.stunT = 0.3;
    f.cd = Math.max(f.cd, 0.5);
    f.vx = f.vy = 0;
    const r = this.range(DRAG.r) * Math.min(1, 0.5 + h.t * 2);
    // It is pulled in first, then swings.
    const k = Math.min(1, dt * 14);
    f.x += (p.x + Math.cos(h.a) * r - f.x) * k;
    f.y += (p.y + Math.sin(h.a) * r * 0.86 - f.y) * k;
    p.angle = h.a;
    for (const o of m.foes) {
      if (o === f || !this.open(o) || m.gap(o, f.x, f.y) > 26 || !this.due(o, DRAG.again)) continue;
      m.hit(o, this.melee(DRAG.dmg), 240, o.x - p.x, o.y - p.y);
    }
    if (h.t < DRAG.secs) return;
    this.held = null;
    f.vx = Math.cos(h.a) * 700;
    f.vy = Math.sin(h.a) * 700;
    f.stunT = 0;
    const [x, y] = [f.x + Math.cos(h.a) * 30, f.y + Math.sin(h.a) * 26];
    m.g.puff(x, y - 8, 'ring', this.range(DRAG.blast), '#ffffff', 0.25);
    m.g.audio.play('crash');
    this.around(x, y, this.range(DRAG.blast), this.melee(DRAG.throw), 200);
  }

  // ---- rhino ------------------------------------------------------------------------------------------------

  private caps(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.capsT <= 0) {
      if (this.cd > 0 || !m.nearest(this.range(220), false)) return;
      this.cd = CAPS.every;
      this.capsT = CAPS.secs;
      m.g.puff(p.x, p.y - HAND_Z, 'ring', 90, '#5df27a', 0.35);
      m.g.audio.play('ok');
    }
    this.capsT -= dt;
    p.big = this.capsT > 0 ? 1 + (CAPS.size - 1) * Math.min(1, (CAPS.secs - this.capsT) * 6, this.capsT * 6) : undefined;
    if (this.capsT <= 0) return;
    p.swingT = m.g.time;
    for (const f of m.foes) {
      if (!this.open(f) || m.gap(f, p.x, p.y) > this.range(CAPS.r) || !this.due(f, CAPS.again)) continue;
      f.cd = Math.max(f.cd, 0.35);
      m.hit(f, this.melee(CAPS.dmg), CAPS.push);
      m.g.audio.play('punch');
    }
  }

  // ---- giraffe ------------------------------------------------------------------------------------------------

  private sweep(): void {
    const m = this.m;
    const p = m.g.player;
    const range = this.range(NECK.range);
    const f = this.cd > 0 ? null : m.nearest(range * 0.85, false);
    if (!f) return;
    this.cd = NECK.cd;
    const a = this.aim(f);
    m.g.audio.play('punch');
    this.show(0.3, (c, k) => {
      const at = a - NECK.half + NECK.half * 2 * Math.min(1, k * 1.3);
      const [x, y] = [p.x, p.y - 40];
      const [ex, ey] = [x + Math.cos(at) * range, y + 22 + Math.sin(at) * range * 0.9];
      line(c, [[x, y], [ex, ey]], 22, '#c3cad8');
      line(c, [[x, y], [ex, ey]], 11, '#eda545');
      c.fillStyle = INK;
      c.fillRect(ex - 15, ey - 14, 30, 26);
      c.fillStyle = '#eda545';
      c.fillRect(ex - 13, ey - 12, 26, 22);
      c.fillStyle = '#b8701f';
      c.fillRect(ex - 9, ey - 21, 5, 9);
      c.fillRect(ex + 4, ey - 21, 5, 9);
      c.fillStyle = INK;
      c.fillRect(ex - 7, ey - 5, 5, 6);
      c.fillRect(ex + 3, ey - 5, 5, 6);
    });
    for (const o of m.foes) {
      if (!this.open(o) || m.gap(o, p.x, p.y) > range) continue;
      const at = m.mark(o, p.y);
      if (Math.abs(angDiff(Math.atan2(at.y - p.y, at.x - p.x), a)) > NECK.half + 0.1 && m.gap(o, p.x, p.y) > 30) continue;
      m.hit(o, this.melee(NECK.dmg), NECK.push);
    }
  }

  // ---- zebra ------------------------------------------------------------------------------------------------

  private scan(): void {
    const m = this.m;
    const p = m.g.player;
    const range = this.range(SCAN.range);
    const near = this.cd > 0 ? [] : this.near(range);
    if (!near.length) return;
    this.cd = SCAN.cd;
    p.swingT = m.g.time;
    m.g.audio.play('ok');
    const count: Record<string, number> = {};
    for (const f of near) count[f.kind] = (count[f.kind] || 0) + 1;
    const [x, y] = [p.x, p.y];
    this.show(0.4, (c, k) => {
      const at = y - range + range * 2 * k;
      const half = Math.sqrt(Math.max(0, range * range - (at - y) ** 2));
      c.fillStyle = 'rgba(64,224,255,.16)';
      c.fillRect(x - half, at - 26, half * 2, 26);
      line(c, [[x - half, at], [x + half, at]], 5, '#40e0ff');
    });
    for (const f of near) m.hit(f, this.far(SCAN.dmg + SCAN.same * Math.min(SCAN.most, count[f.kind] - 1)), 20);
  }

  // ---- hippo ------------------------------------------------------------------------------------------------

  private gulp(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.chewT >= 0) {
      this.chewT -= dt;
      p.swingT = Math.floor(m.g.time * 7) % 2 ? m.g.time : -9;
      if (this.chewT > 0) return;
      const f = m.nearest(this.range(GULP.far), false);
      if (!f) {
        this.chewT = 0;
        return;
      }
      this.chewT = -1;
      const a = this.aim(f);
      const n = 1 + m.stat('multi');
      for (let i = 0; i < n; i++) this.act.shoot(a + (i - (n - 1) / 2) * 0.3, GULP.speed, this.range(GULP.far), this.far(GULP.dmg), { blast: GULP.blast, pic: thrown(MAIL, 18, 18), spin: true, over: true });
      m.g.audio.play('rocket');
      return;
    }
    if (this.cd > 0) return;
    const near = this.near(this.range(GULP.range)).sort((a, b) => m.gap(a, p.x, p.y) - m.gap(b, p.x, p.y));
    if (!near.length) return;
    const small = near.find((f) => m.small(f));
    this.aim(small || near[0]);
    m.g.audio.play('crash');
    if (!small) {
      this.cd = GULP.every * 0.4;
      m.hit(near[0], this.melee(GULP.bite), 60);
      return;
    }
    this.cd = GULP.every;
    this.chewT = GULP.chew;
    small.wardT = 0;
    m.hit(small, small.hp * 5 + 10, 0, 0, 0);
  }

  // ---- camel ------------------------------------------------------------------------------------------------

  private store(dt: number): void {
    const m = this.m;
    // What it can't use now goes into the humps.
    if (this.dryT > HUMPS.rest) this.hump = Math.min(m.maxHp * HUMPS.share, this.hump + (m.hp >= m.maxHp ? 2.4 : 1) * HUMPS.fill * (m.maxHp / 100) * dt);
    this.spit(HUMPS.cd, HUMPS.range, HUMPS.speed, HUMPS.dmg, thrown(SPIT, 11, 9));
  }

  /** One thing thrown at the nearest foe now and then. True if it was. */
  private spit(cd: number, range: number, speed: number, dmg: number, pic: ReturnType<typeof thrown>, pierce = false, lag = false): boolean {
    const m = this.m;
    const f = this.cd > 0 ? null : m.nearest(this.range(range), true);
    if (!f) return false;
    this.cd = cd;
    const a = this.aim(f);
    const n = 1 + m.stat('multi');
    for (let i = 0; i < n; i++) this.act.shoot(a + (i - (n - 1) / 2) * 0.2, speed, this.range(range) + 30, this.far(dmg), { pic, pierce, lag, over: m.flies });
    m.g.audio.play('shot');
    return true;
  }

  // ---- polar bear ------------------------------------------------------------------------------------------------

  private freeze(): void {
    const m = this.m;
    const p = m.g.player;
    const range = this.range(FREEZE.range);
    const f = this.cd > 0 ? null : this.crowd(range * 0.9, 60);
    if (!f) return;
    this.cd = FREEZE.cd;
    const a = this.aim(f);
    m.g.audio.play('door');
    this.show(0.35, (c, k) => {
      c.globalAlpha = (1 - k) * 0.8;
      const r = range * Math.min(1, k * 2);
      c.fillStyle = '#c9f1ff';
      c.beginPath();
      c.moveTo(p.x, p.y - HAND_Z);
      c.arc(p.x, p.y - HAND_Z, r, a - FREEZE.half, a + FREEZE.half);
      c.fill();
      c.strokeStyle = '#3fb4f2';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(p.x, p.y - HAND_Z, r, a - FREEZE.half, a + FREEZE.half);
      c.stroke();
      c.globalAlpha = 1;
    });
    for (const o of m.foes) {
      if (!this.open(o) || m.gap(o, p.x, p.y) > range) continue;
      const at = m.mark(o, p.y);
      if (Math.abs(angDiff(Math.atan2(at.y - p.y, at.x - p.x), a)) > FREEZE.half + 0.1) continue;
      m.hit(o, this.far(FREEZE.dmg), 0);
      if (o.dead) continue;
      if (this.light(o)) o.stunT = Math.max(o.stunT || 0, FREEZE.secs);
      this.frozen.set(o.id, m.t + FREEZE.secs);
    }
  }

  // ---- koala ------------------------------------------------------------------------------------------------

  private save(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (p.moving) this.charge = Math.max(0, this.charge - dt / SAVER.slow);
    else {
      this.charge = Math.min(1, this.charge + (dt * (1 + m.stat('haste') + m.early())) / SAVER.full);
      this.heal(SAVER.heal * m.maxHp * dt);
    }
    if (this.charge < 1 || !m.nearest(this.range(SAVER.near), false)) return;
    this.charge = 0;
    p.swingT = m.g.time;
    const r = this.range(SAVER.range);
    m.g.puff(p.x, p.y - HAND_Z, 'ring', r, '#5df27a', 0.35);
    m.g.audio.play('boom');
    for (const f of this.near(r).slice(0, 14)) m.bolts.push({ x1: p.x, y1: p.y, x2: f.x, y2: f.y, color: '#5df27a', t: 0.2 });
    this.around(p.x, p.y, r, this.far(SAVER.dmg), 180, SAVER.stun);
  }

  // ---- pangolin ------------------------------------------------------------------------------------------------

  private wheel(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    const w = m.g.world;
    let r = this.roll;
    if (!r) {
      if (this.cd > 0) return;
      const f = this.crowd(this.range(ROLL.near), 60);
      if (!f) return;
      this.cd = ROLL.every;
      const a = this.aim(f);
      r = this.roll = { t: ROLL.secs + m.stat('multi') * 0.3, vx: Math.cos(a) * ROLL.speed, vy: Math.sin(a) * ROLL.speed };
      m.g.audio.play('rocket');
    }
    r.t -= dt;
    const a = m.area;
    const [nx, ny] = [p.x + r.vx * dt, p.y + r.vy * dt];
    if (nx < a.x + 18 || nx > a.x + a.w - 18 || !w.circleFree(nx, p.y, 10)) r.vx = -r.vx;
    if (ny < a.y + 40 || ny > a.y + a.h - 14 || !w.circleFree(p.x, ny, 10)) r.vy = -r.vy;
    p.x += r.vx * dt;
    p.y += r.vy * dt;
    m.keepIn(p, p.r);
    w.resolve(p, p.r);
    p.swingT = m.g.time;
    p.angle = Math.atan2(r.vy, r.vx);
    p.spin = (p.spin || 0) + dt * 15 * (r.vx < 0 ? -1 : 1);
    if (Math.random() < dt * 22) m.g.puff(p.x, p.y + 6, 'smoke', 9, '#cdb189', 0.35);
    for (const f of m.foes) {
      if (!this.open(f) || m.gap(f, p.x, p.y) > this.range(ROLL.reach) || !this.due(f, ROLL.again)) continue;
      m.hit(f, this.melee(ROLL.dmg), ROLL.push, f.x - p.x + r.vx * 0.05, f.y - p.y + r.vy * 0.05);
      m.g.audio.play('punch');
    }
    if (r.t > 0) return;
    this.roll = null;
    p.spin = undefined;
    m.graceT = Math.max(m.graceT, ROLL.after);
  }

  // ---- mole ------------------------------------------------------------------------------------------------

  private dig(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.digT <= 0) {
      if (this.cd > 0 || !m.nearest(this.range(DIG.near), false)) return;
      this.cd = DIG.every;
      this.digT = DIG.secs;
      p.gone = true;
      m.g.burst(p.x, p.y, 14, '#a86f42', 200, 5);
      m.g.audio.play('crash');
    }
    this.digT -= dt;
    if (Math.random() < dt * 26) m.g.puff(p.x + (Math.random() - 0.5) * 16, p.y + 4, 'smoke', 8, '#a86f42', 0.4);
    if (this.digT > 0) return;
    p.gone = false;
    p.swingT = m.g.time;
    const r = this.range(DIG.r);
    m.graceT = Math.max(m.graceT, 0.35);
    m.g.puff(p.x, p.y, 'ring', r, '#a86f42', 0.35);
    m.g.burst(p.x, p.y - HAND_Z, 22, '#a86f42', 300, 6);
    m.g.audio.play('boom');
    this.around(p.x, p.y, r, this.melee(DIG.dmg), DIG.push, DIG.stun);
  }

  // ---- anteater ------------------------------------------------------------------------------------------------

  private lick(): void {
    const m = this.m;
    const p = m.g.player;
    if (this.bugs >= TONGUE.bugs) {
      this.bugs = 0;
      const r = this.range(TONGUE.r);
      m.g.puff(p.x, p.y - HAND_Z, 'ring', r, '#ff8fb0', 0.4);
      m.g.audio.play('boom');
      this.show(0.4, (c, k) => {
        const at = k * 9;
        line(c, Array.from({ length: 12 }, (_, i) => [p.x + Math.cos(at - i * 0.12) * r * (1 - i * 0.075), p.y - HAND_Z + Math.sin(at - i * 0.12) * r * 0.85 * (1 - i * 0.075)]), 9, '#ff8fb0');
      });
      this.around(p.x, p.y, r, this.melee(TONGUE.sweep), 260);
    }
    const len = this.range(TONGUE.len);
    const f = this.cd > 0 ? null : m.nearest(len, false);
    if (!f) return;
    this.cd = TONGUE.cd;
    const a = this.aim(f);
    m.g.audio.play('hit');
    this.show(0.24, (c, k) => {
      const l = len * Math.sin(Math.min(1, k) * Math.PI);
      const [x, y] = [p.x + Math.cos(a) * 20, p.y - 40];
      line(c, [[x, y], [p.x + Math.cos(a) * l, y + (HAND_Z + 12 - 40 + 18) * 0 + Math.sin(a) * l]], 7, '#ff8fb0');
    });
    this.along(a, len, TONGUE.wide, (o) => m.hit(o, this.melee(TONGUE.dmg), 50, Math.cos(a), Math.sin(a)));
  }

  // ---- moose ------------------------------------------------------------------------------------------------

  private branch(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    const f = this.cd > 0 ? null : m.nearest(this.range(BRANCH.range), false);
    if (f) {
      this.cd = BRANCH.cd;
      const a = this.aim(f);
      const n = 1 + m.stat('multi');
      for (let i = 0; i < n; i++) this.horns.push({ x: p.x + Math.cos(a) * 16, y: p.y + Math.sin(a) * 16, t: 0, a: a + (i - (n - 1) / 2) * 0.35, n: 0, seen: new Set() });
      m.g.audio.play('shot');
    }
    const born: Horn[] = [];
    for (const h of this.horns) {
      h.t += dt;
      h.x += Math.cos(h.a) * BRANCH.speed * dt;
      h.y += Math.sin(h.a) * BRANCH.speed * dt;
      let split = h.t > BRANCH.secs;
      for (const o of m.foes) {
        if (!this.open(o) || h.seen.has(o.id) || m.gap(o, h.x, h.y) > 14) continue;
        h.seen.add(o.id);
        m.hit(o, this.far(BRANCH.dmg), 70, Math.cos(h.a), Math.sin(h.a));
        split = true;
        break;
      }
      if (!split) {
        born.push(h);
        continue;
      }
      m.g.burst(h.x, h.y - HAND_Z, 3, '#5df2a0', 120, 3);
      if (h.n >= BRANCH.times) continue;
      for (const s of [-1, 1]) born.push({ x: h.x, y: h.y, t: 0, a: h.a + s * BRANCH.turn, n: h.n + 1, seen: new Set(h.seen) });
    }
    this.horns = born;
  }

  // ---- walrus ------------------------------------------------------------------------------------------------

  private crack(): void {
    const m = this.m;
    const p = m.g.player;
    const len = this.range(CRACK.len);
    const f = this.cd > 0 ? null : m.nearest(len, false);
    if (!f) return;
    this.cd = CRACK.every;
    const a = this.aim(f);
    m.g.audio.play('boom');
    const pts = Array.from({ length: 9 }, (_, i) => [p.x + Math.cos(a) * (18 + ((len - 18) * i) / 8) - Math.sin(a) * (i % 2 ? 9 : -9), p.y + 6 + Math.sin(a) * (18 + ((len - 18) * i) / 8) + Math.cos(a) * (i % 2 ? 9 : -9)]);
    this.show(CRACK.secs, (c, k) => {
      c.globalAlpha = Math.min(1, (1 - k) * 3);
      const n = Math.max(2, Math.ceil(Math.min(1, k * 7) * pts.length));
      line(c, pts.slice(0, n), 9, '#7a5046');
      c.strokeStyle = '#25110a';
      c.lineWidth = 6;
      c.stroke();
      c.globalAlpha = 1;
    }, true);
    this.along(a, len, CRACK.wide, (o) => {
      if (this.light(o)) o.stunT = Math.max(o.stunT || 0, CRACK.stun);
      m.g.burst(o.x, o.y, 4, '#a8786a', 160, 5);
      m.hit(o, this.melee(CRACK.dmg), 30, Math.cos(a), Math.sin(a));
    });
  }

  // ---- unicorn ------------------------------------------------------------------------------------------------

  private invest(): void {
    this.spit(FUNDING.cd, FUNDING.range, FUNDING.speed, FUNDING.dmg, thrown(RAIN, 26, 10), true);
  }

  // ---- butterfly ------------------------------------------------------------------------------------------------

  private grow(): void {
    const m = this.m;
    const p = m.g.player;
    if (this.form === 0) {
      this.spit(FORMS.grubCd, FORMS.range, FORMS.speed, FORMS.silk, thrown(SILK, 12, 8), false, true);
      return;
    }
    if (this.form === 1) {
      const r = this.range(FORMS.pulseR);
      if (this.cd > 0 || !m.nearest(r, false)) return;
      this.cd = FORMS.pulseCd;
      p.swingT = m.g.time;
      m.g.puff(p.x, p.y - HAND_Z, 'ring', r, '#28c3a2', 0.35);
      m.g.audio.play('door');
      this.around(p.x, p.y, r, this.melee(FORMS.pulse), 200);
      return;
    }
    const f = this.cd > 0 ? null : m.nearest(this.range(FORMS.range), true);
    if (!f) return;
    this.cd = FORMS.windCd;
    const a = this.aim(f);
    const n = FORMS.n + m.stat('multi');
    for (let i = 0; i < n; i++) this.act.shoot(a + (i - (n - 1) / 2) * 0.17, FORMS.speed, this.range(FORMS.range), this.far(FORMS.wind), { pic: thrown(WIND, 11, 11), pierce: true, over: true });
    m.g.audio.play('shot');
  }

  // ---- pelican ------------------------------------------------------------------------------------------------

  private sort(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    this.bagT += dt;
    this.restT -= dt;
    if (this.restT <= 0 && this.bag < INBOX.bag) {
      const b = m.balls.find((q) => q.life > 0 && dist(q.x, q.y, p.x, p.y) < INBOX.near);
      if (b) {
        b.life = 0;
        this.restT = INBOX.gap * 2;
        if (!this.bag++) this.bagT = 0;
        p.swingT = m.g.time;
        m.g.audio.play('ok');
        m.number(p.x, p.y - 74, `${this.bag}/${INBOX.bag}`, COLORS.cyan);
      }
    }
    if (this.bag >= INBOX.bag || (this.bag && this.bagT > INBOX.wait)) {
      const f = m.nearest(this.range(INBOX.range), false);
      if (f) {
        const a = this.aim(f);
        const n = this.bag * 2 + 1 + m.stat('multi');
        for (let i = 0; i < n; i++) this.act.shoot(a + (i - (n - 1) / 2) * 0.13, INBOX.speed, this.range(INBOX.range), this.far(INBOX.dmg), { pic: thrown(LETTER, 15, 11), pierce: true, over: true });
        this.bag = 0;
        this.cd = INBOX.cd;
        m.g.audio.play('rocket');
        return;
      }
    }
    this.spit(INBOX.cd, INBOX.range - 40, INBOX.speed, INBOX.one, thrown(LETTER, 15, 11));
  }

  // ---- parrot ------------------------------------------------------------------------------------------------

  private squawk(): void {
    const m = this.m;
    const p = m.g.player;
    const r = this.range(ECHO.r);
    if (this.cd2 > 0 || !m.nearest(r, false)) return;
    this.cd2 = ECHO.cry;
    p.swingT = m.g.time;
    m.g.puff(p.x, p.y - HAND_Z, 'ring', r, '#5df2a0', 0.3);
    m.g.puff(p.x, p.y - HAND_Z, 'ring', r * 0.7, '#5df2a0', 0.35);
    m.g.audio.play('siren');
    this.around(p.x, p.y, r, this.far(ECHO.dmg), 220);
  }

  // ---- woodpecker ------------------------------------------------------------------------------------------------

  private peck(): void {
    const m = this.m;
    const p = m.g.player;
    const reach = this.range(PECK.reach);
    if (this.prey && (!this.open(this.prey) || m.gap(this.prey, p.x, p.y) > reach + 20)) this.prey = null;
    if (this.cd > 0) return;
    if (!this.prey) {
      this.prey = m.nearest(reach, false);
      this.pace = PECK.slow;
      if (!this.prey) return;
    }
    const f = this.prey;
    this.cd = this.pace;
    this.pace = Math.max(PECK.fast, this.pace * PECK.step);
    const a = this.aim(f);
    const at = m.mark(f, p.y);
    this.show(0.12, (c, k) => {
      const d = 12 * (1 - k);
      pointer(c, at.x - Math.cos(a) * d, at.y - HAND_Z - Math.sin(a) * d, 1.15, a + 2.2);
    });
    m.g.audio.play('hit');
    m.hit(f, this.melee(PECK.dmg), 12);
  }

  // ---- ostrich ------------------------------------------------------------------------------------------------

  private kick(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    this.run = p.moving ? Math.min(KICK.full, this.run + dt) : Math.max(0, this.run - dt * 2);
    if (this.run >= KICK.full && Math.random() < dt * 16) m.g.puff(p.x, p.y + 6, 'smoke', 8, '#cdb189', 0.3);
    const f = this.cd > 0 ? null : m.nearest(this.range(KICK.reach), false);
    if (!f) return;
    this.cd = KICK.cd;
    this.aim(f);
    const k = this.run / KICK.full;
    const at = m.mark(f, p.y);
    m.g.puff(at.x, at.y - HAND_Z, 'ring', 26 + 26 * k, k > 0.9 ? '#ff9a3d' : '#ffffff', 0.22);
    m.g.audio.play('punch');
    this.around(at.x, at.y, this.range(KICK.r), this.melee(KICK.dmg * (1 + KICK.more * k)), KICK.push * (0.6 + 0.6 * k));
  }

  // ---- pigeon ------------------------------------------------------------------------------------------------

  private post(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.cd <= 0 && !this.birds.length) {
      const near = this.near(this.range(POST.range)).sort((a, b) => dist(b.x, b.y, p.x, p.y) - dist(a.x, a.y, p.x, p.y));
      if (near.length) {
        this.cd = POST.every;
        this.act.pose(near[0].x, near[0].y);
        for (const f of near.slice(0, 1 + m.stat('multi'))) this.birds.push({ x: p.x, y: p.y, tx: f.x, ty: f.y, t: 0, back: false, seen: new Set() });
        m.g.audio.play('door');
      }
    }
    for (const b of this.birds) {
      b.t += dt;
      const [tx, ty] = b.back ? [p.x, p.y] : [b.tx, b.ty];
      const d = dist(b.x, b.y, tx, ty);
      const step = POST.speed * dt;
      if (d <= step) {
        if (b.back) b.t = -1;
        else {
          b.back = true;
          b.seen.clear();
          m.g.puff(b.x, b.y - HAND_Z, 'ring', 34, '#8ff0ff', 0.25);
        }
        continue;
      }
      b.x += ((tx - b.x) / d) * step;
      b.y += ((ty - b.y) / d) * step;
      for (const f of m.foes) {
        if (!this.open(f) || b.seen.has(f.id) || m.gap(f, b.x, b.y) > POST.r) continue;
        b.seen.add(f.id);
        m.hit(f, this.far(POST.dmg), 40, tx - b.x, ty - b.y);
      }
    }
    this.birds = this.birds.filter((b) => b.t >= 0 && b.t < 8);
  }

  // ---- seal ------------------------------------------------------------------------------------------------

  private spin(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.cd <= 0) {
      const f = m.nearest(this.range(320), false);
      if (f) {
        this.cd = SPIN.every;
        const a = this.aim(f);
        for (let i = 0; i <= m.stat('multi'); i++) this.balls.push({ x: p.x, y: p.y, vx: Math.cos(a + i * 0.5) * SPIN.speed, vy: Math.sin(a + i * 0.5) * SPIN.speed, t: 0 });
        m.g.audio.play('ok');
      }
    }
    const a = m.area;
    for (const b of this.balls) {
      b.t += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if ((b.x < a.x + 22 && b.vx < 0) || (b.x > a.x + a.w - 22 && b.vx > 0)) b.vx = -b.vx;
      if ((b.y < a.y + m.top * 0.7 && b.vy < 0) || (b.y > a.y + a.h - 12 && b.vy > 0)) b.vy = -b.vy;
      for (const f of m.foes) {
        if (!this.open(f) || m.gap(f, b.x, b.y) > this.range(SPIN.r) || !this.due(f, SPIN.again)) continue;
        m.hit(f, this.far(SPIN.dmg), SPIN.push, f.x - b.x, f.y - b.y);
      }
    }
    this.balls = this.balls.filter((b) => b.t < SPIN.secs);
  }

  // ---- jellyfish ------------------------------------------------------------------------------------------------

  private chain(): void {
    const m = this.m;
    const p = m.g.player;
    let f = this.cd > 0 ? null : m.nearest(this.range(CHAIN.range), false);
    if (!f) return;
    this.cd = CHAIN.cd;
    this.aim(f);
    m.g.audio.play('hit');
    let [x, y] = [p.x, p.y];
    let dmg = this.far(CHAIN.dmg);
    const seen = new Set<number>();
    for (let i = CHAIN.jumps + m.stat('multi'); f && i >= 0; i--) {
      const at = m.mark(f, y);
      m.bolts.push({ x1: x, y1: y, x2: at.x, y2: at.y, color: '#7ff3ff', t: 0.2 });
      [x, y] = [at.x, at.y];
      seen.add(f.id);
      m.hit(f, dmg, 30);
      dmg *= CHAIN.fade;
      let bd = this.range(CHAIN.hop);
      f = null;
      for (const o of m.foes) {
        const d = this.open(o) && !seen.has(o.id) ? m.gap(o, x, y) : 1e9;
        if (d < bd) [bd, f] = [d, o];
      }
    }
  }

  // ---- whale ------------------------------------------------------------------------------------------------

  private upload(dt: number): void {
    const m = this.m;
    if (this.cd <= 0) {
      const f = this.crowd(this.range(JET.range), JET.r);
      if (f) {
        this.cd = JET.every;
        this.act.pose(f.x, f.y);
        this.jets.push({ x: f.x, y: f.y, t: 0 });
        m.g.audio.play('rocket');
        const r = this.range(JET.r);
        for (const o of m.foes) if (this.open(o) && this.light(o) && m.gap(o, f.x, f.y) < r) o.stunT = Math.max(o.stunT || 0, JET.up + 0.15);
        this.around(f.x, f.y, r, this.far(JET.dmg), 0);
      }
    }
    for (const j of this.jets) {
      if ((j.t += dt) < JET.up) continue;
      const r = this.range(JET.splashR);
      m.g.puff(j.x, j.y, 'ring', r, '#8fe3ff', 0.35);
      m.g.burst(j.x, j.y - HAND_Z, 18, '#8fe3ff', 280, 5);
      m.g.audio.play('crash');
      this.around(j.x, j.y, r, this.far(JET.splash), JET.push);
    }
    this.jets = this.jets.filter((j) => j.t < JET.up);
  }

  // ---- angler ------------------------------------------------------------------------------------------------

  private lure(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    if (this.cd2 <= 0 && !this.bait && m.nearest(this.range(240), false)) {
      this.cd2 = LAMP.every;
      const f = this.crowd(this.range(300), 90)!;
      const a = f ? Math.atan2(f.y - p.y, f.x - p.x) : p.angle;
      this.bait = { x: p.x + Math.cos(a) * LAMP.ahead, y: p.y + Math.sin(a) * LAMP.ahead, t: 0 };
      m.keepIn(this.bait, 20);
      m.g.audio.play('ok');
    }
    const b = this.bait;
    if (b) {
      b.t += dt;
      for (const f of m.foes) {
        if (!this.open(f) || m.gap(f, b.x, b.y) > this.range(LAMP.r) || !this.due(f, LAMP.again)) continue;
        m.hit(f, this.melee(LAMP.dmg), 0);
      }
      if (b.t > LAMP.secs) {
        m.g.puff(b.x, b.y - HAND_Z, 'ring', 60, '#ffe9a8', 0.3);
        this.bait = null;
      }
    }
    const f = this.cd > 0 ? null : m.nearest(this.range(LAMP.reach), false);
    if (!f) return;
    this.cd = LAMP.cd;
    this.aim(f);
    const at = m.mark(f, p.y);
    this.slash(at.x, at.y, '#fff3d2', 3);
    m.g.audio.play('punch');
    m.hit(f, this.melee(LAMP.bite), 70);
  }

  // ---- scorpion ------------------------------------------------------------------------------------------------

  private sting(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    const f = this.cd > 0 ? null : m.nearest(this.range(VENOM.reach), false);
    if (f) {
      this.cd = VENOM.cd;
      this.aim(f);
      const at = m.mark(f, p.y);
      this.show(0.2, (c, k) => {
        const l = Math.sin(k * Math.PI);
        const [x, y] = [p.x + (at.x - p.x) * l, p.y - 60 + (at.y - HAND_Z - p.y + 60) * l];
        line(c, [[p.x, p.y - 66], [(p.x + x) / 2, Math.min(p.y - 66, y) - 24], [x, y]], 9, '#d4452f');
        c.fillStyle = INK;
        c.fillRect(x - 8, y - 8, 16, 16);
        c.fillStyle = '#8dff5a';
        c.fillRect(x - 5, y - 5, 10, 10);
      });
      m.g.audio.play('punch');
      m.hit(f, this.melee(VENOM.dmg), 40);
      if (!f.dead) this.infect(f);
    }
    for (const o of m.foes) {
      const s = this.sick.get(o.id);
      if (!s) continue;
      s.t -= dt;
      if ((s.pass -= dt) <= 0) {
        s.pass = VENOM.pass;
        for (const q of m.foes) {
          if (this.sick.size >= VENOM.most || q === o || !this.open(q) || this.sick.has(q.id) || m.gap(q, o.x, o.y) > this.range(VENOM.spread)) continue;
          this.infect(q);
          break;
        }
      }
      if (s.t <= 0) this.sick.delete(o.id);
      else if ((s.next -= dt) <= 0) {
        s.next = 0.5;
        if (this.open(o)) m.hit(o, this.far(VENOM.tick), 0);
      }
    }
  }

  private infect(f: Foe): void {
    this.sick.set(f.id, { t: VENOM.secs, next: 0.5, pass: VENOM.pass });
  }

  // ---- mantis ------------------------------------------------------------------------------------------------

  private cut(dt: number): void {
    const m = this.m;
    const [w, h] = [this.range(CROP.w) / 2, this.range(CROP.h) / 2];
    if (this.cd <= 0) {
      const f = this.crowd(this.range(CROP.range), CROP.h / 2);
      if (f) {
        this.cd = CROP.cd;
        this.act.pose(f.x, f.y);
        this.crops.push({ x: f.x, y: f.y, t: 0 });
        m.g.audio.play('door');
      }
    }
    for (const q of this.crops) {
      if ((q.t += dt) < CROP.wait) continue;
      const { x, y } = q;
      this.show(0.3, (c, k) => crop(c, x, y, w * (1 - k * 0.12), h * (1 - k * 0.12), 1 - k));
      m.g.audio.play('crash');
      m.g.player.swingT = m.g.time;
      for (const f of m.foes) {
        if (!this.open(f)) continue;
        const at = m.mark(f, y);
        const half = m.rules.foes[f.kind].rx * 0.6;
        if (Math.abs(at.x - x) < w + half && Math.abs(at.y - y) < h + 4) m.hit(f, this.melee(CROP.dmg), 40, f.x - x, f.y - y);
      }
    }
    this.crops = this.crops.filter((q) => q.t < CROP.wait);
  }

  // ---- axolotl ------------------------------------------------------------------------------------------------

  private regrow(dt: number): void {
    const m = this.m;
    const p = m.g.player;
    this.heal(REGROW.heal * (m.maxHp / 100) * dt);
    const b = this.bait;
    if (b && (b.t += dt) > REGROW.secs) {
      this.bait = null;
      const r = this.range(REGROW.r);
      m.g.puff(b.x, b.y - 8, 'ring', r, '#ff4f86', 0.35);
      m.g.burst(b.x, b.y - HAND_Z, 14, '#ffb6cf', 260, 5);
      m.g.audio.play('boom');
      this.around(b.x, b.y, r, this.far(REGROW.dmg), REGROW.push);
    }
    const r = this.range(REGROW.reach);
    if (this.cd > 0 || !m.nearest(r * 0.9, false)) return;
    this.cd = REGROW.cd;
    p.swingT = m.g.time;
    m.g.audio.play('punch');
    this.show(0.26, (c, k) => {
      const at = k * 6.283;
      line(c, Array.from({ length: 9 }, (_, i) => [p.x + Math.cos(at - i * 0.16) * r * (0.95 - i * 0.05), p.y - 12 + Math.sin(at - i * 0.16) * r * 0.85 * (0.95 - i * 0.05)]), 11, '#ffb6cf');
    });
    this.around(p.x, p.y, r, this.melee(REGROW.whip), 170);
  }

  // ---- drawing ------------------------------------------------------------------------------------------------

  ground(c: CanvasRenderingContext2D): void {
    const p = this.m.g.player;
    for (const e of this.low) e.draw(c, e.t / e.secs);
    if (this.digT > 0) mound(c, p.x, p.y, this.m.t);
    for (const k of this.keys) {
      const s = 1 - k.t / (KEYS.fall + 0.3);
      c.fillStyle = 'rgba(8,8,24,.28)';
      c.beginPath();
      c.ellipse(k.x, k.y + 4, 10 + 14 * s, 5 + 6 * s, 0, 0, 6.283);
      c.fill();
    }
    if (this.m.role === 'koala' && this.charge > 0) {
      c.strokeStyle = 'rgba(11,15,26,.8)';
      c.lineWidth = 9;
      c.beginPath();
      c.ellipse(p.x, p.y + 6, 34, 15, 0, 0, 6.283);
      c.stroke();
      c.strokeStyle = '#5df27a';
      c.lineWidth = 5;
      c.beginPath();
      c.ellipse(p.x, p.y + 6, 34, 15, 0, -1.571, -1.571 + this.charge * 6.283);
      c.stroke();
    }
  }

  standing(add: Add): void {
    const t = this.m.t;
    for (const h of this.horses) {
      const pic = thrown(HORSE, 22, 20);
      add(h.x, h.y, 30, 56, false, (c) => {
        c.fillStyle = 'rgba(8,8,24,.24)';
        c.fillRect(h.x - 20, h.y, 40, 5);
        c.save();
        c.translate(h.x, h.y + 4 - Math.abs(Math.sin(t * 24)) * 4);
        if (h.vx < 0) c.scale(-1, 1);
        c.drawImage(pic.img, -pic.w, -pic.h * 2, pic.w * 2, pic.h * 2);
        c.restore();
      });
    }
    for (const r of this.riders) {
      const pic = thrown(RIDER, 10, 14);
      add(r.x, r.y, 12, 34, false, (c) => {
        if (r.t < 0.8 && Math.floor(r.t * 12) % 2) return;
        c.fillStyle = 'rgba(8,8,24,.24)';
        c.fillRect(r.x - 9, r.y + 1, 18, 4);
        c.save();
        c.translate(r.x, r.y + 4 - Math.abs(Math.sin(r.t * 15)) * 4);
        if (r.left) c.scale(-1, 1);
        c.drawImage(pic.img, -pic.w * 0.9, -pic.h * 1.8, pic.w * 1.8, pic.h * 1.8);
        c.restore();
      });
    }
    for (const b of this.balls) add(b.x, b.y, 26, 60, true, (c) => wheel(c, b.x, b.y, Math.min(1, (SPIN.secs - b.t) * 3), t * 9));
    const b = this.bait;
    if (b && this.m.role === 'angler') add(b.x, b.y, 40, 110, true, (c) => lampOn(c, b.x, b.y, t, this.m.g.player));
    else if (b) add(b.x, b.y, 26, 40, false, (c) => {
      const k = b.t / REGROW.secs;
      const wag = Math.sin(b.t * 22) * (8 + k * 8);
      line(c, [[b.x - 16, b.y + 2], [b.x + 2, b.y - 4], [b.x + 12, b.y - 14 + wag * 0.3], [b.x + 16 + wag * 0.4, b.y - 28]], 11, Math.floor(b.t * (4 + k * 9)) % 2 ? '#fff0f5' : '#ffb6cf');
    });
  }

  above(c: CanvasRenderingContext2D): void {
    const m = this.m;
    const p = m.g.player;
    for (const q of this.clouds) cloud(c, q.x, q.y, this.range(CLOUD.r), Math.min(1, q.t * 4, (CLOUD.secs - q.t) * 2), q.t);
    if (m.role === 'sheep') for (const f of m.foes) if ((f.stunT || 0) > 0 && !f.dead && this.light(f)) zed(c, f.x, f.y - 46, m.t + f.id);
    if (this.frozen.size) {
      for (const f of m.foes) if (!f.dead && (this.frozen.get(f.id) || 0) > m.t) iceOn(c, f.x, f.y, Math.min(46, m.rules.foes[f.kind].rx + 6));
      for (const [id, t] of this.frozen) if (t <= m.t) this.frozen.delete(id);
    }
    if (this.sick.size) for (const f of m.foes) if (!f.dead && this.sick.has(f.id)) bubble(c, f.x, f.y - 40, m.t + f.id);
    for (const k of this.keys) if (k.t < KEYS.fall) keycap(c, k.x, k.y - 14 - (k.t / KEYS.fall) * 260, k.ch);
    for (const k of this.clicks) pointer(c, k.x + 18 * k.t * 10, k.y - HAND_Z + 14 * k.t * 10, 1);
    for (const j of this.jets) splash(c, j.x, j.y, this.range(JET.r), j.t / JET.up);
    for (const q of this.crops) crop(c, q.x, q.y, this.range(CROP.w) / 2, this.range(CROP.h) / 2, 0);
    for (const b of this.birds) pigeon(c, b.x, b.y, b.back ? p.x < b.x : b.tx < b.x, b.t, !b.back);
    for (const h of this.horns) {
      const pic = thrown(ANTLER, 13, 11);
      c.save();
      c.translate(h.x, h.y - HAND_Z);
      c.rotate(h.a);
      const k = 1.5 - h.n * 0.25;
      c.drawImage(pic.img, (-pic.w * k) / 2, (-pic.h * k) / 2, pic.w * k, pic.h * k);
      c.restore();
    }
    const h = this.held;
    if (h) line(c, [[p.x, p.y - 38], [(p.x + h.foe.x) / 2, (p.y + h.foe.y) / 2 - 20], [h.foe.x, h.foe.y - HAND_Z]], 4, '#8f97ad');
    if (this.patched) patchOn(c, p.x + 26, p.y - 30, m.t);
    if (m.role === 'camel' && m.phase !== 'pick') humps(c, p.x, p.y - 104, this.hump / (m.maxHp * HUMPS.share));
    if (this.bag) for (let i = 0; i < this.bag; i++) c.drawImage(thrown(LETTER, 15, 11).img, Math.round(p.x - 24 + (i % 3) * 16), Math.round(p.y - 118 - Math.floor(i / 3) * 12), 15, 11);
    if (this.chewT > 0) c.drawImage(thrown(MAIL, 18, 18).img, Math.round(p.x - 9), Math.round(p.y - 122 + Math.sin(m.t * 22) * 3), 18, 18);
    for (const e of this.high) e.draw(c, e.t / e.secs);
  }
}
