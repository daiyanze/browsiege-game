// The rules. They know nothing of the page, use no clock but `step` and no chance but the seed, and the
// whole state `s` is plain data: saved and read again it goes on exactly the same. Heroes, friends
// played by the computer too, act only through an Input, so that later others can join over a network.
import { apart, spread, type Spot } from './base/ground';
import { feed, newPad, take, type Pad } from './base/pad';
import { Rng } from '../engine/rng';
import { friend, newMind, type Mind } from './bots';
import { AIR, BAG, BOSS, BURST, CHAIN, COFFEE, CUT, DEPTH, DOWN, DROP, ENERGY, FOE, FORWARD, FRIEND, GRAVITY, HEROES, HZ, ITEMS, JUMP, LAG, LENGTH, LEVELS, RUN, RUSH, SIDEWAYS, START, STATS, STRETCHES, TRICKS, TRIES, UP, VIDEO, WIDE, left, type Blow, type FoeId, type HeroId, type ItemId, type Swing, type Trick } from './data';
import { foe } from './foes';
import { motion, reaches } from './moves';

/** x to the right, y towards the camera. */
export interface Input { x: number; y: number; hit: boolean; jump: boolean; trick: boolean; item: boolean; swap: boolean }
export const idle = (): Input => ({ x: 0, y: 0, hit: false, jump: false, trick: false, item: false, swap: false });

export type Do =
  // heroes
  | 'free' | 'chain' | 'air' | 'rush' | 'forward' | 'up' | 'down' | 'burst' | 'use'
  // everybody
  | 'hurt' | 'thrown' | 'lie' | 'rise' | 'out'
  // foes; `wind` shows what is coming, `strike` is it, `rest` is after it
  | 'wind' | 'strike' | 'rest' | 'dazed' | 'restart';
/** `t` counts ticks. What `n`, `x` and `y` mean depends on what is done. */
export interface Act { do: Do; t: number; n: number; x: number; y: number; hit: number[] }

export interface Body extends Spot {
  id: number; team: 0 | 1; kind: HeroId | FoeId; human: boolean;
  vx: number; vy: number; vz: number; face: number;
  hp: number; max: number; act: Act;
  /** Ticks of standing still at the moment of a hit. */
  lag: number;
  safe: number;
  /** Hits taken without touching the ground. */
  air: number;
  /** Hits in short succession; the third throws a hero down. */
  hurts: number; hurtAt: number;
  energy: number; guard: number; running: boolean;
  /** Has come in from outside and is kept in from now on. */
  inside: boolean;
  /** A timer that was started: ticks left, or 0. */
  fuse: number;
  lastBy: number;
  pad: Pad; mind: Mind;
}
export type Thing = Spot & { id: number; t: number; vx: number; by: number; hit: number[] } & ({ kind: 'note' } | { kind: 'key'; back: boolean } | { kind: 'hook'; from: number } | { kind: 'item'; item: ItemId; vz: number });

export type Ev =
  | { e: 'swing' | 'jump' | 'land' | 'trick' | 'burst' | 'out' | 'back' | 'fell' | 'empty' | 'wind' | 'lit' | 'dazed' | 'restart' | 'rolled' | 'note' | 'leap'; id: number }
  | { e: 'move'; id: number; trick: Trick }
  | { e: 'hit'; id: number; by: number; x: number; y: number; z: number; dmg: number; big: boolean }
  | { e: 'gone'; id: number; kind: FoeId; x: number; y: number; z: number }
  | { e: 'boom'; what: 'slam' | 'timer' | 'boss' | 'restart'; x: number; y: number; r: number }
  | { e: 'took' | 'used' | 'full'; item: ItemId; id: number }
  | { e: 'locked' | 'cleared' | 'boss' | 'won' | 'lost' };

export interface State {
  tick: number; rng: number; nextId: number; level: number;
  over: '' | 'won' | 'lost'; ending: number;
  bodies: Body[]; things: Thing[];
  /** The stretch everybody is in or goes to next, and whether it is closed. */
  at: number; locked: boolean; wave: number; wait: number;
  tries: number; bag: ItemId[]; laggy: number;
  combo: number; comboLeft: number;
  best: number; kills: number; moves: number; hurt: number;
}

export const EDGE = 42;
const blank = (): Act => ({ do: 'free', t: 0, n: 0, x: 0, y: 0, hit: [] });
export const isHero = (b: Body): boolean => b.team === 0;
export const sizeOf = (b: Body): { w: number; h: number } => (b.team === 0 ? STATS[b.kind as HeroId] : FOE[b.kind as FoeId]);
/** On its feet and not thrown about. */
export const stands = (b: Body): boolean => !['thrown', 'lie', 'rise', 'out'].includes(b.act.do);
const DT = 1 / HZ;
const toward = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

