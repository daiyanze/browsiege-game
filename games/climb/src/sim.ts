// The rules of the climb. Everybody, the computer's animals too, acts only through an `Input`. One
// step is 1/60 s, chance comes only from the seed, and `s` is plain data.
import { Rng } from '../../../shared/engine';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { think, newMind, type Mind } from './bots';
import { BODY, CRUMBLE, DROP, HZ, LEVELS, LIMIT, MOVE, REST, STOMP, W } from './data';
import { Tower, holds, type Piece } from './tower';

export interface Input { x: number; y: number; jump: boolean }
export const idle = (): Input => ({ x: 0, y: 0, jump: false });
export interface Setup { seed: number; racers: number; floors: number; level: number; limit: boolean; hero: HeroId; /** With friends: what the racers after the first are, who are people too. */ friends?: HeroId[] }
export interface Racer {
  id: number; hero: HeroId;
  /** The middle of the feet. */
  x: number; y: number; vx: number; vy: number; face: number;
  /** What it stands on and what it hangs on, or -1. */
  on: number; rope: number;
  jumps: number; late: number; early: number; noRope: number; drop: number;
  stun: number; safe: number;
  /** The tick it got to the top, or 0. */
  done: number;
  held: boolean; steps: number;
  mind: Mind | null;
}
/** A popup on its way down, or, while `wait` lasts, only its warning. */
export interface Drop { id: number; x: number; y: number; end: number; wait: number }
export interface State {
  tick: number; phase: 'count' | 'race' | 'over';
  /** Ticks until the start, and, once somebody is up and the limit is on, until the end. -1 is no limit. */
  count: number; left: number;
  racers: Racer[];
  /** Crumbling pieces: ticks until it breaks if positive, until it is back if negative. */
  worn: Record<number, number>;
  drops: Drop[]; nextDrop: number; made: number; rng: number;
}
export type Ev =
  | { e: 'count'; n: number } | { e: 'jump' | 'again' | 'land' | 'grab' | 'spring' | 'fell' | 'done'; id: number; x: number; y: number }
  | { e: 'stomp' | 'hit'; id: number; by: number; x: number; y: number } | { e: 'crack' | 'broke' | 'whole'; piece: number }
  | { e: 'warn' | 'shut'; x: number; y: number } | { e: 'hurry' } | { e: 'over' };

const T = (secs: number) => Math.round(secs * HZ);
const toward = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

export class Sim {
  readonly tower: Tower;
  events: Ev[] = [];
  s: State;
  private rng: Rng;

  /** Racer 0 is the player. With `proxy` the computer plays that one too, with this skill. */
  constructor(readonly set: Setup, proxy?: number) {
    this.tower = new Tower(set.seed, set.floors);
    this.rng = new Rng(set.seed ^ 0x5bd1e995);
    const { rng } = this;
    const people = [set.hero, ...(set.friends ?? [])];
    const rest = rng.shuffle(CAST.filter((h) => !people.includes(h)) as HeroId[]);
    const spots = rng.shuffle([...Array(set.racers).keys()]);
    const [lo, hi] = LEVELS[set.level];
    this.s = {
      tick: 0, phase: 'count', count: 3 * HZ, left: -1, worn: {}, drops: [], nextDrop: T(DROP.every), made: 0, rng: 0,
      racers: spots.map((spot, id) => ({
        id, hero: people[id] ?? rest[id - people.length],
        x: 60 + ((W - 120) * (spot + 0.5)) / set.racers, y: this.tower.y(0), vx: 0, vy: 0, face: spot * 2 < set.racers ? 1 : -1,
        on: 0, rope: -1, jumps: 0, late: 0, early: 0, noRope: 0, drop: -1, stun: 0, safe: T(STOMP.atStart), done: 0, held: false, steps: 0,
        // Spread evenly, so that every race has good ones and bad ones.
        mind: people[id] && id ? null : id ? newMind(lo + ((hi - lo) * (id - 0.5)) / (set.racers - 1), rng) : proxy === undefined ? null : newMind(proxy, rng),
      })),
    };
    this.s.rng = rng.state;
  }

  /** Whether there is something to climb within an arm's length. */
  canGrab(r: Racer): boolean { return r.rope >= 0 || (!r.done && this.tower.ropesNear(r.y - 110, r.y + 10).some((l) => Math.abs(l.x - r.x) < 60 && r.y - 110 < l.bottom && r.y > l.top + 14)); }
  /** Whether a piece is there just now. */
  whole(id: number): boolean { return !(this.s.worn[id] < 0); }
  /** From the first to the last: who is up, by time, then the others by how high they are. */
  ranking(): Racer[] { return [...this.s.racers].sort((a, b) => (a.done || Infinity) - (b.done || Infinity) || a.y - b.y || a.id - b.id); }
  rankOf(id: number): number {
    const me = this.s.racers[id];
    let n = 1;
    for (const r of this.s.racers) if (r !== me && (me.done ? r.done && (r.done < me.done || (r.done === me.done && r.id < id)) : r.done || r.y < me.y || (r.y === me.y && r.id < id))) n++;
    return n;
  }
  /** Ends the race where it stands, for a player who is up and does not want to wait. */
  stop(): void { if (this.s.phase === 'race') { this.s.phase = 'over'; this.events.push({ e: 'over' }); } }

