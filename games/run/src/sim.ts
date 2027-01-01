// The rules of the side-scrolling shooter. They know nothing of the page, use no clock but `step`
// and no chance but the seed, and the whole state `s` is plain data. So a run can be saved and repeated.
import { Rng, clamp } from '../../../shared/engine';
import { moveBody, stepPlatforms, topAt, under, type Body } from './platforms';
import { fire, stepShots, sweep, sweepGround, type Shot } from './shots';
import { BODY, BOMBS, BOSS, CAR, FOES, GUNS, HERO, HOLD, HZ, LEVELS, LIVES, MOVE, SAFE, SCORE, SLAP, TIMER, type FoeId, type GunId, type HeroId, type Level } from './data';
import { LEVEL, type Gift, type Piece } from './level';
import { hyp } from '../../../shared/content/hyp';

export interface Input {
  /** -1, 0 or 1. Up is -1. */
  x: number; y: number;
  fire: boolean; jump: boolean; bomb: boolean; enter: boolean;
  /** Stand still and only aim. */
  hold: boolean;
}
export const idle = (): Input => ({ x: 0, y: 0, fire: false, jump: false, bomb: false, enter: false, hold: false });

export interface Player extends Body {
  hero: HeroId; face: number;
  /** Where the gun points. */
  ax: number; ay: number;
  low: boolean; hearts: number; lives: number; safe: number;
  /** Seconds until it gets up again. */
  out: number;
  gun: GunId; ammo: number; bombs: number; cd: number;
  /** Since the last blow and the last throw, for the picture. */
  blow: number; threw: number; shot: number;
  late: number; early: number; car: boolean; was: Input;
  /** The last ground it stood on, to come back to. */
  sx: number; sy: number;
  steps: number;
  /** Scores of all foes it has beaten so far, not begun anew after a defeat. */
  own: number;
  /** With friends: out of lives until the next fight is won, or gone for good. And how long it has kept the others waiting. */
  lost?: boolean; gone?: boolean; lag?: number;
}
export interface Foe extends Body {
  id: number; kind: FoeId; hp: number; face: number; doing: 'walk' | 'aim' | 'slap' | 'count' | 'open'; t: number; cd: number; flash: number; fight: boolean;
  /** When the car may hurt it again. */
  ram: number; phase: number;
}
export interface Car extends Body { hp: number; face: number; ax: number; ay: number; cd: number; safe: number; there: boolean; fuse: number }
export interface Boss { on: boolean; hp: number; x: number; y: number; vy: number; doing: 'come' | 'rest' | 'planes' | 'scraps' | 'ink' | 'jam' | 'stomp' | 'dead'; t: number; n: number; last: string; flash: number; gift: number; since: number }
export interface Thing { id: number; kind: 'cup' | 'box' | 'folder'; x: number; y: number; hp: number; gift: Gift; who: string; shake: number }
export interface Item { id: number; gift: Gift; x: number; y: number; vy: number; t: number }
export interface Freed { x: number; y: number; who: string; t: number }

export type Ev =
  | { e: 'jump' | 'land' | 'fell' | 'down' | 'back' | 'enter' | 'leave' | 'fork' | 'boss' | 'jam' | 'won' | 'over' | 'go' | 'lost'; x: number; y: number }
  /** `who`: which of the players. */
  | { e: 'empty'; x: number; y: number; who: number }
  | { e: 'shot'; gun: GunId | 'car'; x: number; y: number; ax: number; ay: number }
  | { e: 'beam'; x: number; y: number; ax: number; ay: number; length: number }
  | { e: 'spark' | 'block'; x: number; y: number }
  | { e: 'hurt'; x: number; y: number; car: boolean; who: number }
  | { e: 'blow'; x: number; y: number; face: number }
  | { e: 'throw'; x: number; y: number }
  | { e: 'blast'; x: number; y: number; r: number; good: boolean }
  | { e: 'dead'; kind: FoeId; x: number; y: number; score: number }
  | { e: 'broken'; kind: string; x: number; y: number }
  | { e: 'freed'; who: string; x: number; y: number }
  | { e: 'got'; gift: Gift; x: number; y: number }
  | { e: 'aim'; x: number; y: number }
  | { e: 'stomp'; x: number; y: number };

export interface State {
  tick: number; seed: number; rng: number; nextId: number; level: Level;
  phase: 'play' | 'won' | 'over'; left: number;
  view: { w: number; h: number };
  /** Left end of the view. It never goes back. */
  cam: number;
  pieces: Piece[]; p: Player; /** The friends who play along, after the first one. */ more: Player[]; car: Car; foes: Foe[]; shots: Shot[]; things: Thing[]; items: Item[]; freed: Freed[]; boss: Boss;
  posted: boolean[];
  /** The fight going on, its wave, and the foes still to come: [foe, side, seconds]. */
  fight: number; wave: number; coming: [FoeId, -1 | 1, number][]; fought: number;
  score: number; saved: string[]; kills: number; falls: number; forked: boolean; drops: number;
}

const DT = 1 / HZ;
const HOW = { gravity: MOVE.gravity, fall: MOVE.fall };
const toward = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
const SLANT = Math.SQRT1_2;

export class Sim {
  s: State;
  events: Ev[] = [];
  private rng: Rng;
  /** Who does what is going on, for whose score it is. */
  private by = 0;

  constructor(seed: number, hero: HeroId = 'badger', level: Level = 'normal', view = { w: 1600, h: 900 }, friends: HeroId[] = []) {
    this.rng = new Rng(seed);
    const pieces: Piece[] = structuredClone(LEVEL.pieces);
    const G = LEVEL.ground;
    const one = (h: HeroId, i: number): Player => ({ hero: h, x: 170 - i * 35, y: G, vx: 0, vy: 0, w: BODY.w, h: BODY.h, on: 0, drop: -1, face: 1, ax: 1, ay: 0, low: false, hearts: LEVELS[level].hearts, lives: LIVES - 1, safe: 1, out: 0, gun: 'pistol', ammo: 0, bombs: BOMBS.start, cd: 0, blow: 9, threw: 9, shot: 9, late: 0, early: 0, car: false, was: idle(), sx: 170, sy: G, steps: 0, own: 0 });
    this.s = {
      tick: 0, seed, rng: this.rng.state, nextId: 1, level, phase: 'play', left: 0, view, cam: 0, pieces,
      p: one(hero, 0), more: friends.map((h, i) => one(h, i + 1)),
      car: { x: LEVEL.car.x, y: G, vx: 0, vy: 0, w: CAR.w, h: CAR.h, on: -1, drop: -1, hp: CAR.hp, face: 1, ax: 1, ay: 0, cd: 0, safe: 0, there: true, fuse: 0 },
      foes: [], shots: [], items: [], freed: [], things: [],
      boss: { on: false, hp: BOSS.hp, x: 0, y: G, vy: 0, doing: 'come', t: 0, n: 0, last: '', flash: 0, gift: 9, since: 0 },
      posted: LEVEL.posts.map(() => false), fight: -1, wave: 0, coming: [], fought: 0, score: 0, saved: [], kills: 0, falls: 0, forked: false, drops: 0,
    };
    const hp = { cup: 14, box: 30, folder: 24 };
    this.s.things = LEVEL.props.map((q) => ({ id: this.s.nextId++, kind: q.kind, x: q.x, y: q.y === undefined ? this.groundAt(q.x) : G - q.y, hp: hp[q.kind], gift: q.gift, who: q.who ?? '', shake: 0 }));
  }
  /** Carries on from a saved state. */
  static from(s: State): Sim {
    const sim = new Sim(s.seed);
    sim.s = s;
    sim.rng.state = s.rng;
    return sim;
  }