export class Sim {
  s: State;
  events: Ev[] = [];
  rng: Rng;

  /** `team` are the heroes from the left; the first is the player's. With `auto` the computer plays that one too, that well, 0 to 1. */
  constructor(seed: number, team: HeroId[], level = 1, auto = -1) {
    this.rng = new Rng(seed);
    this.s = { tick: 0, rng: 0, nextId: 1, level, over: '', ending: 0, bodies: [], things: [], at: 0, locked: false, wave: -1, wait: 0, tries: TRIES, bag: ['coffee'], laggy: 0, combo: 0, comboLeft: 0, best: 0, kills: 0, moves: 0, hurt: 0 };
    team.forEach((kind, i) => {
      const b = this.body(0, kind, 260 - i * 90, [170, 90, 260][i % 3]);
      b.human = i === 0 && auto < 0;
      b.mind.skill = i === 0 ? Math.max(0, auto) : 0.55;
      b.mind.leads = i === 0;
      b.energy = 50;
    });
    STRETCHES.forEach((st, i) => { for (const [x, y] of st.boxes) this.body(1, 'box', left(i) + x, y); });
    this.s.rng = this.rng.state;
  }
  /** Carries on from a saved state. */
  static from(s: State): Sim {
    const sim = new Sim(0, []);
    sim.s = s;
    sim.rng.state = s.rng;
    return sim;
  }

  get me(): Body { return this.s.bodies[0]; }
  get hard(): (typeof LEVELS)[number] { return LEVELS[this.s.level]; }
  heroes(): Body[] { return this.s.bodies.filter((b) => b.team === 0 && b.act.do !== 'out'); }
  /** Foes to be fought, without the things that only stand about. */
  foes(): Body[] { return this.s.bodies.filter((b) => b.team === 1 && b.kind !== 'box' && b.act.do !== 'out' && b.hp > 0); }
  find(id: number): Body | undefined { return this.s.bodies.find((b) => b.id === id); }
  /** Where the way is closed to the left and right just now. */
  bounds(): [number, number] {
    const s = this.s;
    return s.locked ? [left(s.at), left(s.at) + WIDE] : [s.at ? left(s.at - 1) : 0, left(s.at) + WIDE];
  }

  body(team: 0 | 1, kind: HeroId | FoeId, x: number, y: number, z = 0): Body {
    const hp = team === 0 ? STATS[kind as HeroId].hp : Math.round(FOE[kind as FoeId].hp * (kind === 'box' ? 1 : this.hard.hp));
    const b: Body = { id: this.s.nextId++, team, kind, human: false, x, y, z, vx: 0, vy: 0, vz: 0, face: team === 0 ? 1 : -1, hp, max: hp, act: blank(), lag: 0, safe: 0, air: 0, hurts: 0, hurtAt: 0, energy: 0, guard: 0, running: false, inside: team === 0 || kind === 'box', fuse: 0, lastBy: 0, pad: newPad(), mind: newMind() };
    this.s.bodies.push(b);
    return b;
  }
  begin(b: Body, what: Do, n = 0, x = 0, y = 0): void { b.act = { do: what, t: 0, n, x, y, hit: [] }; }

  // ---- one tick --------------------------------------------------------------------------------
  step(input: Input = idle()): void {
    const s = this.s;
    this.events = [];
    s.tick++;
    if (s.over) { if (s.ending > 0) s.ending--; }
    else this.way();
    if (s.laggy > 0) s.laggy--;
    if (s.comboLeft > 0 && --s.comboLeft === 0) s.combo = 0;
    // Everybody decides on what they see before anybody moves.
    const all = new Map(s.bodies.filter(isHero).map((b) => [b.id, b.human ? input : friend(this, b)]));
    for (const b of [...s.bodies]) {
      if (b.team === 0) this.hero(b, s.over === 'won' ? idle() : all.get(b.id)!);
      // Lag lets foes have only every other tick, or so.
      else if (!s.laggy || s.tick % 5 < 2 || b.act.do === 'thrown') this.other(b);
    }
    spread(s.bodies.filter((b) => stands(b) && b.kind !== 'boss'), (b) => sizeOf(b).w * (b.team ? 0.86 : 0.55), (b) => b.kind === 'box' || ['forward', 'rush', 'strike'].includes(b.act.do));
    const [l, r] = this.bounds();
    for (const b of s.bodies) {
      if (b.y < 0) b.y = 0; else if (b.y > DEPTH) b.y = DEPTH;
      if (!b.inside) { b.inside = b.x > l + EDGE && b.x < r - EDGE; continue; }
      if (b.kind === 'box') continue;
      if (b.x < l + EDGE) { b.x = l + EDGE; if (b.act.do === 'thrown') b.vx = Math.abs(b.vx) * 0.4; } else if (b.x > r - EDGE) { b.x = r - EDGE; if (b.act.do === 'thrown') b.vx = -Math.abs(b.vx) * 0.4; }
    }
    for (const t of [...s.things]) this.thing(t);
    s.things = s.things.filter((t) => t.t > 0);
    s.bodies = s.bodies.filter((b) => b.team === 0 || b.act.do !== 'out' || b.act.t < 1);
    s.rng = this.rng.state;
  }

