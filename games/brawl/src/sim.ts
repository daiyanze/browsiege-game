// The rules of the brawl. They know nothing of the page, use no clock but `step` and no chance but
// the seed, and the whole state `s` is plain data. Everybody, bots too, acts only through an Input.
// So a round can be saved, repeated, and later be run by one host for others in the same network.
import { Rng } from '../../../shared/engine';
import { BACK_IN, CHARGE, DODGE, FLIGHT, FLOOR, H, HEROES, HZ, LIVES, MATCH, MOVE, OUT, PLATS, RESCUE, SAFE, SHIELD, SIZES, SPOTS, STATS, SWINGS, TRICKS, W, type Blow, type HeroId, type Swing } from './data';
import { think, newMind, type Mind } from './bots';

export interface Input { x: number; y: number; jump: boolean; hit: boolean; trick: boolean; guard: boolean }
export const idle = (): Input => ({ x: 0, y: 0, jump: false, hit: false, trick: false, guard: false });

/** What somebody is doing. `t` counts the ticks since it began. */
export type Act =
  | { do: 'free' }
  | { do: 'charge'; swing: Swing; t: number }
  | { do: 'swing'; swing: Swing; t: number; k: number; hit: number[] }
  | { do: 'trick'; t: number; hit: number[]; n: number; prey: number }
  | { do: 'rescue'; t: number; hit: number[]; hx: number; hy: number }
  | { do: 'guard' }
  | { do: 'dodge'; t: number; dx: number; dy: number }
  | { do: 'dazed'; t: number }
  | { do: 'held'; t: number };

export interface Fighter {
  id: number; team: number; hero: HeroId; human: boolean;
  x: number; y: number; vx: number; vy: number; face: number;
  /** Index of the platform it stands on, or -1. */
  on: number;
  /** Platform it is dropping through, or -1. */
  drop: number;
  jumps: number; rescued: boolean; dodged: boolean;
  pct: number; act: Act;
  /** Seconds it cannot act after a hit. */
  stun: number;
  /** Ticks everything stands still for it, right after a hit. */
  lag: number;
  pin: number; safe: number; shield: number; cd: number; slow: number;
  out: number; coins: number;
  lastBy: number; lastAt: number;
  /** Ticks a press of jump, blow and trick that came too early is still remembered. */
  early: [number, number, number];
  kos: number; falls: number; dealt: number;
  was: Input; mind: Mind;
  /** Where it was and how hurt, ten times a second, for the rabbit. */
  past: [number, number, number][];
}
export type Thing =
  | { id: number; kind: 'card' | 'pin' | 'blob'; by: number; team: number; x: number; y: number; vx: number; vy: number; t: number; back: boolean; hit: number[]; dmg: number }
  | { id: number; kind: 'puddle'; by: number; team: number; x: number; y: number; t: number; l: number; r: number }
  | { id: number; kind: 'copy'; by: number; team: number; x: number; y: number; vx: number; vy: number; t: number; face: number; wait: number; on: number };

export type Ev =
  | { e: 'jump' | 'land' | 'swing' | 'trick' | 'rescue' | 'back' | 'dodge' | 'charged' | 'copied' | 'coin'; id: number; x: number; y: number }
  | { e: 'hit'; id: number; by: number; x: number; y: number; force: number; dmg: number; vx: number; vy: number }
  | { e: 'block' | 'broken'; id: number; x: number; y: number }
  | { e: 'boom'; what: 'slam' | 'cry' | 'burst' | 'blast' | 'plop'; x: number; y: number; face: number }
  | { e: 'ko'; id: number; by: number; x: number; y: number; side: 'left' | 'right' | 'top' | 'bottom' }
  | { e: 'count'; n: number } | { e: 'extra' } | { e: 'over' };

export interface State {
  tick: number; seed: number; rng: number; nextId: number;
  phase: 'count' | 'play' | 'extra' | 'over';
  /** Ticks left of the phase. */
  left: number;
  lives: [number, number]; winner: number;
  fighters: Fighter[]; things: Thing[];
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const toward = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
export const bodyOf = (f: Fighter) => SIZES[STATS[f.hero].size];
const DT = 1 / HZ;
const EARLY = 7;

export class Sim {
  s: State;
  events: Ev[] = [];
  private rng: Rng;

  /** `humans` are the numbers played by people. Zero to five are the blue team, six to eleven the orange one. `skill` is that of the bots against person 0, 0 to 1. */
  constructor(seed: number, humans: number[] = [], picks: Record<number, HeroId> = {}, skill = 0.6, friends = 0.6) {
    this.rng = new Rng(seed);
    const taken = Object.values(picks);
    const rest = this.rng.shuffle(HEROES.filter((h) => !taken.includes(h)));
    const fighters = SPOTS.map(([x, y], id): Fighter => {
      const team = id < 6 ? 0 : 1;
      return {
        id, team, hero: picks[id] ?? rest.pop()!, human: humans.includes(id), x, y, vx: 0, vy: 0, face: team ? -1 : 1,
        on: PLATS.findIndex((p) => p.y === y && x > p.x && x < p.x + p.w), drop: -1, jumps: 0, rescued: false, dodged: false,
        pct: 0, act: { do: 'free' }, stun: 0, lag: 0, pin: 0, safe: 0, shield: SHIELD.hp, cd: 0, slow: 0, out: 0, coins: 0,
        lastBy: -1, lastAt: 0, early: [0, 0, 0], kos: 0, falls: 0, dealt: 0, was: idle(), mind: newMind(team ? skill : friends), past: [],
      };
    });
    this.s = { tick: 0, seed, rng: this.rng.state, nextId: 1, phase: 'count', left: 3 * HZ, lives: [LIVES, LIVES], winner: -1, fighters, things: [] };
  }

