// The rules of "End Task": two teams of three, one against one at a time, and whoever wins stays in.
// Everybody acts through an `Input`, one step is 1/60 second, chance comes from the seed alone, and the state `s`
// is plain data: kept as text and read again with `Sim.from`, it goes on exactly as before.
import { Rng } from '../../../shared/engine';
import { APART, CLOCK, COST, CRACKS, FALL, HALF, HEAL, HOLD, HZ, LAST, LEVELS, LOW, MOST, RING, STATS, WALL, type HeroId, type Skill } from './data';
import { BEATS, KITS, type Hit, type Move, type MoveId, type Shot, type ShotKind } from './kits';
import { feed, idle, motion, newPad, take, type Input, type Pad } from './pad';
import { newMind, think, type Mind } from './bots';

export { idle, type Input };
export type Do = 'free' | 'jump' | 'move' | 'roll' | 'hop' | 'guard' | 'hurt' | 'thrown' | 'flat' | 'rise' | 'hold' | 'held' | 'final' | 'win';
export interface Act { do: Do; t: number; m: MoveId | ''; /** 0 nothing touched yet, 1 blocked, 2 hit. */ touch: number; struck: number; last: number; ex: boolean; n: number; dir: number }
export interface Body {
  side: 0 | 1; hero: HeroId; x: number; y: number; vx: number; vy: number; face: number; hp: number;
  act: Act; stun: number;
  /** Crouching, blocking low or high, as it was in the last tick. */
  low: boolean;
  pad: Pad; mind: Mind;
  /** What it takes in one go, until it stands again. */
  hits: number; taken: number; air: number; safe: boolean; from: number;
  armor: number; gut: boolean;
  /** Ticks for which its feet still stick to the ground. */
  slow: number;
}
export interface Flying { id: number; by: 0 | 1; kind: ShotKind; hero: HeroId; m: MoveId; n: number; x: number; y: number; vx: number; vy: number; t: number; hits: number; next: number; ex: boolean; lies: boolean }
export interface Team { heroes: HeroId[]; at: number; power: number; best: number; dealt: number; human: boolean; skill: number; /** Who has already done its finish: once in a bout for each. */ used: HeroId[] }
export type Mode = 'team' | 'practice';
/** What the wooden one does in practice. */
export type Dummy = 'stand' | 'block' | 'fight';
export type Phase = 'intro' | 'fight' | 'ko' | 'through' | 'over';
export interface State {
  tick: number; seed: number; mode: Mode; dummy: Dummy; phase: Phase; t: number; clock: number; stop: number; round: number; tab: number;
  cracks: [number, number]; teams: [Team, Team]; bodies: [Body, Body]; shots: Flying[]; next: number;
  /** 0 or 1 is the side that won, 2 is a draw. */
  won: number; perfect: number;
}
export type Event =
  | { e: 'hit'; by: number; id: number; x: number; y: number; dmg: number; level: number; big: boolean; dir: number; hits: number }
  | { e: 'block'; id: number; x: number; y: number; level: number }
  | { e: 'swing' | 'jump' | 'roll' | 'slip' | 'ex' | 'super' | 'finish' | 'empty' | 'tech' | 'grab' | 'up' | 'armor'; id: number }
  | { e: 'shot'; id: number; kind: ShotKind } | { e: 'pop'; x: number; y: number; kind: ShotKind; hero: HeroId }
  | { e: 'floor'; id: number; x: number } | { e: 'crack'; side: number } | { e: 'through'; side: number }
  | { e: 'ko'; id: number } | { e: 'time' } | { e: 'round' } | { e: 'go' } | { e: 'over' } | { e: 'beat'; id: number; n: number };

const act = (d: Do, m: MoveId | '' = '', dir = 0): Act => ({ do: d, t: 0, m, touch: 0, struck: 0, last: -99, ex: false, n: 0, dir });
/** A super stands still when it begins, so it is asked sooner whether the button is still held. */
const LONG = 3;
const FLAT = 26, RISE = 12, INTRO = 80, KO = 130, THROUGH = 64, ROLL = 27, TECH = 9, BEAT = 11;
/** What the button for specials does in the air, for those who have something for it. */
const SKY = Object.fromEntries((Object.keys(KITS) as HeroId[]).map((h) => [h, (['f', 'd'] as const).find((m) => KITS[h][m].sky)])) as Record<HeroId, MoveId | undefined>;
export const FINAL = BEATS.length * BEAT + 26;