  // ---- the way: stretches that close, and who comes ----------------------------------------------
  private way(): void {
    const s = this.s;
    const st = STRETCHES[s.at];
    if (!s.locked) {
      if (this.me.x < left(s.at) + WIDE * 0.36) return;
      s.locked = true;
      s.wave = -1;
      s.wait = 20;
      this.events.push({ e: 'locked' });
      // Friends who were left behind come along.
      for (const b of this.heroes()) if (b.x < left(s.at) + EDGE) b.x = left(s.at) + EDGE;
      return;
    }
    if (this.foes().length > (s.wave === st.waves.length - 1 ? 0 : 1)) return;
    if (s.wait-- > 0) return;
    if (s.wave < st.waves.length - 1) {
      s.wave++;
      s.wait = 30;
      for (const [kind, n, from] of st.waves[s.wave]) this.arrive(kind, n, from);
      if (s.at === STRETCHES.length - 1) this.events.push({ e: 'boss' });
      return;
    }
    if (s.at === STRETCHES.length - 1) { s.over = 'won'; s.ending = 150; this.events.push({ e: 'won' }); return; }
    s.locked = false;
    s.at++;
    this.events.push({ e: 'cleared' });
    // Whoever is down gets up for the next stretch.
    for (const b of s.bodies) if (b.team === 0 && !b.human && b.act.do === 'out') this.back(b, 0.5);
  }
  arrive(kind: FoeId, n: number, from: 'right' | 'left' | 'both' | 'top'): void {
    const [l, r] = [left(this.s.at), left(this.s.at) + WIDE];
    for (let i = 0; i < n; i++) {
      const y = this.rng.range(30, DEPTH - 20);
      if (from === 'top') {
        const near = Math.max(l + 200, Math.min(r - 200, this.me.x + (i % 2 ? -1 : 1) * this.rng.range(230, 480)));
        const b = this.body(1, kind, kind === 'boss' ? l + 1080 : near, kind === 'boss' ? 160 : y, 820 + i * 170);
        b.inside = true;
        this.begin(b, 'thrown', 1);
      } else {
        const right = from === 'right' || (from === 'both' && i % 2 === 0);
        const b = this.body(1, kind, right ? r + 90 + i * 60 : l - 90 - i * 60, y);
        b.face = right ? -1 : 1;
      }
    }
  }