  /** Carries on from a saved state. */
  static from(s: State): Sim {
    const sim = new Sim(s.seed);
    sim.load(s);
    return sim;
  }
  load(s: State): void { this.s = s; this.rng.state = s.rng; }
  chance(): number { return this.rng.next(); }

  step(inputs: Record<number, Input> = {}): void {
    const s = this.s;
    this.events = [];
    if (s.phase === 'over') return;
    s.tick++;
    if (s.phase === 'count') {
      if (s.left % HZ === 0) this.events.push({ e: 'count', n: s.left / HZ });
      if (--s.left <= 0) { s.phase = 'play'; s.left = MATCH * HZ; this.events.push({ e: 'count', n: 0 }); }
      // Keys pressed while waiting must not count as pressed anew.
      for (const f of s.fighters) f.was = inputs[f.id] ?? idle();
      return;
    }
    // Everybody decides on what they see before anybody moves.
    const all = s.fighters.map((f) => (f.human ? inputs[f.id] ?? idle() : f.out ? idle() : think(this, f)));
    // Turn about, so that neither team is always the quicker one.
    const order = s.tick % 2 ? s.fighters : [...s.fighters].reverse();
    for (const f of order) this.live(f, all[f.id]);
    this.apart();
    for (const t of [...s.things]) this.thing(t);
    s.things = s.things.filter((t) => t.t > 0);
    for (const f of order) if (!f.out) this.edges(f);
    // The last life may have gone just now.
    if ((s.phase as string) !== 'over' && --s.left <= 0) {
      if (s.phase === 'play' && s.lives[0] === s.lives[1]) { s.phase = 'extra'; s.left = 45 * HZ; this.events.push({ e: 'extra' }); }
      else this.end(s.lives[0] === s.lives[1] ? -1 : s.lives[0] > s.lives[1] ? 0 : 1);
    }
    s.rng = this.rng.state;
  }
  private end(winner: number): void {
    this.s.phase = 'over';
    this.s.winner = winner;
    this.events.push({ e: 'over' });
  }

