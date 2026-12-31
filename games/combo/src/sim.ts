// The rules of the combo game, apart from pictures and pages so that it can be played over a
// network later: everybody, bots included, acts only through an Input, a step is 1/60 of a second,
// and the whole state is plain data. As in the escape, new Sim(seed, [0, 2]) has people play 0 and 2.
import { Rng } from '../../../shared/engine';
import type { HeroId } from '../../../shared/content/cast';
import { newMind, think, type Mind } from './bots';
import {
  BOSS, BOSSES, BOT, FAVOUR, FOES, H, HEROES, HP, HZ, KEYS, MAX_LEVEL, NEAR, POWER, PREP, RAISE, REACH, REST, SHOT, SKILLS, SLOTS, SPEED, TEAM, UNLOCK, W,
  bossAt, comboOf, fierce, swarm, tough, waveOf, type Combo, type FoeKind, type Key,
} from './data';
import { TRAP, Ways, clear, levelOf, mapOf, pushOut, trapAt, within, type Rect } from './maps';

const DT = 1 / HZ;
const TAU = Math.PI * 2;
/** Everything hostile hits this much harder and holds this much more. For balance.mjs. */
export const HARD = 1.3;

/** `cast` is a skill's place, or -1. `drop` lets go of the keys in hand. */
export interface Input { mx: number; my: number; cast: number; drop: boolean }
export const idle = (): Input => ({ mx: 0, my: 0, cast: -1, drop: false });

export interface Skill { id: Combo; level: number; cd: number }
export interface Person {
  id: number; hero: HeroId; key: Key; live: boolean;
  x: number; y: number; ox: number; oy: number; face: 'down' | 'up' | 'left' | 'right'; walk: number;
  hp: number; down: boolean; raise: number; hurt: number; cool: number;
  keys: Key[]; skills: Skill[]; made: number; took: number;
  /** Seconds left of: faster shots, a ring of fire (and how strong), a lock (and how far it is picked), a saved health. */
  haste: number; aura: number; auraPow: number; lock: number; pick: number; save: number; saved: number;
  /** A shield and how long it holds, what those who hit it get back, how strongly it bursts in frost; seconds of
   * being everybody's target, of quick skills, of taking no harm, and of healing others with every blow. */
  shield: number; shieldT: number; thorns: number; burst: number; taunt: number; over: number; safe: number; link: number;
  dealt: number; healed: number; raised: number;
  /** What they do counts for this much: 1 for people, less for bots. */
  part: number;
  mind: Mind;
}
export interface Foe {
  id: number; kind: FoeKind | 'boss'; x: number; y: number; ox: number; oy: number; hp: number; max: number; r: number;
  freeze: number; chill: number; /** Seconds of taking more from every blow. */ weak: number; act: number; walk: number; face: number;
}
export interface Cap { id: number; key: Key; x: number; y: number; t: number; /** Who let go of it, and may not have it back at once. */ not: number }
export interface Shot { x: number; y: number; vx: number; vy: number; dmg: number; t: number }
export interface Fire { x: number; y: number; r: number; t: number; dps: number; by: number }
/** What a skill leaves on the floor for a while. */
export interface Zone { kind: 'net' | 'ice' | 'safe' | 'turret' | 'mine'; x: number; y: number; r: number; t: number; act: number; pow: number; by: number }
export interface Bar { x: number; y: number; flat: boolean; t: number; of: number }
export interface Spin { from: number; turn: number; t: number; of: number }
/** A dash: which way, how long it has warned, and how far it still has to go. */
export interface Rush { a: number; x: number; y: number; t: number; go: number }
export interface Mark { x: number; y: number; r: number; t: number; of: number }
export interface Boss {
  /** Its place in BOSSES. */
  kind: number; rush: Rush | null; /** Which squares burn next, and how many times more. */ tiles: { odd: number; t: number; left: number } | null;
  marks: Mark[]; /** Rounds of marks to come, and seconds to the next. */ rain: number; rainIn: number; /** Seconds it has been drawing in, or 0. */ pull: number; spiral: number; turn: number;
  next: number; n: number; age: number; spin: Spin | null; shield: number; stuck: number; stun: number; was: boolean; called: number; lastLock: number;
}
export type Phase = 'prep' | 'wave' | 'rest' | 'boss' | 'won' | 'lost';
export interface State {
  /** Which map, below nought for a bare page, and those of its walls that still stand. */
  level: number; walls: Rect[];
  tick: number; seed: number; rng: number; next: number; phase: Phase; t: number;
  /** How many levels this run has, none for a single fight, and which it is at, from nought. */
  run: number; stage: number;
  people: Person[]; foes: Foe[]; caps: Cap[]; shots: Shot[]; fires: Fire[]; zones: Zone[]; bars: Bar[]; boss: Boss | null;
  /** Foes of this wave still to come, seconds to the next of them, keys not dropped yet and kills to go for them. */
  queue: FoeKind[]; gap: number; owed: number; kills: number; capIn: number;
}
export type GameEvent =
  | { t: 'cast'; id: number; combo: Combo; x: number; y: number; to: [number, number]; r: number; /** Where it went from there, one after the other or all at once. */ hits?: [number, number][] }
  | { t: 'no'; id: number; why: 'wait' | 'far' }
  | { t: 'shot'; id: number; x: number; y: number; to: [number, number] }
  | { t: 'hit'; x: number; y: number; n: number; big: boolean }
  | { t: 'pop'; x: number; y: number; kind: FoeKind }
  | { t: 'hurt' | 'fall' | 'up' | 'locked' | 'freed' | 'heal' | 'block'; id: number; x: number; y: number; n: number }
  | { t: 'key'; id: number; key: Key; x: number; y: number }
  | { t: 'made'; id: number; combo: Combo; level: number; lost: Combo | null; x: number; y: number }
  | { t: 'smash'; at: Rect }
  | { t: 'boom'; x: number; y: number; r: number; key: Key } | { t: 'zap'; x: number; y: number; to: [number, number] }
  | { t: 'stage'; n: number } | { t: 'move'; what: 'rush' | 'tiles' | 'rain' | 'pull' | 'spiral' }
  | { t: 'wave'; n: number } | { t: 'rest' } | { t: 'boss'; kind: number } | { t: 'spin' } | { t: 'slam' } | { t: 'bars' } | { t: 'bang' } | { t: 'dots' } | { t: 'stuck' } | { t: 'fell' } | { t: 'broke' } | { t: 'late' } | { t: 'call' }
  | { t: 'over'; won: boolean };

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Where the gap points now. It slows down before it stops, so that one can see where it will. */
export const gapAt = (s: Spin): number => s.from + s.turn * (1 - (1 - Math.min(1, s.t / s.of)) ** 2);
export const inGap = (b: { x: number; y: number }, angle: number, p: { x: number; y: number }): boolean =>
  Math.abs(((Math.atan2(p.y - b.y, p.x - b.x) - angle + Math.PI) % TAU + TAU) % TAU - Math.PI) < BOSS.spin.half;