  // ---- hits --------------------------------------------------------------------------------------
  /** Whether it hurt. `dir` is the way the other one is pushed. */
  strike(by: Body, o: Body, blow: Blow, dir: number, more = 1): boolean {
    const s = this.s;
    if (o.safe > 0 || o.hp <= 0 || ['lie', 'rise', 'out', 'restart'].includes(o.act.do)) return false;
    let dmg = blow.dmg * more;
    if (by.team === 0) dmg *= STATS[by.kind as HeroId].dmg * (by.human || by.mind.leads ? 1 : FRIEND.dmg);
    else if (o.team === 0) dmg *= this.hard.dmg * (o.human || o.mind.leads ? 1 : 0.7);
    // A long time in the air makes hits count for less, so that nothing can be kept up there for ever.
    if (o.air > 5) dmg *= 0.6;
    o.hp = Math.max(0, o.hp - dmg);
    o.lastBy = by.id;
    o.lag = blow.stop;
    by.lag = Math.max(by.lag, blow.stop);
    const big = blow.lift > 0;
    this.events.push({ e: 'hit', id: o.id, by: by.id, x: o.x - dir * 14, y: o.y, z: o.z + Math.min(sizeOf(o).h * 0.6, 120), dmg, big });
    if (by.team === 0) {
      by.energy = Math.min(ENERGY.full, by.energy + ENERGY.hit);
      if (by === this.me && o.kind !== 'box') { s.combo++; s.comboLeft = 120; s.best = Math.max(s.best, s.combo); }
    }
    if (o.team === 0) {
      o.energy = Math.min(ENERGY.full, o.energy + ENERGY.hurt);
      if (o === this.me) s.hurt += dmg;
      o.hurts = s.tick - o.hurtAt < 80 ? o.hurts + 1 : 1;
      o.hurtAt = s.tick;
    }
    if (o.kind === 'boss') {
      if (o.hp <= 0) { this.fall(o, dir, 200, 500); return true; }
      if (o.act.do !== 'dazed') {
        o.guard += dmg;
        if (o.guard >= BOSS.guard && o.act.do !== 'strike') { o.guard = 0; this.begin(o, 'dazed'); this.events.push({ e: 'dazed', id: o.id }); }
      }
      return true;
    }
    if (o.kind === 'box') return true;
    if (big || o.hp <= 0 || o.z > 4 || (o.team === 0 && o.hurts >= 3)) this.fall(o, dir, Math.max(blow.push, o.z > 4 ? 130 : 220), blow.lift || (o.z > 4 ? 330 : 340));
    else {
      this.begin(o, 'hurt', blow.stun);
      o.vx = dir * blow.push;
      o.vy = 0;
      if (o.team === 1) o.face = -dir;
    }
    return true;
  }
  private fall(o: Body, dir: number, push: number, lift: number): void {
    if (o.z > 4 || o.act.do === 'thrown') o.air++;
    this.begin(o, 'thrown');
    o.vx = dir * push;
    o.vy = 0;
    o.vz = lift * Math.max(0.45, 1 - o.air * 0.07);
    if (o.kind !== 'boss') o.face = -dir;
    o.z = Math.max(o.z, 1);
  }
  /** Everybody of the other side whom the blow touches, each once. */
  sweep(b: Body, blow: Blow, hit: number[], reach = 1, more = 1): number {
    let n = 0;
    const at = { ...blow.box, x: [blow.box.x[0], blow.box.x[1] * reach] as const };
    for (const o of this.s.bodies) {
      if (o.team === b.team || hit.includes(o.id)) continue;
      const { w, h } = sizeOf(o);
      if (!reaches(b, b.face, at, o, w * 0.7, h)) continue;
      if (this.strike(b, o, blow, b.face, more)) { hit.push(o.id); n++; }
    }
    return n;
  }
  /** Everybody of the other side around a place. */
  blast(b: Body, x: number, y: number, r: number, blow: Blow, high = 130, more = 1): number {
    let n = 0;
    for (const o of this.s.bodies) if (o.team !== b.team && o.z < high && apart(o, { x, y }) < r + sizeOf(o).w * 0.3 && this.strike(b, o, blow, Math.sign(o.x - x) || b.face, more)) n++;
    return n;
  }