  /** Goes on with a state from elsewhere. */
  adopt(s: State): void { this.s = s; this.rng.state = s.rng; }
  /** Everybody who plays, by number. Those who have gone are among them. */
  get all(): Player[] { return this.s.more.length ? [this.s.p, ...this.s.more] : [this.s.p]; }
  /** Those who are still in it. */
  private get up(): Player[] { const all = this.all; return all.length < 2 ? all : all.filter((p) => !p.gone && !p.lost); }
  /** Whom something at this place goes for: the nearest who stands. */
  private prey(x: number): Player { const all = this.up.filter((p) => p.out <= 0); return all.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a), all[0] ?? this.up[0] ?? this.s.p); }
  /** Whoever is furthest ahead. */
  get lead(): Player { return this.up.reduce((a, b) => (b.x > a.x ? b : a), this.up[0] ?? this.s.p); }
  driver(): Player | undefined { return this.all.find((p) => p.car && !p.gone); }
  /** Friends make everything last longer. */
  private tough(more: number): number { return 1 + more * Math.max(0, this.all.filter((p) => !p.gone).length - 1); }
  /** Somebody has left for good. */
  quit(seat: number): void {
    const p = this.all[seat];
    if (p.car) this.leave(p);
    p.gone = true;
    if (!this.up.length && this.s.phase === 'play') { this.s.phase = 'over'; this.say({ e: 'over', x: p.x, y: p.y }); }
  }

  /** Top of the key at `x`, whatever hangs above it. */
  private groundAt(x: number): number {
    const p = this.s.pieces.find((q) => q.h !== undefined && x >= q.x && x < q.x + q.w);
    return p ? topAt(p, x) : LEVEL.ground;
  }
  private say(e: Ev): void { this.events.push(e); }
  private rules() { return LEVELS[this.s.level]; }

  /** `now` is what the first one does; with friends `by` has everybody's, by their number. */
  step(now: Input, by: Record<number, Input> = { 0: now }): void {
    const s = this.s;
    this.events = [];
    if (s.phase === 'over') return;
    s.tick++;
    stepPlatforms(s.pieces, s.tick * DT, DT);
    this.all.forEach((p, i) => { this.by = i; if (!p.gone) this.player(p, by[i] ?? idle()); });
    this.by = Math.max(0, this.all.findIndex((p) => p.car));
    this.car();
    this.look();
    this.arrive();
    for (const f of s.foes) this.foe(f);
    this.boss();
    stepShots(s.shots, DT, (q, x, y) => this.flown(q, x, y));
    this.gifts();
    for (const f of s.freed) { f.t += DT; if (f.t > 0.9) f.x -= 260 * DT; }
    s.freed = s.freed.filter((f) => f.x > s.cam - 80 && f.t < 9);
    s.foes = s.foes.filter((f) => f.hp > 0 && f.y < LEVEL.pit + 100 && (f.fight || f.x > s.cam - 500));
    s.things = s.things.filter((t) => t.hp > 0 && t.x > s.cam - 300);
    if (s.phase === 'won' && (s.left -= DT) < 0) s.left = 0;
    s.rng = this.rng.state;
  }

  // ---- the player ------------------------------------------------------------------------------------------
  private player(p: Player, now: Input): void {
    const s = this.s;
    const was = p.was;
    p.was = now;
    p.safe = Math.max(0, p.safe - DT);
    p.cd = Math.max(0, p.cd - DT);
    p.blow += DT;
    p.threw += DT;
    p.shot += DT;
    if (p.lost) return;
    if (p.out > 0) {
      p.vx = toward(p.vx, 0, 900 * DT);
      moveBody(s.pieces, p, DT, HOW);
      if ((p.out -= DT) <= 0) this.comeBack(p);
      return;
    }
    if (s.phase === 'won') { now = { ...idle(), x: 0 }; }
    if (now.enter && !was.enter) { if (p.car) this.leave(p); else if (this.nearCar(p)) this.board(p); }
    p.early = now.jump && !was.jump ? MOVE.early : Math.max(0, p.early - 1);
    if (p.car) { this.drive(p, now, now.bomb && !was.bomb); return; }

    const ground = p.on >= 0;
    p.late = ground ? MOVE.late : Math.max(0, p.late - 1);
    if (now.x) p.face = now.x;
    p.low = ground && now.y > 0 && !now.hold;
    p.h = p.low ? BODY.low : BODY.h;
    this.aim(p, now, ground);

    const speed = now.hold && ground ? 0 : p.low ? MOVE.crawl : MOVE.run;
    p.vx = toward(p.vx, now.x * speed, (ground ? MOVE.ground : MOVE.air) * DT);
    // Down and jump together: through the ledge.
    if (p.early && ground && now.y > 0 && s.pieces[p.on].h === undefined) { p.drop = p.on; p.on = -1; p.early = 0; p.late = 0; p.vy = 60; }
    else if (p.early && p.late && !p.low) {
      p.vy = -MOVE.jump * HERO[p.hero].jump;
      p.on = -1;
      p.early = p.late = 0;
      this.say({ e: 'jump', x: p.x, y: p.y });
    }
    // Letting go early makes a small jump.
    if (!now.jump && p.vy < -420 && p.on < 0) p.vy += 3200 * DT;
    const before = p.on;
    moveBody(s.pieces, p, DT, HOW);
    p.steps += Math.abs(p.vx) * DT;
    if (before < 0 && p.on >= 0) this.say({ e: 'land', x: p.x, y: p.y });
    this.keepIn(p, 30);
    if (p.on >= 0 && s.pieces[p.on].h !== undefined) {
      const q = s.pieces[p.on];
      p.sx = clamp(p.x, q.x + 45, q.x + q.w - 45);
      p.sy = q.y;
    }
    if (p.y > LEVEL.pit) {
      this.say({ e: 'fell', x: p.x, y: LEVEL.pit });
      p.safe = 0;
      this.hurt(p, true);
      if (!p.out) { this.toGround(p); p.safe = 2; }
      return;
    }
    if (now.fire) this.shoot(p);
    if (now.bomb && !was.bomb) this.lob(p, p.x + p.face * 20, p.y - 70, p.face, now.y);
  }

  private aim(o: { ax: number; ay: number; face: number }, now: Input, ground: boolean): void {
    let y = now.y;
    if (ground && y > 0) y = now.hold ? 1 : 0;
    const x = y && !now.x ? 0 : o.face;
    // On the ground there is nothing to shoot at straight down.
    o.ax = x && y ? x * SLANT : x;
    o.ay = x && y ? y * SLANT : y;
    if (ground && !x && y > 0) { o.ax = o.face; o.ay = 0; }
  }
  private keepIn(b: Body, edge: number): void {
    const s = this.s;
    b.x = clamp(b.x, s.cam + edge, Math.min(s.cam + s.view.w - edge, s.boss.on ? this.bossLeft() - 20 : 1e9));
  }
  bossLeft(): number { return this.s.boss.x - BOSS.w / 2; }

  private shoot(p: Player): void {
    const s = this.s;
    if (p.cd > 0) return;
    const blow = HERO[p.hero].blow;
    if (this.blow(p, blow.reach, blow.dmg, blow.all)) {
      p.cd = blow.cd;
      p.blow = 0;
      this.say({ e: 'blow', x: p.x, y: p.y, face: p.face });
      return;
    }
    const g = GUNS[p.gun];
    p.cd = g.cd;
    p.shot = 0;
    const x = p.x + p.ax * HOLD.out;
    const y = p.y - (p.low ? HOLD.low : HOLD.up) + p.ay * HOLD.out;
    this.say({ e: 'shot', gun: p.gun, x, y, ax: p.ax, ay: p.ay });
    // A barrel may reach into a wall, but what it fires must not begin behind it.
    const sx = p.x;
    const sy = p.y - (p.low ? HOLD.low : HOLD.up);
    const k = sweepGround(s.pieces, sx, sy, x, y, 3);
    const at = k < 0 ? { x, y } : { x: sx + (x - sx) * k * 0.9, y: sy + (y - sy) * k * 0.9 };
    switch (p.gun) {
      case 'pistol':
      case 'rapid': {
        const turn = p.gun === 'rapid' ? this.rng.range(-0.045, 0.045) : 0;
        this.send('bullet', at.x, at.y, p.ax, p.ay, turn, g.speed, g.dmg, 6, 0.95);
        break;
      }
      case 'spread': for (let i = 0; i < GUNS.spread.pellets; i++) this.send('pellet', at.x, at.y, p.ax, p.ay, (i - 3) * 0.085, g.speed * this.rng.range(0.9, 1.05), g.dmg, 6, GUNS.spread.range); break;
      case 'beam': this.beam(at.x, at.y, p.ax, p.ay); break;
      case 'rocket': this.send('rocket', at.x, at.y, p.ax, p.ay, 0, g.speed, g.dmg, 11, 1.8); break;
    }
    if (p.gun !== 'pistol' && --p.ammo <= 0) { p.gun = 'pistol'; p.ammo = 0; this.say({ e: 'empty', x: p.x, y: p.y, who: this.by }); }
  }
  private send(kind: string, x: number, y: number, ax: number, ay: number, turn: number, speed: number, dmg: number, r: number, t: number): void {
    const [c, n] = [Math.cos(turn), Math.sin(turn)];
    fire(this.s.shots, { kind, side: 0, by: this.by, dmg, x, y, vx: (ax * c - ay * n) * speed, vy: (ax * n + ay * c) * speed, r, t });
  }
  private beam(x: number, y: number, ax: number, ay: number): void {
    const s = this.s;
    const g = GUNS.beam;
    const k = sweepGround(s.pieces, x, y, x + ax * g.length, y + ay * g.length, 4);
    const length = g.length * (k < 0 ? 1 : k);
    const [ex, ey] = [x + ax * length, y + ay * length];
    this.say({ e: 'beam', x, y, ax, ay, length });
    for (const f of s.foes) if (sweep(x, y, ex, ey, g.wide, f.x - f.w / 2, f.y - f.h, f.w, f.h) >= 0) this.wound(f, g.dmg);
    for (const t of s.things) if (sweep(x, y, ex, ey, g.wide, t.x - 45, t.y - 90, 90, 90) >= 0) this.smash(t, g.dmg);
    for (const q of s.shots) if (q.live && q.side === 1 && q.kind === 'plane' && sweep(x, y, ex, ey, g.wide, q.x - q.r, q.y - q.r, q.r * 2, q.r * 2) >= 0) { q.live = false; this.say({ e: 'spark', x: q.x, y: q.y }); }
    if (s.boss.on) {
      const hit = this.bossHit(x, y, ex, ey, g.wide);
      if (hit) this.woundBoss(g.dmg, hit.part, false);
    }
  }
  /** Strikes whoever stands close by. False if nobody does, and then it is a shot. */
  private blow(p: Player, reach: number, dmg: number, all: boolean): boolean {
    const s = this.s;
    if (p.ay && !p.ax) return false;
    const near = (x: number, y: number, w: number) => (x - p.x) * p.face > -30 && Math.abs(x - p.x) - w / 2 < reach - 28 && Math.abs(y - p.y) < 70;
    const foes = s.foes.filter((f) => f.kind !== 'bell' && near(f.x, f.y, f.w) && f.hp > 0).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    const things = s.things.filter((t) => near(t.x, t.y, 80) && Math.abs(t.x - p.x) < 95);
    if (!foes.length && !things.length) return false;
    // A shield is no help against a hammer from close by.
    for (const f of all ? foes : foes.slice(0, 1)) this.wound(f, dmg);
    for (const t of things) this.smash(t, 30);
    return true;
  }
  private lob(p: Player, x: number, y: number, face: number, dir: number): void {
    const s = this.s;
    if (p.bombs <= 0 || s.shots.filter((q) => q.live && q.kind === 'bomb' && q.by === this.by).length >= BOMBS.flying) return;
    p.bombs--;
    p.threw = 0;
    const up = dir < 0;
    fire(s.shots, { kind: 'bomb', side: 0, by: this.by, dmg: BOMBS.dmg, x, y, vx: face * BOMBS.vx * (up ? 0.7 : 1) + p.vx * 0.35, vy: BOMBS.vy * (up ? 1.45 : 1), r: 13, g: BOMBS.g, t: 4 });
    this.say({ e: 'throw', x, y });
  }

  /** One heart less, or all of it over. */
  private hurt(p: Player, always = false): void {
    const s = this.s;
    if ((p.safe > 0 && !always) || p.out > 0 || s.phase !== 'play') return;
    p.hearts--;
    p.safe = SAFE.hurt;
    this.say({ e: 'hurt', x: p.x, y: p.y - 50, car: false, who: this.all.indexOf(p) });
    if (p.hearts > 0) return;
    p.hearts = 0;
    p.out = 1.7;
    p.vx = -p.face * 260;
    if (p.y < LEVEL.pit) p.vy = -420;
    p.on = -1;
    p.low = false;
    p.h = BODY.h;
    s.falls++;
    this.say({ e: 'down', x: p.x, y: p.y });
    if (s.saved.length) { s.saved.pop(); this.say({ e: 'lost', x: p.x, y: p.y }); }
  }
  private comeBack(p: Player): void {
    const s = this.s;
    if (p.lives <= 0 && this.up.length > 1) { p.lost = true; p.out = 0; return; }
    if (p.lives <= 0) { s.phase = 'over'; this.say({ e: 'over', x: p.x, y: p.y }); return; }
    p.lives--;
    this.fresh(p);
    if (p.on < 0) this.toGround(p);
    this.say({ e: 'back', x: p.x, y: p.y });
  }
  /** Drops it in over the nearest key that is still in view. */
  private toGround(p: Player): void {
    const s = this.s;
    let best = Infinity;
    for (const q of s.pieces) {
      if (q.h === undefined || q.x + q.w - 90 < s.cam + 60) continue;
      const x = clamp(p.sx, Math.max(q.x + 90, s.cam + 60), q.x + q.w - 90);
      if (Math.abs(x - p.sx) >= best) continue;
      best = Math.abs(x - p.sx);
      p.x = x;
      p.y = q.y - 260;
    }
    p.vx = p.vy = 0;
    p.on = -1;
  }
  private fresh(p: Player): void {
    Object.assign(p, { hearts: this.rules().hearts, safe: SAFE.back, out: 0, gun: 'pistol', ammo: 0, bombs: Math.max(p.bombs, BOMBS.start), vx: 0, vy: 0, cd: 0 });
  }
  /** After the last life: on from the last of the resting places, with new lives and no score. */
  again(): void {
    const s = this.s;
    const p = s.p;
    if (s.phase !== 'over') return;
    s.phase = 'play';
    s.score = 0;
    p.lives = LIVES - 1;
    this.fresh(p);
    this.toGround(p);
    // Room to breathe.
    for (const q of s.shots) if (q.side) q.live = false;
    s.foes = s.foes.filter((f) => f.fight || Math.abs(f.x - p.x) > 420);
  }

  // ---- the mouse -----------------------------------------------------------------------------------------------
  nearCar(p = this.s.p): boolean {
    const { car: c } = this.s;
    return c.there && !this.driver() && c.fuse <= 0 && Math.abs(c.x - p.x) < 170 && Math.abs(c.y - p.y) < 130;
  }
  private board(p: Player): void {
    const { car: c } = this.s;
    p.car = true;
    p.low = false;
    p.h = BODY.h;
    c.face = p.face;
    this.say({ e: 'enter', x: c.x, y: c.y });
  }
  private leave(p: Player): void {
    const { car: c } = this.s;
    p.car = false;
    p.x = c.x;
    p.y = c.y - 60;
    p.vy = -640;
    p.vx = 0;
    p.on = -1;
    p.early = p.late = 0;
    p.safe = Math.max(p.safe, 0.6);
    c.vx = 0;
    this.say({ e: 'leave', x: c.x, y: c.y });
  }
  private drive(p: Player, now: Input, bomb: boolean): void {
    const s = this.s;
    const { car: c } = s;
    if (now.x) { c.face = p.face = now.x; }
    const o = { ax: 1, ay: 0, face: c.face };
    this.aim(o, { ...now, y: now.y > 0 ? 0 : now.y }, false);
    // The turret takes a moment to turn.
    const to = Math.atan2(o.ay, o.ax);
    const at = Math.atan2(c.ay, c.ax);
    let d = to - at;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    // Over the top and never through the ground.
    if (Math.abs(d) > 2.6) d = at > -Math.PI / 2 && at < Math.PI / 2 ? -1 : 1;
    const a = at + clamp(d, -9 * DT, 9 * DT);
    c.ax = Math.cos(a);
    c.ay = Math.sin(a);
    p.ax = c.ax;
    p.ay = c.ay;
    c.vx = toward(c.vx, now.hold ? 0 : now.x * CAR.run, 1700 * DT);
    if (p.early && c.on >= 0) { c.vy = -CAR.jump; c.on = -1; p.early = 0; this.say({ e: 'jump', x: c.x, y: c.y }); }
    if (now.fire && c.cd <= 0) {
      c.cd = CAR.cd;
      const x = c.x + c.face * 26 + c.ax * 104;
      const y = c.y - 104 + c.ay * 104;
      this.send('bullet', x, y, c.ax, c.ay, this.rng.range(-0.03, 0.03), CAR.speed, CAR.dmg, 8, 0.95);
      this.say({ e: 'shot', gun: 'car', x, y, ax: c.ax, ay: c.ay });
    }
    if (bomb) this.lob(p, c.x + c.face * 40, c.y - 150, c.face, now.y);
  }
  private car(): void {
    const s = this.s;
    const { car: c } = s;
    const p = this.driver() ?? s.p;
    if (!c.there) return;
    c.cd = Math.max(0, c.cd - DT);
    c.safe = Math.max(0, c.safe - DT);
    if (!p.car) c.vx = toward(c.vx, 0, 2000 * DT);
    const falls = !p.car && c.on < 0;
    moveBody(s.pieces, c, DT, { ...HOW, step: CAR.step });
    if (p.car) {
      this.keepIn(c, 130);
      const end = this.carEnd();
      if (c.x > end) { c.x = end; c.vx = Math.min(0, c.vx); }
      p.x = c.x;
      p.y = c.y - 66;
      p.on = -1;
      p.sx = c.x;
      p.sy = c.y;
      p.steps = 0;
      for (const f of s.foes) {
        if (f.hp <= 0 || f.ram > s.tick || Math.abs(f.x - c.x) > (c.w + f.w) / 2 - 12 || f.y < c.y - c.h || f.y - f.h > c.y) continue;
        if (Math.abs(c.vx) < 60 && c.vy <= 0) continue;
        f.ram = s.tick + CAR.ramEvery * HZ;
        this.wound(f, CAR.ram);
      }
      for (const t of s.things) if (Math.abs(t.x - c.x) < c.w / 2 + 30 && Math.abs(t.y - c.y) < 90) this.smash(t, 99);
    } else if (falls && c.y > LEVEL.pit) c.there = false;
    if (c.fuse > 0 && (c.fuse -= DT) <= 0) {
      if (p.car) { this.leave(p); p.safe = SAFE.hurt; }
      c.there = false;
      this.say({ e: 'blast', x: c.x, y: c.y - 60, r: 190, good: true });
      for (const f of s.foes) if (hyp(f.x - c.x, f.y - 50 - c.y + 60) < 210) this.wound(f, 90);
    }
    if (c.x < s.cam - 260) c.there = false;
  }
  /** The mouse can't get over the gap. */
  carEnd(): number {
    const keys = this.s.pieces.filter((q) => q.look === 'key' && q.x + q.w > this.s.car.x - 200).sort((a, b) => a.x - b.x);
    let end = keys[0].x + keys[0].w;
    for (const k of keys) { if (k.x > end + 5) break; end = k.x + k.w; }
    return end - CAR.w / 2 + 20;
  }
  private hurtCar(): void {
    const c = this.s.car;
    if (c.safe > 0 || c.fuse > 0) return;
    c.hp--;
    c.safe = 0.9;
    this.say({ e: 'hurt', x: c.x, y: c.y - 60, car: true, who: this.all.findIndex((p) => p.car) });
    if (c.hp <= 0) { c.hp = 0; c.fuse = 2; }
  }

  // ---- the view and who comes into it ------------------------------------------------------------------------------
  private stop(): number {
    const s = this.s;
    if (s.fight >= 0) return LEVEL.fights[s.fight].stop;
    if (s.boss.on) return LEVEL.boss.stop;
    return LEVEL.width;
  }
  private look(): void {
    const s = this.s;
    const x = this.lead.x;
    const up = this.up;
    // In a fight or before the printer the view stops where it is wanted, even if it has to come up slowly.
    let want = Math.min(x - s.view.w * (up.length > 1 ? 0.5 : 0.36), this.stop() - s.view.w);
    // It waits for whoever is behind, but not for long: then they are brought along.
    if (up.length > 1) for (const p of up) {
      const waits = p.x - 70 < want && want > s.cam + 1;
      p.lag = waits && !p.out ? (p.lag ?? 0) + DT : 0;
      if (waits) want = Math.max(s.cam, Math.min(want, p.x - 70));
      if (p.lag > 5) { if (p.car) this.leave(p); p.lag = 0; p.sx = x - 60; this.toGround(p); p.safe = SAFE.back; this.say({ e: 'back', x: p.x, y: p.y }); }
    }
    // The printer is not to be half out of the picture.
    if (s.boss.on) want = LEVEL.boss.stop - s.view.w;
    if (want > s.cam) s.cam = Math.min(want, s.cam + Math.max(7, (want - s.cam) * 0.12));
    s.cam = clamp(s.cam, 0, LEVEL.width - s.view.w);
    if (!s.forked && x > LEVEL.fork.x - 250) { s.forked = true; this.say({ e: 'fork', x, y: 0 }); }
  }
  private make(kind: FoeId, x: number, y: number, fight: boolean, face = -1): Foe {
    const w = FOES[kind];
    const f: Foe = { id: this.s.nextId++, kind, x, y, vx: 0, vy: 0, w: w.w, h: w.h, on: -1, drop: -1, hp: w.hp, face, doing: 'walk', t: 0, cd: this.rng.range(0.5, 1.4), flash: 0, fight, ram: 0, phase: this.rng.range(0, 6) };
    this.s.foes.push(f);
    return f;
  }
  /** More foes, from both edges of the view. For the rules of a mod. */
  call(kind: FoeId, n: number): void {
    const { cam, view } = this.s;
    for (let i = 0; i < n; i++) { const right = i % 2 === 0, x = right ? cam + view.w + 60 + i * 40 : cam - 60 - i * 40; this.make(kind, x, kind === 'bell' ? LEVEL.ground - 430 : this.groundAt(clamp(x, 20, LEVEL.width - 20)) - 4, false, right ? -1 : 1); }
  }
  private arrive(): void {
    const s = this.s;
    const right = s.cam + s.view.w;
    LEVEL.posts.forEach((q, i) => {
      if (s.posted[i] || q.x > right + 90) return;
      s.posted[i] = true;
      this.make(q.foe, q.x, q.y === undefined ? this.groundAt(q.x) : LEVEL.ground - q.y, false);
    });
    const next = LEVEL.fights[s.fought];
    if (s.fight < 0 && next && right >= next.stop - 10) { s.fight = s.fought; s.wave = 0; s.coming = structuredClone(next.waves[0]); }
    if (s.fight >= 0) {
      for (const c of s.coming) c[2] -= DT;
      for (const c of s.coming.filter((q) => q[2] <= 0)) {
        const x = c[1] > 0 ? right + 60 : s.cam - 60;
        this.make(c[0], x, c[0] === 'bell' ? LEVEL.ground - 430 : this.groundAt(clamp(x, 20, LEVEL.width - 20)) - 4, true, -c[1]);
      }
      s.coming = s.coming.filter((q) => q[2] > 0);
      const left = s.foes.filter((f) => f.fight && f.hp > 0).length + s.coming.length;
      const waves = LEVEL.fights[s.fight].waves;
      if (s.wave + 1 < waves.length ? left <= 1 : left === 0) {
        if (++s.wave < waves.length) s.coming.push(...structuredClone(waves[s.wave]));
        else { s.fight = -1; s.fought++; this.say({ e: 'go', x: right, y: 300 });
          // Whoever had no life left is back for the next stretch.
          for (const p of this.all) if (p.lost && !p.gone) { p.lost = false; this.fresh(p); p.sx = this.lead.sx; this.toGround(p); this.say({ e: 'back', x: p.x, y: p.y }); }
        }
      }
    }
    if (!s.boss.on && s.boss.hp > 0 && this.lead.x > LEVEL.boss.stop - s.view.w + 160) {
      Object.assign(s.boss, { on: true, x: LEVEL.boss.stop + BOSS.w * 0.7, y: LEVEL.ground, doing: 'come', t: 0 });
      this.say({ e: 'boss', x: s.boss.x, y: s.boss.y });
    }
  }

  // ---- foes --------------------------------------------------------------------------------------------------------
  /** Where a player can be hit. */
  target(p = this.s.p): { x: number; y: number; w: number; h: number; car: boolean } {
    const { car: c } = this.s;
    if (p.car) return { x: c.x - c.w / 2 + 14, y: c.y - c.h, w: c.w - 28, h: c.h, car: true };
    const h = p.low ? BODY.low : BODY.h;
    return { x: p.x - 23, y: p.y - h + 6, w: 46, h: h - 8, car: false };
  }
  private strike(p: Player): void { if (p.car) this.hurtCar(); else this.hurt(p); }
  /** Only a few aim at once, so that there is always a way out. */
  private mayAim(): boolean { return this.s.foes.filter((f) => f.doing === 'aim' || f.doing === 'open').length < this.rules().aims + this.all.length - 1; }

  private foe(f: Foe): void {
    const s = this.s;
    const p = this.prey(f.x);
    const w = FOES[f.kind];
    f.flash = Math.max(0, f.flash - DT);
    f.cd -= DT;
    f.t += DT;
    const dx = p.x - f.x;
    const far = Math.abs(dx);
    const inView = f.x > s.cam - 20 && f.x < s.cam + s.view.w + 20;
    if (f.kind === 'bell') {
      f.phase += DT;
      const wantX = p.x + Math.sin(f.phase * 1.3) * 210;
      const wantY = Math.min(p.y - 330, LEVEL.ground - 330) + Math.sin(f.phase * 2.3) * 28;
      if (inView || f.x > p.x || f.fight) {
        f.vx = toward(f.vx, clamp((wantX - f.x) * 2, -w.speed, w.speed), 420 * DT);
        f.vy = toward(f.vy, clamp((wantY - f.y) * 2, -150, 150), 420 * DT);
      }
      f.x += f.vx * DT;
      f.y += f.vy * DT;
      f.face = Math.sign(dx) || 1;
      if (f.cd <= 0 && far < 130 && inView && !p.out) {
        f.cd = this.rng.range(1.5, 2.2) * this.rules().wait;
        fire(s.shots, { kind: 'badge', side: 1, dmg: 1, x: f.x, y: f.y - 8, vx: f.vx * 0.3, vy: 60, g: 620, r: 15, t: 5 });
        this.say({ e: 'aim', x: f.x, y: f.y });
      }
      return;
    }
    // What it stands on may end here.
    const ahead = (d: number) => { const x = f.x + d * (f.w / 2 + 22); return s.pieces.some((q) => x >= q.x && x <= q.x + q.w && topAt(q, x) > f.y - 140 && topAt(q, x) < f.y + 160); };
    let go = 0;
    const slapNear = SLAP.near + (p.car ? 90 : 0);
    const level = Math.abs(p.y - f.y) < 90;
    switch (f.doing) {
      case 'walk': {
        const turn = f.kind === 'wall' ? 0.9 : 0.25;
        if (Math.sign(dx) !== f.face && far > 12) { f.phase -= DT / turn; if (f.phase < 0) { f.face = Math.sign(dx); f.phase = 1; } } else f.phase = 1;
        if (p.out > 0) break;
        if (f.kind === 'timer') {
          go = f.face;
          if (far < TIMER.near + (p.car ? 70 : 0) && Math.abs(p.y - f.y) < 150) { f.doing = 'count'; f.t = 0; this.say({ e: 'aim', x: f.x, y: f.y }); }
          break;
        }
        if (far < slapNear && level && !p.car) { f.doing = 'slap'; f.t = 0; break; }
        const stand = f.kind === 'scrap' ? 0 : f.kind === 'wall' ? 190 : 330 + (f.id % 4) * 60;
        if (far > stand || !inView) go = f.face;
        if (f.kind === 'scrap') { if (f.on >= 0 && f.cd <= 0) { f.vy = -430; f.on = -1; f.cd = 0.75; } break; }
        // Not from the very edge: on a phone the right thumb is there.
        if (f.cd <= 0 && inView && f.x < s.cam + s.view.w * 0.88 && f.on >= 0 && far < 900) {
          if (this.mayAim()) { f.doing = f.kind === 'wall' ? 'open' : 'aim'; f.t = 0; this.say({ e: 'aim', x: f.x, y: f.y }); } else f.cd = 0.4;
        }
        break;
      }
      case 'aim':
        if (f.t < 0.55) break;
        this.spit(f, 0, 330);
        f.doing = 'walk';
        f.cd = this.rng.range(1.7, 2.9) * this.rules().wait;
        break;
      case 'open':
        // The wall comes down, and then it fires three.
        if (f.t > 0.65 && f.t - DT <= 0.65) for (const a of [-0.24, 0, 0.24]) this.spit(f, a, 300);
        if (f.t > 1.5) { f.doing = 'walk'; f.cd = this.rng.range(2.2, 3.2) * this.rules().wait; }
        break;
      case 'slap':
        if (f.t < SLAP.wait) break;
        if (Math.abs(p.x - f.x) < SLAP.near + 22 && (p.x - f.x) * f.face > -20 && Math.abs(p.y - f.y) < 80) this.strike(p);
        f.doing = 'walk';
        f.cd = Math.max(f.cd, 0.9);
        f.vx = -f.face * 120;
        break;
      case 'count':
        if (f.t < TIMER.wait) break;
        f.hp = 0;
        this.blast(f.x, f.y - 44, TIMER.blast, 40, false);
        return;
    }
    const jumpy = go && f.on >= 0;
    f.vx = toward(f.vx, go && ahead(go) ? go * w.speed : 0, 1500 * DT);
    const hit = moveBody(s.pieces, f, DT, HOW);
    if (jumpy && hit === go) { f.vy = -780; f.on = -1; }
    if (f.on < 0 && go && f.vy < 200) f.vx = go * Math.max(w.speed, 150);
  }
  private spit(f: Foe, turn: number, speed: number): void {
    const p = this.prey(f.x);
    const x = f.x + f.face * 62;
    // At the height of a head, so that one can duck under it.
    const y = f.y - 66;
    let a = f.face > 0 ? 0 : Math.PI;
    const up = Math.atan2(p.y - 60 - y, Math.abs(p.x - x) + 1);
    if (Math.abs(p.y - f.y) > 75) a = f.face > 0 ? clamp(up, -1.1, 1.1) : Math.PI - clamp(up, -1.1, 1.1);
    a += turn;
    const v = speed * this.rules().shot;
    fire(this.s.shots, { kind: 'ball', side: 1, dmg: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 11, t: 5 });
    this.say({ e: 'spark', x, y });
  }

  private wound(f: Foe, dmg: number): void {
    if (f.hp <= 0) return;
    f.hp -= dmg / this.tough(0.35);
    f.flash = 0.09;
    if (f.hp > 0) return;
    const s = this.s;
    const score = FOES[f.kind].score;
    s.score += score;
    s.kills++;
    this.all[this.by].own += score;
    this.say({ e: 'dead', kind: f.kind, x: f.x, y: f.y - f.h / 2, score });
  }

  // ---- what flies ------------------------------------------------------------------------------------------------------
  private flown(q: Shot, x0: number, y0: number): void {
    const s = this.s;
    if (q.kind === 'rocket') { const v = hyp(q.vx, q.vy); const k = Math.min(GUNS.rocket.top, v + GUNS.rocket.more * DT) / v; q.vx *= k; q.vy *= k; }
    if (q.kind === 'plane' && q.t > 3.4) {
      // Paper planes lean towards the player for a while.
      const t = this.target(this.prey(q.x));
      const a = Math.atan2(t.y + t.h / 2 - q.y, t.x + t.w / 2 - q.x);
      const at = Math.atan2(q.vy, q.vx);
      const d = Math.atan2(Math.sin(a - at), Math.cos(a - at));
      const v = hyp(q.vx, q.vy);
      const b = at + clamp(d, -1.1 * DT, 1.1 * DT);
      q.vx = Math.cos(b) * v;
      q.vy = Math.sin(b) * v;
    }
    let end = 1;
    let what: (() => void) | null = null;
    const nearer = (k: number, then: () => void) => { if (k >= 0 && k <= end) { end = k; what = then; } };
    if (q.kind !== 'wave') nearer(sweepGround(s.pieces, x0, y0, q.x, q.y, q.r * 0.5, q.g > 0), () => { this.say({ e: 'spark', x: q.x, y: q.y }); });
    if (q.side === 0) {
      this.by = q.by ?? 0;
      for (const f of s.foes) {
        if (f.hp <= 0) continue;
        const k = sweep(x0, y0, q.x, q.y, q.r, f.x - f.w / 2, f.y - f.h, f.w, f.h);
        if (k < 0) continue;
        nearer(k, () => {
          // A wall that is up stops whatever comes from the front, unless it explodes.
          if (f.kind === 'wall' && f.doing !== 'open' && q.vx * f.face < 0 && q.kind !== 'rocket' && q.kind !== 'bomb') this.say({ e: 'block', x: q.x, y: q.y });
          else { if (q.kind !== 'bomb') this.wound(f, q.dmg); this.say({ e: 'spark', x: q.x, y: q.y }); }
        });
      }
      for (const t of s.things) nearer(sweep(x0, y0, q.x, q.y, q.r, t.x - 42, t.y - 84, 84, 84), () => { if (q.kind !== 'bomb') this.smash(t, q.dmg); this.say({ e: 'spark', x: q.x, y: q.y }); });
      for (const o of s.shots) if (o.live && o.side === 1 && o.kind === 'plane') nearer(sweep(x0, y0, q.x, q.y, q.r + 6, o.x - o.r, o.y - o.r, o.r * 2, o.r * 2), () => { o.live = false; s.score += 20; this.say({ e: 'spark', x: o.x, y: o.y }); });
      if (s.boss.on) {
        const hit = this.bossHit(x0, y0, q.x, q.y, q.r);
        if (hit) nearer(hit.k, () => { this.woundBoss(q.kind === 'bomb' ? BOMBS.dmg : q.dmg, hit.part, q.kind === 'bomb'); this.say({ e: hit.part === 'mouth' ? 'spark' : 'block', x: q.x, y: q.y }); });
      }
      if (q.x < s.cam - 60 || q.x > s.cam + s.view.w + 60) { q.live = false; return; }
    } else {
      for (const p of this.up) { const t = this.target(p); nearer(sweep(x0, y0, q.x, q.y, q.r * 0.7, t.x, t.y, t.w, t.h), () => { if (!p.out) this.strike(p); }); }
      if (q.x < s.cam - 200 || q.x > s.cam + s.view.w + 900) q.live = false;
    }
    if (!what) return;
    q.x = x0 + (q.x - x0) * end;
    q.y = y0 + (q.y - y0) * end;
    (what as () => void)();
    // Who can't be hurt just now is flown through.
    if (q.side === 1 && q.kind === 'wave') return;
    q.live = false;
    if (q.kind === 'bomb') this.blast(q.x, q.y, BOMBS.blast * HERO[this.all[q.by ?? 0].hero].blast, BOMBS.dmg, true);
    if (q.kind === 'rocket') this.blast(q.x, q.y, GUNS.rocket.blast, GUNS.rocket.dmg * 0.6, true);
    if (q.kind === 'ink') this.say({ e: 'broken', kind: 'ink', x: q.x, y: q.y });
  }
  private blast(x: number, y: number, r: number, dmg: number, good: boolean): void {
    const s = this.s;
    this.say({ e: 'blast', x, y, r, good });
    for (const f of s.foes) if (f.hp > 0 && hyp(Math.max(0, Math.abs(f.x - x) - f.w / 2), Math.max(0, Math.abs(f.y - f.h / 2 - y) - f.h / 2)) < r) this.wound(f, dmg);
    for (const t of s.things) if (hyp(t.x - x, t.y - 40 - y) < r + 20) this.smash(t, dmg);
    if (good) return;
    for (const p of this.up) { const t = this.target(p); if (hyp(Math.max(t.x - x, 0, x - t.x - t.w), Math.max(t.y - y, 0, y - t.y - t.h)) < r * 0.9) this.strike(p); }
  }

  // ---- what stands about, and what is in it ---------------------------------------------------------------------------------
  private smash(t: Thing, dmg: number): void {
    const s = this.s;
    if (t.hp <= 0) return;
    t.hp -= dmg;
    t.shake = 0.15;
    if (t.hp > 0) return;
    this.say({ e: 'broken', kind: t.kind, x: t.x, y: t.y - 40 });
    s.score += SCORE.broken;
    if (t.kind === 'folder') {
      s.saved.push(t.who);
      s.freed.push({ x: t.x, y: t.y, who: t.who, t: 0 });
      this.say({ e: 'freed', who: t.who, x: t.x, y: t.y });
      this.drop(t.gift || 'bombs', t.x + 55, t.y - 40);
    } else if (t.gift === 'folder') s.things.push({ id: s.nextId++, kind: 'folder', x: t.x, y: t.y, hp: 24, gift: 'rocket', who: t.who, shake: 0.3 });
    else if (t.gift) this.drop(t.gift, t.x, t.y - 40);
  }
  private drop(gift: Gift, x: number, y: number): void { this.s.items.push({ id: this.s.nextId++, gift, x, y, vy: -420, t: 0 }); }
  private gifts(): void {
    const s = this.s;
    const up = this.up;
    for (const t of s.things) t.shake = Math.max(0, t.shake - DT);
    for (const i of s.items) {
      i.t += DT;
      i.vy = Math.min(700, i.vy + 1500 * DT);
      const at = under(s.pieces, i.x, i.y - 2, 60 + i.vy * DT);
      i.y += i.vy * DT;
      if (at >= 0 && i.vy > 0) { const top = topAt(s.pieces[at], i.x) - 4; if (i.y >= top) { i.y = top; i.vy = 0; } }
      const near = (p: Player) => p.out <= 0 && (p.car ? Math.abs(i.x - p.x) < 150 && Math.abs(i.y - s.car.y) < 130 : Math.abs(i.x - p.x) < 58 && Math.abs(i.y - 30 - (p.y - 45)) < 80);
      const p = i.t < 0.25 ? undefined : up.find(near);
      if (!p) continue;
      this.take(p, i.gift);
      this.say({ e: 'got', gift: i.gift, x: i.x, y: i.y - 40 });
      i.gift = '';
    }
    s.items = s.items.filter((i) => i.gift && i.y < LEVEL.pit && i.x > s.cam - 100);
  }
  private take(p: Player, g: Gift): void {
    const s = this.s;
    if (g === 'bombs') p.bombs = Math.min(BOMBS.most, p.bombs + BOMBS.more);
    else if (g === 'heart') { if (p.hearts < this.rules().hearts) p.hearts++; else s.score += 300; if (p.car) s.car.hp = Math.min(CAR.hp, s.car.hp + 1); }
    else if (g && g !== 'folder') {
      if (p.gun === g) p.ammo = Math.min(GUNS[g].ammo * 2, p.ammo + GUNS[g].ammo);
      else { p.gun = g; p.ammo = GUNS[g].ammo; }
      p.cd = 0;
    }
  }

  // ---- the printer --------------------------------------------------------------------------------------------------------------
  /** Its mouth, wherever it stands. */
  mouth(): { x: number; y: number; w: number; h: number } { const b = this.s.boss; return { x: b.x - 255, y: b.y - 270, w: 300, h: 92 }; }
  private bossHit(x0: number, y0: number, x1: number, y1: number, r: number): { k: number; part: 'mouth' | 'shell' } | null {
    const b = this.s.boss;
    if (!b.on || b.doing === 'dead') return null;
    const m = this.mouth();
    if (b.doing === 'jam') { const k = sweep(x0, y0, x1, y1, r + 10, m.x - 30, m.y - 12, m.w, m.h + 24); if (k >= 0) return { k, part: 'mouth' }; }
    const k = sweep(x0, y0, x1, y1, r, b.x - BOSS.w / 2 + 6, b.y - 480, BOSS.w, 320);
    if (k >= 0) return { k, part: 'shell' };
    const l = sweep(x0, y0, x1, y1, r, b.x - BOSS.w / 2 + 20, b.y - 170, 70, 170);
    return l >= 0 ? { k: l, part: 'shell' } : null;
  }
  private woundBoss(dmg: number, part: 'mouth' | 'shell', bomb: boolean): void {
    const s = this.s;
    const b = s.boss;
    if (b.doing === 'come' || b.doing === 'dead') return;
    b.hp -= (dmg / this.tough(0.7)) * (part === 'mouth' ? (bomb ? BOSS.bomb : BOSS.mouth) : BOSS.shell);
    b.flash = 0.08;
    if (b.hp > 0) return;
    b.hp = 0;
    b.doing = 'dead';
    b.t = 0;
    s.score += SCORE.boss + s.saved.length * SCORE.saved;
    for (const q of s.shots) if (q.side) q.live = false;
    for (const f of s.foes) this.wound(f, 999);
    s.phase = 'won';
    s.left = 4;
    for (const p of this.all) p.safe = 99;
    this.say({ e: 'won', x: b.x, y: b.y });
  }
  private boss(): void {
    const s = this.s;
    const b = s.boss;
    if (!b.on) return;
    b.t += DT;
    b.since += DT;
    b.flash = Math.max(0, b.flash - DT);
    const G = LEVEL.ground;
    const home = LEVEL.boss.stop - BOSS.w / 2 - 20;
    const angry = b.hp < BOSS.hp * 0.5;
    const p = this.up[b.n % this.up.length] ?? s.p;
    if (b.doing !== 'dead' && b.doing !== 'come' && (b.gift -= DT) <= 0) {
      // Something useful falls from the desk above now and then.
      b.gift = 15;
      const gifts: Gift[] = ['bombs', 'rapid', 'bombs', 'spread', 'heart', 'bombs', 'rocket'];
      s.items.push({ id: s.nextId++, gift: gifts[s.drops++ % gifts.length], x: s.cam + this.rng.range(140, Math.max(200, s.view.w - BOSS.w - 200)), y: G - 700, vy: 0, t: 0 });
    }
    const next = () => {
      const all = ['planes', 'scraps', 'ink', ...(angry ? ['stomp', 'stomp'] : [])].filter((k) => k !== b.last);
      // It jams after every third thing it does.
      b.n++;
      b.doing = b.n % 4 === 0 ? 'jam' : (this.rng.pick(all) as Boss['doing']);
      b.last = b.doing;
      b.t = 0;
      if (b.doing === 'jam') this.say({ e: 'jam', x: b.x, y: b.y });
    };
    const every = (secs: number, times: number, then: (i: number) => void, from = 0.5) => { for (let i = 0; i < times; i++) { const at = from + i * secs; if (b.t >= at && b.t - DT < at) then(i); } };
    const v = this.rules().shot;
    switch (b.doing) {
      case 'come':
        b.x = Math.max(home, b.x - 230 * DT);
        if (b.x <= home && b.t > 1) { b.doing = 'rest'; b.t = 0; }
        break;
      case 'rest': if (b.t > (angry ? 0.7 : 1.1) * this.rules().wait) next(); break;
      case 'planes':
        every(0.42, angry ? 5 : 4, (i) => {
          const a = Math.PI + 0.55 - i * 0.22;
          fire(s.shots, { kind: 'plane', side: 1, dmg: 1, x: b.x - 170, y: b.y - 500, vx: Math.cos(a) * 330 * v, vy: Math.sin(a) * 330 * v, r: 18, t: 5.5 });
          this.say({ e: 'aim', x: b.x - 170, y: b.y - 500 });
        });
        if (b.t > 3) { b.doing = 'rest'; b.t = 0; }
        break;
      case 'scraps':
        every(0.5, angry ? 4 : 3, () => {
          if (s.foes.length >= 6) return;
          const m = this.mouth();
          const f = this.make('scrap', m.x - 10, m.y + 80, false);
          f.vx = -this.rng.range(240, 420);
          f.vy = -340;
          this.say({ e: 'aim', x: m.x, y: m.y });
        });
        if (b.t > 2.8) { b.doing = 'rest'; b.t = 0; }
        break;
      case 'ink':
        // Three blobs, one on the player and one to each side of it. Standing still between two is safe.
        every(1.05, angry ? 3 : 2, () => {
          for (const off of [-230, 0, 230]) {
            const T = 1.15 / v;
            const g = 1300;
            const [x, y] = [b.x - 200, b.y - 330];
            fire(s.shots, { kind: 'ink', side: 1, dmg: 1, x, y, vx: (p.x + off - x) / T, vy: (G - 20 - y - (g * T * T) / 2) / T, g, r: 17, t: 4 });
          }
          this.say({ e: 'aim', x: b.x - 200, y: b.y - 330 });
        });
        if (b.t > (angry ? 4 : 3)) { b.doing = 'rest'; b.t = 0; }
        break;
      case 'jam': if (b.t > BOSS.jam) { b.doing = 'rest'; b.t = 0; } break;
      case 'stomp':
        // Up, down, and a wave along the keys to jump over.
        if (b.t < 0.6) break;
        if (b.t - DT < 0.6) b.vy = -620;
        b.vy += 1900 * DT;
        b.y = Math.min(G, b.y + b.vy * DT);
        if (b.y >= G && b.vy > 0) {
          b.vy = 0;
          b.doing = 'rest';
          b.t = 0;
          fire(s.shots, { kind: 'wave', side: 1, dmg: 1, x: b.x - 270, y: G - 18, vx: -470 * v, vy: 0, r: 22, t: 4 });
          this.say({ e: 'stomp', x: b.x - 200, y: G });
        }
        break;
      case 'dead': break;
    }
  }
}
