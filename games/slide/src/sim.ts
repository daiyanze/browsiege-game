// The rules. They know nothing of the page: a step is 1/60 s, chance comes from the seed alone, and `s` is plain data.
import { Rng } from '../../../shared/engine';
import { chance, times, use, type Boosts } from '../../../shared/boosts';
import { PLASTER } from '../../../shared/content/kit';
import {
  AGAIN, AHEAD, BANG, BAR, BIG, BITE, BOSS, BURN, CARD, CLASSES, COPY, CRIT, DUCK, FILM, FIND, FINDS, FOES, ARMS, GATE, GIFT, GROW, GUNS, GUN_TOP, GUN_UP, HALF, HARD, HEALTH, HEROES, HOOK, HZ, ICE, LANES,
  LEVEL, MATE, OWN, PART, PARTS, PIN, QUICK, RANGE, SHARE, SHARP, SIDE, SLOTS, STRONG, TEAM, TOUGH, UPS, WALK, WALL, need, type FindId, type FoeKind, type GunId, type Hero, type Level, type UpId,
} from './data';

export interface Input { /** Which way, -1 to 1. */ mx: number; /** Or a place on the road to go to. */ to: number | null; /** For the page of upgrades: which of the three, or 3 for three others. */ pick: number }
export const idle = (): Input => ({ mx: 0, to: null, pick: -1 });

export interface Arm { gun: GunId; lv: number; cd: number; /** Shots so far. */ n: number }
export interface Mate { hero: Hero; lv: number; /** Shots so far. */ n: number; x: number; y: number; cd: number; gift: number; ox: number; oy: number }
export interface Baddie { id: number; kind: FoeKind; x: number; y: number; ox: number; oy: number; hp: number; max: number; ice: number; hit: number; /** Seconds it stays slow and goes on burning, and how hot. */ slow?: number; burn?: number; heat?: number }
export interface Shot {
  x: number; y: number; oy: number; ox: number; vx: number; vy: number; dmg: number; left: number; pierce: number; blast: number; gun: GunId; hit: number[]; gate: number;
  /** Half its width, how long it has been on its way, and from which level of a gun it is. */
  r: number; t: number; lv: number;
  /** On its way home, or a part of another one, or lying in wait. */
  now?: 'home' | 'part' | 'lies'; big?: boolean;
}
/** A line of light, for one picture. */
export interface Beam { x: number; y: number; to: number; lv: number; mate: boolean; /** Seconds it is still seen. */ t: number }
export interface Find { id: number; kind: FindId; x: number; y: number }
export type Thing =
  | { is: 'card'; y: number; x: number; hero: Hero | null; hp: number; max: number; hit: number; done: boolean }
  | { is: 'wall'; y: number; x: number; gun: GunId; hp: number; max: number; hit: number; done: boolean }
  | { is: 'gate'; id: number; y: number; x: number; t: number; done: boolean }
  | { is: 'bar'; y: number; from: number; to: number; done: boolean }
  | { is: 'film'; y: number; x: number; t: number; done: boolean }
  | { is: 'crowd'; y: number; x: number; wide: number; foes: FoeKind[]; done: boolean };
export interface Ball { x: number; y: number; ox: number; oy: number; vx: number; vy: number }
export interface Boss { x: number; ox: number; slot: number; hp: number; max: number; t: number; doing: 'come' | 'rest' | 'warn' | 'rain'; lanes: number[]; hit: number; n: number }
export type Ev =
  | { e: 'shot'; gun: GunId } | { e: 'up'; up: UpId; x: number; y: number } | { e: 'find'; kind: FindId; x: number; y: number } | { e: 'level'; hero: Hero; lv: number; x: number; y: number } | { e: 'armed'; gun: GunId; lv: number; x: number; y: number } | { e: 'dead'; x: number; y: number; kind: FoeKind } | { e: 'hit' | 'bang' | 'bite' | 'hook' | 'quack' | 'ice'; x: number; y: number; r?: number }
  | { e: 'coin'; x: number; y: number; n: number } | { e: 'joined'; hero: Hero; x: number; y: number } | { e: 'fell'; hero: Hero; x: number; y: number } | { e: 'gun'; gun: GunId; lv: number; x: number; y: number }
  | { e: 'hurt'; by: string } | { e: 'block' | 'dodge' | 'saved' } | { e: 'used'; what: 'heal' | 'again' | 'reroll' } | { e: 'strike'; lanes: number[] } | { e: 'warn' | 'boss' | 'pick' | 'picked' | 'won' | 'lost' | 'full' };
export interface State {
  seed: number; rng: number; tick: number; level: Level; phase: 'run' | 'pick' | 'boss' | 'won' | 'lost'; part: number;
  /** How far along the road the team is, and where across. */
  at: number; was: number; x: number;
  hp: number; safe: number; shield: number; team: Mate[]; arms: Arm[]; /** Walls opened. */ walls: number; xp: number; beams: Beam[]; finds: Find[]; coffee: number; copy: number; saved: boolean; ups: Partial<Record<UpId, number>>;
  offer: UpId[]; redraws: number; things: Thing[]; foes: Baddie[]; shots: Shot[]; balls: Ball[]; boss: Boss | null;
  ids: number; kills: number; coins: number; lost: Hero[]; opened: number;
  /** What was brought along from the lobby. */ boosts?: Boosts;
}

/** Where the others walk, seen from the first. */
const ROWS: [number, number][] = [[0, 0], [-0.95, -0.95], [0.95, -0.95], [0, -1.7], [-1.85, -1.75], [1.85, -1.75], [-0.95, -2.6], [0.95, -2.6]];
const near = (a: number, b: number, d: number): boolean => Math.abs(a - b) < d;
export const partAt = (y: number): number => Math.max(0, Math.min(PARTS - 1, Math.floor(y / PART)));

export class Sim {
  s: State;
  events: Ev[] = [];
  private rng: Rng;