export class Sim {
  events: Event[] = [];
  rng: Rng;
  constructor(public s: State) { this.rng = new Rng(s.seed); }
  static start(seed: number, teams: [HeroId[], HeroId[]], level: number, human: [boolean, boolean] = [true, false], mode: Mode = 'team'): Sim {
    const team = (i: number): Team => ({ heroes: teams[i], at: 0, power: mode === 'practice' ? 100 : 0, best: 0, dealt: 0, human: human[i], skill: level, used: [] });
    const s: State = { tick: 0, seed, mode, dummy: 'stand', phase: 'intro', t: 0, clock: CLOCK * HZ, stop: 0, round: 1, tab: 0, cracks: [0, 0], teams: [team(0), team(1)], bodies: [fresh(0, teams[0][0]), fresh(1, teams[1][0])], shots: [], next: 1, won: -1, perfect: 0 };
    return new Sim(s);
  }
  static from(text: string): Sim { return new Sim(JSON.parse(text) as State); }
  save(): string { return JSON.stringify({ ...this.s, seed: this.rng.state }); }

  other(b: Body): Body { return this.s.bodies[1 - b.side]; }
  team(b: Body): Team { return this.s.teams[b.side]; }
  skill(b: Body): Skill { return LEVELS[this.team(b).skill]; }
  move(b: Body): Move | null { return b.act.m ? KITS[b.hero][b.act.m] : null; }

  /** `inputs` are those of people; whoever is played by the computer is asked for its own. */
  step(inputs: [Input, Input]): void {
    const s = this.s;
    s.tick++;
    this.events = [];
    if (s.phase === 'over') { s.t++; this.fall(); return; }
    const on = s.phase === 'fight';
    const still = s.stop > 0;
    for (const b of s.bodies) {
      const team = this.team(b);
      const i = !on ? idle() : team.human ? inputs[b.side] : s.mode === 'practice' && s.dummy !== 'fight' ? { ...idle(), x: s.dummy === 'block' ? -b.face : 0, y: s.dummy === 'block' && this.lowComes(b) ? 1 : 0 } : think(this, b);
      feed(b.pad, i, s.tick, still);
    }
    if (still) { s.stop--; return; }
    s.t++;
    if (s.phase === 'intro' && s.t >= INTRO) { s.phase = 'fight'; s.t = 0; this.events.push({ e: 'go' }); }
    if (s.phase === 'through') { this.through(); return; }
    if (s.phase === 'ko' && s.t >= KO) { this.next(); return; }
    for (const b of s.bodies) this.act(b, on);
    for (const b of s.bodies) this.go(b);
    this.apart();
    if (s.phase === 'fight') { this.strike(); this.fly(); this.judge(); } else s.shots = [];
  }

  // ---- what somebody does ------------------------------------------------------------------------------
  begin(b: Body, d: Do, m: MoveId | '' = '', dir = 0): void {
    b.act = act(d, m, dir);
    if (d === 'free') { b.hits = b.taken = b.air = 0; b.safe = false; }
  }
  private free(b: Body): boolean { return b.act.do === 'free'; }
  /** Whether it may block now: away from the other one, on the ground, and with nothing else to do. */
  guards(b: Body, hit: Hit, from: number): boolean {
    const i = b.pad.now;
    if (b.y > 0 || !(this.free(b) || b.act.do === 'guard')) return false;
    if (i.x === 0 || i.x !== -Math.sign(from - b.x || b.face)) return false;
    return hit.at === 'low' ? i.y > 0 : hit.at === 'over' ? i.y <= 0 : true;
  }
  private lowComes(b: Body): boolean { return this.move(this.other(b))?.at === 'low'; }