  // ---- what everybody can be in -------------------------------------------------------------------
  /** Being hurt, thrown, on the ground and getting up. Says whether that was all for this tick. */
  suffer(b: Body): boolean {
    const a = b.act;
    if (a.do === 'hurt') {
      b.vx = toward(b.vx, 0, 700 * DT);
      b.x += b.vx * DT;
      if (++a.t >= a.n) this.begin(b, 'free');
      return true;
    }
    if (a.do === 'thrown') {
      a.t++;
      b.vz -= GRAVITY * (0.62 + b.air * 0.05) * DT;
      b.x += b.vx * DT;
      b.z += b.vz * DT;
      // Whoever is thrown hard takes others along.
      if (b.team === 1 && b.kind !== 'boss' && Math.abs(b.vx) > 300 && !a.n) for (const o of this.s.bodies) {
        if (o === b || o.team === 0 || o.kind === 'boss' || a.hit.includes(o.id) || o.z > 90 || b.z > 110 || !stands(o) || Math.abs(o.x - b.x) > 74 || Math.abs(o.y - b.y) > 34) continue;
        a.hit.push(o.id);
        const by = this.find(b.lastBy);
        if (by) { const lag = by.lag; this.strike(by, o, { dmg: 7, push: 240, lift: 280, stun: 0, stop: 3, box: AIR.box }, Math.sign(b.vx)); by.lag = lag; }
      }
      if (b.z > 0) return true;
      b.z = 0;
      this.events.push({ e: 'fell', id: b.id });
      if (a.n) { this.begin(b, b.kind === 'boss' ? 'rest' : 'free', 40); if (b.kind === 'boss') this.shock(b, b.x, b.y, BOSS.leap.r, BOSS.leap.blow, 'boss'); return true; }
      this.begin(b, 'lie');
      return true;
    }
    if (a.do === 'lie') {
      b.vx = toward(b.vx, 0, 1500 * DT);
      b.x += b.vx * DT;
      b.air = 0;
      a.t++;
      if (b.hp <= 0) { if (a.t >= (b.team === 0 ? 40 : 14)) this.gone(b); return true; }
      if (a.t >= (b.team === 0 ? 24 : 36)) { this.begin(b, 'rise'); b.hurts = 0; b.safe = b.team === 0 ? 55 : 12; }
      return true;
    }
    if (a.do === 'rise') { if (++a.t >= 14) this.begin(b, 'free'); return true; }
    return a.do === 'out';
  }
  shock(b: Body, x: number, y: number, r: number, blow: Blow, what: 'slam' | 'timer' | 'boss' | 'restart'): void {
    this.events.push({ e: 'boom', what, x, y, r });
    this.blast(b, x, y, r, blow);
  }
  gone(b: Body): void {
    const s = this.s;
    this.begin(b, 'out');
    if (b.team === 0) { this.events.push({ e: 'out', id: b.id }); if (b === this.me && s.tries <= 0 && !s.over) { s.over = 'lost'; s.ending = 120; this.events.push({ e: 'lost' }); } return; }
    const kind = b.kind as FoeId;
    b.act.t = 1;
    this.events.push({ e: 'gone', id: b.id, kind, x: b.x, y: b.y, z: b.z });
    if (kind === 'box') { this.drop(b, STRETCHES.flatMap((st, i) => st.boxes.map((q) => [left(i) + q[0], q[2]] as const)).find((q) => q[0] === b.x)?.[1] || ''); return; }
    s.kills++;
    if (kind === 'boss') for (const o of this.foes()) if (o !== b) { o.hp = 0; this.fall(o, Math.sign(o.x - b.x) || 1, 300, 500); }
    if (this.rng.next() < DROP) this.drop(b, this.rng.pick([...ITEMS, 'coffee']));
  }
  private drop(b: Body, item: ItemId | ''): void {
    if (item) this.s.things.push({ id: this.s.nextId++, kind: 'item', item, x: b.x, y: b.y, z: 40, vz: 420, vx: 0, t: 1500, by: 0, hit: [] });
  }
  private back(b: Body, share: number): void {
    b.hp = b.max * share;
    b.z = 0;
    b.air = b.hurts = 0;
    b.safe = 130;
    const [l, r] = this.bounds();
    if (b !== this.me) { b.x = Math.max(l + EDGE, Math.min(r - EDGE, this.me.x - 80)); b.y = this.me.y; }
    this.begin(b, 'free');
    this.events.push({ e: 'back', id: b.id });
  }