  /** Somebody has gone, and the computer goes on for them. */
  leave(id: number): void { const [lo, hi] = LEVELS[this.set.level]; this.rng.state = this.s.rng; this.s.racers[id].mind = newMind((lo + hi) / 2, this.rng); this.s.rng = this.rng.state; }

  step(inputs: Record<number, Input> = {}): void {
    const { s } = this;
    this.events = [];
    if (s.phase === 'over') return;
    this.rng.state = s.rng;
    if (s.phase === 'count') {
      if (s.count % HZ === 0) this.events.push({ e: 'count', n: s.count / HZ });
      if (s.count-- <= 0) s.phase = 'race';
      s.rng = this.rng.state;
      return;
    }
    s.tick++;
    this.wear();
    this.popups();
    for (const r of s.racers) this.move(r, r.done || r.stun ? idle() : (inputs[r.id] ?? (r.mind ? think(this, r, this.rng) : idle())));
    this.heads();
    if (s.left < 0 && this.set.limit && s.racers.some((r) => r.done)) { s.left = LIMIT * HZ; this.events.push({ e: 'hurry' }); }
    else if (s.left > 0) s.left--;
    if (s.left === 0 || s.racers.every((r) => r.done)) { s.phase = 'over'; this.events.push({ e: 'over' }); }
    s.rng = this.rng.state;
  }

  private wear(): void {
    const { worn } = this.s;
    for (const k in worn) {
      if (worn[k] > 0) { if (--worn[k] === 0) { worn[k] = -T(CRUMBLE.gone); this.events.push({ e: 'broke', piece: +k }); } }
      else if (++worn[k] >= 0) { delete worn[k]; this.events.push({ e: 'whole', piece: +k }); }
    }
  }
  private popups(): void {
    const { s, tower } = this;
    if (--s.nextDrop <= 0) {
      s.nextDrop = T(DROP.every * this.rng.range(0.7, 1.3));
      const high = s.racers.filter((r) => !r.done && tower.floorAt(r.y) >= DROP.from);
      if (high.length) {
        const r = this.rng.pick(high);
        const floor = Math.floor(tower.floorAt(r.y) / REST) * REST;
        const roof = Math.min(tower.floors, floor + REST);
        const x = Math.max(60, Math.min(W - 60, r.x + this.rng.range(-90, 90)));
        const y = Math.max(tower.y(roof) + 90, r.y - DROP.above);
        s.drops.push({ id: s.made++, x, y, end: tower.y(floor), wait: T(DROP.warn) });
        this.events.push({ e: 'warn', x, y });
      }
    }
    for (const d of s.drops) if (d.wait > 0) d.wait--; else {
      d.y += DROP.speed / HZ;
      for (const r of s.racers) if (r.drop !== d.id && !r.done && r.safe <= 0 && Math.abs(r.x - d.x) < DROP.half + BODY.half * 0.6 && r.y > d.y - DROP.tall && r.y - BODY.tall < d.y) {
        Object.assign(r, { drop: d.id, stun: T(DROP.stun), safe: T(DROP.stun + 0.8), rope: -1, vx: 0, vy: 240, noRope: T(DROP.stun) });
        this.events.push({ e: 'hit', id: r.id, by: -1, x: r.x, y: r.y - BODY.tall });
      }
    }
    s.drops = s.drops.filter((d) => { if (d.y < d.end) return true; this.events.push({ e: 'shut', x: d.x, y: d.end }); return false; });
  }