  // ---- one fighter, one tick -----------------------------------------------------------------
  private live(f: Fighter, now: Input): void {
    const s = this.s;
    const was = f.was;
    f.was = now;
    if (f.out) {
      if (--f.out <= 0) this.comeBack(f);
      return;
    }
    f.safe = Math.max(0, f.safe - DT);
    f.cd = Math.max(0, f.cd - DT);
    f.slow = Math.max(0, f.slow - DT);
    if (s.tick % 6 === 0) { f.past.push([f.x, f.y, f.pct]); if (f.past.length > TRICKS.rabbit.back * 10) f.past.shift(); }
    if (f.act.do !== 'guard') f.shield = Math.min(SHIELD.hp, f.shield + SHIELD.heal * DT);
    // A press in the middle of something else is done right after it.
    const fresh = [now.jump && !was.jump, now.hit && !was.hit, now.trick && !was.trick];
    fresh.forEach((on, i) => { f.early[i] = on ? EARLY : Math.max(0, f.early[i] - (f.lag > 0 ? 0 : 1)); });
    if (f.lag > 0) { f.lag--; return; }
    const pressed = { jump: f.early[0] > 0, hit: f.early[1] > 0, trick: f.early[2] > 0, guard: now.guard && !was.guard };
    const st = STATS[f.hero];
    let gravity = 1;
    let steer = 1;

    if (f.pin > 0) {
      f.pin -= DT;
      f.vx = f.vy = 0;
      return;
    }
    if (f.stun > 0) {
      f.stun -= DT;
      const v = Math.hypot(f.vx, f.vy);
      if (v > 1) { const k = Math.max(0, v - FLIGHT.drag * DT) / v; f.vx *= k; f.vy *= k; }
      // A little say in where one flies.
      f.vx += now.x * 260 * DT;
      this.move(f, FLIGHT.gravity, false);
      return;
    }

    const a = f.act;
    if (a.do === 'free' || a.do === 'guard' || a.do === 'charge') {
      if (now.x && a.do === 'free') f.face = Math.sign(now.x);
    }
    switch (a.do) {
      case 'free': {
        if (pressed.trick && now.y > 0) { if (!f.rescued) this.rescue(f, now); }
        else if (pressed.trick) { if (f.cd <= 0) this.beginTrick(f); }
        else if (pressed.hit) {
          const swing: Swing = now.y > 0 ? 'up' : now.y < 0 ? (f.on < 0 ? 'dive' : 'down') : 'side';
          if (f.on >= 0) { f.act = { do: 'charge', swing, t: 0 }; f.early[1] = 0; }
          else this.swing(f, swing, 0);
        } else if (now.guard && f.on >= 0) f.act = { do: 'guard' };
        else if (pressed.guard && !f.dodged) {
          const d = Math.hypot(now.x, now.y) || 1;
          f.dodged = true;
          f.act = { do: 'dodge', t: 0, dx: now.x / d, dy: -now.y / d };
          this.events.push({ e: 'dodge', id: f.id, x: f.x, y: f.y });
        } else if (pressed.jump) this.jump(f);
        break;
      }
      case 'charge':
        steer = 0.25;
        a.t++;
        if (a.t === CHARGE.full) this.events.push({ e: 'charged', id: f.id, x: f.x, y: f.y });
        // Even the shortest tap winds up for a moment, so that a tap and a hold begin alike.
        if (!now.hit || a.t > CHARGE.full + 40) this.swing(f, f.on < 0 && a.swing === 'down' ? 'dive' : a.swing, a.t < 8 ? 0 : Math.min(1, a.t / CHARGE.full));
        else if (pressed.jump) { f.act = { do: 'free' }; this.jump(f); }
        break;
      case 'guard':
        steer = 0;
        f.shield -= SHIELD.hold * DT;
        if (f.shield <= 0) this.crack(f);
        else if (pressed.jump) { f.act = { do: 'free' }; this.jump(f); }
        else if (!now.guard || f.on < 0) f.act = { do: 'free' };
        break;
      case 'dazed':
        steer = 0;
        if (--a.t <= 0) f.act = { do: 'free' };
        break;
      case 'held':
        if (--a.t <= 0) f.act = { do: 'free' };
        f.vx = f.vy = 0;
        return;
      case 'dodge':
        a.t++;
        if (a.t <= DODGE.ticks) { f.vx = a.dx * DODGE.speed; f.vy = a.dy * DODGE.speed; gravity = 0; }
        else if (a.t > DODGE.ticks + DODGE.rest) f.act = { do: 'free' };
        steer = 0;
        break;
      case 'swing': steer = this.swinging(f, a); break;
      case 'trick': [steer, gravity] = this.trick(f, a, now); break;
      case 'rescue': [steer, gravity] = this.rescuing(f, a, now); break;
    }

    // Walking, and steering in the air.
    if (steer > 0 || (f.on >= 0 && f.act.do !== 'trick' && f.act.do !== 'rescue')) {
      const lag = f.slow > 0 ? TRICKS.armadillo.slow : 1;
      const want = now.x * st.run * steer * lag;
      const hard = f.on >= 0 ? (now.x && steer ? MOVE.ground : MOVE.stop) : now.x ? MOVE.air : MOVE.drift;
      // What is left of a push carries on in the air.
      if (f.on >= 0 || !now.x || Math.abs(f.vx) < Math.abs(want) || Math.sign(f.vx) !== now.x) f.vx = toward(f.vx, want, hard * DT);
      else f.vx = toward(f.vx, want, MOVE.drift * DT);
    }
    if (f.on > 0 && now.y < 0 && was.y >= 0 && f.act.do === 'free') { f.drop = f.on; f.on = -1; f.jumps = Math.max(f.jumps, 1); }
    this.move(f, gravity, now.y < 0 && f.vy > -100 && f.act.do !== 'rescue');
  }

  private jump(f: Fighter): void {
    if (f.jumps >= 2) return;
    f.early[0] = 0;
    const st = STATS[f.hero];
    const first = f.on >= 0;
    f.vy = -(first ? MOVE.jump : MOVE.second) * st.jump * (f.slow > 0 ? 0.75 : 1);
    f.jumps = first ? 1 : 2;
    f.on = -1;
    this.events.push({ e: 'jump', id: f.id, x: f.x, y: f.y });
  }

  /** Falls, moves and lands. */
  private move(f: Fighter, gravity: number, fast: boolean): void {
    const b = bodyOf(f);
    if (f.on >= 0) {
      const p = PLATS[f.on];
      if (f.vy < 0) f.on = -1;
      else {
        f.vy = 0;
        f.x += f.vx * DT;
        if (f.x < p.x - b.w * 0.3 || f.x > p.x + p.w + b.w * 0.3) { f.on = -1; f.jumps = Math.max(f.jumps, 1); }
        return;
      }
    }
    if (gravity) {
      const most = fast ? MOVE.fast : MOVE.fall;
      if (f.vy < most) f.vy = Math.min(most, f.vy + MOVE.gravity * gravity * (fast ? 1.5 : 1) * DT);
    }
    const oy = f.y;
    f.x += f.vx * DT;
    f.y += f.vy * DT;
    // The floor is solid from all sides.
    const p = FLOOR;
    const half = b.w * 0.3;
    if (f.y > p.y + 1 && f.y - b.h < p.y + p.h && f.x > p.x - half && f.x < p.x + p.w + half && oy > p.y + 1) {
      if (oy - b.h >= p.y + p.h) { f.y = p.y + p.h + b.h; f.vy = Math.max(0, f.vy); }
      else if (f.x < W / 2) { f.x = p.x - half; f.vx = Math.min(0, f.vx); }
      else { f.x = p.x + p.w + half; f.vx = Math.max(0, f.vx); }
    }
    if (f.drop >= 0 && f.y > PLATS[f.drop].y + 30) f.drop = -1;
    if (f.vy < 0) return;
    PLATS.forEach((q, i) => {
      if (f.on >= 0 || i === f.drop || oy > q.y + 1 || f.y < q.y || f.x < q.x - half || f.x > q.x + q.w + half) return;
      f.y = q.y;
      // Whoever is still flying hard bounces, everybody else stands.
      if (f.stun > 0.12 && f.vy > 420) { f.vy *= -0.55; f.vx *= 0.85; return; }
      this.stand(f, i);
    });
  }
  private stand(f: Fighter, i: number): void {
    f.on = i;
    f.vy = 0;
    f.jumps = 0;
    f.rescued = f.dodged = false;
    f.drop = -1;
    if (f.act.do === 'swing' && f.act.swing === 'dive') f.act.t = Math.max(f.act.t, SWINGS.dive.wait + SWINGS.dive.live);
    this.events.push({ e: 'land', id: f.id, x: f.x, y: f.y });
  }