  private act(b: Body, on: boolean): void {
    const a = b.act, i = b.pad.now, st = STATS[b.hero], o = this.other(b);
    a.t++;
    if (b.slow > 0) b.slow--;
    switch (a.do) {
      case 'free': {
        if (Math.abs(o.x - b.x) > 8) b.face = Math.sign(o.x - b.x);
        b.low = i.y > 0;
        b.vx = 0;
        if (!on) { if (this.s.phase === 'ko' && b.hp > 0 && a.t > 30) this.begin(b, 'win'); break; }
        if (this.attack(b, 0)) break;
        if (take(b.pad, 'roll')) { this.roll(b); break; }
        if (b.pad.early.jump) { take(b.pad, 'jump'); this.begin(b, 'hop', '', i.x); break; }
        if (b.low) break;
        const ahead = i.x === b.face;
        b.vx = i.x * (b.slow ? 0.5 : 1) * (ahead ? (b.pad.run === i.x && !b.slow ? st.run : st.walk) : st.back);
        break;
      }
      // Down in the knees before a jump. Up and the special is a move of its own, however the two arrive.
      case 'hop':
        b.vx *= 0.7;
        if (this.up(b)) break;
        if (i.x) a.dir = i.x;
        if (a.t >= 4) { const short = !(i.jump || i.y < 0); const { dir } = a; this.begin(b, 'jump', '', dir); b.vy = short ? st.jump * 0.72 : st.jump; b.vx = dir * st.far * (b.pad.run ? 1.25 : 1); b.y = 1; this.events.push({ e: 'jump', id: b.side }); }
        break;
      case 'jump':
        if (a.t < 6 && this.up(b)) break;
        if (take(b.pad, 'trick')) { const m = SKY[b.hero]; this.start(b, m ?? 'ah'); if (m) b.act.t = 3; } else if (take(b.pad, 'heavy')) this.start(b, 'ah'); else if (take(b.pad, 'light')) this.start(b, 'al');
        break;
      case 'move': this.moving(b); break;
      case 'roll': b.vx = a.dir * (a.t < 20 ? 14 : 14 * (1 - (a.t - 20) / 7)); if (a.t >= ROLL) this.begin(b, 'free'); break;
      case 'guard': b.vx *= 0.82; b.low = i.y > 0; if (b.pad.early.roll && this.pay(b, COST.slip)) { take(b.pad, 'roll'); this.roll(b); this.events.push({ e: 'slip', id: b.side }); } else if (--b.stun <= 0) this.begin(b, 'free'); break;
      case 'hurt': b.vx *= 0.82; if (--b.stun <= 0) this.begin(b, 'free'); break;
      case 'thrown': break;
      case 'flat': b.vx *= 0.8; if (b.hp <= 0) break; if (a.t < 7 && take(b.pad, 'roll')) { this.begin(b, 'free'); this.roll(b); } else if (a.t >= FLAT) { this.begin(b, 'rise'); this.events.push({ e: 'up', id: b.side }); } break;
      case 'rise': if (a.t >= RISE) this.begin(b, 'free'); break;
      case 'hold': this.holding(b); break;
      case 'final': this.final(b); break;
      case 'held': b.vx = b.vy = 0; if (o.act.do !== 'hold' && o.act.do !== 'final') { this.begin(b, 'thrown'); b.vy = 6; } break;
      case 'win': b.vx = 0; break;
    }
  }
  private up(b: Body): boolean {
    const { pad } = b;
    if (!pad.early.trick && !((pad.early.light || pad.early.heavy) && motion(pad, this.s.tick, b.face) === 'u')) return false;
    if (!take(pad, 'trick')) { take(pad, 'light'); take(pad, 'heavy'); }
    b.y = 0; b.vy = 0;
    return this.start(b, 'u');
  }
  private roll(b: Body): void { this.begin(b, 'roll', '', b.pad.now.x || b.face); this.events.push({ e: 'roll', id: b.side }); }
  private pay(b: Body, cost: number): boolean {
    const t = this.team(b);
    if (t.power < cost) return false;
    if (this.s.mode !== 'practice') t.power -= cost;
    return true;
  }
  private charge(b: Body, by: number): void { const t = this.team(b); t.power = Math.min(100, t.power + by); }

