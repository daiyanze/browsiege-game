// The rules of the combo game, apart from pictures and pages so that it can be played over a
// network later: everybody, bots included, acts only through an Input, a step is 1/60 of a second,
// and the whole state is plain data. As in the escape, new Sim(seed, [0, 2]) has people play 0 and 2.
import { Rng } from '../game/rng';
import type { HeroId } from '../escape/heroes';
import { newMind, think, type Mind } from './bots';
import {
  BOSS, BOT, FAVOUR, FOES, H, HEROES, HP, HZ, KEYS, MAX_LEVEL, NEAR, POWER, PREP, RAISE, REACH, REST, SHOT, SKILLS, SLOTS, SPEED, TEAM, UNLOCK, W, WAVES,
  comboOf, type Combo, type FoeKind, type Key,
} from './data';

const DT = 1 / HZ;
const TAU = Math.PI * 2;
/** Everything hostile hits this much harder and holds this much more. For balance.mjs. */
export const HARD = 1.2;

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
  dealt: number; healed: number; raised: number;
  /** What they do counts for this much: 1 for people, less for bots. */
  part: number;
  mind: Mind;
}
export interface Foe {
  id: number; kind: FoeKind | 'boss'; x: number; y: number; ox: number; oy: number; hp: number; max: number; r: number;
  freeze: number; chill: number; act: number; walk: number; face: number;
}
export interface Cap { id: number; key: Key; x: number; y: number; t: number; /** Who let go of it, and may not have it back at once. */ not: number }
export interface Shot { x: number; y: number; vx: number; vy: number; dmg: number; t: number }
export interface Fire { x: number; y: number; r: number; t: number; dps: number; by: number }
export interface Bar { x: number; y: number; flat: boolean; t: number; of: number }
export interface Spin { from: number; turn: number; t: number; of: number }
export interface Boss { next: number; n: number; age: number; spin: Spin | null; shield: number; stuck: number; stun: number; was: boolean; called: number; lastLock: number }
export type Phase = 'prep' | 'wave' | 'rest' | 'boss' | 'won' | 'lost';
export interface State {
  tick: number; seed: number; rng: number; next: number; phase: Phase; wave: number; t: number;
  people: Person[]; foes: Foe[]; caps: Cap[]; shots: Shot[]; fires: Fire[]; bars: Bar[]; boss: Boss | null;
  /** Foes of this wave still to come, seconds to the next of them, keys not dropped yet and kills to go for them. */
  queue: FoeKind[]; gap: number; owed: number; kills: number; capIn: number;
}
export type GameEvent =
  | { t: 'cast'; id: number; combo: Combo; x: number; y: number; to: [number, number]; r: number }
  | { t: 'no'; id: number; why: 'wait' | 'far' }
  | { t: 'shot'; id: number; x: number; y: number; to: [number, number] }
  | { t: 'hit'; x: number; y: number; n: number; big: boolean }
  | { t: 'pop'; x: number; y: number; kind: FoeKind }
  | { t: 'hurt' | 'fall' | 'up' | 'locked' | 'freed' | 'heal'; id: number; x: number; y: number; n: number }
  | { t: 'key'; id: number; key: Key; x: number; y: number }
  | { t: 'made'; id: number; combo: Combo; level: number; lost: Combo | null; x: number; y: number }
  | { t: 'wave'; n: number } | { t: 'rest' } | { t: 'boss' } | { t: 'spin' } | { t: 'slam' } | { t: 'bars' } | { t: 'bang' } | { t: 'dots' } | { t: 'stuck' } | { t: 'broke' } | { t: 'late' } | { t: 'call' }
  | { t: 'over'; won: boolean };

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Where the gap points now. It slows down before it stops, so that one can see where it will. */
export const gapAt = (s: Spin): number => s.from + s.turn * (1 - (1 - Math.min(1, s.t / s.of)) ** 2);
export const inGap = (b: { x: number; y: number }, angle: number, p: { x: number; y: number }): boolean =>
  Math.abs(((Math.atan2(p.y - b.y, p.x - b.x) - angle + Math.PI) % TAU + TAU) % TAU - Math.PI) < BOSS.spin.half;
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

  constructor(seed: number, live: number[] = [0], heroes: Record<number, HeroId> = {}, private hard = HARD) {
    this.rng = new Rng(seed);
    const taken = Object.values(heroes);
    // The others make up a team: whoever is there, all three keys are somebody's.
    const rest = this.rng.shuffle(HEROES.filter((h) => !taken.includes(h.id)));
    const people: Person[] = [];
    for (let id = 0; id < TEAM; id++) {
      let hero = HEROES.find((h) => h.id === heroes[id]);
      if (!hero) {
        const lacks = (k: Key) => !people.some((p) => p.key === k) && !HEROES.some((h) => taken.includes(h.id) && h.key === k);
        const at = Math.max(0, rest.findIndex((h) => lacks(h.key)));
        hero = rest.splice(at, 1)[0];
      }
      const a = (id / TEAM) * TAU + Math.PI / 4;
      const x = W / 2 + Math.cos(a) * 60;
      const y = H / 2 + Math.sin(a) * 50;
      people.push({
        id, hero: hero.id, key: hero.key, live: live.includes(id), x, y, ox: x, oy: y, face: 'down', walk: 0,
        hp: HP, down: false, raise: 0, hurt: 0, cool: this.rng.next() * 0.4, keys: [], skills: [], made: 0, took: 0,
        haste: 0, aura: 0, auraPow: 0, lock: 0, pick: 0, save: 0, saved: 0, dealt: 0, healed: 0, raised: 0, part: live.includes(id) ? 1 : BOT, mind: newMind(this.rng, hero.key),
      });
    }
    this.s = {
      tick: 0, seed, rng: 0, next: 100, phase: 'prep', wave: -1, t: PREP, people, foes: [], caps: [], shots: [], fires: [], bars: [], boss: null,
      queue: [], gap: 0, owed: 0, kills: 0, capIn: 0,
    };
    // Four of each key around the team: the first skill is a matter of choosing.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      this.addCap(KEYS[i % 3], W / 2 + Math.cos(a) * 235, H / 2 + Math.sin(a) * 185);
    }
  }
  save(): string {
    this.s.rng = this.rng.state;
    return JSON.stringify(this.s);
  }
  static load(text: string, hard = HARD): Sim {
    const sim = new Sim(0, [], {}, hard);
    sim.s = JSON.parse(text);
    sim.rng.state = sim.s.rng;
    return sim;
  }

  // ---- looking around ---------------------------------------------------------------
  up(): Person[] { return this.s.people.filter((p) => !p.down); }
  bossFoe(): Foe | undefined { return this.s.foes.find((f) => f.kind === 'boss'); }
  nearestFoe(p: { x: number; y: number }, range: number): Foe | null {
    let best: Foe | null = null;
    let at = range;
    for (const f of this.s.foes) { const d = dist(f, p) - f.r; if (d < at) { at = d; best = f; } }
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
    this.flying();
    for (const f of s.fires) {
      f.t -= DT;
      if (s.tick % 15 === 0) for (const o of s.foes) if (dist(o, f) - o.r < f.r) this.strike(o, f.dps / 4, f.by);
    }
    s.fires = s.fires.filter((f) => f.t > 0);
    this.bury();
    this.direct();
  }

  private act(p: Person, i: Input): void {
    for (const k of p.skills) k.cd = Math.max(0, k.cd - DT);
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
      p.x = clamp(p.x + mx * SPEED * DT, 18, W - 18);
      p.y = clamp(p.y + my * SPEED * DT, 34, H - 12);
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
      const f = this.nearestFoe(p, SHOT.range);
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
    k.cd = cd;
    this.events.push({ t: 'cast', id: p.id, combo: k.id, x: p.x, y: p.y, to, r });
  }

  /** Those who stand next to somebody fallen or locked help them. */
  private care(): void {
    for (const p of this.s.people) {
      if (p.lock > 0) {
        p.lock -= DT;
        p.pick = this.up().some((o) => o !== p && o.lock <= 0 && dist(o, p) < NEAR) ? p.pick + DT : Math.max(0, p.pick - DT);
        if (p.pick >= UNLOCK || p.lock <= 0) this.free(p);
        else if (this.s.tick % 30 === 0) this.hit(p, (BOSS.lock.dps / 2) * this.hard);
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
  hit(p: Person, dmg: number): void {
    if (p.down) return;
    p.hp -= dmg;
    this.events.push({ t: 'hurt', id: p.id, x: p.x, y: p.y, n: Math.round(dmg) });
    if (p.hp > 0) return;
    // What was saved comes back early for those it would come too late for.
    if (p.save > 0) { p.hp = 1; p.save = 0; this.heal(p, Math.max(20, p.saved * 0.6), p.id); p.hurt = 1; return; }
    p.hp = 0;
    p.down = true;
    p.raise = p.lock = p.pick = p.aura = p.haste = 0;
    this.events.push({ t: 'fall', id: p.id, x: p.x, y: p.y, n: 0 });
  }
  strike(f: Foe, dmg: number, by: number, big = false): number {
    if (f.hp <= 0) return 0;
    const b = this.s.boss;
    let v = dmg;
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
    this.s.caps.push({ id: this.s.next++, key, x: clamp(x, 40, W - 40), y: clamp(y, 60, H - 40), t: 0, not });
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
  private addFoe(kind: FoeKind, x: number, y: number): Foe {
    const d = FOES[kind];
    const hp = d.hp * this.hard;
    const f: Foe = { id: this.s.next++, kind, x, y, ox: x, oy: y, hp, max: hp, r: d.r, freeze: 0, chill: 0, act: d.every * (0.5 + this.rng.next() * 0.5), walk: this.rng.next(), face: 1 };
    this.s.foes.push(f);
    return f;
  }
  private enter(kind: FoeKind): void {
    const side = this.rng.int(4);
    const u = this.rng.next();
    this.addFoe(kind, side === 0 ? -30 : side === 1 ? W + 30 : u * W, side === 2 ? -10 : side === 3 ? H + 40 : u * H);
  }
  private foeActs(f: Foe): void {
    if (f.freeze > 0) { f.freeze -= DT; return; }
    const slow = f.chill > 0 ? 0.45 : 1;
    f.chill = Math.max(0, f.chill - DT);
    let p: Person | null = null;
    for (const o of this.up()) if (!p || dist(o, f) < dist(p, f)) p = o;
    if (!p) return;
    const d = dist(p, f);
    const def = FOES[f.kind as FoeKind];
    f.act -= DT * slow;
    const near = f.kind === 'video' ? 250 : f.r + 8;
    if (d > near) {
      let vx = (p.x - f.x) / d;
      let vy = (p.y - f.y) / d;
      for (const o of this.s.foes) {
        if (o === f) continue;
        const gap = dist(o, f);
        const want = (f.r + o.r) * 0.85;
        if (gap < want) { vx += ((f.x - o.x) / (gap || 1)) * 0.9 * (1 - gap / want); vy += ((f.y - o.y) / (gap || 1)) * 0.9 * (1 - gap / want); }
      }
      f.x += vx * def.speed * slow * DT;
      f.y += vy * def.speed * slow * DT;
      f.walk += DT * slow;
      if (Math.abs(vx) > 0.2) f.face = vx > 0 ? 1 : -1;
    }
    if (f.act > 0) return;
    if (f.kind === 'video') {
      if (d > 420) return;
      f.act = def.every;
      const a = Math.atan2(p.y - f.y, p.x - f.x);
      this.s.shots.push({ x: f.x, y: f.y - 14, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, dmg: def.dmg * this.hard, t: 5 });
    } else if (d < near + 8) { f.act = def.every; this.hit(p, def.dmg * this.hard); }
  }
  private flying(): void {
    const s = this.s;
    s.shots = s.shots.filter((b) => {
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      if ((b.t -= DT) <= 0 || b.x < -20 || b.y < -20 || b.x > W + 20 || b.y > H + 20) return false;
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
    b.age += DT;
    this.barsFall(dt);
    if ((s.capIn -= DT) <= 0) { s.capIn = 5.5; const a = this.rng.next() * TAU; this.addCap(this.rng.pick(KEYS), W / 2 + Math.cos(a) * 400, H / 2 + Math.sin(a) * 270); }
    if (b.stun > 0) { b.stun -= DT; return; }
    for (const p of this.up()) if (p.hurt <= 0 && dist(p, f) < f.r + 14) { p.hurt = 0.9; this.hit(p, BOSS.touch * this.hard); }
    if (b.stuck > 0) {
      if ((b.stuck -= DT) <= 0) { b.stuck = 0; b.shield = 0; b.next = 2; this.events.push({ t: 'late' }); for (const p of this.up()) this.hit(p, BOSS.stuck.dmg * this.hard); }
      return;
    }
    if (b.spin) {
      if ((b.spin.t += dt) >= b.spin.of) {
        const a = gapAt(b.spin);
        b.spin = null;
        this.events.push({ t: 'slam' });
        for (const p of this.up()) if (!inGap(f, a, p)) this.hit(p, BOSS.spin.dmg * this.hard);
      }
      return;
    }
    const goal = this.up().sort((p, q) => dist(p, f) - dist(q, f))[0];
    if (goal) {
      // It keeps off the edges, so that there is always room for the gap.
      const d = dist(goal, f) || 1;
      f.x = clamp(f.x + ((goal.x - f.x) / d) * BOSS.speed * dt, 300, W - 300);
      f.y = clamp(f.y + ((goal.y - f.y) / d) * BOSS.speed * dt, 250, H - 230);
    }
    if ((b.next -= dt) > 0) return;
    const share = f.hp / f.max;
    const angry = b.age > BOSS.rage || share < 0.3;
    b.next = angry ? BOSS.angry : BOSS.every;
    if (!b.was && share < 0.55) {
      b.was = true;
      b.stuck = BOSS.stuck.t;
      b.shield = BOSS.stuck.shield * this.hard;
      s.bars = [];
      this.events.push({ t: 'stuck' });
      return;
    }
    if (share < [0.8, 0.38, -1][b.called]) {
      b.called++;
      s.owed += 4;
      s.kills = 6;
      for (let i = 0; i < 6; i++) this.enter(i === 5 ? 'video' : 'popup');
      this.events.push({ t: 'call' });
      return;
    }
    const what = (['dots', 'spin', 'bars', 'lock', 'dots', 'bars', 'spin', 'lock'] as const)[b.n++ % 8];
    if (what === 'spin') {
      b.spin = { from: this.rng.next() * TAU, turn: (this.rng.next() < 0.5 ? -1 : 1) * this.rng.range(1.6, 2.7), t: 0, of: BOSS.spin.t * (angry ? 0.86 : 1) };
      this.events.push({ t: 'spin' });
    } else if (what === 'bars') {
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
        s.shots.push({ x: f.x + Math.cos(a) * 50, y: f.y - 20 + Math.sin(a) * 50, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dmg: dmg * this.hard, t: 7 });
      }
      this.events.push({ t: 'dots' });
    }
  }
  private barsFall(dt: number): void {
    let fell = false;
    this.s.bars = this.s.bars.filter((b) => {
      if ((b.t += dt) < b.of) return true;
      fell = true;
      for (const p of this.up()) if (inBar(b, p)) this.hit(p, BOSS.bars.dmg * this.hard);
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
      if (s.t <= 0) this.startWave(0);
    } else if (s.phase === 'wave') {
      if (s.queue.length && (s.gap -= DT) <= 0) { this.enter(s.queue.pop()!); s.gap = WAVES[s.wave].secs / Math.max(1, s.kills); }
      if (!s.queue.length && !s.foes.length) {
        s.phase = 'rest';
        s.t = REST;
        s.shots = [];
        for (const p of s.people) { if (p.down) this.raise(p, 0.5, null); this.heal(p, 45, p.id); }
        this.events.push({ t: 'rest' });
      }
    } else if (s.phase === 'rest') {
      if (s.t <= 0) s.wave + 1 < WAVES.length ? this.startWave(s.wave + 1) : this.startBoss();
    } else if (s.phase === 'boss') {
      const f = this.bossFoe()!;
      if (f.hp > 0) return;
      s.phase = 'won';
      s.foes = [];
      s.shots = [];
      s.bars = [];
      for (const p of s.people) if (p.down) this.raise(p, 0.5, null);
      this.events.push({ t: 'over', won: true });
    }
  }
  private startWave(n: number): void {
    const s = this.s;
    const w = WAVES[n];
    s.phase = 'wave';
    s.wave = n;
    s.queue = this.rng.shuffle((Object.entries(w.foes) as [FoeKind, number][]).flatMap(([k, c]) => Array.from({ length: c }, () => k)));
    s.kills = s.queue.length;
    s.gap = 0;
    s.owed = w.keys;
    this.events.push({ t: 'wave', n });
  }
  startBoss(): void {
    const s = this.s;
    s.phase = 'boss';
    s.capIn = 4;
    for (const p of s.people) this.heal(p, 100, p.id);
    const hp = BOSS.hp * this.hard;
    s.foes.push({ id: s.next++, kind: 'boss', x: W / 2, y: H / 2 - 60, ox: W / 2, oy: H / 2 - 60, hp, max: hp, r: BOSS.r, freeze: 0, chill: 0, act: 0, walk: 0, face: 1 });
    s.boss = { next: 3, n: 0, age: 0, spin: null, shield: 0, stuck: 0, stun: 0, was: false, called: 0, lastLock: -1 };
    for (const p of s.people) { const d = Math.hypot(p.x - W / 2, p.y - (H / 2 - 60)); if (d < 140) p.y = H / 2 + 120; }
    this.events.push({ t: 'boss' });
  }
}