  /** Foes and friends on the same ground make a little room for each other. */
  private apart(): void {
    const fs = this.s.fighters;
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
      const a = fs[i];
      const b = fs[j];
      if (a.out || b.out || a.on < 0 || a.on !== b.on || a.pin > 0 || b.pin > 0 || a.act.do === 'held' || b.act.do === 'held') continue;
      const d = b.x - a.x;
      const room = (bodyOf(a).w + bodyOf(b).w) * 0.42;
      if (Math.abs(d) >= room) continue;
      const by = Math.min(1.6, (room - Math.abs(d)) / 2) * (d < 0 || (d === 0 && i % 2) ? -1 : 1);
      // Never over the edge.
      const p = PLATS[a.on];
      a.x = a.x - by > p.x && a.x - by < p.x + p.w ? a.x - by : a.x;
      b.x = b.x + by > p.x && b.x + by < p.x + p.w ? b.x + by : b.x;
    }
  }

  private edges(f: Fighter): void {
    const side = f.x < -OUT.x ? 'left' : f.x > W + OUT.x ? 'right' : f.y > H + OUT.bottom + 80 ? 'bottom' : f.y < -OUT.top && f.stun > 0 ? 'top' : null;
    if (!side) return;
    const s = this.s;
    const by = f.lastBy >= 0 && s.tick - f.lastAt < 6 * HZ ? f.lastBy : -1;
    this.events.push({ e: 'ko', id: f.id, by, x: clamp(f.x, 0, W), y: clamp(f.y, 0, H), side });
    f.falls++;
    if (by >= 0) { s.fighters[by].kos++; if (s.fighters[by].hero === 'pig') s.fighters[by].coins = TRICKS.pig.purse; }
    f.out = Math.round(BACK_IN * HZ);
    f.act = { do: 'free' };
    f.stun = f.lag = f.pin = f.coins = f.slow = 0;
    if (s.phase === 'over') return;
    s.lives[f.team]--;
    if (s.lives[f.team] <= 0 || s.phase === 'extra') this.end(1 - f.team);
  }
  private comeBack(f: Fighter): void {
    [f.x, f.y] = SPOTS[f.id];
    f.y -= 220;
    Object.assign(f, { vx: 0, vy: 0, on: -1, drop: -1, jumps: 1, rescued: false, dodged: false, pct: 0, act: { do: 'free' }, safe: SAFE, shield: SHIELD.hp, cd: 0, lastBy: -1, early: [0, 0, 0], past: [], face: f.x < W / 2 ? 1 : -1, out: 0 });
    this.events.push({ e: 'back', id: f.id, x: f.x, y: f.y });
  }

