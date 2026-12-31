// The rules. They know nothing of the page: a step is 1/60 s, chance comes from the seed alone, and `s` is plain data.
import { Rng } from '../../../shared/engine';
import {
  AGAIN, AHEAD, BANG, BAR, BITE, BOSS, CARD, CLASSES, DUCK, FILM, FOES, FOUND, GATE, GIFT, GROW, GUNS, GUN_TOP, GUN_UP, HALF, HARD, HEALTH, HEROES, HOOK, HZ, ICE, LANES,
  MATE, PART, PARTS, QUICK, RANGE, SHARP, SIDE, STRONG, TEAM, TOUGH, UPS, WALK, WALL, type FoeKind, type GunId, type Hero, type Level, type UpId,
} from './data';

export interface Input { /** Which way, -1 to 1. */ mx: number; /** Or a place on the road to go to. */ to: number | null; /** For the page of upgrades: which of the three, or 3 for three others. */ pick: number }
export const idle = (): Input => ({ mx: 0, to: null, pick: -1 });

export interface Mate { hero: Hero; x: number; y: number; cd: number; gift: number; ox: number; oy: number }
export interface Baddie { id: number; kind: FoeKind; x: number; y: number; ox: number; oy: number; hp: number; max: number; ice: number; hit: number }
export interface Shot { x: number; y: number; oy: number; ox: number; vx: number; vy: number; dmg: number; left: number; pierce: number; blast: number; gun: GunId; hit: number[]; gate: number }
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
  | { e: 'shot'; gun: GunId } | { e: 'dead'; x: number; y: number; kind: FoeKind } | { e: 'hit' | 'bang' | 'bite' | 'hook' | 'quack' | 'ice'; x: number; y: number; r?: number }
  | { e: 'coin'; x: number; y: number; n: number } | { e: 'joined'; hero: Hero; x: number; y: number } | { e: 'fell'; hero: Hero; x: number; y: number } | { e: 'gun'; gun: GunId; x: number; y: number }
  | { e: 'hurt'; by: string } | { e: 'block' } | { e: 'strike'; lanes: number[] } | { e: 'warn' | 'boss' | 'pick' | 'picked' | 'won' | 'lost' | 'full' };
export interface State {
  seed: number; rng: number; tick: number; level: Level; phase: 'run' | 'pick' | 'boss' | 'won' | 'lost'; part: number;
  /** How far along the road the team is, and where across. */
  at: number; was: number; x: number;
  hp: number; safe: number; shield: number; team: Mate[]; gun: GunId; guns: number; ups: Partial<Record<UpId, number>>;
  offer: UpId[]; redraws: number; things: Thing[]; foes: Baddie[]; shots: Shot[]; balls: Ball[]; boss: Boss | null;
  ids: number; kills: number; coins: number; lost: Hero[]; opened: number;
}

/** Where the others walk, seen from the first. */
const ROWS: [number, number][] = [[0, 0], [-0.95, -0.95], [0.95, -0.95], [0, -1.7], [-1.85, -1.75], [1.85, -1.75], [-0.95, -2.6], [0.95, -2.6]];
const near = (a: number, b: number, d: number): boolean => Math.abs(a - b) < d;
export const partAt = (y: number): number => Math.max(0, Math.min(PARTS - 1, Math.floor(y / PART)));

export class Sim {
  s: State;
  events: Ev[] = [];
  private rng: Rng;

  constructor(seed: number, hero: Hero = 'croc', level: Level = 'normal') {
    this.rng = new Rng(seed);
    this.s = {
      seed, rng: 0, tick: 0, level, phase: 'run', part: 0, at: 0, was: 0, x: 0, hp: HEALTH, safe: 0, shield: 0, team: [], gun: 'pistol', guns: 1, ups: {},
      offer: [], redraws: 0, things: [], foes: [], shots: [], balls: [], boss: null, ids: 1, kills: 0, coins: 0, lost: [], opened: 0,
    };
    this.join(hero);
    this.plan(hero);
    this.s.rng = this.rng.state;
  }
  static from(s: State): Sim { const sim = Object.create(Sim.prototype) as Sim; sim.s = s; sim.events = []; sim.rng = new Rng(1); sim.rng.state = s.rng; return sim; }