  private move(r: Racer, i: Input): void {
    const { s, tower } = this;
    const dt = 1 / HZ;
    const press = i.jump && !r.held;
    r.held = i.jump;
    if (r.stun > 0) r.stun--;
    if (r.safe > 0) r.safe--;
    if (r.noRope > 0) r.noRope--;
    if (r.late > 0) r.late--;
    r.early = press ? T(MOVE.early) : Math.max(0, r.early - 1);
    const say = (e: 'jump' | 'again' | 'land' | 'grab' | 'spring' | 'fell' | 'done') => this.events.push({ e, id: r.id, x: r.x, y: r.y });

    // What moves takes along whoever stands on it.
    if (r.on >= 0) {
      const p = tower.pieces[r.on];
      if (p.secs) { const [a, b] = [tower.at(p, s.tick - 1), tower.at(p, s.tick)]; r.x += b.x - a.x; r.y = b.y; }
    }

    // ---- on a rope ----
    if (r.rope >= 0) {
      const line = tower.ropes[r.rope];
      if (press) {
        Object.assign(r, { rope: -1, noRope: T(0.22), jumps: 1, vy: -MOVE.jump * 0.86, vx: Math.sign(i.x) * MOVE.run, early: 0 });
        if (i.x) r.face = Math.sign(i.x);
        say('jump');
      } else {
        const v = i.y > 0 ? -MOVE.climb : i.y < 0 ? MOVE.slide : 0;
        r.x = toward(r.x, line.x, 4);
        r.y += v * dt;
        r.vy = v;
        r.steps += Math.abs(v) * dt;
        if (r.y <= line.top) { r.y = line.top; r.rope = -1; r.noRope = T(0.2); r.vy = 0; this.land(r, tower.pieces[line.piece]); }
        else if (r.y > line.bottom + BODY.tall * 0.8) { r.rope = -1; r.noRope = T(0.3); r.jumps = 1; }
        return;
      }
    }

    // ---- on foot and in the air ----
    if (i.x) r.face = Math.sign(i.x);
    r.vx = toward(r.vx, i.x * MOVE.run, (r.on >= 0 ? MOVE.ground : MOVE.air) * dt);
    if (r.on >= 0) {
      const p = tower.pieces[r.on];
      r.steps += Math.abs(r.vx) * dt;
      if (i.y < 0 && p.look !== 'rest' && !r.stun) { r.on = -1; r.jumps = 1; r.y += 3; r.vy = 120; }
      else if (!this.whole(p.id) || !holds(tower.at(p, s.tick), r.x)) { r.on = -1; r.late = T(MOVE.late); r.vy = 0; }
      else if (p.spring >= 0 && Math.abs(r.x - p.spring) < 24 && !r.stun) { r.on = -1; r.jumps = 1; r.vy = -MOVE.spring; r.early = 0; say('spring'); }
    }
    // Off the edge the first jump is gone, unless it comes right away.
    if (r.on < 0 && !r.late && !r.jumps) r.jumps = 1;
    if (r.early && (r.on >= 0 || r.late || r.jumps < 2)) {
      const second = r.on < 0 && !r.late;
      if (!second || press) {
        r.jumps = second ? 2 : 1;
        r.vy = -(second ? MOVE.again : MOVE.jump);
        r.on = -1; r.late = r.early = 0;
        say(second ? 'again' : 'jump');
      }
    }
    if (i.y > 0 && !r.noRope && r.vy > -500) {
      for (const line of tower.ropesNear(r.y - BODY.tall, r.y)) {
        if (Math.abs(line.x - r.x) > 28 || r.y - BODY.tall > line.bottom || r.y < line.top + 14) continue;
        Object.assign(r, { rope: line.id, on: -1, vx: 0, vy: 0, jumps: 0, late: 0 });
        say('grab');
        return;
      }
    }
    r.x += r.vx * dt;
    if (r.x < BODY.half + 4 || r.x > W - BODY.half - 4) { r.x = Math.max(BODY.half + 4, Math.min(W - BODY.half - 4, r.x)); r.vx = 0; }
    if (r.on >= 0) return;
    const before = r.y;
    r.vy = Math.min(MOVE.fastest, r.vy + MOVE.gravity * dt);
    r.y += r.vy * dt;
    if (r.vy <= 0) return;
    let best: Piece | null = null;
    let at = Infinity;
    for (const p of tower.near(before - 5, r.y + 5)) {
      if (!this.whole(p.id)) continue;
      const [was, now] = [tower.at(p, s.tick - 1), tower.at(p, s.tick)];
      if (before <= was.y + 1 && r.y >= now.y && now.y < at && holds(now, r.x)) { best = p; at = now.y; }
    }
    if (best) { const hard = r.vy > 900; r.y = at; r.vy = 0; this.land(r, best); say(hard ? 'fell' : 'land'); }
  }
  private land(r: Racer, p: Piece): void {
    r.on = p.id;
    r.jumps = 0;
    if (p.kind === 'crumble' && !this.s.worn[p.id]) { this.s.worn[p.id] = T(CRUMBLE.hold); this.events.push({ e: 'crack', piece: p.id }); }
    if (p.floor === this.tower.floors && !r.done) { r.done = this.s.tick; this.events.push({ e: 'done', id: r.id, x: r.x, y: r.y }); }
  }
  /** Coming down on somebody's head: up again for the one, half a second of nothing for the other. */
  private heads(): void {
    const { racers } = this.s;
    for (const a of racers) {
      if (a.on >= 0 || a.rope >= 0 || a.vy < 160 || a.done || a.stun) continue;
      for (const b of racers) {
        if (a === b || b.safe > 0 || b.done || Math.abs(a.x - b.x) > 30) continue;
        const top = b.y - BODY.tall;
        if (a.y < top - 4 || a.y - a.vy / HZ > top + 12) continue;
        a.vy = -STOMP.up; a.jumps = 1; a.y = top;
        b.stun = T(STOMP.stun); b.safe = T(STOMP.stun + STOMP.safe); b.vx = 0;
        if (b.vy < 0) b.vy = 0;
        this.events.push({ e: 'stomp', id: b.id, by: a.id, x: b.x, y: top });
        break;
      }
    }
  }
}