  // ---- hitting --------------------------------------------------------------------------------
  foes(team: number): Fighter[] {
    return this.s.fighters.filter((o) => o.team !== team && !o.out);
  }
  /** Whether a box, given from the middle of the feet, ahead and up, touches somebody. */
  touches(f: { x: number; y: number; face: number }, [x0, y0, x1, y1]: readonly number[], o: Fighter): boolean {
    const b = bodyOf(o);
    const l = f.x + (f.face > 0 ? x0 : -x1);
    const r = f.x + (f.face > 0 ? x1 : -x0);
    return o.x + b.w / 2 > l && o.x - b.w / 2 < r && o.y > f.y - y1 && o.y - b.h < f.y - y0;
  }
  private crack(o: Fighter): void {
    o.shield = SHIELD.hp * 0.6;
    o.act = { do: 'dazed', t: SHIELD.broken * HZ };
    this.events.push({ e: 'broken', id: o.id, x: o.x, y: o.y });
  }
  /** Lands a blow on `o`. `dir` is the way it pushes, 1 to the right. Says whether it did anything. */
  strike(by: Fighter, o: Fighter, blow: Blow, dir: number, k = 1, more = 1, stop = true): boolean {
    if (o.out || o.safe > 0 || (o.act.do === 'dodge' && o.act.t <= DODGE.ticks) || (o.act.do === 'trick' && o.hero === 'frog')) return false;
    const x = (o.x + clamp(by.x, o.x - 60, o.x + 60)) / 2;
    const y = o.y - bodyOf(o).h / 2;
    const dmg = blow.dmg * k;
    if (o.act.do === 'guard' && !blow.through) {
      o.shield -= dmg * SHIELD.cost;
      o.vx = dir * SHIELD.push;
      if (stop) by.lag = 4;
      this.events.push({ e: 'block', id: o.id, x, y });
      if (o.shield <= 0) this.crack(o);
      return true;
    }
    const pinned = o.pin > 0;
    o.pct = Math.min(999, o.pct + dmg);
    by.dealt += dmg;
    if (by.hero === 'pig') by.coins = Math.min(TRICKS.pig.purse, by.coins + 1);
    o.lastBy = by.id;
    o.lastAt = this.s.tick;
    const force = blow.pin || (!blow.push && !blow.grow) ? 0 : ((blow.push + (blow.grow * FLIGHT.grow * o.pct) / 100) * more * (pinned ? TRICKS.lion.more : 1)) / STATS[o.hero].weight;
    const a = (blow.angle * Math.PI) / 180;
    if (blow.pin) {
      if (!pinned) { o.pin = blow.pin; o.act = { do: 'free' }; o.stun = 0; }
    } else if (force) {
      // Somebody in the middle of a snatch lets go.
      if (o.act.do === 'trick' && o.act.prey >= 0) this.letGo(o.act.prey);
      o.act = { do: 'free' };
      o.pin = 0;
      o.vx = Math.cos(a) * force * dir;
      o.vy = -Math.sin(a) * force;
      if (o.on >= 0 && o.vy > 0) o.vy *= -0.7;
      if (o.vy < 0) o.on = -1;
      // Whoever is knocked off the ground has the second jump left. In the air nobody gets one back.
      o.jumps = Math.max(1, o.jumps);
      o.rescued = o.dodged = false;
      o.stun = Math.max(0.12, force * FLIGHT.stun);
      o.face = -dir;
    }
    const lag = Math.round(clamp(3 + force / 260, 3, 10));
    o.lag = Math.max(o.lag, lag);
    if (stop) by.lag = Math.max(by.lag, lag);
    this.events.push({ e: 'hit', id: o.id, by: by.id, x, y, force, dmg, vx: o.vx, vy: o.vy });
    return true;
  }
  private letGo(id: number): void {
    const o = this.s.fighters[id];
    if (o && o.act.do === 'held') o.act = { do: 'free' };
  }
  /** Strikes everybody in a box once, away from the one who strikes. */
  private sweep(f: Fighter, box: readonly number[], blow: Blow, hit: number[], k = 1, more = 1, both = false): void {
    for (const o of this.foes(f.team)) {
      if (hit.includes(o.id) || !this.touches(f, box, o)) continue;
      if (this.strike(f, o, blow, both ? Math.sign(o.x - f.x) || f.face : f.face, k, more)) hit.push(o.id);
    }
  }

  private swing(f: Fighter, swing: Swing, k: number): void {
    f.early[1] = 0;
    f.act = { do: 'swing', swing, t: 0, k, hit: [] };
    this.events.push({ e: 'swing', id: f.id, x: f.x, y: f.y });
  }
  private swinging(f: Fighter, a: Extract<Act, { do: 'swing' }>): number {
    const m = SWINGS[a.swing];
    const z = bodyOf(f);
    const wait = Math.round(m.wait * z.slow);
    const rest = Math.round(m.rest * z.slow);
    a.t++;
    if (a.t > wait && a.t <= wait + m.live) {
      this.sweep(f, m.box, m, a.hit, z.dmg * (1 + a.k * (CHARGE.dmg - 1)), z.push * (1 + a.k * (CHARGE.push - 1)), a.swing === 'down');
      if (a.swing === 'dive' && a.hit.length && f.vy > -500) f.vy = -520;
    }
    if (a.t >= wait + m.live + rest) f.act = { do: 'free' };
    return f.on >= 0 ? 0.12 : 0.8;
  }