  // ---- heroes ----------------------------------------------------------------------------------------
  private hero(b: Body, now: Input): void {
    const s = this.s;
    const st = STATS[b.kind as HeroId];
    feed(b.pad, { x: now.x, y: now.y, down: (['hit', 'jump', 'trick', 'item', 'swap'] as const).filter((k) => now[k]) }, s.tick);
    if (b.safe > 0) b.safe--;
    if (b === this.me && take(b.pad, 'swap') && s.bag.length > 1) s.bag.push(s.bag.shift()!);
    if (b.act.do === 'out') {
      b.act.t++;
      if (s.over) return;
      if (b === this.me) { if (b.act.t >= 60 && s.tries > 0) { s.tries--; this.back(b, 1); b.energy = 100; this.shock(b, b.x, b.y, 330, { ...BURST.blow, dmg: 14 }, 'slam'); } }
      else if (b.act.t >= FRIEND.back) this.back(b, 0.5);
      return;
    }
    if (b.lag > 0) { b.lag--; return; }
    b.energy = Math.min(ENERGY.full, b.energy + ENERGY.idle * DT);
    if (this.suffer(b)) return;
    const a = b.act;
    a.t++;
    switch (a.do) {
      case 'free': this.free(b, now, st.walk); break;
      case 'chain': {
        // Two thumbs are never down at the very same moment: jump right after blow is still meant as both together.
        if (a.n === 0 && a.t < 7 && b.pad.early.jump) { this.burst(b); break; }
        const w = this.swing(b, CHAIN[a.n], st.reach, a.n < 3 ? 70 : 150);
        // The next blow of the row may begin while this one is still ending.
        if (a.t > w.live + 2 && this.tricks(b, now)) break;
        if (a.t > w.live + 3 && a.n < 3 && take(b.pad, 'hit')) { const n = a.n + 1; this.turn(b, now); this.begin(b, 'chain', n); this.events.push({ e: 'swing', id: b.id }); } else if (a.t >= w.end) this.begin(b, 'free');
        break;
      }
      case 'rush': { const w = this.swing(b, RUSH, st.reach, 0); b.vx = toward(b.vx, 0, 900 * DT); b.x += b.vx * DT; if (a.t >= w.end) this.begin(b, 'free'); break; }
      case 'air': this.fly(b, now, st.walk * 0.9); if (a.n) this.sweep(b, AIR, a.hit, st.reach); break;
      case 'up': { b.safe = Math.max(b.safe, a.t < 14 ? 1 : 0); const w = this.swing(b, UP, 1, 40); if (a.t >= w.end) this.begin(b, 'free'); break; }
      case 'down': {
        const wait = Math.round(DOWN.wait * st.slow);
        // A short hop, and then everything comes down.
        b.z = a.t < wait ? Math.sin((a.t / wait) * Math.PI) * 70 : 0;
        if (a.t === wait) { this.shock(b, b.x + b.face * 26, b.y, st.slam, DOWN, 'slam'); b.lag = 5; }
        if (a.t >= wait + DOWN.rest * st.slow) this.begin(b, 'free');
        break;
      }
      case 'burst': {
        b.safe = Math.max(b.safe, 2);
        if (a.t <= BURST.live && a.t % 3 === 0) for (const o of s.bodies) if (o.team === 1 && !a.hit.includes(o.id) && o.z < 200 && apart(o, b) < BURST.r && this.strike(b, o, BURST.blow, Math.sign(o.x - b.x) || 1)) a.hit.push(o.id);
        if (a.t >= BURST.live + BURST.rest) this.begin(b, 'free');
        break;
      }
      case 'use': if (a.t >= 16) this.begin(b, 'free'); break;
      case 'forward': this.forward(b, now); break;
    }
  }
  private turn(b: Body, now: Input): void { if (Math.abs(now.x) > 0.35) b.face = Math.sign(now.x); }