  // ---- the way -----------------------------------------------------------------------
  private plan(hero: Hero): void {
    const { rng, s } = this, k = HARD[s.level];
    const rest = HEROES.filter((h) => h !== hero), guns = [...FOUND];
    rng.shuffle(rest); rng.shuffle(guns);
    let next = 0;
    for (let p = 0; p < PARTS; p++) {
      const y = p * PART + (p ? 24 : 20), left = rng.next() < 0.5, side = left ? LANES[0] : LANES[2], other = -side;
      // First choice: friends on one side, a gun behind a thick wall on the other, and the crowd.
      for (let i = 0; i < 3; i++) {
        const hp = Math.round(CARD.hp[p] * (1 + i * CARD.step) * k.hp);
        s.things.push({ is: 'card', y: y + i * 5.5, x: side, hero: i === 1 && p > 1 ? null : rest[next++ % rest.length], hp, max: hp, hit: 0, done: false });
      }
      const wall = Math.round(WALL.hp[p] * k.hp);
      s.things.push({ is: 'wall', y: y + 19, x: other, gun: guns[p % guns.length], hp: wall, max: wall, hit: 0, done: false });
      this.crowd(p, y + 3, 0, 1.6, 22 + p * 7);
      this.crowd(p, y + 15, side * 0.4, 2.4, 16 + p * 7);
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
    return { gun: wall.gun, left: wall.x > 0, heroes: all.flatMap((t) => (t.is === 'card' && t.hero && !this.has(t.hero) ? [t.hero] : [])) };
  }

  // ---- the team ----------------------------------------------------------------------
  has(h: Hero): boolean { return this.s.team.some((m) => m.hero === h); }
  private up(u: UpId): number { return (this.s.ups[u] ?? 0) * UPS[u].by; }
  private join(hero: Hero): void {
    const { s } = this, [dx, dy] = ROWS[Math.min(s.team.length, ROWS.length - 1)];
    s.team.push({ hero, x: s.x + dx, y: s.at + dy, ox: s.x + dx, oy: s.at + dy, cd: 0, gift: (GIFT[hero] ?? 0) * 0.5 });
  }
  /** Damage of one shot of the player. */
  power(): number { return GUNS[this.s.gun].dmg * (1 + (this.s.guns - 1) * GUN_UP) * (1 + this.up('dmg')) * (this.has('lion') ? 1 + STRONG : 1); }
  /** The slower a gun, the less often a mate's pistol gains from it, so mates go by the walls opened and not by the gun. */
  private matePower(): number { return MATE * (1 + (this.s.guns - 1) * GUN_UP) * (1 + this.up('mates')) * (1 + this.up('dmg')) * (this.has('lion') ? 1 + STRONG : 1); }
  private hurt(n: number, by: string): void {
    const { s } = this;
    if (s.safe > 0 || s.phase === 'won' || s.phase === 'lost') return;
    if (s.ups.shield && s.shield <= 0) { s.shield = UPS.shield.by / s.ups.shield; s.safe = 0.5; this.events.push({ e: 'block' }); return; }
    s.hp -= n * HARD[s.level].hurt * (this.has('panda') ? 1 - TOUGH : 1);
    s.safe = 0.28;
    this.events.push({ e: 'hurt', by });
    if (s.hp > 0) return;
    // The last one who joined falls first. The player is the last of all.
    const m = s.team.length > 1 ? s.team.pop()! : null;
    if (m) { s.hp = AGAIN; s.safe = 1; s.lost.push(m.hero); this.events.push({ e: 'fell', hero: m.hero, x: m.x, y: m.y }); return; }
    s.hp = 0; s.phase = 'lost'; this.events.push({ e: 'lost' });
  }

  // ---- foes ---------------------------------------------------------------------------
  private foe(kind: FoeKind, x: number, y: number, p: number): void {
    const { s } = this, hp = FOES[kind].hp * GROW[p] * HARD[s.level].hp;
    s.foes.push({ id: s.ids++, kind, x, y, ox: x, oy: y, hp, max: hp, ice: 0, hit: 0 });
  }
  private wound(f: Baddie, dmg: number): void {
    if (f.hp <= 0) return;
    f.hp -= dmg; f.hit = 0.1;
    if (f.hp > 0) { this.events.push({ e: 'hit', x: f.x, y: f.y }); return; }
    const { s } = this, k = FOES[f.kind], at = { x: f.x, y: f.y };
    s.kills++;
    this.events.push({ e: 'dead', ...at, kind: f.kind });
    if (this.rng.next() < k.odds) { s.coins += k.coin; this.events.push({ e: 'coin', ...at, n: k.coin }); }
    if (f.kind === 'cookie') for (const d of [-0.7, 0, 0.7]) this.foe('crumb', f.x + d, f.y + this.rng.next() * 0.6, s.part);
    if (f.kind === 'timer') this.bang(f.x, f.y, BANG.r, BANG.dmg * GROW[s.part] * 0.6);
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
    this.move(i, dt);
    this.shoot(dt);
    this.gifts(dt);
    this.fly(dt);
    this.road(dt);
    this.walk(dt);
    if (s.boss) this.fight(dt);
    s.foes = s.foes.filter((f) => f.hp > 0 && f.y > s.at - 6);
    s.shots = s.shots.filter((q) => q.left > 0);
    s.things = s.things.filter((t) => t.y > s.at - 8);
    if (s.phase === 'run' && s.at >= (s.part + 1) * PART) this.next();
    s.rng = this.rng.state;
  }
  private move(i: Input, dt: number): void {
    const { s } = this, v = SIDE * (1 + this.up('fast')) * dt;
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
    const { s } = this, fast = (1 + this.up('rate')) * (this.has('rabbit') ? 1 + QUICK : 1), far = this.has('owl') ? 1 + SHARP : 1;
    s.team.forEach((m, n) => {
      if ((m.cd -= dt) > 0) return;
      const id: GunId = n ? 'pistol' : s.gun, g = GUNS[id], twin = n ? 0 : s.ups.twin ?? 0;
      m.cd += 1 / (g.rate * (n ? 0.8 : 1) * fast);
      if (m.cd < -0.1) m.cd = 0;
      const dmg = n ? this.matePower() : this.power(), pierce = g.pierce + this.up('pierce');
      for (let k = 0; k < g.n; k++) this.shot(m.x, m.y + 0.6, (k - (g.n - 1) / 2) * g.fan * g.speed, g.speed, dmg, g.range * far, pierce, g.blast, id);
      // Lesser shots to both sides of the main one.
      for (let k = 1; k <= twin; k++) for (const d of [-1, 1]) this.shot(m.x + d * 0.5 * k, m.y + 0.5, 0, g.speed, dmg * 0.3 * (g.n > 1 ? 2 : 1), g.range * far, pierce, 0, id);
      if (!n) this.events.push({ e: 'shot', gun: id });
    });
  }
  private shot(x: number, y: number, vx: number, vy: number, dmg: number, left: number, pierce: number, blast: number, gun: GunId): void {
    if (this.s.shots.length < 420) this.s.shots.push({ x, y, ox: x, oy: y, vx, vy, dmg, left, pierce, blast, gun, hit: [], gate: 0 });
  }
  private gifts(dt: number): void {
    const { s } = this, k = 1 + this.up('gifts'), power = (1 + (s.guns - 1) * GUN_UP) * GROW[s.part] ** 0.5;
    for (const m of s.team) {
      const every = GIFT[m.hero];
      if (!every || (m.gift -= dt * k) > 0) continue;
      const live = s.foes.filter((f) => f.hp > 0 && f.y > s.at - 1);
      if (m.hero === 'croc') {
        const f = live.find((q) => Math.hypot(q.x - m.x, q.y - m.y) < BITE.near + FOES[q.kind].r);
        if (!f) continue;
        this.events.push({ e: 'bite', x: f.x, y: f.y });
        this.wound(f, BITE.dmg * power);
        s.hp = Math.min(HEALTH, s.hp + 2);
      } else if (m.hero === 'fox') {
        const f = live.filter((q) => q.y < s.at + RANGE).sort((a, b) => b.hp - a.hp)[0];
        if (!f && !s.boss) continue;
        this.events.push({ e: 'hook', x: f?.x ?? s.boss!.x, y: f?.y ?? s.at + BOSS.off });
        if (f) this.wound(f, HOOK.dmg * power * 1.6); else this.boss(s.boss!.x + s.boss!.slot, HOOK.dmg * power);
      } else if (m.hero === 'duck') {
        // Where most of them stand together.
        let best: Baddie | null = null, most = 1;
        for (const f of live) if (f.y < s.at + 18) { const n = live.filter((q) => Math.hypot(q.x - f.x, q.y - f.y) < DUCK.r).length; if (n > most) { most = n; best = f; } }
        if (!best && !s.boss) continue;
        const [x, y] = best ? [best.x, best.y] : [s.boss!.x + s.boss!.slot, s.at + BOSS.off];
        this.events.push({ e: 'quack', x, y });
        this.bang(x, y, DUCK.r, DUCK.dmg * power);
      } else {
        const hit = live.filter((f) => f.y < s.at + ICE.far);
        if (hit.length < 3) continue;
        for (const f of hit) f.ice = ICE.secs * (f.kind === 'unread' ? 0.5 : 1);
        this.events.push({ e: 'ice', x: m.x, y: m.y });
      }
      m.gift = every;
    }
  }
  private fly(dt: number): void {
    const { s } = this;
    for (const q of s.shots) {
      q.ox = q.x; q.oy = q.y;
      q.x += q.vx * dt; q.y += q.vy * dt; q.left -= q.vy * dt;
      if (Math.abs(q.x) > HALF + 0.3) { q.left = 0; continue; }
      for (const t of s.things) {
        if (t.done || q.left <= 0 || t.y < q.oy - 0.7 || t.y > q.y + 0.2) continue;
        if (t.is === 'gate') {
          if (q.gate === t.id || !near(q.x, t.x, GATE.w / 2)) continue;
          q.gate = t.id;
          if (s.shots.length < 420) s.shots.push({ ...q, hit: [...q.hit], x: q.x + 0.35, vx: q.vx + 0.8 });
          q.x -= 0.35; q.vx -= 0.8;
        } else if ((t.is === 'card' && near(q.x, t.x, CARD.w / 2)) || (t.is === 'wall' && near(q.x, t.x, WALL.w / 2))) {
          t.hp -= q.dmg; t.hit = 0.1;
          if (q.blast) this.bang(q.x, t.y - 0.4, q.blast, q.dmg * 0.6);
          q.left = 0;
          this.events.push({ e: 'hit', x: q.x, y: t.y });
          if (t.hp <= 0) this.open(t);
        } else if (t.is === 'film' && near(q.x, t.x, FILM.w / 2)) q.left = 0;
      }
      if (q.left <= 0) continue;
      for (const f of s.foes) {
        const r = FOES[f.kind].r;
        if (f.hp <= 0 || f.y + r < q.oy || f.y - r > q.y || !near(f.x, q.x, r + 0.12) || q.hit.includes(f.id)) continue;
        if (q.blast) { this.wound(f, q.dmg); this.bang(q.x, f.y, q.blast, q.dmg * 0.6); q.left = 0; break; }
        this.wound(f, q.dmg);
        q.hit.push(f.id);
        if (q.pierce-- <= 0) { q.left = 0; break; }
      }
      const b = s.boss;
      if (b && q.left > 0 && q.y >= s.at + BOSS.off - 0.4 && near(q.x, b.x, BOSS.w / 2)) { if (q.blast) this.bang(q.x, s.at + BOSS.off, q.blast, q.dmg * 0.4); this.boss(q.x, q.dmg); q.left = 0; }
    }
  }
  private open(t: Thing & { is: 'card' | 'wall' }): void {
    const { s } = this;
    t.done = true;
    s.opened++;
    if (t.is === 'wall') { s.gun = t.gun; s.guns = Math.min(GUN_TOP, s.guns + 1); s.team[0].cd = 0; this.events.push({ e: 'gun', gun: t.gun, x: t.x, y: t.y }); return; }
    const h = t.hero;
    if (h && !this.has(h) && s.team.length < TEAM) { this.join(h); const m = s.team[s.team.length - 1]; m.x = m.ox = t.x; m.y = m.oy = Math.min(t.y, s.at + 6); this.events.push({ e: 'joined', hero: h, x: t.x, y: t.y }); return; }
    // Somebody who is there already, or nobody in particular: health.
    s.hp = Math.min(HEALTH, s.hp + 25);
    this.events.push({ e: 'full' });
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
      if (t.is === 'bar' && s.x > t.from - 0.2 && s.x < t.to + 0.2) this.hurt(BAR.hurt * (1 - this.up('pads')), 'bar');
      if (t.is === 'film' && near(s.x, t.x, FILM.w / 2 + 0.4)) this.hurt(FILM.hurt * (1 - this.up('pads')), 'film');
    }
  }
  private walk(dt: number): void {
    const { s } = this, slow = 1 - this.up('slow');
    for (const f of s.foes) {
      f.ox = f.x; f.oy = f.y; f.hit -= dt;
      if (f.hp <= 0) continue;
      if (f.ice > 0) { f.ice -= dt; continue; }
      const k = FOES[f.kind], d = f.y - s.at, v = k.speed * slow;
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
    s.shots = [];
    s.phase = 'pick'; s.redraws = 1; s.offer = this.draw();
    this.events.push({ e: 'pick' });
  }
  /** One of each class, so that luck never leaves out a whole kind. */
  private draw(): UpId[] {
    const { s } = this;
    return CLASSES.map((c) => {
      const can = (Object.keys(UPS) as UpId[]).filter((u) => UPS[u].of === c && (s.ups[u] ?? 0) < UPS[u].top && (u !== 'mates' || s.team.length > 1)), other = can.filter((u) => !s.offer.includes(u));
      const from = other.length ? other : can;
      return from[this.rng.int(from.length)];
    });
  }
  private choose(n: number): void {
    const { s } = this;
    if (n === 3 && s.redraws > 0) { s.redraws--; s.offer = this.draw(); this.events.push({ e: 'pick' }); return; }
    const u = s.offer[n];
    if (!u) return;
    s.ups[u] = (s.ups[u] ?? 0) + 1;
    if (u === 'patch') s.hp = Math.min(HEALTH, s.hp + UPS.patch.by);
    if (u === 'cheap') for (const t of s.things) if (t.is === 'card' || t.is === 'wall') t.hp = t.max = Math.ceil(t.max * (1 - UPS.cheap.by));
    s.offer = [];
    this.events.push({ e: 'picked' });
    if (s.part < PARTS) { s.phase = 'run'; return; }
    s.part = PARTS - 1;
    s.phase = 'boss'; s.was = s.at; s.foes = []; s.things = [];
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
      if (b.lanes.includes(lane)) this.hurt(BOSS.strike * (1 - this.up('pads')), 'strike');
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
      if (Math.hypot(q.x - s.x, q.y - s.at) < 0.75) { this.hurt(BOSS.ball * (1 - this.up('pads')), 'ball'); return false; }
      return q.y > s.at - 5;
    });
  }
}