  // ---- getting back to the page ---------------------------------------------------------------
  private rescue(f: Fighter, now: Input): void {
    const kind = STATS[f.hero].rescue;
    f.rescued = true;
    f.early[2] = 0;
    let hx = 0;
    let hy = 0;
    if (kind === 'hook') {
      // The nearest edge that is above, or nearly so.
      let best = RESCUE.hook.reach;
      for (const p of PLATS) for (const x of [clamp(f.x, p.x + 34, p.x + p.w - 34)]) {
        const d = Math.hypot(x - f.x, p.y - f.y);
        if (p.y < f.y + 20 && d < best && !(f.on >= 0 && PLATS[f.on] === p) && (p.solid || p.y < f.y - 40)) { best = d; hx = x; hy = p.y; }
      }
      if (!hx) f.vy = RESCUE.hook.miss;
    } else if (kind === 'dash') { f.vy = RESCUE.dash.vy; f.vx = now.x * RESCUE.dash.vx; }
    if (kind !== 'hook' || hx) f.on = -1;
    if (f.vy < 0) f.on = -1;
    f.jumps = 2;
    f.act = { do: 'rescue', t: 0, hit: [], hx, hy };
    this.events.push({ e: 'rescue', id: f.id, x: f.x, y: f.y });
  }
  private rescuing(f: Fighter, a: Extract<Act, { do: 'rescue' }>, now: Input): [number, number] {
    const kind = STATS[f.hero].rescue;
    a.t++;
    if (kind === 'dash') {
      this.sweep(f, [-46, 10, 46, 118], RESCUE.blow, a.hit);
      if (a.t > RESCUE.dash.ticks) f.act = { do: 'free' };
      return [0.8, 0.75];
    }
    if (kind === 'fly') {
      f.vy = toward(f.vy, RESCUE.fly.up, 5200 * DT);
      if (a.t > RESCUE.fly.secs * HZ || (a.t > 12 && now.y < 0)) f.act = { do: 'free' };
      return [1, 0];
    }
    if (!a.hx) { if (a.t > 14) f.act = { do: 'free' }; return [0.8, 1]; }
    // Along the rope to just above the edge.
    const ty = a.hy - 26;
    // Under the floor the way leads around it.
    const below = a.hy === FLOOR.y && f.y > a.hy + 4;
    const left = f.x < W / 2;
    const out = left ? FLOOR.x - 24 : FLOOR.x + FLOOR.w + 24;
    const inside = f.x > FLOOR.x - 24 && f.x < FLOOR.x + FLOOR.w + 24;
    const tx = below ? (inside ? out + (left ? -4 : 4) : f.x) : a.hx;
    const dx = tx - f.x;
    const dy = (below && inside ? f.y : ty) - f.y;
    const d = Math.hypot(dx, dy) || 1;
    if ((!below && d < 34) || a.t > 45) { f.act = { do: 'free' }; f.vy = Math.min(0, f.vy * 0.2); f.vx *= 0.2; return [1, 1]; }
    f.vx = (dx / d) * RESCUE.hook.speed;
    f.vy = (dy / d) * RESCUE.hook.speed;
    return [0, 0];
  }