  constructor(seed: number, hero: Hero = 'croc', level: Level = 'normal', boosts: Boosts = {}) {
    this.rng = new Rng(seed);
    this.s = {
      seed, rng: 0, tick: 0, level, phase: 'run', part: 0, at: 0, was: 0, x: 0, hp: HEALTH, safe: 0, shield: 0, team: [], arms: [{ gun: OWN[hero], lv: 1, cd: 0, n: 0 }], walls: 0, xp: 0, beams: [], finds: [], coffee: 0, copy: 0, saved: false, ups: {},
      offer: [], redraws: 0, things: [], foes: [], shots: [], balls: [], boss: null, ids: 1, kills: 0, coins: 0, lost: [], opened: 0, boosts,
    };
    this.s.hp = this.health;
    this.join(hero);
    this.plan();
    this.deal(0);
    this.s.rng = this.rng.state;
  }
  static from(s: State): Sim { const sim = Object.create(Sim.prototype) as Sim; sim.s = s; sim.events = []; sim.rng = new Rng(1); sim.rng.state = s.rng; return sim; }

  // ---- the way -----------------------------------------------------------------------
  private plan(): void {
    const { rng, s } = this, k = HARD[s.level];
    const guns = ARMS.filter((g) => g !== s.arms[0].gun);
    rng.shuffle(guns);
    for (let p = 0; p < PARTS; p++) {
      const y = p * PART + (p ? 24 : 20), left = rng.next() < 0.5, side = left ? LANES[0] : LANES[2], other = -side;
      // First choice: friends on one side, a gun behind a thick wall on the other, and the crowd.
      for (let i = 0; i < 3; i++) {
        const hp = Math.round(CARD.hp[p] * (1 + i * CARD.step) * k.hp);
        s.things.push({ is: 'card', y: y + i * 5.5, x: side, hero: i === 1 && p > 0 ? null : HEROES[0], hp, max: hp, hit: 0, done: false });
      }
      const wall = Math.round(WALL.hp[p] * k.hp);
      s.things.push({ is: 'wall', y: y + 19, x: other, gun: guns[p % guns.length], hp: wall, max: wall, hit: 0, done: false });
      this.crowd(p, y + 3, 0, 1.6, 22 + p * 7);
      this.crowd(p, y + 15, side * 0.4, 2.4, 16 + p * 7);
      s.finds.push({ id: s.ids++, kind: this.kind(), x: LANES[rng.int(3)], y: y + 27 });
      // Second choice: a gate that doubles shots and moves, or something to get out of the way of.
      const z = y + 31;
      if (p % 2 === 0) s.things.push({ is: 'gate', id: s.ids++, y: z + 11, x: 0, t: rng.next() * 6, done: false });
      else s.things.push({ is: 'film', y: z + 4, x: 0, t: rng.next() * 6, done: false });
      const gap = rng.int(3);
      if (p) this.bars(z, gap);
      this.crowd(p, z + 17, LANES[rng.int(3)] * 0.7, 2.8, 26 + p * 9);
      if (p > 0) this.bars(z + 10, (gap + 1 + rng.int(2)) % 3);
      this.crowd(p, z + 24, 0, 5, 18 + p * 8);
      if (p > 0) s.things.push({ is: 'crowd', y: z + 21, x: LANES[rng.int(3)], wide: 0.1, foes: p > 2 ? ['unread', 'unread'].slice(0, p - 2) as FoeKind[] : ['unread'], done: false });
    }
    s.things.sort((a, b) => a.y - b.y);
  }
  /** Which friends wait in a part. Somebody who is there already comes again to rise a level. */
  private deal(p: number): void {
    const { rng, s } = this, away = HEROES.filter((h) => !this.has(h)), here = s.team.filter((m) => m.lv < LEVEL.top).map((m) => m.hero);
    rng.shuffle(away); rng.shuffle(here);
    for (const t of s.things) if (t.is === 'card' && t.hero && partAt(t.y) === p) t.hero = (p > 0 && here.length && (!away.length || rng.next() < 0.42) ? here.pop() : away.pop()) ?? s.team[0].hero;
  }
  private kind(): FindId {
    const all = Object.entries(FINDS) as [FindId, { of: number }][];
    // The best ones are those that there is least of.
    const of = (f: { of: number }): number => (f.of < 3 ? f.of * times(this.s.boosts, 'rare') : f.of);
    let n = this.rng.next() * all.reduce((a, [, f]) => a + of(f), 0);
    return (all.find(([, f]) => (n -= of(f)) < 0) ?? all[0])[0];
  }
  /** Everything but one lane, and at times only a single lane. */
  private bars(y: number, free: number): void {
    for (let i = 0; i < 3; i++) if (i !== free) this.s.things.push({ is: 'bar', y, from: -HALF + i * 4, to: -HALF + (i + 1) * 4, done: false });
  }
  private crowd(p: number, y: number, x: number, wide: number, n: number): void {
    const foes: FoeKind[] = [];
    for (let i = Math.round(n * HARD[this.s.level].crowd); i > 0; i--) {
      const c = this.rng.next();
      foes.push(p > 0 && c < 0.04 ? 'timer' : p > 0 && c < 0.09 ? 'cookie' : p > 1 && c < 0.16 ? 'note' : 'popup');
    }
    this.s.things.push({ is: 'crowd', y, x, wide, foes, done: false });
  }
  /** What the next part has to offer, for the page of upgrades. */
  ahead(): { gun: GunId; heroes: Hero[]; left: boolean } | null {
    const all = this.s.things.filter((t) => partAt(t.y) === this.s.part), wall = all.find((t) => t.is === 'wall');
    if (!wall || wall.is !== 'wall') return null;
    return { gun: wall.gun, left: wall.x > 0, heroes: all.flatMap((t) => (t.is === 'card' && t.hero ? [t.hero] : [])) };
  }