  /** Starts what was pressed, if it stands above `level`, the level of the move it comes from. */
  private attack(b: Body, level: number): boolean {
    const { pad } = b, i = pad.now, from = b.act.m;
    if (level < 4 && pad.early.super) {
      if (this.pay(b, COST.super)) { take(pad, 'super'); return this.start(b, 'super'); }
      if (pad.early.super === 7) this.events.push({ e: 'empty', id: b.side });
    }
    if (level < 3) {
      if (take(pad, 'trick')) return this.start(b, i.y < 0 ? 'u' : i.y > 0 ? 'd' : 'f');
      if (pad.early.light || pad.early.heavy) { const m = motion(pad, this.s.tick, b.face); if (m) { take(pad, 'light'); take(pad, 'heavy'); return this.start(b, m); } }
    }
    if (level < 2 && pad.early.heavy) {
      take(pad, 'heavy');
      const o = this.other(b);
      if (!level && i.x && i.y <= 0 && Math.abs(o.x - b.x) < 175 && o.y === 0 && ['free', 'guard', 'move', 'hop', 'roll'].includes(o.act.do)) return this.start(b, 'throw');
      return this.start(b, i.y > 0 ? 'ch' : 'h');
    }
    if (level < 2 && pad.early.light && (level === 0 || from === 'l' || from === 'cl')) { take(pad, 'light'); return this.start(b, i.y > 0 && from !== 'l' && !(from === 'cl' && b.act.n) ? 'cl' : level ? 'l2' : 'l'); }
    return false;
  }
  start(b: Body, m: MoveId): boolean {
    const again = b.act.m === 'cl' && m === 'cl' ? 1 : 0;
    if (b.y <= 0) { const o = this.other(b); if (Math.abs(o.x - b.x) > 8 && !['thrown'].includes(o.act.do)) b.face = Math.sign(o.x - b.x); }
    this.begin(b, 'move', m);
    b.act.n = again;
    b.armor = KITS[b.hero][m].armor ? 1 : 0;
    b.low = !!KITS[b.hero][m].low;
    this.events.push({ e: m === 'super' ? 'super' : 'swing', id: b.side });
    if (m === 'super') this.s.stop = 26;
    return true;
  }
  private moving(b: Body): void {
    const a = b.act, m = this.move(b)!, t = a.t, air = b.y > 0;
    // A longer press makes more of it.
    if (t === HOLD && m.level === 3 && b.pad.now.trick && this.pay(b, COST.ex)) { a.ex = true; this.s.stop = 5; this.events.push({ e: 'ex', id: b.side }); }
    if (t === LONG && a.m === 'super' && b.pad.now.super && !this.team(b).used.includes(b.hero) && this.team(b).power >= COST.finish - COST.super - (this.s.mode === 'practice' ? 100 : 0) && this.pay(b, COST.finish - COST.super)) { if (this.s.mode !== 'practice') this.team(b).used.push(b.hero); this.begin(b, 'move', 'finish'); this.s.stop = 30; this.events.push({ e: 'finish', id: b.side }); return; }
    const end = m.wait + m.live;
    if (t <= m.wait) { if (m.ready) b.vx = b.face * m.ready; else if (!air) b.vx *= 0.75; }
    if (t === m.wait) {
      if (m.rise) { b.vy = m.rise; b.y = Math.max(1, b.y); } else if (m.sky && air) b.vy = 7;
      if (m.shots && !m.each) for (const [n] of m.shots.entries()) this.shoot(b, n);
    }
    if (t > m.wait && t <= end) {
      if (m.go) b.vx = b.face * m.go * (a.ex ? 1.2 : 1); else if (!air) b.vx *= 0.75;
      if (m.shots && m.each && (t - m.wait) % m.each === 0) { const n = (t - m.wait) / m.each - 1; if (n < m.shots.length) this.shoot(b, n); }
    }
    if (t > end && !air) b.vx *= 0.78;
    // Whoever hit or was blocked may go on with something greater, until the move is over.
    if (a.touch && !air && t > m.wait && a.m !== 'throw' && this.attack(b, m.level)) return;
    if (a.touch && air && a.m === 'al' && take(b.pad, 'heavy')) { this.start(b, 'ah'); return; }
    if (!air && t >= end + m.rest && !(m.rise && t < m.wait + 4)) this.begin(b, 'free');
  }
  private shoot(b: Body, n: number): void {
    const m = b.act.m as MoveId, h = KITS[b.hero][m].shots![n];
    // The rain comes down over the other one, all else flies from the hand.
    const x = h.rain ? this.other(b).x + h.x : b.x + b.face * h.x;
    this.s.shots.push({ id: this.s.next++, by: b.side, kind: h.kind, hero: b.hero, m, n, x, y: b.y + h.y, vx: b.face * h.vx * (b.act.ex ? 1.3 : 1), vy: h.vy ?? 0, t: 0, hits: (h.hits ?? 1) + (b.act.ex ? 1 : 0), next: 0, ex: b.act.ex, lies: false });
    this.events.push({ e: 'shot', id: b.side, kind: h.kind });
  }

  // ---- holding somebody -----------------------------------------------------------------------------------
  private seize(a: Body, b: Body): void {
    this.begin(a, 'hold', a.act.m); this.begin(b, 'held');
    a.vx = a.vy = b.vx = b.vy = 0; b.y = 0; b.face = -a.face; b.from = a.side; b.act.ex = false;
    this.events.push({ e: 'grab', id: a.side });
  }
  private holding(a: Body): void {
    const b = this.other(a), m = this.move(a)!, h = m.hold!, t = a.act.t, u = t / h.ticks;
    if (a.act.m === 'throw' && t <= TECH && take(b.pad, 'heavy')) {
      for (const c of [a, b]) { this.begin(c, 'guard'); c.stun = 12; c.vx = -c.face * 13; }
      this.events.push({ e: 'tech', id: b.side });
      return;
    }
    const lift = h.high ? Math.min(1, Math.max(0, (u - 0.2) * 4)) : 0;
    b.x = a.x + a.face * (150 - lift * 130); b.y = lift * 215;
    this.inside(b);
    if (t < h.ticks) return;
    this.begin(a, 'move', a.act.m); a.act.t = m.wait + m.live;
    b.x = a.x + a.face * 120; this.inside(b);
    if (h.through) { this.hurt(a, b, { dmg: h.dmg, push: 26, stun: 0, guard: 0, stop: 18, drop: true, big: true }, 4, b.x, 150); if (b.hp > 0) this.burst(a.face > 0 ? 1 : 0); return; }
    this.hurt(a, b, { dmg: h.dmg * (a.act.ex ? 1.25 : 1), push: 15, stun: 0, guard: 0, stop: 12, drop: true, big: true }, 3, b.x, 130);
  }
  /** The finish: one blow after the other, and the window closes. */
  private final(a: Body): void {
    const b = this.other(a), t = a.act.t, n = Math.floor(t / BEAT);
    a.vx = b.vx = 0;
    if (t % BEAT === 0 && n >= 1 && n <= BEATS.length) {
      const last = n === BEATS.length;
      a.act.n = n;
      this.events.push({ e: 'beat', id: a.side, n });
      if (!last) this.wound(a, b, 44, 4, b.x - a.face * 40, 90 + ((n * 53) % 120), false);
      else { this.hurt(a, b, { dmg: 260, push: 24, stun: 0, guard: 0, stop: 26, drop: true, big: true }, 4, b.x, 140); a.act.dir = 1; }
    }
    if (t >= FINAL) this.begin(a, 'free');
  }