/** 0 or 1: which of the two sets of squares this place belongs to. */
export const oddTile = (p: { x: number; y: number }): number => (Math.floor(p.x / BOSS.tiles.w) + Math.floor(p.y / BOSS.tiles.h)) & 1;
/** Whether this place lies in the lane a boss is about to take. */
export function inLane(r: Rush, p: { x: number; y: number }, by = 0): boolean {
  const [c, s] = [Math.cos(r.a), Math.sin(r.a)];
  const along = (p.x - r.x) * c + (p.y - r.y) * s;
  return along > -40 && along < BOSS.rush.far + 60 && Math.abs((p.x - r.x) * s - (p.y - r.y) * c) < BOSS.rush.half + by;
}
export const inBar = (b: Bar, p: { x: number; y: number }): boolean => Math.abs(b.flat ? p.y - b.y : p.x - b.x) < BOSS.bars.half;
/** Which skill a new one would push out: the lowest, and of those the oldest. */
export function pushedOut(p: Person, id: Combo): Skill | null {
  if (p.skills.length < SLOTS || p.skills.some((k) => k.id === id)) return null;
  return p.skills.reduce((a, b) => (b.level < a.level ? b : a));
}

export class Sim {
  s: State;
  events: GameEvent[] = [];
  readonly rng: Rng;
  /** For the tools: makes everything this much harder than it is, or than HARD if there is one. */
  private hard: number;
  private map: Ways | null = null;