  private free(b: Body, now: Input, walk: number): void {
    // Without anybody around there is no reason to walk slowly.
    const alone = !this.s.locked && !this.foes().length;
    b.running = !!now.x && (b.pad.run === Math.sign(now.x) || (alone && Math.abs(now.x) > 0.9));
    const len = Math.hypot(now.x, now.y) || 1;
    const k = Math.min(1, len) / len;
    b.vx = now.x * k * walk * (b.running ? RUN : 1);
    b.vy = now.y * k * walk * SIDEWAYS;
    if (now.x) b.face = Math.sign(now.x);
    b.x += b.vx * DT;
    b.y += b.vy * DT;
    if (b.pad.early.hit && b.pad.early.jump) { this.burst(b); return; }
    if (this.tricks(b, now)) return;
    if (b === this.me && take(b.pad, 'item')) { this.use(b); return; }
    if (take(b.pad, 'jump')) { b.vz = JUMP; b.z = 1; this.begin(b, 'air'); this.events.push({ e: 'jump', id: b.id }); return; }
    if (take(b.pad, 'hit')) { this.begin(b, b.running ? 'rush' : 'chain'); if (b.running) b.vx = b.face * walk * 2; this.events.push({ e: 'swing', id: b.id }); }
  }
  private fly(b: Body, now: Input, walk: number): void {
    // Blow right after jump is still meant as both together.
    if (b.act.t < 6 && !b.act.n && b.pad.early.hit) { b.z = 0; this.burst(b); return; }
    if (!b.act.n && take(b.pad, 'hit')) { b.act.n = 1; b.act.t = 6; this.events.push({ e: 'swing', id: b.id }); }
    b.vx = toward(b.vx, now.x * walk * (b.running ? RUN : 1), 1600 * DT);
    b.vy = now.y * walk * 0.5;
    b.vz -= GRAVITY * DT;
    b.x += b.vx * DT;
    b.y += b.vy * DT;
    b.z += b.vz * DT;
    if (b.z <= 0) { b.z = 0; this.begin(b, 'free'); this.events.push({ e: 'land', id: b.id }); }
  }
  private burst(b: Body): void {
    take(b.pad, 'hit');
    take(b.pad, 'jump');
    b.hp = Math.max(1, b.hp - BURST.cost);
    this.begin(b, 'burst');
    this.events.push({ e: 'burst', id: b.id });
  }
  /** A trick, by its move and a blow, or by a direction and its own key. */
  private tricks(b: Body, now: Input): boolean {
    let what: Trick | null = null;
    let price = 1;
    if (b.pad.early.hit) { what = motion(b.pad, this.s.tick); price = ENERGY.move; }
    if (!what && b.pad.early.trick) { what = now.y < -0.35 ? 'up' : now.y > 0.35 ? 'down' : 'forward'; price = 1; }
    if (!what) return false;
    const cost = ENERGY.cost[what] * price;
    if (b.energy < cost) {
      // The blow itself still comes.
      if (take(b.pad, 'trick') && b === this.me) this.events.push({ e: 'empty', id: b.id });
      return false;
    }
    take(b.pad, 'hit');
    take(b.pad, 'trick');
    b.energy -= cost;
    this.turn(b, now);
    this.begin(b, what);
    if (price < 1) { if (b === this.me) this.s.moves++; this.events.push({ e: 'move', id: b.id, trick: what }); } else this.events.push({ e: 'trick', id: b.id });
    return true;
  }
  /** A blow in its three parts: getting ready, hitting, and getting back. Says when each ends. */
  private swing(b: Body, w: Swing, reach: number, lunge: number): { live: number; end: number } {
    const slow = STATS[b.kind as HeroId].slow;
    const wait = Math.round(w.wait * slow);
    const live = wait + w.live;
    const a = b.act;
    if (a.t <= wait) {
      b.x += b.face * lunge * DT;
      // Nobody can aim exactly in depth, so a blow leans a little towards whoever is near.
      const o = this.nearest(b, w.box.x[1] * reach + 60, 80);
      if (o) b.y += Math.max(-2.4, Math.min(2.4, o.y - b.y));
    } else if (a.t <= live) this.sweep(b, w, a.hit, reach);
    return { live, end: live + Math.round(w.rest * slow) };
  }
  /** Whoever is closest in front. */
  private nearest(b: Body, far: number, wide: number): Body | null {
    let best: Body | null = null;
    let least = Infinity;
    for (const o of this.s.bodies) {
      if (o.team === b.team || o.hp <= 0 || !stands(o) || Math.abs(o.y - b.y) > wide || (o.x - b.x) * b.face < -20 || (o.x - b.x) * b.face > far) continue;
      const d = apart(o, b);
      if (d < least) { least = d; best = o; }
    }
    return best;
  }

  private forward(b: Body, now: Input): void {
    const a = b.act;
    const s = this.s;
    if (b.kind === 'badger') { const w = this.swing(b, FORWARD.badger, 1, 60); if (a.t >= w.end) this.begin(b, 'free'); return; }
    if (b.kind === 'kangaroo') {
      const m = FORWARD.kangaroo;
      const k = Math.floor((a.t - m.wait) / m.every);
      if (k < m.punches) { b.x += b.face * m.speed * DT; b.y += now.y * 90 * DT; }
      if (k >= 0 && k < m.punches && (a.t - m.wait) % m.every === 0) { this.sweep(b, k === m.punches - 1 ? m.last : m.each, []); b.lag = Math.min(b.lag, 1); this.events.push({ e: 'swing', id: b.id }); }
      if (a.t >= m.wait + m.punches * m.every + m.rest) this.begin(b, 'free');
      return;
    }
    if (b.kind === 'gorilla') {
      const m = FORWARD.gorilla;
      if (a.t === m.wait) s.things.push({ id: s.nextId++, kind: 'key', x: b.x + b.face * 60, y: b.y, z: 56, vx: b.face * m.speed, t: m.life, back: false, by: b.id, hit: [] });
      if (a.t >= m.wait + m.rest) this.begin(b, 'free');
      return;
    }
    const m = FORWARD.fox;
    if (a.t === m.wait) s.things.push({ id: s.nextId++, kind: 'hook', x: b.x + b.face * 50, y: b.y, z: 60, vx: b.face * m.speed, t: 90, from: b.x, by: b.id, hit: [] });
    if (a.t > m.wait && !s.things.some((t) => t.kind === 'hook' && t.by === b.id)) { if (++a.n >= m.rest) this.begin(b, 'free'); }
  }