  // ---- the heroes' own tricks -------------------------------------------------------------------
  private add(t: Record<string, unknown> & { kind: Thing['kind']; by: number }): void {
    const f = this.s.fighters[t.by];
    this.s.things.push({ id: this.s.nextId++, team: f.team, x: f.x, y: f.y, vx: 0, vy: 0, t: 1, back: false, hit: [], dmg: 0, face: f.face, ...t } as unknown as Thing);
  }
  private boom(what: Extract<Ev, { e: 'boom' }>['what'], f: { x: number; y: number; face?: number }): void {
    this.events.push({ e: 'boom', what, x: f.x, y: f.y, face: f.face ?? 1 });
  }
  /** The foe a trick would go for, among those `far` away at most. */
  nearest(f: Fighter, far: number, not: number[] = []): Fighter | null {
    let best: Fighter | null = null;
    for (const o of this.foes(f.team)) {
      const d = Math.hypot(o.x - f.x, o.y - f.y);
      if (d < far && !not.includes(o.id) && o.safe <= 0) { far = d; best = o; }
    }
    return best;
  }
  private beginTrick(f: Fighter): void {
    if (f.hero === 'frog' && !this.nearest(f, TRICKS.frog.reach)) return;
    f.cd = STATS[f.hero].cd;
    f.early[2] = 0;
    f.act = { do: 'trick', t: 0, hit: [], n: 0, prey: -1 };
    if (f.hero === 'gorilla' && f.on < 0) f.act.n = 1;
    this.events.push({ e: 'trick', id: f.id, x: f.x, y: f.y });
  }
  /** Gives back how well one can steer meanwhile, and how much one falls. */
  private trick(f: Fighter, a: Extract<Act, { do: 'trick' }>, now: Input): [number, number] {
    const t = ++a.t;
    const done = () => { f.act = { do: 'free' }; };
    const slide = f.on >= 0 ? 0.1 : 0.6;
    switch (f.hero) {
      case 'badger': {
        const m = TRICKS.badger;
        if (t > m.wait && t <= m.wait + m.live) this.sweep(f, m.box, m.blow, a.hit);
        if (t > m.wait + m.live + m.rest) done();
        return [slide, 1];
      }
      case 'croc': {
        const m = TRICKS.croc;
        if (a.prey >= 0) {
          const o = this.s.fighters[a.prey];
          if (o.out || o.act.do !== 'held') { done(); return [0, 1]; }
          f.vx = 0;
          o.x = f.x + f.face * 60;
          o.y = f.y;
          o.on = -1;
          if (++a.n >= m.hold) {
            o.act = { do: 'free' };
            this.strike(f, o, m.throwIt, f.face);
            f.pct = Math.max(0, f.pct - m.heal);
            done();
          }
          return [0, f.on >= 0 ? 1 : 0.2];
        }
        if (t <= m.ticks) {
          f.vx = f.face * m.speed;
          for (const o of this.foes(f.team)) {
            if (o.safe > 0 || o.act.do === 'dodge' || o.act.do === 'held' || (o.act.do === 'trick' && o.hero === 'frog') || !this.touches(f, [0, 0, m.reach, 80], o)) continue;
            if (o.act.do === 'trick' && o.act.prey >= 0) this.letGo(o.act.prey);
            o.act = { do: 'held', t: m.hold + 12 };
            o.stun = o.pin = 0;
            a.prey = o.id;
            this.boom('plop', o);
            break;
          }
          return [0, 0.3];
        }
        if (t > m.ticks + 16) done();
        return [0, 1];
      }
      case 'kangaroo': {
        if (t === 8) { this.add({ kind: 'copy', by: f.id, t: TRICKS.kangaroo.secs, wait: 0.15, on: f.on, vy: f.vy, x: f.x + f.face * 30 }); this.events.push({ e: 'copied', id: f.id, x: f.x, y: f.y }); }
        if (t > 14) done();
        return [slide, 1];
      }
      case 'gorilla': {
        const m = TRICKS.gorilla;
        if (a.n === 1) {
          // From the air it comes down first.
          if (f.on < 0 && t < 60) { if (t < 9) { f.vy = 0; return [0, 0]; } f.vy = m.plunge; f.vx = 0; return [0, 0]; }
          if (f.on < 0) { done(); return [0, 1]; }
          a.n = 2; a.t = m.wait;
        } else if (t === m.wait) a.n = 2;
        if (a.n === 2) { a.n = 3; this.boom('slam', f); this.sweep(f, [-m.r, -10, m.r, 74], m.blow, a.hit, 1, 1, true); }
        if (a.t > m.wait + m.rest) done();
        return [0, 1];
      }
      case 'bat': {
        const m = TRICKS.bat;
        if (t === m.wait) {
          this.boom('cry', f);
          for (const o of this.foes(f.team)) {
            const dx = (o.x - f.x) * f.face;
            const dy = o.y - f.y;
            if (dx > -20 && Math.hypot(dx, dy) < m.reach && Math.abs(Math.atan2(dy, Math.max(30, dx))) < m.half) this.strike(f, o, m.blow, f.face, 1, 1, false);
          }
        }
        if (t > m.wait + m.rest) done();
        return [0.5, 0.35];
      }
      case 'frog': {
        const m = TRICKS.frog;
        const o = a.prey >= 0 ? this.s.fighters[a.prey] : null;
        if (!o || o.out) {
          const next = a.n < m.hops ? this.nearest(f, m.reach, a.hit) ?? (a.n ? this.nearest(f, m.reach * 0.6) : null) : null;
          if (!next) { f.jumps = Math.max(1, f.jumps); f.rescued = false; done(); return [1, 1]; }
          a.prey = next.id;
          a.t = 1;
          return [0, 0];
        }
        const dx = o.x - f.x;
        const dy = o.y - bodyOf(o).h - f.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 46 || a.t > 26) {
          a.n++;
          if (d < 46) { a.hit.push(o.id); this.strike(f, o, a.n >= m.hops ? m.last : m.blow, Math.sign(dx) || f.face, 1, 1, false); this.boom('plop', o); }
          else a.n = m.hops;
          a.prey = -1;
          f.vy = -620;
          f.vx = 0;
          return [0, 0];
        }
        f.on = -1;
        f.vx = (dx / d) * m.speed;
        f.vy = (dy / d) * m.speed;
        f.face = Math.sign(dx) || f.face;
        return [0, 0];
      }
      case 'shark': {
        const m = TRICKS.shark;
        // It stops at the edge of the floor, unless it is told to go on.
        const p = f.on >= 0 ? PLATS[f.on] : null;
        const edge = p && (f.face > 0 ? p.x + p.w - f.x : f.x - p.x) < 40 && now.x !== f.face;
        if (t <= m.ticks && !edge) { f.vx = f.face * m.speed; f.vy = Math.min(f.vy, 40); this.sweep(f, [-10, 0, 74, 84], m.blow, a.hit); return [0, 0]; }
        f.vx *= 0.8;
        if (t > m.ticks + 9 || edge) { if (edge) f.vx = 0; done(); }
        return [0, 1];
      }
      case 'pig': {
        const m = TRICKS.pig;
        if (t === m.wait) { this.add({ kind: 'card', by: f.id, y: f.y - 44, vx: f.face * m.speed, t: m.life, dmg: 1 + (f.coins / m.purse) * 0.6 }); this.events.push({ e: 'coin', id: f.id, x: f.x, y: f.y }); }
        if (t > m.wait + m.rest) done();
        return [0.5, 1];
      }
      case 'rabbit': {
        const m = TRICKS.rabbit;
        if (t === 1) {
          this.boom('burst', f);
          this.sweep(f, [-m.burst, -30, m.burst, 150], m.blow, a.hit, 1, 1, true);
          const p = f.past[0];
          if (p) {
            f.x = p[0]; f.y = p[1];
            f.pct = Math.max(0, f.pct - Math.max(0, f.pct - p[2]) * m.share);
            f.on = PLATS.findIndex((q) => Math.abs(q.y - f.y) < 1 && f.x >= q.x && f.x <= q.x + q.w);
            if (f.on >= 0) this.stand(f, f.on); else f.jumps = Math.max(1, f.jumps);
          }
          f.vx = f.vy = 0;
          f.lag = 0;
          this.boom('burst', f);
        }
        if (t > 10) done();
        return [0, 0];
      }
      case 'armadillo': {
        const m = TRICKS.armadillo;
        if (t === m.wait) this.add({ kind: 'blob', by: f.id, y: f.y - 50, x: f.x + f.face * 30, vx: f.face * m.speed, vy: m.up, t: 2 });
        if (t > m.wait + m.rest) done();
        return [slide, 1];
      }
      case 'elephant': {
        const m = TRICKS.elephant;
        if (t <= m.suck) {
          for (const o of this.foes(f.team)) {
            const d = (o.x - f.x) * f.face;
            if (o.safe > 0 || o.act.do === 'guard' || o.pin > 0 || d < 40 || d > m.reach || Math.abs(o.y - f.y) > 130) continue;
            o.x -= f.face * Math.min(m.pull * DT, d - 40);
            if (o.on < 0) o.y += clamp(f.y - o.y, -4, 4);
          }
        } else if (t === m.suck + 1) { this.boom('blast', f); this.sweep(f, m.box, m.blow, a.hit); }
        if (t > m.suck + m.rest) done();
        return [slide, 0.4];
      }
      case 'lion': {
        const m = TRICKS.lion;
        if (t === m.wait) this.add({ kind: 'pin', by: f.id, y: f.y - 46, vx: f.face * m.speed, t: m.life });
        if (t > m.wait + m.rest) done();
        return [0.5, 1];
      }
    }
  }

  // ---- what flies and lies about ------------------------------------------------------------------
  private thing(t: Thing): void {
    const by = this.s.fighters[t.by];
    t.t -= DT;
    if (t.kind === 'puddle') {
      for (const o of this.foes(t.team)) {
        if (o.on < 0 || Math.abs(o.y - t.y) > 4 || o.x < t.l || o.x > t.r || o.safe > 0) continue;
        o.slow = Math.max(o.slow, 0.15);
        if (this.s.tick % (TRICKS.armadillo.again * HZ) === 0) { o.pct = Math.min(999, o.pct + TRICKS.armadillo.dmg); by.dealt += TRICKS.armadillo.dmg; o.lastBy = by.id; o.lastAt = this.s.tick; }
      }
      return;
    }
    if (t.kind === 'copy') { this.copy(t, by); return; }
    const oy = t.y;
    t.x += t.vx * DT;
    t.y += t.vy * DT;
    if (t.kind === 'blob') {
      t.vy += 1900 * DT;
      const p = t.vy > 0 ? PLATS.find((q) => oy <= q.y && t.y >= q.y && t.x > q.x - 20 && t.x < q.x + q.w + 20) : undefined;
      if (p) {
        t.t = 0;
        this.boom('plop', t);
        const half = TRICKS.armadillo.half;
        this.add({ kind: 'puddle', by: t.by, x: t.x, y: p.y, t: TRICKS.armadillo.secs, l: Math.max(p.x, t.x - half), r: Math.min(p.x + p.w, t.x + half) });
      }
      return;
    }
    if (t.kind === 'card' && !t.back && t.t < TRICKS.pig.life - TRICKS.pig.turn) { t.back = true; t.hit = []; }
    if (t.kind === 'card' && t.back) {
      const d = Math.hypot(by.x - t.x, by.y - 44 - t.y) || 1;
      if (by.out || d < 40) { t.t = 0; return; }
      t.vx = ((by.x - t.x) / d) * TRICKS.pig.speed;
      t.vy = ((by.y - 44 - t.y) / d) * TRICKS.pig.speed;
    }
    const blow = t.kind === 'card' ? TRICKS.pig.blow : TRICKS.lion.blow;
    for (const o of this.foes(t.team)) {
      if (t.hit.includes(o.id) || !this.touches({ x: t.x, y: t.y, face: 1 }, [-22, -18, 22, 18], o)) continue;
      if (!this.strike(by, o, blow, Math.sign(t.vx) || 1, t.kind === 'card' ? t.dmg : 1, 1, false)) continue;
      t.hit.push(o.id);
      if (t.kind === 'pin') { t.t = 0; return; }
    }
  }
  /** The kangaroo's copy runs after the nearest foe and boxes. */
  private copy(t: Extract<Thing, { kind: 'copy' }>, by: Fighter): void {
    const m = TRICKS.kangaroo;
    t.wait -= DT;
    let near: Fighter | null = null;
    let far = 700;
    for (const o of this.foes(t.team)) { const d = Math.hypot(o.x - t.x, (o.y - t.y) * 2); if (d < far) { far = d; near = o; } }
    if (near) {
      const dx = near.x - t.x;
      if (Math.abs(dx) > 12) t.face = Math.sign(dx);
      t.vx = Math.abs(dx) > 52 ? t.face * m.speed : 0;
      if (t.wait <= 0 && this.touches(t, [0, 5, 86, 84], near) && this.strike(by, near, m.blow, t.face, 1, 1, false)) t.wait = m.again;
    } else t.vx = t.face * m.speed * 0.6;
    const oy = t.y;
    t.x += t.vx * DT;
    if (t.on >= 0) {
      const p = PLATS[t.on];
      // It knows where the page ends.
      if (t.on === 0) t.x = clamp(t.x, p.x + 10, p.x + p.w - 10);
      else if (t.x < p.x || t.x > p.x + p.w) t.on = -1;
      t.vy = 0;
    } else {
      t.vy = Math.min(MOVE.fall, t.vy + MOVE.gravity * DT);
      t.y += t.vy * DT;
      const i = PLATS.findIndex((q) => t.vy >= 0 && oy <= q.y + 1 && t.y >= q.y && t.x >= q.x && t.x <= q.x + q.w);
      if (i >= 0) { t.on = i; t.y = PLATS[i].y; }
      if (t.y > H + 100) t.t = 0;
    }
  }
}