  // ---- the team ----------------------------------------------------------------------
  has(h: Hero): boolean { return this.s.team.some((m) => m.hero === h); }
  private up(u: UpId): number { return (this.s.ups[u] ?? 0) * UPS[u].by; }
  private join(hero: Hero): void {
    const { s } = this, [dx, dy] = ROWS[Math.min(s.team.length, ROWS.length - 1)];
    s.team.push({ hero, lv: 1, n: 0, x: s.x + dx, y: s.at + dy, ox: s.x + dx, oy: s.at + dy, cd: 0, gift: (GIFT[hero] ?? 0) * 0.5 });
  }
  mate(h: Hero): Mate | undefined { return this.s.team.find((m) => m.hero === h); }
  /** What somebody's gift that is always on adds: more with every level. */
  private rule(h: Hero, by: number): number { const m = this.mate(h); return m ? by * (1 + (m.lv - 1) * LEVEL.rule) : 0; }
  get health(): number { return Math.round((HEALTH + this.up('maxHp')) * times(this.s.boosts, 'health')); }
  get slots(): number { return SLOTS + this.up('dockStation'); }
  private common(): number { const { s } = this; return (1 + this.up('damage') + (s.ups.fanCount ? Math.min(0.3, Math.floor(s.kills / 25) * UPS.fanCount.by) : 0)) * (1 + this.rule('lion', STRONG)) * (1 + (s.team[0].lv - 1) * LEVEL.lead); }
  /** Damage of one shot of a gun the player carries. */
  power(a: Arm): number { return GUNS[a.gun].dmg * (1 + (a.lv - 1) * GUN_UP) * SHARE[this.s.arms.length] * this.common() * times(this.s.boosts, 'damage'); }
  /** What the player does in a second to one foe, about. */
  get dps(): number { return this.s.arms.reduce((n, a) => n + this.power(a) * GUNS[a.gun].rate * (GUNS[a.gun].n > 2 ? 3 : GUNS[a.gun].n), 0) * (1 + this.up('haste')); }
  /** Friends go by the walls opened too, or they would fall behind. */
  private matePower(m: Mate): number { return GUNS[OWN[m.hero]].dmg * MATE * (1 + this.s.walls * GUN_UP) * (1 + (m.lv - 1) * LEVEL.dmg) * (1 + this.up('hotKey')) * this.common(); }
  private rise(m: Mate): void {
    if (m.lv >= LEVEL.top) { this.heal(20); this.events.push({ e: 'full' }); return; }
    m.lv++;
    this.events.push({ e: 'level', hero: m.hero, lv: m.lv, x: m.x, y: m.y });
    if (m === this.s.team[0]) this.heal(12);
  }
  heal(n: number): void { this.s.hp = Math.min(this.health, this.s.hp + n); }
  private hurt(n: number, by: string): void {
    const { s } = this;
    if (s.safe > 0 || s.phase === 'won' || s.phase === 'lost') return;
    if (this.rng.next() < this.up('dodge')) { s.safe = 0.28; this.events.push({ e: 'dodge' }); return; }
    if (s.ups.twoFactor && s.shield <= 0) { s.shield = UPS.twoFactor.by / s.ups.twoFactor; s.safe = 0.5; this.events.push({ e: 'block' }); return; }
    s.hp -= n * HARD[s.level].hurt * (1 - this.rule('panda', TOUGH)) * (1 - this.up('passLock'));
    s.safe = 0.28;
    this.events.push({ e: 'hurt', by });
    if (s.ups.muteKey) { for (const f of s.foes) if (Math.hypot(f.x - s.x, f.y - s.at) < UPS.muteKey.by + 1) f.y += 2.5; this.bang(s.x, s.at, UPS.muteKey.by, 4 * GROW[s.part]); s.balls = []; }
    if (s.hp > 0) { if (s.hp < this.health * PLASTER.below && use(s.boosts, 'heal')) { this.heal(this.health * PLASTER.back); this.events.push({ e: 'used', what: 'heal' }); } return; }
    if (s.ups.backupDisk && !s.saved) { s.saved = true; s.hp = this.health * UPS.backupDisk.by; s.safe = 1.5; this.events.push({ e: 'saved' }); return; }
    // The last one who joined falls first. The player is the last of all.
    const m = s.team.length > 1 ? s.team.pop()! : null;
    if (m) { s.hp = AGAIN; s.safe = 1; s.lost.push(m.hero); this.events.push({ e: 'fell', hero: m.hero, x: m.x, y: m.y }); return; }
    s.hp = 0; s.phase = 'lost'; this.events.push({ e: 'lost' });
  }