  constructor(seed: number, live: number[] = [0], heroes: Record<number, HeroId> = {}, hard = HARD, run = 0) {
    this.hard = hard;
    const level = run ? mapOf(0) : -1;
    this.rng = new Rng(seed);
    const taken = Object.values(heroes);
    // The others make up a team with as many different keys as it can have.
    const rest = this.rng.shuffle(HEROES.filter((h) => !taken.includes(h.id)));
    const people: Person[] = [];
    for (let id = 0; id < TEAM; id++) {
      let hero = HEROES.find((h) => h.id === heroes[id]);
      if (!hero) {
        const lacks = (k: Key) => !people.some((p) => p.key === k) && !HEROES.some((h) => taken.includes(h.id) && h.key === k);
        // Somebody has to heal, and somebody has to be in the way.
        const must = (['R', 'W'] as Key[]).find(lacks);
        const at = Math.max(0, rest.findIndex((h) => (must ? h.key === must : lacks(h.key))));
        hero = rest.splice(at, 1)[0];
      }
      const a = (id / TEAM) * TAU + Math.PI / 4;
      const x = W / 2 + Math.cos(a) * 60;
      const y = H / 2 + Math.sin(a) * 50;
      people.push({
        id, hero: hero.id, key: hero.key, live: live.includes(id), x, y, ox: x, oy: y, face: 'down', walk: 0,
        hp: HP, down: false, raise: 0, hurt: 0, cool: this.rng.next() * 0.4, keys: [], skills: [], made: 0, took: 0,
        haste: 0, aura: 0, auraPow: 0, lock: 0, pick: 0, save: 0, saved: 0, shield: 0, shieldT: 0, thorns: 0, burst: 0, taunt: 0, over: 0, safe: 0, link: 0, dealt: 0, healed: 0, raised: 0, part: live.includes(id) ? 1 : BOT, mind: newMind(this.rng, hero.key),
      });
    }
    this.s = {
      level, walls: levelOf(level).walls.map((w) => ({ ...w })), tick: 0, seed, rng: 0, next: 100, phase: 'prep', run, stage: 0, t: PREP, people, foes: [], caps: [], shots: [], fires: [], zones: [], bars: [], boss: null,
      queue: [], gap: 0, owed: 0, kills: 0, capIn: 0,
    };
    // Three of each key around the team: the first skill is a matter of choosing.
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * TAU;
      this.addCap(KEYS[i % 5], W / 2 + Math.cos(a) * 235, H / 2 + Math.sin(a) * 185);
    }
  }
  save(): string {
    this.s.rng = this.rng.state;
    return JSON.stringify(this.s);
  }
  static load(text: string, hard = HARD): Sim {
    const s: State = JSON.parse(text);
    const sim = new Sim(0, [], {}, hard, s.run);
    sim.s = s;
    sim.rng.state = sim.s.rng;
    return sim;
  }

  // ---- looking around ---------------------------------------------------------------
  up(): Person[] { return this.s.people.filter((p) => !p.down); }
  bossFoe(): Foe | undefined { return this.s.foes.find((f) => f.kind === 'boss'); }
  /** Ways round the walls that stand now. */
  get ways(): Ways { return this.map?.walls === this.s.walls ? this.map : (this.map = new Ways(this.s.walls)); }
  /** How much a blow of theirs counts here. */
  private get fierce(): number { return this.hard * fierce(this.s.stage); }
  sees(a: { x: number; y: number }, b: { x: number; y: number }): boolean { return clear(this.s.walls, a, b); }
  /** How fast one gets on where one stands. */
  private ground(p: { x: number; y: number }): number { return levelOf(this.s.level).slow.some((r) => within(r, p)) ? 0.55 : 1; }
  nearestFoe(p: { x: number; y: number }, range: number, seen = false): Foe | null {
    let best: Foe | null = null;
    let at = range;
    for (const f of this.s.foes) { const d = dist(f, p) - f.r; if (d < at && (!seen || f.kind === 'boss' || this.sees(p, f))) { at = d; best = f; } }
    return best;
  }
  /** Where a blast of this size gets the most. A big foe counts for more. */
  crowd(p: Person, r: number): Foe | null {
    let best: Foe | null = null;
    let most = 0;
    for (const f of this.s.foes) {
      const d = dist(f, p) - f.r;
      if (d > REACH) continue;
      let n = -d / 2000;
      for (const o of this.s.foes) if (dist(o, f) - o.r < r) n += o.kind === 'boss' ? 6 : o.kind === 'banner' ? 2.5 : 1;
      if (n > most) { most = n; best = f; }
    }
    return best;
  }
  power(p: Person, k: Skill): number { return POWER[k.level - 1] * (k.id.includes(p.key) ? FAVOUR : 1) * (0.4 + 0.6 * p.part); }

  // ---- one step -----------------------------------------------------------------------
  step(inputs: Record<number, Input>): void {
    const s = this.s;
    this.events = [];
    if (s.phase === 'won' || s.phase === 'lost') return;
    s.tick++;
    for (const p of s.people) {
      p.ox = p.x; p.oy = p.y;
      this.act(p, p.live ? inputs[p.id] || idle() : think(this, p));
    }
    this.care();
    this.keycaps();
    for (const f of s.foes) { f.ox = f.x; f.oy = f.y; if (f.kind === 'boss') this.bossActs(f); else this.foeActs(f); }
    this.terrain();
    this.flying();
    for (const f of s.fires) {
      f.t -= DT;
      if (s.tick % 15 === 0) for (const o of s.foes) if (dist(o, f) - o.r < f.r) this.strike(o, f.dps / 4, f.by);
    }
    s.fires = s.fires.filter((f) => f.t > 0);
    this.zones();
    this.bury();
    this.direct();
  }

  /** Belts carry along, traps burn, and nobody ends up in a wall. The boss goes through them. */
  private terrain(): void {
    const s = this.s;
    const { belts, traps } = levelOf(s.level);
    const people = this.up();
    const small = s.foes.filter((f) => f.kind !== 'boss');
    for (const b of belts) for (const o of [...people, ...small]) if (within(b, o)) { o.x += b.vx * DT; o.y += b.vy * DT; }
    for (const t of traps) {
      // At once when it starts to burn, and again half way through.
      const u = Math.round(s.tick + t.at * TRAP.every * HZ) % (TRAP.every * HZ) - (TRAP.every - TRAP.burn) * HZ;
      if (u < 0 || Math.round(u) % 24 !== 0 || !trapAt(t, s.tick).on) continue;
      for (const p of people) if (within(t, p)) this.hit(p, TRAP.dmg * this.fierce);
      for (const f of small) if (within(t, f)) this.burn(f, TRAP.foe * tough(s.stage));
    }
    const boss = this.bossFoe();
    if (boss) {
      const hit = s.walls.filter((w) => within(w, boss, boss.r * 0.75));
      if (hit.length) { s.walls = s.walls.filter((w) => !hit.includes(w)); for (const at of hit) this.events.push({ t: 'smash', at }); }
    }
    if (!s.walls.length) return;
    for (const p of s.people) pushOut(s.walls, p, 14);
    for (const f of small) pushOut(s.walls, f, Math.min(f.r, 20));
  }
  /** Harm that nobody gets the credit for. */
  private burn(f: Foe, n: number): void { f.hp -= n; this.events.push({ t: 'hit', x: f.x, y: f.y - f.r, n: Math.round(n), big: true }); }

  private act(p: Person, i: Input): void {
    for (const k of p.skills) k.cd = Math.max(0, k.cd - DT * (p.over > 0 ? 2 : 1));
    for (const k of ['taunt', 'over', 'safe', 'link'] as const) p[k] = Math.max(0, p[k] - DT);
    if (p.shieldT > 0 && (p.shieldT -= DT) <= 0) this.unshield(p);
    p.haste = Math.max(0, p.haste - DT);
    p.hurt = Math.max(0, p.hurt - DT);
    if (p.save > 0 && (p.save -= DT) <= 0) { p.save = 0; if (p.saved > p.hp && !p.down) this.heal(p, p.saved - p.hp, p.id); }
    if (p.down) return;
    if (p.aura > 0) {
      p.aura -= DT;
      if (this.s.tick % 15 === 0) {
        let sum = 0;
        for (const f of this.s.foes) if (dist(f, p) - f.r < SKILLS.HHR.r) sum += this.strike(f, 7 * p.auraPow, p.id);
        if (sum) this.heal(p, Math.min(5, sum * 0.3), p.id);
      }
    }
    if (i.drop && p.keys.length) {
      p.keys.forEach((key, n) => this.addCap(key, p.x + (n ? 16 : -16), p.y + 12, p.id));
      p.keys = [];
    }
    if (p.lock > 0) return;
    let { mx, my } = i;
    const d = Math.hypot(mx, my);
    if (d > 1) { mx /= d; my /= d; }
    if (d > 0.05) {
      const v = SPEED * this.ground(p) * DT;
      p.x = clamp(p.x + mx * v, 18, W - 18);
      p.y = clamp(p.y + my * v, 34, H - 12);
      p.walk += DT * Math.min(1, d);
      p.face = Math.abs(mx) > Math.abs(my) * 0.9 ? (mx > 0 ? 'right' : 'left') : my > 0 ? 'down' : 'up';
    } else p.walk = 0;
    const boss = this.bossFoe();
    if (boss) {
      const b = dist(boss, p);
      if (b < boss.r + 10) { p.x = clamp(boss.x + ((p.x - boss.x) / (b || 1)) * (boss.r + 10), 18, W - 18); p.y = clamp(boss.y + ((p.y - boss.y) / (b || 1)) * (boss.r + 10), 34, H - 12); }
    }
    if (i.cast >= 0) this.cast(p, i.cast);
    if ((p.cool -= DT * (p.haste > 0 ? 1.7 : 1)) <= 0) {
      const f = this.nearestFoe(p, SHOT.range, true);
      if (f) {
        p.cool = SHOT.every;
        this.events.push({ t: 'shot', id: p.id, x: p.x, y: p.y - 20, to: [f.x, f.y - Math.min(30, f.r)] });
        this.strike(f, SHOT.dmg * p.part, p.id);
      } else p.cool = 0;
    }
  }

  private cast(p: Person, n: number): void {
    const k = p.skills[n];
    if (!k) return;
    if (k.cd > 0) { this.events.push({ t: 'no', id: p.id, why: 'wait' }); return; }
    const s = this.s;
    const pow = this.power(p, k);
    const { r, cd } = SKILLS[k.id];
    let to: [number, number] = [p.x, p.y];
    const blast = (at: { x: number; y: number }, dmg: (f: Foe) => number) => { for (const f of [...s.foes]) if (dist(f, at) - f.r < r) this.strike(f, dmg(f), p.id, true); };
    if (k.id === 'HHH' || k.id === 'HHF' || k.id === 'HFF') {
      const f = this.crowd(p, k.id === 'HFF' ? 60 : r);
      if (!f) { this.events.push({ t: 'no', id: p.id, why: 'far' }); return; }
      to = [f.x, f.y];
      if (k.id === 'HHH') {
        blast(f, () => 130 * pow);
        s.fires.push({ x: f.x, y: f.y, r: r * 0.85, t: 5, dps: 26 * pow, by: p.id });
      } else if (k.id === 'HHF') blast(f, (o) => 75 * pow * (o.freeze > 0 || o.chill > 0 ? 2 : 1));
      else {
        const a = Math.atan2(f.y - p.y, f.x - p.x);
        const [cx, cy] = [Math.cos(a), Math.sin(a)];
        to = [p.x + cx * 480, p.y + cy * 480];
        for (const o of [...s.foes]) {
          const along = (o.x - p.x) * cx + (o.y - p.y) * cy;
          const off = Math.abs((o.x - p.x) * cy - (o.y - p.y) * cx);
          if (along > -o.r && along < 480 + o.r && off < r + o.r) { this.strike(o, 62 * pow, p.id, true); o.chill = Math.max(o.chill, 2.5); }
        }
      }
    } else if (k.id === 'HHR') { p.aura = 6; p.auraPow = pow; }
    else if (k.id === 'FFF') {
      if (!s.foes.length) { this.events.push({ t: 'no', id: p.id, why: 'far' }); return; }
      for (const f of s.foes) { if (f.kind === 'boss') f.chill = Math.max(f.chill, 4 * pow); else f.freeze = Math.max(f.freeze, 2.6 * pow); this.strike(f, 25 * pow, p.id); }
    } else if (k.id === 'FFR') {
      for (const f of s.foes) if (dist(f, p) - f.r < r) { f.chill = Math.max(f.chill, 4); this.strike(f, 20 * pow, p.id); }
      for (const o of this.up()) if (dist(o, p) < r + 60) for (const q of o.skills) if (q !== k) q.cd = Math.max(0, q.cd - 3 * pow);
    } else if (k.id === 'RRR') {
      const lies = s.people.filter((o) => o.down).sort((a, b) => dist(a, p) - dist(b, p))[0];
      for (const o of this.up()) { this.free(o); this.heal(o, 38 * pow, p.id); }
      if (lies) this.raise(lies, 0.5, p);
    } else if (k.id === 'HRR') {
      const o = this.up().sort((a, b) => (a.hp - (a.lock > 0 ? 40 : 0)) - (b.hp - (b.lock > 0 ? 40 : 0)))[0];
      this.free(o);
      this.heal(o, 42 * pow, p.id);
      o.haste = 5 * pow;
      to = [o.x, o.y];
    } else if (k.id === 'FRR') {
      for (const o of this.up()) if (dist(o, p) < r) { o.save = 4 + pow; o.saved = Math.min(HP, o.hp + 8 * pow); }
    } else if (k.id === 'HFR') {
      s.shots = [];
      for (const o of this.up()) this.free(o);
      blast(p, () => 45 * pow);
      for (const f of s.foes) {
        const d = dist(f, p);
        if (f.kind !== 'boss' && d - f.r < r) { f.x = clamp(f.x + ((f.x - p.x) / (d || 1)) * 110, 0, W); f.y = clamp(f.y + ((f.y - p.y) / (d || 1)) * 110, 0, H); f.freeze = Math.max(f.freeze, 0.6); }
      }
    }
    let hits: [number, number][] | undefined;
    if (this.later.includes(k.id)) {
      const done = this.castNew(p, k, pow, r);
      if (!done) { this.events.push({ t: 'no', id: p.id, why: 'far' }); return; }
      if (done.length) { to = done[0]; hits = done; }
    }
    k.cd = cd;
    this.events.push({ t: 'cast', id: p.id, combo: k.id, x: p.x, y: p.y, to, r, hits });
  }

  // ---- skills with current or a wall in them -----------------------------------------------
  private readonly later: Combo[] = [
    'HHE', 'HHW', 'FFE', 'FFW', 'RRE', 'RRW', 'EEE', 'HEE', 'FEE', 'REE', 'EEW', 'WWW', 'HWW', 'FWW', 'RWW', 'EWW',
    'HFE', 'HFW', 'HRE', 'HRW', 'HEW', 'FRE', 'FRW', 'FEW', 'REW',
  ];
  /** Holds a foe where it is. The boss only slows down. */
  private stun(f: Foe, secs: number): void { if (f.kind === 'boss') f.chill = Math.max(f.chill, secs * 1.6); else f.freeze = Math.max(f.freeze, secs); }
  private guard(p: Person, n: number, thorns = 0, burst = 0): void {
    p.shield = Math.max(p.shield, n);
    p.shieldT = 8;
    p.thorns = thorns;
    p.burst = burst;
  }
  private unshield(p: Person): void {
    p.shield = p.shieldT = p.thorns = 0;
    const pow = p.burst;
    p.burst = 0;
    if (!pow) return;
    const { r } = SKILLS.FWW;
    for (const f of this.s.foes) if (dist(f, p) - f.r < r) { this.strike(f, 60 * pow, p.id, true); this.stun(f, 1.5 * pow); }
    this.events.push({ t: 'boom', x: p.x, y: p.y, r, key: 'F' });
  }
  private shove(f: Foe, x: number, y: number, by: number): void {
    if (f.kind === 'boss') return;
    const d = Math.hypot(f.x - x, f.y - y) || 1;
    f.x = clamp(f.x + ((f.x - x) / d) * by, 0, W);
    f.y = clamp(f.y + ((f.y - y) / d) * by, 0, H);
  }
  /** Jumps from foe to foe, each at most so far from the last. With nobody else about it comes back to the same one, weaker. */
  private chain(p: Person, from: Foe, n: number, each: (f: Foe, share: number) => void): [number, number][] {
    const seen = new Set<Foe>();
    const path: [number, number][] = [];
    let at = from;
    for (let i = 0; i < n; i++) {
      const next: Foe | undefined = i ? this.s.foes.filter((f) => !seen.has(f) && f.hp > 0 && dist(f, at) - f.r < 190).sort((a, b) => dist(a, at) - dist(b, at))[0] : from;
      if (!next) { if (at.kind === 'boss') each(at, 0.35 * (n - i)); break; }
      seen.add(next);
      path.push([next.x, next.y - Math.min(30, next.r)]);
      each(next, 1);
      at = next;
    }
    return path;
  }
  private zone(kind: Zone['kind'], x: number, y: number, t: number, p: Person, pow: number, r: number): void {
    this.s.zones.push({ kind, x: clamp(x, 20, W - 20), y: clamp(y, 30, H - 20), r, t, act: 0, pow, by: p.id });
  }
  /** Where it went, or nothing at all if there was nobody to use it on. */
  private castNew(p: Person, k: Skill, pow: number, r: number): [number, number][] | null {
    const s = this.s;
    const foe = this.crowd(p, r || 60);
    const weakest = this.up().sort((a, b) => a.hp + a.shield - b.hp - b.shield)[0];
    const around = (reach: number, fn: (f: Foe) => void) => { for (const f of [...s.foes]) if (dist(f, p) - f.r < reach) fn(f); };
    switch (k.id) {
      case 'HHE': {
        if (!foe) return null;
        const at = { x: foe.x, y: foe.y };
        for (const f of [...s.foes]) if (dist(f, at) - f.r < r) this.strike(f, 62 * pow, p.id, true);
        this.events.push({ t: 'boom', ...at, r, key: 'H' });
        return this.chain(p, foe, 4, (f, share) => this.strike(f, 38 * pow * share, p.id, true));
      }
      case 'HHW': {
        // Across the way to them.
        const a = foe ? Math.atan2(foe.y - p.y, foe.x - p.x) : { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[p.face];
        const d = foe ? Math.min(230, dist(foe, p)) : 130;
        for (let i = -2; i <= 2; i++) s.fires.push({ x: p.x + Math.cos(a) * d - Math.sin(a) * i * 62, y: p.y + Math.sin(a) * d + Math.cos(a) * i * 62, r, t: 6, dps: 15 * pow, by: p.id });
        return [];
      }
      case 'FFE': {
        if (!foe) return null;
        const at: [number, number] = [foe.x, foe.y];
        for (const f of [...s.foes]) if (dist(f, foe) - f.r < r) { f.weak = Math.max(f.weak, 5.5 * pow); this.strike(f, 30 * pow, p.id, true); }
        this.events.push({ t: 'boom', x: at[0], y: at[1], r, key: 'F' });
        return [at];
      }
      case 'FFW': if (!foe) return null; this.zone('ice', foe.x, foe.y, 4 + 2 * pow, p, pow, r); return [];
      case 'RRE': {
        const lies = s.people.filter((o) => o.down).sort((a, b) => dist(a, p) - dist(b, p))[0];
        const o = lies || weakest;
        if (lies) this.raise(lies, Math.min(1, 0.6 * pow), p);
        else { this.free(o); this.heal(o, 34 * pow, p.id); }
        o.haste = Math.max(o.haste, 4 * pow);
        return [[o.x, o.y - 20]];
      }
      case 'RRW': this.zone('safe', p.x, p.y, 4 + 2 * pow, p, pow, r); return [];
      case 'EEE': {
        const near = s.foes.filter((f) => dist(f, p) - f.r < REACH + 90);
        if (!near.length) return null;
        const path: [number, number][] = [];
        for (let i = 0; i < 8; i++) {
          const f = near[(i + this.rng.int(near.length)) % near.length];
          path.push([f.x + this.rng.range(-0.5, 0.5) * f.r, f.y]);
          this.strike(f, 42 * pow, p.id, true);
        }
        return path;
      }
      case 'HEE': {
        if (!foe) return null;
        s.fires.push({ x: foe.x, y: foe.y, r, t: 3, dps: 20 * pow, by: p.id });
        return this.chain(p, foe, 5, (f, share) => this.strike(f, 48 * pow * share, p.id, true));
      }
      case 'FEE': if (!foe) return null; return this.chain(p, foe, 5, (f, share) => { this.strike(f, 32 * pow * share, p.id, true); this.stun(f, 1.7 * pow); });
      case 'REE':
        for (const o of this.up()) o.haste = Math.max(o.haste, 5 * pow);
        for (const q of p.skills) if (q !== k) q.cd = Math.max(0, q.cd - 3 * pow);
        return this.up().filter((o) => o !== p).map((o) => [o.x, o.y - 20]);
      case 'EEW': this.zone('net', p.x, p.y, 6, p, pow, r); return [];
      case 'WWW': for (const o of this.up()) this.guard(o, 36 * pow); return [];
      case 'HWW': this.guard(p, 45 * pow, 26 * pow); p.taunt = 6; return [];
      case 'FWW': this.guard(p, 34 * pow, 0, pow); p.taunt = 6; return [];
      case 'RWW': this.free(weakest); this.guard(weakest, 30 * pow); this.heal(weakest, 20 * pow, p.id); return [[weakest.x, weakest.y - 20]];
      case 'EWW': {
        if (!foe) return null;
        const a = Math.atan2(foe.y - p.y, foe.x - p.x);
        const go = Math.max(0, Math.min(260, dist(foe, p) - foe.r - 14));
        const from = { x: p.x, y: p.y };
        p.x = clamp(p.x + Math.cos(a) * go, 18, W - 18);
        p.y = clamp(p.y + Math.sin(a) * go, 34, H - 12);
        this.guard(p, 18 * pow);
        around(r, (f) => { this.strike(f, 58 * pow, p.id, true); this.stun(f, 0.9); this.shove(f, from.x, from.y, 60); });
        return [[p.x, p.y]];
      }
      case 'HFE': {
        const f = s.foes.filter((o) => dist(o, p) - o.r < REACH + 60).sort((a, b) => b.hp - a.hp)[0];
        if (!f) return null;
        this.strike(f, 185 * pow, p.id, true);
        return [[f.x, f.y - 10]];
      }
      case 'HFW': this.guard(p, 24 * pow); around(r, (f) => { this.strike(f, 30 * pow, p.id, true); this.shove(f, p.x, p.y, 170); f.chill = Math.max(f.chill, 2); }); return [];
      case 'HRE': p.over = 5 * pow; p.haste = Math.max(p.haste, 5 * pow); return [];
      case 'HRW': this.zone('turret', p.x, p.y, 9, p, pow, r); return [];
      case 'HEW': {
        const c = foe && dist(foe, p) - foe.r < 200 ? foe : p;
        for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + s.tick; this.zone('mine', c.x + Math.cos(a) * (c === p ? 45 : foe!.r + 24), c.y + Math.sin(a) * (c === p ? 45 : foe!.r + 24), 14, p, pow, r); }
        return [];
      }
      case 'FRE':
        if (!s.foes.length) return null;
        around(r, (f) => {
          this.strike(f, 24 * pow, p.id);
          this.stun(f, f.kind === 'boss' ? 2.5 * pow : 0.8);
          if (f.kind === 'boss') return;
          // Back to the nearest edge, where they came from.
          const edge = [f.x, W - f.x, f.y, H - f.y];
          const n = edge.indexOf(Math.min(...edge));
          if (n === 0) f.x = 0; else if (n === 1) f.x = W; else f.y = n === 2 ? 0 : H;
          f.ox = f.x; f.oy = f.y;
        });
        return [];
      case 'FRW': for (const o of this.up()) if (dist(o, p) < r) { this.free(o); o.safe = 1.7 + 0.5 * pow; } return [];
      case 'FEW': s.shots = s.shots.filter((b) => dist(b, p) > r + 60); around(r, (f) => { this.strike(f, 34 * pow, p.id, true); this.stun(f, 1.5 * pow); }); return [];
      case 'REW': p.link = 6 * pow; return [];
      default: return [];
    }
  }
  /** What lies about does its work. */
  private zones(): void {
    const s = this.s;
    for (const z of s.zones) {
      z.t -= DT;
      z.act -= DT;
      const inside = (f: Foe) => dist(f, z) - f.r < z.r;
      if (z.kind === 'ice') {
        for (const f of s.foes) if (inside(f)) f.chill = Math.max(f.chill, 0.3);
        s.shots = s.shots.filter((b) => dist(b, z) > z.r);
      }
      if (z.act > 0) continue;
      if (z.kind === 'net') { z.act = 0.5; for (const f of s.foes) if (inside(f)) { this.strike(f, 20 * z.pow, z.by); f.chill = Math.max(f.chill, 0.6); this.events.push({ t: 'zap', x: z.x, y: z.y, to: [f.x, f.y - 10] }); } }
      else if (z.kind === 'ice') { z.act = 0.5; for (const f of s.foes) if (inside(f)) this.strike(f, 9 * z.pow, z.by); }
      else if (z.kind === 'safe') { z.act = 0.5; for (const p of this.up()) if (dist(p, z) < z.r) this.heal(p, 4 * z.pow, z.by); }
      else if (z.kind === 'turret') {
        const f = this.nearestFoe(z, z.r);
        if (f) { z.act = 0.45; this.strike(f, 13 * z.pow, z.by); this.events.push({ t: 'zap', x: z.x, y: z.y - 26, to: [f.x, f.y - 12] }); }
      } else if (z.kind === 'mine' && z.t < 13.4 && s.foes.some((f) => dist(f, z) - f.r < 28)) {
        z.t = 0;
        for (const f of [...s.foes]) if (inside(f)) this.strike(f, 62 * z.pow, z.by, true);
        this.events.push({ t: 'boom', x: z.x, y: z.y, r: z.r, key: 'H' });
      }
    }
    s.zones = s.zones.filter((z) => z.t > 0);
  }

  /** Those who stand next to somebody fallen or locked help them. */
  private care(): void {
    for (const p of this.s.people) {
      if (p.lock > 0) {
        p.lock -= DT;
        p.pick = this.up().some((o) => o !== p && o.lock <= 0 && dist(o, p) < NEAR) ? p.pick + DT : Math.max(0, p.pick - DT);
        if (p.pick >= UNLOCK || p.lock <= 0) this.free(p);
        else if (this.s.tick % 30 === 0) this.hit(p, (BOSS.lock.dps / 2) * this.fierce);
      }
      if (!p.down) continue;
      const by = this.up().find((o) => o.lock <= 0 && dist(o, p) < NEAR);
      p.raise = by ? p.raise + DT : Math.max(0, p.raise - DT * 0.5);
      if (by && p.raise >= RAISE) this.raise(p, 0.4, by);
    }
  }
  private free(p: Person): void {
    if (p.lock <= 0) return;
    p.lock = 0;
    p.pick = 0;
    this.events.push({ t: 'freed', id: p.id, x: p.x, y: p.y, n: 0 });
  }
  private raise(p: Person, share: number, by: Person | null): void {
    p.down = false;
    p.raise = 0;
    p.hp = Math.max(1, HP * share);
    p.hurt = 1.5;
    if (by) by.raised++;
    this.events.push({ t: 'up', id: p.id, x: p.x, y: p.y, n: 0 });
  }
  heal(p: Person, n: number, by: number): void {
    const v = Math.min(HP - p.hp, n);
    if (p.down || v <= 0) return;
    p.hp += v;
    this.s.people[by].healed += v;
    if (v > 6) this.events.push({ t: 'heal', id: p.id, x: p.x, y: p.y, n: Math.round(v) });
  }
  hit(p: Person, dmg: number, from?: Foe): void {
    if (p.down) return;
    if (from && p.shield > 0 && p.thorns > 0) this.strike(from, p.thorns, p.id, true);
    if (p.safe > 0) return;
    if (this.s.zones.some((z) => z.kind === 'safe' && dist(z, p) < z.r)) dmg *= 0.5;
    if (p.shield > 0) {
      const held = Math.min(p.shield, dmg);
      p.shield -= held;
      dmg -= held;
      this.events.push({ t: 'block', id: p.id, x: p.x, y: p.y, n: Math.round(held) });
      if (p.shield <= 0) this.unshield(p);
      if (dmg <= 0) return;
    }
    p.hp -= dmg;
    this.events.push({ t: 'hurt', id: p.id, x: p.x, y: p.y, n: Math.round(dmg) });
    if (p.hp > 0) return;
    // What was saved comes back early for those it would come too late for.
    if (p.save > 0) { p.hp = 1; p.save = 0; this.heal(p, Math.max(20, p.saved * 0.6), p.id); p.hurt = 1; return; }
    p.hp = 0;
    p.down = true;
    p.raise = p.lock = p.pick = p.aura = p.haste = p.taunt = p.over = p.link = p.burst = 0;
    this.events.push({ t: 'fall', id: p.id, x: p.x, y: p.y, n: 0 });
  }
  strike(f: Foe, dmg: number, by: number, big = false): number {
    if (f.hp <= 0) return 0;
    const b = this.s.boss;
    let v = f.weak > 0 ? dmg * 1.35 : dmg;
    const me = this.s.people[by];
    if (me.link > 0) { const o = this.up().sort((a, c) => a.hp - c.hp)[0]; if (o) this.heal(o, Math.min(9, v * 0.16), by); }
    if (f.kind === 'boss' && b) {
      if (b.stuck > 0) {
        this.s.people[by].dealt += Math.min(v, b.shield);
        b.shield -= v;
        if (big) this.events.push({ t: 'hit', x: f.x, y: f.y - 70, n: Math.round(v), big });
        if (b.shield <= 0) { b.stuck = 0; b.stun = BOSS.stuck.stun; b.next = 1.5; this.events.push({ t: 'broke' }); }
        return v;
      }
      if (b.stun > 0) v *= BOSS.stuck.open;
    }
    this.s.people[by].dealt += Math.min(v, f.hp);
    f.hp -= v;
    this.events.push({ t: 'hit', x: f.x + this.jitter(), y: f.y - f.r, n: Math.round(v), big });
    return v;
  }
  /** Spread for the eye that is the same for everybody. */
  private jitter(): number { return ((this.s.tick * 7919) % 31) - 15; }

  // ---- keycaps -----------------------------------------------------------------------------
  private addCap(key: Key, x: number, y: number, not = -1): void {
    const at = { x: clamp(x, 40, W - 40), y: clamp(y, 60, H - 40) };
    pushOut(this.s.walls, at, 24);
    this.s.caps.push({ id: this.s.next++, key, ...at, t: 0, not });
  }
  private keycaps(): void {
    const s = this.s;
    for (const c of s.caps) c.t += DT;
    // A fresh one jumps out first, so that nobody takes it by accident.
    s.caps = s.caps.filter((c) => {
      if (c.t < 0.5) return true;
      const p = this.up().find((o) => dist(o, c) < 27 && (c.not !== o.id || c.t > 4));
      if (!p) return true;
      this.take(p, c);
      return false;
    });
  }
  private take(p: Person, c: Cap): void {
    p.keys.push(c.key);
    p.took++;
    this.events.push({ t: 'key', id: p.id, key: c.key, x: c.x, y: c.y });
    if (p.keys.length < 3) return;
    const id = comboOf(p.keys);
    p.keys = [];
    p.made++;
    const has = p.skills.find((k) => k.id === id);
    let lost: Combo | null = null;
    if (has) { has.level = Math.min(MAX_LEVEL, has.level + 1); has.cd = 0; }
    else {
      const out = pushedOut(p, id);
      const now: Skill = { id, level: 1, cd: 0 };
      if (out) { lost = out.id; p.skills[p.skills.indexOf(out)] = now; } else p.skills.push(now);
    }
    this.events.push({ t: 'made', id: p.id, combo: id, level: has ? has.level : 1, lost, x: p.x, y: p.y });
  }

  // ---- foes ----------------------------------------------------------------------------------
  addFoe(kind: FoeKind, x: number, y: number): Foe {
    const d = FOES[kind];
    const hp = d.hp * this.hard * tough(this.s.stage);
    const f: Foe = { id: this.s.next++, kind, x, y, ox: x, oy: y, hp, max: hp, r: d.r, freeze: 0, chill: 0, weak: 0, act: d.every * (0.5 + this.rng.next() * 0.5), walk: this.rng.next(), face: 1 };
    this.s.foes.push(f);
    return f;
  }
  private enter(kind: FoeKind): void {
    const side = this.rng.int(4);
    const u = this.rng.next();
    this.addFoe(kind, side === 0 ? -30 : side === 1 ? W + 30 : u * W, side === 2 ? -10 : side === 3 ? H + 40 : u * H);
  }
  /** Whom it goes for: somebody who asks for it, or else whoever is nearest. */
  private prey(f: Foe): Person | null {
    let p: Person | null = null;
    const far = (o: Person) => dist(o, f) - (o.taunt > 0 ? 420 : 0);
    for (const o of this.up()) if (!p || far(o) < far(p)) p = o;
    return p;
  }
  private foeActs(f: Foe): void {
    f.weak = Math.max(0, f.weak - DT);
    if (f.freeze > 0) { f.freeze -= DT; return; }
    const slow = f.chill > 0 ? 0.45 : 1;
    const pace = slow * this.ground(f);
    f.chill = Math.max(0, f.chill - DT);
    const p = this.prey(f);
    if (!p) return;
    const d = dist(p, f);
    const def = FOES[f.kind as FoeKind];
    f.act -= DT * slow;
    const near = f.kind === 'video' && this.sees(f, p) ? 250 : f.r + 8;
    if (d > near) {
      let [vx, vy] = this.ways.to(f, p);
      for (const o of this.s.foes) {
        if (o === f) continue;
        const gap = dist(o, f);
        const want = (f.r + o.r) * 0.85;
        if (gap < want) { vx += ((f.x - o.x) / (gap || 1)) * 0.9 * (1 - gap / want); vy += ((f.y - o.y) / (gap || 1)) * 0.9 * (1 - gap / want); }
      }
      f.x += vx * def.speed * pace * DT;
      f.y += vy * def.speed * pace * DT;
      f.walk += DT * pace;
      if (Math.abs(vx) > 0.2) f.face = vx > 0 ? 1 : -1;
    }
    if (f.act > 0) return;
    if (f.kind === 'video') {
      if (d > 420 || !this.sees(f, p)) return;
      f.act = def.every;
      const a = Math.atan2(p.y - f.y, p.x - f.x);
      this.s.shots.push({ x: f.x, y: f.y - 14, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, dmg: def.dmg * this.fierce * swarm(this.s.stage), t: 5 });
    } else if (d < near + 8) { f.act = def.every; this.hit(p, def.dmg * this.fierce * swarm(this.s.stage), f); }
  }
  private flying(): void {
    const s = this.s;
    s.shots = s.shots.filter((b) => {
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      if ((b.t -= DT) <= 0 || b.x < -20 || b.y < -20 || b.x > W + 20 || b.y > H + 20) return false;
      // Walls are cover. A bullet flies a little above the floor.
      if (s.walls.some((w) => within(w, { x: b.x, y: b.y + 14 }))) return false;
      const p = this.up().find((o) => Math.hypot(o.x - b.x, o.y - 16 - b.y) < 19);
      if (p) this.hit(p, b.dmg);
      return !p;
    });
  }
  private bury(): void {
    const s = this.s;
    for (const f of s.foes) {
      if (f.hp > 0) continue;
      if (f.kind === 'boss') continue;
      this.events.push({ t: 'pop', x: f.x, y: f.y, kind: f.kind });
      s.kills--;
      // The keys a wave carries are spread over its kills, and the last one leaves none behind.
      const left = Math.max(0, s.kills);
      for (let n = s.owed / (left + 1); n > 0 && s.owed > 0; n--) {
        if (n < 1 && this.rng.next() >= n) break;
        s.owed--;
        this.addCap(this.rng.pick(KEYS), f.x + (this.rng.next() - 0.5) * 30, f.y);
      }
    }
    s.foes = s.foes.filter((f) => f.hp > 0 || f.kind === 'boss');
  }

  // ---- the boss ---------------------------------------------------------------------------------
  private bossActs(f: Foe): void {
    const s = this.s;
    const b = s.boss!;
    // Frost slows its clock. It never stops altogether.
    const dt = DT * (f.chill > 0 ? 0.62 : 1);
    f.chill = Math.max(0, f.chill - DT);
    f.weak = Math.max(0, f.weak - DT);
    b.age += DT;
    this.barsFall(dt);
    this.marksFall(f, b, dt);
    if ((s.capIn -= DT) <= 0) { s.capIn = 5.5; const a = this.rng.next() * TAU; this.addCap(this.rng.pick(KEYS), W / 2 + Math.cos(a) * 400, H / 2 + Math.sin(a) * 270); }
    if (b.stun > 0) { b.stun -= DT; b.rush = null; b.pull = b.spiral = 0; return; }
    for (const p of this.up()) if (p.hurt <= 0 && dist(p, f) < f.r + 14) { p.hurt = 0.9; this.hit(p, BOSS.touch * this.fierce, f); }
    if (b.stuck > 0) {
      if ((b.stuck -= DT) <= 0) { b.stuck = 0; b.shield = 0; b.next = 2; this.events.push({ t: 'late' }); for (const p of this.up()) this.hit(p, BOSS.stuck.dmg * this.fierce); }
      return;
    }
    if (b.spin) {
      if ((b.spin.t += dt) >= b.spin.of) {
        const a = gapAt(b.spin);
        b.spin = null;
        this.events.push({ t: 'slam' });
        for (const p of this.up()) if (!inGap(f, a, p)) this.hit(p, BOSS.spin.dmg * this.fierce);
      }
      return;
    }
    if (this.busy(f, b, dt)) return;
    const goal = this.prey(f);
    if (goal) {
      // It keeps off the edges, so that there is always room for the gap.
      const d = dist(goal, f) || 1;
      f.x = clamp(f.x + ((goal.x - f.x) / d) * BOSSES[b.kind].speed * dt, 300, W - 300);
      f.y = clamp(f.y + ((goal.y - f.y) / d) * BOSSES[b.kind].speed * dt, 250, H - 230);
    }
    if ((b.next -= dt) > 0) return;
    const share = f.hp / f.max;
    const angry = b.age > BOSS.rage || share < 0.3;
    b.next = angry ? BOSS.angry : BOSS.every;
    if (BOSSES[b.kind].stuck && !b.was && share < 0.55) {
      b.was = true;
      b.stuck = BOSS.stuck.t;
      b.shield = BOSS.stuck.shield * f.max;
      s.bars = [];
      this.events.push({ t: 'stuck' });
      return;
    }
    if (share < [0.8, 0.38, -1][b.called]) {
      b.called++;
      this.helpers();
      return;
    }
    const { moves } = BOSSES[b.kind];
    const what = moves[b.n++ % moves.length];
    if (what === 'rush' || what === 'tiles' || what === 'rain' || what === 'pull' || what === 'spiral') this.events.push({ t: 'move', what });
    if (what === 'spin') {
      b.spin = { from: this.rng.next() * TAU, turn: (this.rng.next() < 0.5 ? -1 : 1) * this.rng.range(1.6, 2.7), t: 0, of: BOSS.spin.t * (angry ? 0.86 : 1) };
      this.events.push({ t: 'spin' });
    } else if (what === 'call') { if (s.foes.length < 6) this.helpers(); else b.next = 0.6; }
    else if (what === 'rush') {
      const p = this.rng.pick(this.up());
      if (p) b.rush = { a: Math.atan2(p.y - f.y, p.x - f.x), x: f.x, y: f.y, t: 0, go: BOSS.rush.far };
    } else if (what === 'tiles') b.tiles = { odd: this.rng.int(2), t: 0, left: angry ? 2 : 1 };
    else if (what === 'rain') { b.rain = angry ? 4 : 3; b.rainIn = 0; }
    else if (what === 'pull') b.pull = DT;
    else if (what === 'spiral') { b.spiral = BOSS.spiral.t; b.turn = this.rng.next() * TAU; }
    else if (what === 'bars') {
      const flat = this.rng.next() < 0.5;
      const at = this.up();
      for (const p of this.rng.shuffle(at).slice(0, angry ? 3 : 2)) s.bars.push({ x: p.x, y: p.y, flat, t: 0, of: BOSS.bars.t });
      s.bars.push({ x: this.rng.next() * W, y: this.rng.next() * H, flat: !flat, t: -0.5, of: BOSS.bars.t });
      this.events.push({ t: 'bars' });
    } else if (what === 'lock') {
      const all = this.up().filter((p) => p.lock <= 0);
      const p = this.rng.pick(all.filter((o) => o.id !== b.lastLock).length ? all.filter((o) => o.id !== b.lastLock) : all);
      if (p) { p.lock = BOSS.lock.t; p.pick = 0; b.lastLock = p.id; this.events.push({ t: 'locked', id: p.id, x: p.x, y: p.y, n: 0 }); }
    } else {
      const { n, speed, dmg } = BOSS.dots;
      const off = this.rng.next() * TAU;
      for (let i = 0; i < n * (angry ? 2 : 1); i++) {
        const a = off + (i / n) * TAU + (i >= n ? Math.PI / n : 0);
        const v = i >= n ? speed * 0.68 : speed;
        s.shots.push({ x: f.x + Math.cos(a) * 50, y: f.y - 20 + Math.sin(a) * 50, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dmg: dmg * this.fierce, t: 7 });
      }
      this.events.push({ t: 'dots' });
    }
  }
  private helpers(): void {
    this.s.owed += 4;
    this.s.kills = 6;
    for (let i = 0; i < 6; i++) this.enter(i === 5 ? 'video' : 'popup');
    this.events.push({ t: 'call' });
  }
  /** What keeps the boss from doing anything else. */
  private busy(f: Foe, b: Boss, dt: number): boolean {
    const s = this.s;
    if (b.rush) {
      const r = b.rush;
      if ((r.t += dt) < BOSS.rush.t) return true;
      const by = BOSS.rush.speed * DT;
      f.x += Math.cos(r.a) * by;
      f.y += Math.sin(r.a) * by;
      r.go -= by;
      for (const p of this.up()) if (p.hurt <= 0 && dist(p, f) < f.r + 12) { p.hurt = 0.9; this.hit(p, BOSS.rush.dmg * this.fierce, f); }
      if (r.go <= 0 || f.x < 90 || f.x > W - 90 || f.y < 110 || f.y > H - 80) {
        f.x = clamp(f.x, 90, W - 90);
        f.y = clamp(f.y, 110, H - 80);
        b.rush = null;
        this.events.push({ t: 'bang' });
      }
      return true;
    }
    if (b.pull > 0) {
      b.pull += dt;
      for (const p of this.up()) {
        const d = dist(p, f) || 1;
        if (d > f.r + 24) { p.x += ((f.x - p.x) / d) * BOSS.pull.speed * DT; p.y += ((f.y - p.y) / d) * BOSS.pull.speed * DT; }
      }
      if (b.pull < BOSS.pull.t) return true;
      b.pull = 0;
      this.events.push({ t: 'bang' }, { t: 'boom', x: f.x, y: f.y, r: BOSS.pull.r, key: 'H' });
      for (const p of this.up()) if (dist(p, f) < BOSS.pull.r) this.hit(p, BOSS.pull.dmg * this.fierce);
      return true;
    }
    if (b.spiral > 0) {
      const { every, speed, dmg, t } = BOSS.spiral;
      const was = Math.floor((t - b.spiral) / every);
      b.spiral -= dt;
      if (Math.floor((t - b.spiral) / every) === was) return true;
      b.turn += 0.23;
      for (const a of [b.turn, b.turn + TAU / 3, b.turn + (TAU * 2) / 3]) s.shots.push({ x: f.x + Math.cos(a) * 50, y: f.y - 20 + Math.sin(a) * 50, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dmg: dmg * this.fierce, t: 7 });
      return true;
    }
    return false;
  }
  /** Squares and round marks on the floor go off in their own time. */
  private marksFall(f: Foe, b: Boss, dt: number): void {
    const q = b.tiles;
    if (q && (q.t += dt) >= BOSS.tiles.t) {
      for (const p of this.up()) if (oddTile(p) === q.odd) this.hit(p, BOSS.tiles.dmg * this.fierce);
      this.events.push({ t: 'bang' });
      b.tiles = q.left > 0 ? { odd: 1 - q.odd, t: 0, left: q.left - 1 } : null;
    }
    if (b.rain > 0 && (b.rainIn -= dt) <= 0) {
      b.rain--;
      b.rainIn = 0.95;
      const { t, r } = BOSS.rain;
      for (const p of this.up()) b.marks.push({ x: p.x, y: p.y, r, t: 0, of: t });
      for (let i = 0; i < 5; i++) b.marks.push({ x: this.rng.range(80, W - 80), y: this.rng.range(80, H - 60), r, t: 0, of: t });
    }
    let fell = false;
    b.marks = b.marks.filter((m) => {
      if ((m.t += dt) < m.of) return true;
      fell = true;
      for (const p of this.up()) if (dist(p, m) < m.r) this.hit(p, BOSS.rain.dmg * this.fierce);
      return false;
    });
    if (fell) this.events.push({ t: 'bang' });
  }
  private barsFall(dt: number): void {
    let fell = false;
    this.s.bars = this.s.bars.filter((b) => {
      if ((b.t += dt) < b.of) return true;
      fell = true;
      for (const p of this.up()) if (inBar(b, p)) this.hit(p, BOSS.bars.dmg * this.fierce);
      return false;
    });
    if (fell) this.events.push({ t: 'bang' });
  }

  // ---- what comes next -------------------------------------------------------------------------------
  private direct(): void {
    const s = this.s;
    s.t -= DT;
    if (!this.up().length) { s.phase = 'lost'; this.events.push({ t: 'over', won: false }); return; }
    if (s.phase === 'prep') {
      // The fight waits for people to find out about keycaps, but not for ever.
      const live = s.people.filter((p) => p.live);
      const ready = (live.length ? live : s.people).every((p) => p.made > 0);
      if (ready && s.t > 3) s.t = 3;
      if (s.t <= 0) this.startWave();
    } else if (s.phase === 'wave') {
      if (s.queue.length && (s.gap -= DT) <= 0) { this.enter(s.queue.pop()!); s.gap = waveOf(s.stage).secs / Math.max(1, s.kills); }
      if (!s.queue.length && !s.foes.length) {
        this.onward();
      }
    } else if (s.phase === 'rest') {
      if (s.t <= 0) bossAt(s.stage) ? this.startBoss() : this.startWave();
    } else if (s.phase === 'boss') {
      const f = this.bossFoe()!;
      if (f.hp > 0) return;
      if (s.stage + 1 < s.run) { this.events.push({ t: 'fell' }); s.boss = null; s.foes = []; s.bars = []; this.onward(); return; }
      s.phase = 'won';
      s.foes = [];
      s.shots = [];
      s.bars = [];
      for (const p of s.people) if (p.down) this.raise(p, 0.5, null);
      this.events.push({ t: 'over', won: true });
    }
  }
  /** A level is done: the next page opens, and there is time to look round on it. */
  private onward(): void {
    const s = this.s;
    s.shots = [];
    for (const p of s.people) { if (p.down) this.raise(p, 0.5, null); this.free(p); this.heal(p, 45, p.id); }
    // Keys that helpers of a boss still had on them are not lost.
    for (; s.owed > 0; s.owed--) this.addCap(this.rng.pick(KEYS), W / 2 + this.rng.range(-150, 150), H / 2 + this.rng.range(-100, 100));
    this.events.push({ t: 'rest' });
    if (s.stage + 1 < s.run) this.jump(s.stage + 1);
    else { s.phase = 'rest'; s.t = REST; }
  }
  /** Opens the page of this level. */
  jump(stage: number): void {
    const s = this.s;
    s.stage = stage;
    s.level = mapOf(stage);
    s.walls = levelOf(s.level).walls.map((w) => ({ ...w }));
    s.phase = 'rest';
    s.t = REST;
    s.fires = [];
    s.zones = [];
    for (const c of s.caps) pushOut(s.walls, c, 24);
    for (const p of s.people) pushOut(s.walls, p, 14);
    this.events.push({ t: 'stage', n: stage });
  }
  private startWave(): void {
    const s = this.s;
    const w = waveOf(s.stage);
    s.phase = 'wave';
    s.queue = this.rng.shuffle((Object.entries(w.foes) as [FoeKind, number][]).flatMap(([k, c]) => Array.from({ length: c }, () => k)));
    s.kills = s.queue.length;
    s.gap = 0;
    s.owed = w.keys;
    this.events.push({ t: 'wave', n: s.stage });
  }
  startBoss(kind = Math.floor(this.s.stage / 5) % BOSSES.length): void {
    const s = this.s;
    s.phase = 'boss';
    s.capIn = 4;
    for (const p of s.people) this.heal(p, 100, p.id);
    const hp = BOSSES[kind].hp * this.hard;
    s.foes.push({ id: s.next++, kind: 'boss', x: W / 2, y: H / 2 - 60, ox: W / 2, oy: H / 2 - 60, hp, max: hp, r: BOSS.r, freeze: 0, chill: 0, weak: 0, act: 0, walk: 0, face: 1 });
    s.boss = { kind, rush: null, tiles: null, marks: [], rain: 0, rainIn: 0, pull: 0, spiral: 0, turn: 0, next: 3, n: 0, age: 0, spin: null, shield: 0, stuck: 0, stun: 0, was: false, called: 0, lastLock: -1 };
    for (const p of s.people) { const d = Math.hypot(p.x - W / 2, p.y - (H / 2 - 60)); if (d < 140) p.y = H / 2 + 120; }
    this.events.push({ t: 'boss', kind });
  }
}