  private use(b: Body): void {
    const s = this.s;
    const item = s.bag.shift();
    if (!item) return;
    this.begin(b, 'use');
    this.events.push({ e: 'used', item, id: b.id });
    if (item === 'coffee') for (const o of this.heroes()) o.hp = Math.min(o.max, o.hp + (o === b ? COFFEE : COFFEE / 2));
    else if (item === 'lag') s.laggy = LAG;
    else {
      const [l, r] = this.bounds();
      for (const o of this.foes()) if (o.x > l - 60 && o.x < r + 60) this.strike(b, o, { ...AIR, dmg: CUT.dmg / STATS[b.kind as HeroId].dmg, push: CUT.push, lift: CUT.lift, stop: 6 }, Math.sign(o.x - b.x) || 1);
    }
  }

  // ---- foes, and what lies or flies about ----------------------------------------------------------------
  private other(b: Body): void {
    if (b.safe > 0) b.safe--;
    if (b.lag > 0) { b.lag--; return; }
    if (b.kind === 'box') { if (b.hp <= 0) this.gone(b); return; }
    foe(this, b);
  }
  private thing(t: Thing): void {
    const s = this.s;
    t.t--;
    const by = this.find(t.by);
    if (t.kind === 'item') {
      if (t.z > 0 || t.vz > 0) { t.vz -= GRAVITY * 0.6 * DT; t.z = Math.max(0, t.z + t.vz * DT); if (t.z === 0) t.vz = 0; return; }
      const b = this.me;
      if (b.act.do === 'out' || b.z > 30 || Math.abs(b.x - t.x) > 56 || Math.abs(b.y - t.y) > 36) { t.hit = []; return; }
      if (s.bag.length >= BAG) { if (!t.hit.length) { t.hit = [b.id]; this.events.push({ e: 'full', item: t.item, id: b.id }); } return; }
      s.bag.push(t.item);
      t.t = 0;
      this.events.push({ e: 'took', item: t.item, id: b.id });
      return;
    }
    if (!by) { t.t = 0; return; }
    if (t.kind === 'note') {
      if (s.laggy && s.tick % 5 >= 2) { t.t++; return; }
      t.x += t.vx * DT;
      if (this.sweep({ ...by, x: t.x, y: t.y, z: t.z, face: Math.sign(t.vx) }, VIDEO.blow, t.hit)) t.t = 0;
      return;
    }
    if (t.kind === 'key') {
      const m = FORWARD.gorilla;
      const age = m.life - t.t;
      if (!t.back && age >= m.back) { t.back = true; t.hit = []; }
      if (t.back) { t.vx = toward(t.vx, Math.sign(by.x - t.x) * m.speed, 5200 * DT); t.y += (by.y - t.y) * 0.12; if (Math.abs(by.x - t.x) < 40 && Math.sign(t.vx) === Math.sign(by.x - t.x || 1)) { t.t = 0; return; } }
      t.x += t.vx * DT;
      this.from(by, t, m.blow, t.hit);
      return;
    }
    if (t.kind === 'hook') {
      const m = FORWARD.fox;
      const dir = Math.sign(t.vx);
      if (t.t > 40 && Math.abs(t.x - t.from) < m.reach) {
        t.x += t.vx * DT;
        if (t.hit.length < m.most) this.from(by, t, m.blow, t.hit);
        if (t.hit.length >= m.most || Math.abs(t.x - t.from) >= m.reach) t.t = 40;
        return;
      }
      // And back, with whoever is on it.
      t.t = Math.min(t.t, 40);
      t.x -= t.vx * 0.8 * DT;
      for (const id of t.hit) { const o = this.find(id); if (o && o.kind !== 'boss' && o.kind !== 'box' && o.act.do === 'hurt') { o.x = Math.abs(o.x - t.x) < 200 ? t.x : o.x; o.y += (t.y - o.y) * 0.2; o.vx = 0; } }
      if ((t.x - by.x) * dir < 74) t.t = 0;
    }
  }
  /** A hit by something its owner threw: the owner itself does not stop for it. */
  private from(by: Body, t: Thing, blow: Blow, hit: number[]): void {
    const lag = by.lag;
    const at: Body = { ...by, x: t.x, y: t.y, z: t.z, face: Math.sign(t.vx) || 1 };
    for (const o of this.s.bodies) {
      if (o.team === by.team || hit.includes(o.id)) continue;
      const { w, h } = sizeOf(o);
      if (reaches(at, at.face, blow.box, o, w * 0.7, h) && this.strike(by, o, blow, at.face)) hit.push(o.id);
    }
    by.lag = lag;
  }
}
export { HEROES, LENGTH, TRICKS };