  // ---- foes ---------------------------------------------------------------------------
  foe(kind: FoeKind, x: number, y: number, p: number): void {
    const { s } = this, hp = FOES[kind].hp * GROW[p] * HARD[s.level].hp;
    s.foes.push({ id: s.ids++, kind, x, y, ox: x, oy: y, hp, max: hp, ice: 0, hit: 0 });
  }
  private wound(f: Baddie, dmg: number, crit = false): void {
    if (f.hp <= 0) return;
    if (crit && this.rng.next() < this.up('crit')) dmg *= CRIT;
    f.hp -= dmg; f.hit = 0.1;
    if (this.s.ups.forceQuit && f.hp < f.max * UPS.forceQuit.by) f.hp = 0;
    if (f.hp > 0) { this.events.push({ e: 'hit', x: f.x, y: f.y }); return; }
    const { s } = this, k = FOES[f.kind], at = { x: f.x, y: f.y };
    s.kills++;
    this.events.push({ e: 'dead', ...at, kind: f.kind });
    if (this.rng.next() < k.odds) { const n = Math.round(k.coin * (1 + this.up('cashBack'))); s.coins += n; this.events.push({ e: 'coin', ...at, n }); }
    if (this.rng.next() < chance(s.boosts, 'drop', FIND.odds * (f.kind === 'popup' || f.kind === 'crumb' ? 1 : 5))) s.finds.push({ id: s.ids++, kind: this.kind(), ...at });
    if (this.rng.next() < this.up('recycleBin')) this.heal(1);
    const m = s.team[0];
    if (m.lv < LEVEL.top) { s.xp += k.xp * (1 + this.up('forYou')); if (s.xp >= need(m.lv)) { s.xp -= need(m.lv); this.rise(m); } }
    if (f.kind === 'cookie') for (const d of [-0.7, 0, 0.7]) this.foe('crumb', f.x + d, f.y + this.rng.next() * 0.6, s.part);
    if (f.kind === 'timer') this.bang(f.x, f.y, BANG.r, BANG.dmg * GROW[s.part] * 0.6);
    else if (this.rng.next() < this.up('shareBtn')) this.bang(f.x, f.y, 1.7, 1.6 * GROW[s.part] * (1 + s.walls * 0.2));
  }
  private bang(x: number, y: number, r: number, dmg: number): void {
    this.events.push({ e: 'bang', x, y, r });
    for (const f of this.s.foes) if (f.hp > 0 && Math.hypot(f.x - x, f.y - y) < r + FOES[f.kind].r) this.wound(f, dmg);
    const b = this.s.boss;
    if (b && near(b.x, x, BOSS.w / 2 + r) && near(this.s.at + BOSS.off, y, r + 1)) this.boss(x, dmg);
  }
  private boss(x: number, dmg: number): void {
    const b = this.s.boss!;
    if (b.doing === 'come' || b.hp <= 0) return;
    // The knob moves to and fro. Whoever stays in line with it does far more.
    b.hp -= dmg * (near(x, b.x + b.slot, BOSS.slot / 2) ? BOSS.best : 1); b.hit = 0.1;
    this.events.push({ e: 'hit', x, y: this.s.at + BOSS.off });
    if (b.hp > 0) return;
    b.hp = 0;
    this.s.phase = 'won'; this.s.foes = []; this.s.balls = [];
    this.events.push({ e: 'won' });
  }