  // ---- where they are ----------------------------------------------------------------------------------------
  private go(b: Body): void {
    b.x += b.vx;
    if (b.y > 0 || b.vy > 0) {
      if (b.act.do === 'held') return;
      b.y += b.vy;
      b.vy -= FALL * (b.act.do === 'thrown' ? 1 + b.air * 0.07 : 1);
      if (b.y <= 0) this.land(b);
    }
    this.inside(b);
  }
  private inside(b: Body): void { b.x = Math.max(WALL, Math.min(RING - WALL, b.x)); }
  private land(b: Body): void {
    b.y = b.vy = 0;
    const a = b.act;
    if (a.do === 'thrown') { this.begin2(b, 'flat'); this.events.push({ e: 'floor', id: b.side, x: b.x }); } else if (a.do === 'jump') { b.vx = 0; this.begin(b, 'free'); } else if (a.do === 'move') {
      const m = this.move(b)!;
      b.vx = 0;
      // A blow in the air ends on the ground; one that rose has to find its feet first.
      if (a.m === 'al' || a.m === 'ah') { const { touch } = a; this.begin(b, 'free'); if (!touch) { b.act = { ...act('move', 'l'), t: 14 }; } } else if (m.rise) a.t = Math.max(a.t, m.wait + m.live + 1);
    }
  }
  /** Lies down without being forgiven what it took. */
  private begin2(b: Body, d: Do): void { b.act = act(d); }
  private fall(): void { for (const b of this.s.bodies) { b.act.t++; if (b.y > 0 || b.vy > 0) this.go(b); else b.vx = 0; } }
  private apart(): void {
    const [a, b] = this.s.bodies;
    const soft = (c: Body) => ['roll', 'held', 'hold', 'flat', 'thrown'].includes(c.act.do) || (c.act.do === 'move' && !!this.move(c)!.soft);
    const dx = b.x - a.x, gap = Math.abs(dx);
    if (!soft(a) && !soft(b) && gap < HALF * 2 && Math.abs(a.y - b.y) < 150) {
      const by = (HALF * 2 - gap) / 2, way = dx === 0 ? (a.face || 1) : Math.sign(dx);
      a.x -= way * Math.min(by, 14); b.x += way * Math.min(by, 14);
      this.inside(a); this.inside(b);
      // Against the wall the other one has to give way.
      const left = HALF * 2 - Math.abs(b.x - a.x);
      if (left > 0) { if (a.x <= WALL || a.x >= RING - WALL) b.x += way * Math.min(left, 14); else if (b.x <= WALL || b.x >= RING - WALL) a.x -= way * Math.min(left, 14); this.inside(a); this.inside(b); }
    }
    const far = Math.abs(b.x - a.x) - APART;
    if (far > 0) { const way = Math.sign(b.x - a.x); const share = Math.abs(a.vx) + Math.abs(b.vx) || 1; a.x += (way * far * Math.abs(a.vx)) / share; b.x -= (way * far * Math.abs(b.vx)) / share; }
  }

  // ---- hits ------------------------------------------------------------------------------------------------------
  /** Nobody can touch it just now. */
  safe(b: Body): boolean {
    const a = b.act, m = this.move(b);
    return b.safe || b.hp <= 0 || ['flat', 'rise', 'held', 'hold', 'final'].includes(a.do) || (a.do === 'roll' && a.t < 21) || (a.do === 'move' && !!m?.safe && a.t <= m.safe);
  }
  private high(b: Body): number { return STATS[b.hero].high * (b.low || b.act.do === 'thrown' ? LOW : 1); }
  private strike(): void {
    // Both are looked at before either is hurt, so that two blows can meet.
    const found = this.s.bodies.map((a) => {
      const b = this.other(a), m = this.move(a), t = a.act.t;
      if (a.act.do !== 'move' || !m || t <= m.wait || t > m.wait + m.live || (!m.dmg && !m.hold)) return null;
      const most = m.every ? Math.ceil(m.live / m.every) : 1;
      if (a.act.struck >= most || t - a.act.last < (m.every ?? 0)) return null;
      const dx = (b.x - a.x) * a.face, [x0, x1, y0, y1] = m.box;
      if (dx + HALF <= x0 || dx - HALF >= x1 || b.y + this.high(b) <= a.y + y0 || b.y >= a.y + y1) return null;
      if (m.hold) return b.y > 0 || b.hp <= 0 || ['flat', 'rise', 'held', 'hurt', 'thrown', 'final', 'hold'].includes(b.act.do) || (b.act.do === 'move' && this.safe(b)) ? null : { a, b, m, own: a.act };
      return this.safe(b) ? null : { a, b, m, own: a.act };
    });
    for (const f of found) {
      if (!f || this.s.bodies.some((c) => c.act.do === 'hold')) continue;
      const { a, b, m, own } = f;
      // Two blows may meet, but whoever was hit just now holds nobody.
      const met = own !== a.act;
      if (met && (m.hold || own.m === 'finish')) continue;
      if (m.hold) { this.seize(a, b); continue; }
      own.struck++; own.last = own.t;
      const left = m.wait + m.live - own.t;
      const end = !!m.every && left < m.every;
      if (end) own.struck = 99;
      const hit: Hit = { ...m, ...(end ? m.last : {}) };
      if (own.ex) hit.dmg *= 1.3;
      const x = Math.max(Math.min(b.x - a.face * 30, a.x + a.face * m.box[1]), Math.min(a.x, b.x)), y = Math.max(b.y + 40, Math.min(b.y + this.high(b) - 40, a.y + (m.box[2] + m.box[3]) / 2));
      const done = this.meet(a, b, hit, m.level, x, y, a.x);
      own.touch = Math.max(own.touch, done);
      if (done && m.hop && !met) { a.vy = m.hop; a.vx = -a.face * 3; this.begin(a, 'jump'); a.act.t = 6; }
      if (done === 2 && own.m === 'finish') { this.begin(a, 'final'); this.begin(b, 'held'); b.y = 0; b.face = -a.face; b.hits = 1; b.x = a.x + a.face * 165; this.inside(b); a.x = b.x - a.face * 165; this.inside(a); this.s.shots = []; }
    }
  }
  /** 0 when nothing came of it, 1 blocked, 2 hit. */
  private meet(a: Body, b: Body, hit: Hit, level: number, x: number, y: number, from: number): number {
    if (this.guards(b, hit, from)) {
      const wall = b.x <= WALL + 4 || b.x >= RING - WALL - 4;
      if (b.act.do !== 'guard') this.begin(b, 'guard'); else b.act.t = 0;
      b.stun = hit.guard;
      b.vx = -b.face * hit.push * 0.8;
      if (wall && a.y <= 0) a.vx -= a.face * hit.push * 0.8;
      if (level >= 3) this.lose(b, Math.min(b.hp - 1, hit.dmg * 0.12));
      this.charge(b, hit.dmg * 0.03 + 0.5); this.charge(a, level < 4 ? hit.dmg * 0.025 : 0);
      this.s.stop = Math.max(2, Math.round(hit.stop * 0.7));
      this.events.push({ e: 'block', id: b.side, x, y, level });
      return 1;
    }
    if (b.act.do === 'move' && b.armor > 0 && b.act.t <= this.move(b)!.wait && level < 4) {
      b.armor--; this.lose(b, Math.min(b.hp - 1, hit.dmg * 0.7)); this.s.stop = hit.stop;
      this.events.push({ e: 'armor', id: b.side }); this.events.push({ e: 'hit', by: a.side, id: b.side, x, y, dmg: hit.dmg * 0.7, level, big: false, dir: a.face, hits: 1 });
      return 1;
    }
    this.hurt(a, b, hit, level, x, y);
    return 2;
  }
  private lose(b: Body, dmg: number): void { b.hp = Math.max(0, b.hp - dmg); }
  /** Only the damage and what is counted. */
  private wound(a: Body, b: Body, dmg: number, level: number, x: number, y: number, big: boolean): void {
    b.hits++;
    dmg *= STATS[a.hero].hit;
    // Every further hit of a combo does less, but the great ones never fall below a good part of their worth.
    const real = dmg * Math.max(level >= 4 ? 0.5 : 0.25, 1 - (b.hits - 1) * 0.09);
    b.taken += real;
    this.lose(b, real);
    const t = this.team(a);
    t.dealt += real; t.best = Math.max(t.best, b.hits);
    if (level < 4) this.charge(a, dmg * 0.06);
    this.charge(b, real * 0.035);
    this.events.push({ e: 'hit', by: a.side, id: b.side, x, y, dmg: real, level, big, dir: a.face, hits: b.hits });
  }
  private hurt(a: Body, b: Body, hit: Hit, level: number, x: number, y: number): void {
    const st = STATS[b.hero], air = b.y > 0 || b.act.do === 'thrown';
    const had = b.air;
    this.wound(a, b, hit.dmg, level, x, y, !!hit.big);
    if (hit.slow) b.slow = Math.max(b.slow, hit.slow);
    if (hit.heal && a.hp > 0) a.hp = Math.min(STATS[a.hero].hp, a.hp + hit.dmg * hit.heal);
    if (hit.steal) { const t = this.team(b), got = Math.min(t.power, hit.steal); t.power -= got; this.charge(a, got); }
    const push = hit.push / st.heavy, wall = b.x <= WALL + 4 || b.x >= RING - WALL - 4;
    const keep = { hits: b.hits, taken: b.taken };
    b.from = a.side;
    b.low = false;
    if (air || hit.lift || hit.drop || b.hp <= 0) {
      this.begin2(b, 'thrown');
      b.vy = hit.lift ? hit.lift / Math.sqrt(st.heavy) : air ? 11 : 9;
      if (b.hp <= 0) b.vy = Math.max(b.vy, 15);
      b.vx = a.face * (hit.lift && hit.push < 8 ? push : Math.max(4, push * 0.7));
      b.y = Math.max(1, b.y);
      if (air) b.air = had + 1;
      if (hit.drop && air) b.air += 2;
    } else {
      b.gut = y < b.y + 130;
      this.begin2(b, 'hurt');
      b.stun = hit.stun;
      b.vx = a.face * push * (hit.pull ? -1 : 1);
      if (hit.pull) { b.vx = -a.face * Math.max(0, (Math.abs(b.x - a.x) - 150) * 0.18); }
      b.face = -a.face;
    }
    Object.assign(b, keep);
    if (b.hits >= MOST.hits || b.taken >= MOST.dmg || b.air >= MOST.air) { b.safe = true; if (b.act.do === 'hurt') { this.begin2(b, 'thrown'); b.vy = 9; b.y = 1; } }
    if (wall && a.y <= 0 && !hit.pull && a.act.do === 'move') a.vx = -a.face * hit.push * 0.9;
    if (wall && a.y <= 0 && !hit.pull && a.act.do === 'move') a.x -= a.face * hit.push;
    this.s.stop = Math.max(this.s.stop, hit.stop);
    // At the edge a heavy hit breaks the window: a crack first, then right through.
    if (hit.big && this.s.phase === 'fight' && b.hp > 0 && a.act.do !== 'hold' && (b.x <= WALL + 50 || b.x >= RING - WALL - 50)) {
      const side = b.x < RING / 2 ? 0 : 1;
      if ((side === 1) !== (a.face > 0)) return;
      if (++this.s.cracks[side] >= CRACKS) this.burst(side); else this.events.push({ e: 'crack', side });
    }
  }
  private fly(): void {
    const s = this.s;
    for (const f of s.shots) {
      const h: Shot = KITS[f.hero][f.m].shots![f.n];
      f.t++;
      if (!f.lies) {
        f.x += f.vx; f.y += f.vy; f.vy -= h.fall ?? 0;
        if (h.back && f.t === h.back) f.vx = -f.vx;
      }
      if (h.fall && f.y < h.h / 2) { if (h.lies) { f.lies = true; f.y = h.h / 2; f.vx = f.vy = 0; } else if (f.t > 6) { f.hits = 0; this.events.push({ e: 'pop', x: f.x, y: 30, kind: f.kind, hero: f.hero }); } }
      if (h.rain && f.y < 40) { f.hits = 0; this.events.push({ e: 'pop', x: f.x, y: 40, kind: f.kind, hero: f.hero }); }
      if (f.t > h.life || f.x < -80 || f.x > RING + 80) f.hits = 0;
      const b = s.bodies[1 - f.by], a = s.bodies[f.by];
      if (f.hits > 0 && f.t >= f.next && !this.safe(b) && Math.abs(b.x - f.x) < HALF + h.w / 2 && b.y < f.y + h.h / 2 && b.y + this.high(b) > f.y - h.h / 2) {
        // The hit goes the way the shot flies.
        const face = a.face; a.face = f.lies || !f.vx || h.rain ? Math.sign(b.x - a.x) || face : Math.sign(f.vx);
        const from = f.vx ? b.x - Math.sign(f.vx) * 50 : a.x;
        const did = this.meet(a, b, { ...h, dmg: h.dmg * (f.ex ? 1.15 : 1) }, f.m === 'super' ? 4 : 3, (f.x + b.x) / 2, f.y, from);
        a.face = face;
        if (did && a.act.do === 'move' && a.act.m === f.m) a.act.touch = Math.max(a.act.touch, did);
        f.hits--; f.next = f.t + 12;
        if (f.hits <= 0) this.events.push({ e: 'pop', x: f.x, y: f.y, kind: f.kind, hero: f.hero });
      }
    }
    // Two that meet are both gone. The rain is not stopped by anything.
    for (const f of s.shots) for (const g of s.shots) {
      const p = KITS[f.hero][f.m].shots![f.n], q = KITS[g.hero][g.m].shots![g.n];
      if (f.by !== 0 || g.by !== 1 || f.hits <= 0 || g.hits <= 0 || p.rain || q.rain || Math.abs(f.x - g.x) > (p.w + q.w) / 2 || Math.abs(f.y - g.y) > (p.h + q.h) / 2) continue;
      f.hits--; g.hits--; f.next = f.t + 12; g.next = g.t + 12;
      this.events.push({ e: 'pop', x: (f.x + g.x) / 2, y: (f.y + g.y) / 2, kind: f.kind, hero: f.hero });
    }
    s.shots = s.shots.filter((f) => f.hits > 0);
  }