  // ---- a step ---------------------------------------------------------------------------
  step(i: Input): void {
    const { s } = this, dt = 1 / HZ;
    this.events = [];
    if (s.phase === 'pick') { this.choose(i.pick); s.rng = this.rng.state; return; }
    if (s.phase === 'won' || s.phase === 'lost') return;
    s.tick++;
    s.was = s.at;
    if (s.phase === 'run') s.at += WALK * dt;
    if (s.safe > 0) s.safe -= dt;
    if (s.shield > 0) s.shield -= dt;
    if (s.coffee > 0) s.coffee -= dt;
    if (s.copy > 0) s.copy -= dt;
    if (s.ups.regen) this.heal(this.up('regen') * dt);
    s.beams = s.beams.filter((b) => (b.t -= dt) > 0);
    this.move(i, dt);
    this.shoot(dt);
    this.gifts(dt);
    this.fly(dt);
    this.road(dt);
    this.pick(dt);
    this.walk(dt);
    if (s.boss) this.fight(dt);
    s.foes = s.foes.filter((f) => f.hp > 0 && f.y > s.at - 6);
    s.shots = s.shots.filter((q) => q.left > 0);
    s.things = s.things.filter((t) => t.y > s.at - 8);
    if (s.phase === 'run' && s.at >= (s.part + 1) * PART) this.next();
    s.rng = this.rng.state;
  }
  private move(i: Input, dt: number): void {
    const { s } = this, v = SIDE * (1 + this.up('speed')) * times(this.s.boosts, 'speed') * dt;
    const d = i.to === null || !Number.isFinite(i.to) ? Math.max(-1, Math.min(1, i.mx)) * v : Math.max(-v, Math.min(v, i.to - s.x));
    s.x = Math.max(-HALF + 0.6, Math.min(HALF - 0.6, s.x + d));
    s.team.forEach((m, n) => {
      const [dx, dy] = ROWS[n];
      m.ox = m.x; m.oy = m.y;
      const to = Math.max(-HALF + 0.4, Math.min(HALF - 0.4, s.x + dx));
      m.x += (to - m.x) * (n ? 0.2 : 1);
      m.y += (s.at + dy - m.y) * (n ? 0.25 : 1);
    });
  }
  private shoot(dt: number): void {
    const { s } = this, fast = (1 + this.up('haste')) * (1 + this.rule('rabbit', QUICK)) * (s.coffee > 0 ? 1 + FIND.rate : 1), me = s.team[0], side = s.ups.multi ?? 0;
    s.arms.forEach((a, k) => {
      if ((a.cd -= dt) > 0) return;
      const g = GUNS[a.gun], dmg = this.power(a);
      a.cd = Math.max(0, a.cd + 1 / (g.rate * fast));
      a.n++;
      // Two guns are held to both sides.
      const x = me.x + (s.arms.length > 1 ? (k - (s.arms.length - 1) / 2) * 0.5 : 0);
      this.fire(a.gun, x, me.y + 0.6, dmg, a.lv, g.n + (me.lv >= LEVEL.more && k === 0 && g.way !== 'beam' ? 1 : 0), a.n, false);
      // Lesser shots to both sides of the main one.
      for (let i = 1; i <= side; i++) for (const d of [-1, 1]) this.fire(a.gun, x + d * 0.6 * i, me.y + 0.4, dmg * (g.n > 2 ? 0.6 : 0.26), a.lv, 1, a.n, false);
      this.events.push({ e: 'shot', gun: a.gun });
    });
    for (let i = 1; i < s.team.length; i++) {
      const m = s.team[i], id = OWN[m.hero], g = GUNS[id];
      if ((m.cd -= dt) > 0) continue;
      m.cd = Math.max(0, m.cd + 1 / (g.rate * 0.8 * fast));
      this.fire(id, m.x, m.y + 0.6, this.matePower(m), m.lv, g.n + (m.lv >= LEVEL.more ? 1 : 0), ++m.n, true);
    }
  }
  private fire(gun: GunId, x: number, y: number, dmg: number, lv: number, n: number, count: number, mate: boolean): void {
    const { s, rng } = this, g = GUNS[gun], far = (1 + this.up('range')) * (1 + this.rule('owl', SHARP)), pierce = g.pierce + (s.ups.range ?? 0), all = s.copy > 0 && !mate ? 2 : 1;
    if (g.way === 'beam') { this.beam(x, y, g.range * far, dmg * all, g.r, lv, mate); return; }
    for (let k = 0; k < n * all; k++) {
      const m = n * all, fan = g.fan || (m > 1 && g.way !== 'copy' ? 0.05 : 0), big = g.way === 'grow' && count % 3 === 0;
      // One that has no spread goes side by side, a spray goes anywhere within its own.
      const off = g.way === 'copy' ? (k - (m - 1) / 2) * 0.5 : 0, slant = gun === 'flooder' ? (rng.next() - 0.5) * fan * 4 : (k - (m - 1) / 2) * fan;
      const vx = g.way === 'roll' ? (count % 2 ? 7 : -7) * (k % 2 ? -1 : 1) : slant * g.speed;
      if (s.shots.length < 420) s.shots.push({ x: x + off, y, ox: x + off, oy: y, vx, vy: g.speed, dmg: big ? dmg * BIG : dmg, left: g.range * (g.way === 'pin' ? 0.75 + rng.next() * 0.4 : far), pierce: big ? pierce + 2 : pierce, blast: g.blast, gun, hit: [], gate: 0, r: big ? g.r * 2.4 : g.r * (mate ? 0.8 : 1), t: g.way === 'weave' ? (count % 2) * Math.PI : 0, lv, big });
    }
  }
  /** Everything in a line at once, up to the first card or wall. */
  private beam(x: number, y: number, range: number, dmg: number, r: number, lv: number, mate: boolean): void {
    const { s } = this, end = y + range;
    let to = end;
    for (const t of [...s.things]) {
      if (t.is === 'crowd' || t.is === 'bar' || t.done || t.y < y || t.y > to) continue;
      if (t.is === 'gate') { if (near(x, t.x, GATE.w / 2)) dmg *= 2; continue; }
      if (!near(x, t.x, (t.is === 'card' ? CARD.w : t.is === 'wall' ? WALL.w : FILM.w) / 2)) continue;
      to = t.y;
      if (t.is !== 'film') this.chip(t, dmg, x);
      break;
    }
    const b = s.boss;
    if (b && near(x, b.x, BOSS.w / 2) && s.at + BOSS.off < to) { to = s.at + BOSS.off; this.boss(x, dmg); }
    for (const f of [...s.foes]) if (f.hp > 0 && f.y > y - 0.3 && f.y < to && near(f.x, x, FOES[f.kind].r + r)) this.wound(f, dmg, true);
    s.beams.push({ x, y, to, lv, mate, t: 0.1 });
  }
  private gifts(dt: number): void {
    const { s } = this, fast = (1 + this.up('deskLink')) * times(s.boosts, 'cooldown');
    for (const m of s.team) {
      const every = GIFT[m.hero];
      if (!every || (m.gift -= dt * fast * (1 + (m.lv - 1) * LEVEL.gift)) > 0) continue;
      const power = (1 + s.walls * GUN_UP) * GROW[s.part] ** 0.5 * (1 + (m.lv - 1) * LEVEL.dmg), times = m.lv >= LEVEL.twice ? 2 : 1;
      const live = s.foes.filter((f) => f.hp > 0 && f.y > s.at - 1);
      if (m.hero === 'croc') {
        const some = live.filter((q) => Math.hypot(q.x - m.x, q.y - m.y) < BITE.near + FOES[q.kind].r).slice(0, times);
        if (!some.length) continue;
        for (const f of some) { this.events.push({ e: 'bite', x: f.x, y: f.y }); this.wound(f, BITE.dmg * power); this.heal(2); }
      } else if (m.hero === 'fox') {
        const some = live.filter((q) => q.y < s.at + RANGE).sort((a, b) => b.hp - a.hp).slice(0, times);
        if (!some.length && !s.boss) continue;
        for (const f of some) { this.events.push({ e: 'hook', x: f.x, y: f.y }); this.wound(f, HOOK.dmg * power * 1.6); }
        if (!some.length) { this.events.push({ e: 'hook', x: s.boss!.x, y: s.at + BOSS.off }); this.boss(s.boss!.x + s.boss!.slot, HOOK.dmg * power * times); }
      } else if (m.hero === 'duck') {
        // Where most of them stand together.
        let best: Baddie | null = null, most = 1;
        for (const f of live) if (f.y < s.at + 18) { const n = live.filter((q) => Math.hypot(q.x - f.x, q.y - f.y) < DUCK.r).length; if (n > most) { most = n; best = f; } }
        if (!best && !s.boss) continue;
        const [x, y] = best ? [best.x, best.y] : [s.boss!.x + s.boss!.slot, s.at + BOSS.off];
        this.events.push({ e: 'quack', x, y });
        this.bang(x, y, DUCK.r * (times > 1 ? 1.35 : 1), DUCK.dmg * power * times);
      } else {
        const hit = live.filter((f) => f.y < s.at + ICE.far * (times > 1 ? 1.5 : 1));
        if (hit.length < 3) continue;
        for (const f of hit) f.ice = ICE.secs * (1 + (m.lv - 1) * 0.1) * (f.kind === 'unread' ? 0.5 : 1);
        this.events.push({ e: 'ice', x: m.x, y: m.y });
      }
      m.gift = every;
      if (m === s.team[0] && use(s.boosts, 'again')) { m.gift = every / 2; this.events.push({ e: 'used', what: 'again' }); }
    }
  }
  private fly(dt: number): void {
    const { s, rng } = this;
    for (const q of [...s.shots]) {
      const g = GUNS[q.gun];
      q.ox = q.x; q.oy = q.y; q.t += dt;
      if (q.now === 'lies') { this.lie(q, dt); continue; }
      if (g.way === 'weave') q.vx = Math.cos(q.t * 9) * 7;
      if (g.way === 'home') {
        // The nearest one ahead that it has not just bitten.
        let best: Baddie | null = null, least = 13;
        for (const f of s.foes) { const d = Math.hypot(f.x - q.x, f.y - q.y); if (f.hp > 0 && d < least && f.y > s.at && !q.hit.includes(f.id)) { least = d; best = f; } }
        const dx = best ? best.x - q.x : 0, dy = best ? best.y - q.y : 1, d = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * 9);
        q.vx += ((dx / d) * g.speed - q.vx) * k; q.vy += ((dy / d) * g.speed - q.vy) * k;
      }
      if (q.now === 'home') { q.vx = (s.x - q.x) * 5; if (q.y < s.at + 0.5) { q.left = 0; continue; } }
      q.x += q.vx * dt; q.y += q.vy * dt; q.left -= Math.abs(q.vy) * dt;
      if (g.way === 'ring') q.r = g.r + (g.range - Math.max(0, q.left)) * 0.24;
      if (g.way === 'roll' && Math.abs(q.x) > HALF - 0.5) { q.x = Math.sign(q.x) * (HALF - 0.5); q.vx = -q.vx; }
      if (q.left <= 0) {
        if (g.way === 'back' && !q.now) { this.turn(q); } else if (g.way === 'pin') { q.now = 'lies'; q.left = PIN.secs; q.vx = q.vy = 0; } else if (g.way === 'split' && !q.now) this.split(q, 0);
        if (q.left <= 0) continue;
      }
      if (Math.abs(q.x) > HALF + 0.3 && g.way !== 'ring') { q.left = 0; continue; }
      const low = Math.min(q.oy, q.y), high = Math.max(q.oy, q.y);
      for (const t of s.things) {
        if (t.is === 'crowd' || t.is === 'bar' || t.done || q.left <= 0 || q.now === 'home' || t.y < low - 0.7 || t.y > high + 0.2) continue;
        if (t.is === 'gate') {
          if (q.gate === t.id || !near(q.x, t.x, GATE.w / 2)) continue;
          q.gate = t.id;
          if (s.shots.length < 420) s.shots.push({ ...q, hit: [...q.hit], x: q.x + 0.35, vx: q.vx + 0.8 });
          q.x -= 0.35; q.vx -= 0.8;
        } else if ((t.is === 'card' || t.is === 'wall') && near(q.x, t.x, (t.is === 'card' ? CARD.w : WALL.w) / 2 + Math.max(0, q.r - 0.2))) {
          if (q.blast) this.bang(q.x, t.y - 0.4, q.blast, q.dmg * 0.6);
          this.chip(t, q.dmg, q.x);
          if (g.way === 'split' && !q.now) this.split(q, 0);
          if (g.way === 'back') this.turn(q); else q.left = 0;
        } else if (t.is === 'film' && near(q.x, t.x, FILM.w / 2)) { if (g.way === 'back') this.turn(q); else q.left = 0; }
      }
      if (q.left <= 0 || (g.way === 'pin' && q.left > 1.5)) continue;
      for (const f of s.foes) {
        const r = FOES[f.kind].r;
        if (f.hp <= 0 || f.y + r < low || f.y - r > high || !near(f.x, q.x, r + q.r) || q.hit.includes(f.id)) continue;
        if (q.blast) { this.bang(q.x, f.y, q.blast, q.dmg * 0.6); this.wound(f, q.dmg, true); q.left = 0; break; }
        if (g.slow) f.slow = g.slow;
        if (g.burn) { f.burn = BURN; f.heat = (g.burn * q.dmg) / g.dmg; }
        if (g.push && f.kind !== 'unread') f.y += g.push;
        this.wound(f, q.dmg, true);
        q.hit.push(f.id);
        if (g.way === 'split' && !q.now) this.split(q, f.id);
        if (g.way === 'copy' && !q.now && s.shots.length < 420 && rng.next() < COPY) for (const d of [-1, 1]) s.shots.push({ ...q, now: 'part', left: 9, vx: d * 9, vy: g.speed * 0.7, hit: [...q.hit], pierce: 0 });
        if (g.way === 'home') { q.t = 0; if (q.hit.length > 1) q.hit.shift(); }
        if (q.pierce-- <= 0) { q.left = 0; break; }
      }
      const b = s.boss;
      if (b && q.left > 0 && q.now !== 'home' && q.y >= s.at + BOSS.off - 0.4 && near(q.x, b.x, BOSS.w / 2 + q.r * 0.5)) {
        if (q.blast) this.bang(q.x, s.at + BOSS.off, q.blast, q.dmg * 0.4);
        this.boss(q.x, q.dmg);
        if (g.way === 'back') this.turn(q); else q.left = 0;
      }
    }
  }
  /** Back to the player, through everybody once more. */
  private turn(q: Shot): void { q.now = 'home'; q.vy = -Math.abs(q.vy) * 1.15; q.left = 40; q.hit = []; }
  private split(q: Shot, id: number): void {
    for (const d of [-1, 0, 1]) if (this.s.shots.length < 420) this.s.shots.push({ ...q, now: 'part', left: 9, vx: d * 6, vy: 20, dmg: q.dmg * 0.4, r: 0.15, pierce: 0, hit: id ? [id] : [], y: q.y + 0.1, oy: q.y });
    q.left = 0;
  }
  private lie(q: Shot, dt: number): void {
    q.left -= dt;
    if (q.y < this.s.at - 3) { q.left = 0; return; }
    if (!this.s.foes.some((f) => f.hp > 0 && Math.hypot(f.x - q.x, f.y - q.y) < PIN.near + FOES[f.kind].r)) return;
    q.left = 0;
    this.bang(q.x, q.y, q.blast, q.dmg);
  }
  /** Takes something off a card or a wall. */
  private chip(t: Thing & { is: 'card' | 'wall' }, dmg: number, x: number): void {
    if (t.done) return;
    t.hp -= dmg; t.hit = 0.1;
    this.events.push({ e: 'hit', x, y: t.y });
    if (t.hp <= 0) this.open(t);
  }
  private open(t: Thing & { is: 'card' | 'wall' }): void {
    const { s, rng } = this, at = { x: t.x, y: t.y };
    t.done = true;
    s.opened++;
    if (t.is === 'wall') {
      s.walls++;
      const old = s.arms.find((a) => a.gun === t.gun), lv = Math.min(GUN_TOP, old ? old.lv + 2 : Math.max(...s.arms.map((a) => a.lv)) + 1);
      if (old) old.lv = lv; else { if (s.arms.length >= this.slots) s.arms.shift(); s.arms.push({ gun: t.gun, lv, cd: 0, n: 0 }); }
      this.events.push({ e: 'gun', gun: t.gun, lv, ...at });
      return;
    }
    const h = t.hero;
    if (!h) {
      // A download: a better gun, or an item.
      if (rng.next() < chance(s.boosts, 'rare', 0.35)) { const a = [...s.arms].sort((p, q) => p.lv - q.lv)[0]; if (a.lv < GUN_TOP) { a.lv++; this.events.push({ e: 'armed', gun: a.gun, lv: a.lv, ...at }); return; } }
      const all = this.can();
      this.gain(all[rng.int(all.length)]);
      return;
    }
    const m = this.mate(h);
    if (m) { this.rise(m); return; }
    if (s.team.length >= TEAM) { this.heal(20); this.events.push({ e: 'full' }); return; }
    this.join(h);
    const n = s.team[s.team.length - 1];
    n.x = n.ox = t.x; n.y = n.oy = Math.min(t.y, s.at + 6);
    this.events.push({ e: 'joined', hero: h, ...at });
  }
  /** Things to pick up, by walking over them. */
  private pick(dt: number): void {
    const { s } = this;
    s.finds = s.finds.filter((f) => {
      const d = f.y - s.at;
      if (s.ups.magnet && d < 12) { const k = Math.hypot(s.x - f.x, d) || 1; f.x += ((s.x - f.x) / k) * 9 * dt; f.y -= (d / k) * 6 * dt; }
      if (Math.abs(d) < 0.8 && near(f.x, s.x, FIND.r * times(s.boosts, 'reach'))) { this.take(f); return false; }
      return d > -4;
    });
  }
  take(f: Find): void {
    const { s } = this, { by } = FINDS[f.kind];
    this.events.push({ e: 'find', kind: f.kind, x: f.x, y: f.y });
    if (f.kind === 'patch') this.heal(by);
    else if (f.kind === 'coffee' || f.kind === 'copy') s[f.kind] = by;
    else if (f.kind === 'ghost') s.safe = by;
    else if (f.kind === 'freeze') { for (const q of s.foes) if (q.y < s.at + RANGE) q.ice = by; this.events.push({ e: 'ice', x: s.x, y: s.at }); }
    else if (f.kind === 'clear') { for (const q of [...s.foes]) if (q.y < s.at + 20) this.wound(q, by * GROW[s.part]); this.events.push({ e: 'bang', x: s.x, y: s.at + 8, r: 8 }); }
    else this.rise([...s.team].sort((a, b) => a.lv - b.lv)[0]);
  }
  /** What stands on the road. */
  private road(dt: number): void {
    const { s } = this;
    for (const t of s.things) {
      if (t.done) continue;
      if (t.is === 'gate') { t.t += dt * GATE.pace; t.x = Math.sin(t.t) * GATE.swing; }
      if (t.is === 'film') { t.t += dt * FILM.pace; t.x = Math.sin(t.t) * (HALF - FILM.w / 2); }
      if (t.is === 'card' || t.is === 'wall') t.hit -= dt;
      if (t.is === 'crowd') {
        if (t.y > s.at + AHEAD) continue;
        t.done = true;
        t.foes.forEach((k, n) => this.foe(k, Math.max(-HALF + 0.5, Math.min(HALF - 0.5, t.x + (this.rng.next() * 2 - 1) * t.wide)), t.y + Math.floor(n / Math.max(3, t.wide * 2.2)) * 0.8 + this.rng.next() * 0.7, partAt(t.y)));
        continue;
      }
      if (t.y > s.at + 0.4) continue;
      // It goes by: whoever is in its way is hurt.
      t.done = true;
      if (t.is === 'wall' && near(s.x, t.x, WALL.w / 2 + 0.3)) this.hurt(WALL.hurt, 'wall');
      if (t.is === 'bar' && s.x > t.from - 0.2 && s.x < t.to + 0.2) this.hurt(BAR.hurt * (1 - this.up('sandBox')), 'bar');
      if (t.is === 'film' && near(s.x, t.x, FILM.w / 2 + 0.4)) this.hurt(FILM.hurt * (1 - this.up('sandBox')), 'film');
    }
  }
  private walk(dt: number): void {
    const { s } = this, slow = 1 - this.up('highPing');
    for (const f of s.foes) {
      f.ox = f.x; f.oy = f.y; f.hit -= dt;
      if (f.hp <= 0) continue;
      if (f.burn && f.burn > 0) { f.burn -= dt; if (s.tick % 15 === 0) { this.wound(f, (f.heat ?? 1) * 0.25); if (f.hp <= 0) continue; } }
      if (f.slow && f.slow > 0) f.slow -= dt;
      if (f.ice > 0) { f.ice -= dt; continue; }
      const k = FOES[f.kind], d = f.y - s.at, v = k.speed * slow * ((f.slow ?? 0) > 0 ? 0.45 : 1);
      f.y -= v * dt;
      // From afar they come straight, close by they turn to the team.
      if (d < 15 && d > -0.5) f.x += Math.max(-1, Math.min(1, s.x - f.x)) * v * (d < 7 ? 1.15 : 0.5) * dt;
      if (d > k.r + 0.55 || d < -3) continue;
      if (near(f.x, s.x, k.r + 0.6) || s.team.some((m) => Math.hypot(m.x - f.x, m.y - f.y) < k.r + 0.4)) {
        // Whoever has just been hurt still knocks them over, or a crowd would walk through the team.
        this.hurt(k.hurt, f.kind);
        if (f.kind === 'timer') this.events.push({ e: 'bang', x: f.x, y: f.y, r: BANG.r });
        f.hp = 0;
        this.events.push({ e: 'dead', x: f.x, y: f.y, kind: f.kind });
      }
    }
    // They do not stand in each other.
    const all = s.foes;
    for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
      const p = all[a], q = all[b], r = (FOES[p.kind].r + FOES[q.kind].r) * 0.85, dy = q.y - p.y;
      if (dy > r || dy < -r) continue;
      const dx = q.x - p.x;
      if (dx > r || dx < -r) continue;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d >= r) continue;
      const k = ((r - d) / d) * 0.12, m = p.kind === 'unread' ? 0 : 1, n = q.kind === 'unread' ? 0 : 1;
      p.x -= dx * k * m; p.y -= dy * k * m; q.x += dx * k * n; q.y += dy * k * n;
    }
    for (const f of all) f.x = Math.max(-HALF + 0.3, Math.min(HALF - 0.3, f.x));
  }

  // ---- between two parts, and at the end ------------------------------------------------
  private next(): void {
    const { s } = this;
    s.part++;
    s.shots = []; s.beams = [];
    if (s.part < PARTS) this.deal(s.part);
    s.phase = 'pick'; s.redraws = 1; s.offer = this.draw();
    this.events.push({ e: 'pick' });
  }
  /** One of each class, so that luck never leaves out a whole kind. */
  private draw(): UpId[] {
    const { s } = this;
    return CLASSES.map((c) => {
      const can = this.can().filter((u) => UPS[u].of === c), other = can.filter((u) => !s.offer.includes(u)), from = other.length ? other : can;
      return from[this.rng.int(from.length)];
    });
  }
  /** Items there is still room for. */
  private can(): UpId[] { const { s } = this; return (Object.keys(UPS) as UpId[]).filter((u) => (s.ups[u] ?? 0) < UPS[u].top && (u !== 'hotKey' || s.team.length > 1)); }
  gain(u: UpId): void {
    const { s } = this;
    s.ups[u] = (s.ups[u] ?? 0) + 1;
    if (u === 'maxHp') this.heal(40);
    if (u === 'saleCode') for (const t of s.things) if (t.is === 'card' || t.is === 'wall') t.hp = t.max = Math.ceil(t.max * (1 - UPS.saleCode.by));
    this.events.push({ e: 'up', up: u, x: s.x, y: s.at });
  }
  private choose(n: number): void {
    const { s } = this;
    const more = n === 3 && s.redraws <= 0 && use(s.boosts, 'reroll');
    if (more) this.events.push({ e: 'used', what: 'reroll' });
    if (n === 3 && (more || s.redraws > 0)) { if (!more) s.redraws--; s.offer = this.draw(); this.events.push({ e: 'pick' }); return; }
    const u = s.offer[n];
    if (!u) return;
    this.gain(u);
    s.offer = [];
    this.events.push({ e: 'picked' });
    if (s.part < PARTS) { s.phase = 'run'; return; }
    s.part = PARTS - 1;
    s.phase = 'boss'; s.was = s.at; s.foes = []; s.things = []; s.finds = [];
    const hp = BOSS.hp * HARD[s.level].hp;
    s.boss = { x: 0, ox: 0, slot: 0, hp, max: hp, t: 0, doing: 'come', lanes: [], hit: 0, n: 0 };
    this.events.push({ e: 'boss' });
  }
  private fight(dt: number): void {
    const { s, rng } = this, b = s.boss!, y = s.at + BOSS.off, late = b.hp < b.max / 2;
    if (b.hp <= 0) return;
    b.ox = b.x; b.hit -= dt; b.t += dt;
    b.slot = Math.sin((s.tick / HZ) * BOSS.glide * (late ? 1.35 : 1)) * (BOSS.w / 2 - BOSS.slot / 2 - 0.3);
    if (b.doing === 'come') { if (b.t > 1.8) { b.doing = 'rest'; b.t = 0; } return; }
    b.x = Math.sin((s.tick / HZ) * 0.35) * 2;
    if (b.doing === 'rest' && b.t > BOSS.gap[+late]) {
      b.t = 0;
      const trick = b.n++ % 3;
      if (trick === 0) { b.doing = 'warn'; const free = rng.int(3); b.lanes = [0, 1, 2].filter((l) => l !== free); this.events.push({ e: 'warn' }); }
      else if (trick === 1) {
        b.doing = 'rest';
        for (let i = 0; i < (late ? 24 : 17); i++) this.foe(late && i % 8 === 7 ? 'cookie' : 'popup', b.x + (rng.next() * 2 - 1) * 4, y - 1 - rng.next() * 1.5, 3);
      } else b.doing = 'rain';
    } else if (b.doing === 'warn' && b.t > BOSS.warn) {
      this.events.push({ e: 'strike', lanes: b.lanes });
      const lane = Math.max(0, Math.min(2, Math.floor((s.x + HALF) / 4)));
      if (b.lanes.includes(lane)) this.hurt(BOSS.strike * (1 - this.up('sandBox')), 'strike');
      b.lanes = []; b.doing = 'rest'; b.t = 0;
    } else if (b.doing === 'rain') {
      const every = Math.round(HZ * (late ? 0.3 : 0.42));
      if (s.tick % every === 0) {
        const to = s.x + (rng.next() - 0.5) * 5, x = b.x + (rng.next() - 0.5) * 4, v = 8.5;
        s.balls.push({ x, y: y - 0.8, ox: x, oy: y - 0.8, vx: ((to - x) / BOSS.off) * v, vy: -v });
      }
      if (b.t > 3.2) { b.doing = 'rest'; b.t = 0; }
    }
    s.balls = s.balls.filter((q) => {
      q.ox = q.x; q.oy = q.y;
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (Math.hypot(q.x - s.x, q.y - s.at) < 0.75) { this.hurt(BOSS.ball * (1 - this.up('sandBox')), 'ball'); return false; }
      return q.y > s.at - 5;
    });
  }
}