  // ---- the bout --------------------------------------------------------------------------------------------------------
  private burst(side: number): void {
    this.s.phase = 'through'; this.s.t = 0; this.s.cracks = [0, 0]; this.s.shots = [];
    this.events.push({ e: 'through', side });
  }
  /** Both fall through the edge and into the tab next to it, and go on in the middle. */
  private through(): void {
    const s = this.s, [a, b] = s.bodies;
    if (s.t === Math.floor(THROUGH / 2)) {
      s.tab++;
      const loser = s.bodies.find((c) => c.act.do === 'thrown' || c.act.do === 'held' || c.act.do === 'flat') ?? b;
      const winner = this.other(loser), way = winner.x <= loser.x ? 1 : -1;
      winner.x = RING / 2 - way * 170; loser.x = RING / 2 + way * 170;
      winner.y = winner.vx = winner.vy = 0; winner.face = way; this.begin(winner, 'free');
      loser.y = 260; loser.vx = way * 3; loser.vy = 0; loser.face = -way; this.begin2(loser, 'thrown'); loser.safe = true;
    }
    if (s.t > THROUGH / 2) for (const c of [a, b]) { c.act.t++; this.go(c); }
    if (s.t >= THROUGH) { s.phase = 'fight'; s.t = 0; }
  }
  private judge(): void {
    const s = this.s;
    if (s.mode === 'practice') {
      for (const b of s.bodies) if (b.act.do === 'free' && b.act.t > 20) b.hp = STATS[b.hero].hp;
      for (const b of s.bodies) if (b.hp <= 0) b.hp = 1;
      for (const t of s.teams) t.power = 100;
      return;
    }
    const busy = s.bodies.some((b) => b.act.do === 'final' || b.act.do === 'hold');
    if (!busy) s.clock--;
    const down = s.bodies.filter((b) => b.hp <= 0);
    if (!down.length && s.clock > 0) return;
    if (!down.length) {
      const [a, b] = s.bodies.map((c) => c.hp / STATS[c.hero].hp);
      s.bodies.forEach((c, i) => { if ((i ? b : a) <= (i ? a : b)) c.hp = 0; });
      this.events.push({ e: 'time' });
    } else { for (const b of down) this.events.push({ e: 'ko', id: b.side }); s.stop = 22; }
    for (const b of s.bodies) if (b.hp > 0 && b.hp >= STATS[b.hero].hp) s.perfect++;
    // Whoever loses by the clock lies down as well.
    for (const b of s.bodies) if (b.hp <= 0 && !['thrown', 'held'].includes(b.act.do)) { this.begin2(b, 'thrown'); b.vy = 9; b.y = 1; }
    s.phase = 'ko'; s.t = 0; s.shots = [];
  }
  private next(): void {
    const s = this.s;
    s.teams.forEach((t, i) => { if (s.bodies[i].hp <= 0) t.at++; });
    const out = s.teams.map((t) => t.at >= t.heroes.length);
    if (out[0] || out[1]) {
      s.phase = 'over'; s.t = 0; s.won = out[0] && out[1] ? 2 : out[0] ? 1 : 0;
      this.events.push({ e: 'over' });
      return;
    }
    s.bodies = s.bodies.map((b, i) => {
      const n = fresh(i as 0 | 1, s.teams[i].heroes[s.teams[i].at]);
      if (b.hp > 0) n.hp = Math.min(STATS[b.hero].hp, b.hp + STATS[b.hero].hp * HEAL);
      else if (s.teams[i].at === s.teams[i].heroes.length - 1) s.teams[i].power = Math.max(LAST, s.teams[i].power);
      return n;
    }) as [Body, Body];
    s.phase = 'intro'; s.t = 0; s.clock = CLOCK * HZ; s.round++; s.cracks = [0, 0]; s.shots = [];
    this.events.push({ e: 'round' });
  }
  /** Practice: both back to the middle, and the wooden one learns something else. */
  again(dummy?: Dummy): void {
    const s = this.s;
    if (dummy) s.dummy = dummy;
    s.bodies = s.bodies.map((b, i) => fresh(i as 0 | 1, b.hero)) as [Body, Body];
    s.shots = []; s.cracks = [0, 0]; s.stop = 0; s.phase = 'fight';
  }
}

export function fresh(side: 0 | 1, hero: HeroId): Body {
  return { side, hero, x: RING / 2 + (side ? 260 : -260), y: 0, vx: 0, vy: 0, face: side ? -1 : 1, hp: STATS[hero].hp, slow: 0, act: act('free'), stun: 0, low: false, pad: newPad(), mind: newMind(), hits: 0, taken: 0, air: 0, safe: false, from: 0, armor: 0, gut: false };
}
