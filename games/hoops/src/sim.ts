// The rules of the half court, without a picture. Everybody acts through an Input, bots too, a step is 1/60 of
// a second, chance comes only from the seed, and `s` is plain data: saved and read back it goes on the same way.
import { Rng, newBall, stepBall, toss, type Ball, type BallRules, type Solid } from '../../../shared/engine';
import { bot, freshMind, type Mind } from './bots';
import { ARC, BALL_R, BOARD, BODY, CAN, COURT, DRIVE, FAKE, GRAVITY, HERO_OF, HEROES, HZ, LAYUP, MATCH, OVERTIME, REACH, RIM, SHOT, SHOT_CLOCK, STEAL, dunkFrom, leapOf, runOf, type HeroId, type Role, type Stats } from './data';

/** x to the right and y towards the camera, each from -1 to 1; the four buttons are held or not. */
export interface Input { x: number; y: number; shoot: boolean; pass: boolean; move: boolean; guard: boolean }
export const idle = (): Input => ({ x: 0, y: 0, shoot: false, pass: false, move: false, guard: false });

export type ShotKind = 'jump' | 'fade' | 'hook' | 'layup' | 'dunk';
export interface Act {
  /** aim: bending down before a shot; rush: a layup or dunk on its way; leap: a jump for the ball. */
  do: 'free' | 'aim' | 'fake' | 'shot' | 'rush' | 'throw' | 'leap' | 'steal' | 'fall' | 'drive';
  t: number;
  kind: ShotKind;
  /** Where a rush starts and ends, and which way a drive goes. */
  x: number; y: number; tx: number; ty: number;
  /** Its one try is over: the ball has left, or the block or the grab has been decided. */
  done: boolean;
}
export interface Player {
  id: number; team: 0 | 1; hero: HeroId; role: Role;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** Which way it looks, in radians, 0 to the right and a quarter turn towards the camera. */
  face: number;
  act: Act;
  was: { shoot: boolean; pass: boolean; move: boolean };
  /** What the guard button does right now, or hands up on defence. */
  pose: '' | 'stance' | 'screen' | 'box' | 'post' | 'hands';
  /** 0 has just caught it, 1 is bouncing it, 2 has picked it up again and may not walk. */
  dribble: 0 | 1 | 2;
  /** Ticks since it got the ball. */
  has: number;
  slow: number; wait: number; call: number;
  /** A moment in which it cannot pick up the ball it has just lost. */
  numb: number;
  mind: Mind;
  pts: number; reb: number; ast: number; stl: number; blk: number; made: number; tried: number;
}
export interface Flight { kind: 'shot' | 'pass' | 'loose'; by: number; to: number; t: number; of: number; pts: number; good: boolean; touched: boolean; x: number; y: number; z: number; tried: number[]; helper: number; how: ShotKind }
export interface State {
  tick: number; phase: 'tip' | 'live' | 'dead' | 'ready' | 'over'; wait: number;
  left: number; clock: number; extra: boolean;
  score: [number, number];
  /** Who attacks, or -1 before anybody has had the ball. */
  side: -1 | 0 | 1; clear: boolean;
  next: 0 | 1;
  players: Player[]; ball: Ball; fly: Flight; seed: number;
  /** Who threw the last pass that was caught, and when. */
  gave: { by: number; to: number; at: number };
  skill: [number, number];
  humans: number[];
  winner: -1 | 0 | 1;
}
export type Ev =
  | { e: 'shot'; id: number; pct: number; kind: ShotKind; pts: number } | { e: 'score'; id: number; pts: number; kind: ShotKind; helper: number }
  | { e: 'rim' | 'board' | 'bounce'; speed: number } | { e: 'block' | 'steal' | 'rebound' | 'catch' | 'pass' | 'call' | 'leap' | 'fake' | 'drive' | 'fooled' | 'bump' | 'uncleared' | 'stuck' | 'cleared' | 'fall' | 'grab'; id: number }
  | { e: 'late' | 'out'; team: number } | { e: 'whistle' | 'extra' | 'over' | 'start' };

export const RULES: BallRules = { r: BALL_R, gravity: GRAVITY, bounce: 0.68, grip: 0.8, roll: 1.2, air: 0.004, curl: 0, calm: 1 };
export const SOLIDS: Solid[] = [
  { id: 'rim', bounce: 0.5, kind: 'ring', x: RIM.x, y: RIM.y, z: RIM.z, r: RIM.r, tube: RIM.tube },
  { id: 'board', bounce: 0.6, kind: 'box', x0: -BOARD.half, x1: BOARD.half, y0: BOARD.y - 0.06, y1: BOARD.y, z0: BOARD.low, z1: BOARD.high },
];
const DT = 1 / HZ;
export const toRim = (p: { x: number; y: number }): number => Math.hypot(p.x - RIM.x, p.y - RIM.y);
/** Whether a place is worth three points. */
export const beyond = (p: { x: number; y: number }): boolean => Math.abs(p.x) > ARC.side || (toRim(p) > ARC.r && p.y > RIM.y);
const through = (b: Ball, over: number): boolean => over > RIM.z && b.z <= RIM.z && toRim(b) < RIM.r - 0.05 && b.vz < 0;
export const statsOf = (p: Player): Stats => HERO_OF[p.hero].stats;
export const apart = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const free = (): Act => ({ do: 'free', t: 0, kind: 'jump', x: 0, y: 0, tx: 0, ty: 0, done: false });
const flight = (kind: Flight['kind'], by: number): Flight => ({ kind, by, to: -1, t: 0, of: 0, pts: 0, good: false, touched: kind === 'loose', x: 0, y: 0, z: 0, tried: [], helper: -1, how: 'jump' });

/** Where a new attack begins: the first is with the ball. The others stand by their position. */
const PLACES: Record<Role, [number, number]> = { PG: [0, 9.6], SG: [4.6, 7.4], SF: [-5.2, 6], PF: [2.8, 3.6], C: [-2.2, 3] };

/** Three animals for each side: a guard, a forward and a centre, with the chosen one among them. */
export function lineup(hero: HeroId, rng: Rng): [HeroId[], HeroId[]] {
  const role = HERO_OF[hero].role;
  const group = (r: Role) => (r === 'PG' || r === 'SG' ? 0 : r === 'C' ? 2 : 1);
  const mine: Role[] = [rng.pick(['PG', 'SG'] as const), rng.pick(['SF', 'PF'] as const), 'C'];
  mine[group(role)] = role;
  const theirs: Role[] = [...mine];
  const both = (r: Role) => HEROES.filter((h) => HERO_OF[h].role === r);
  const own = mine.map((r) => (r === role ? hero : rng.pick(both(r))));
  return [own, theirs.map((r, i) => both(r).find((h) => h !== own[i])!)];
}

export class Sim {
  s: State;
  events: Ev[] = [];
  private rng: Rng;
  constructor(seed: number, teams: [HeroId[], HeroId[]], humans: number[] = [], skill: [number, number] = [0.6, 0.6]) {
    this.rng = new Rng(seed);
    const players = teams.flatMap((t, team) => t.map((hero, i): Player => ({
      id: team * 3 + i, team: team as 0 | 1, hero, role: HERO_OF[hero].role, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 0, act: free(), was: { shoot: false, pass: false, move: false },
      pose: '', dribble: 0, has: 0, slow: 0, wait: 0, call: 0, numb: 0, mind: freshMind(), pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, made: 0, tried: 0,
    })));
    this.s = { tick: 0, phase: 'tip', wait: 80, left: MATCH, clock: SHOT_CLOCK, extra: false, score: [0, 0], side: -1, clear: true, next: 0, players, ball: newBall(0, 5.8, 1.2), fly: flight('loose', -1), seed, gave: { by: -1, to: -1, at: -999 }, skill, humans, winner: -1 };
    this.tip();
  }
  static from(text: string): Sim {
    const s = JSON.parse(text) as State;
    const sim = new Sim(1, [s.players.slice(0, 3).map((p) => p.hero), s.players.slice(3).map((p) => p.hero)]);
    sim.s = s;
    sim.rng.state = s.seed;
    return sim;
  }
  save(): string { return JSON.stringify(this.s); }
  get holder(): Player | null { const h = this.s.ball.held; return h < 0 ? null : this.s.players[h]; }
  mates(p: Player): Player[] { return this.s.players.filter((q) => q.team === p.team && q !== p); }
  foes(p: Player): Player[] { return this.s.players.filter((q) => q.team !== p.team); }
  chance(): number { return this.rng.next(); }
  /** Who goes up for the first ball: a centre, or the last one where friends have picked none. */
  private jumps(p: Player): boolean { return p.role === 'C' || (p.id % 3 === 2 && !this.mates(p).some((q) => q.role === 'C')); }

  // ---- beginnings ----------------------------------------------------------------------------------
  private place(p: Player, x: number, y: number): void {
    Object.assign(p, { x, y, z: 0, vx: 0, vy: 0, vz: 0, act: free(), pose: '', slow: 0, wait: 0, call: 0, numb: 0, dribble: 0, has: 0, face: Math.atan2(RIM.y - y, -x), mind: freshMind() });
  }
  private tip(): void {
    const s = this.s;
    s.phase = 'tip';
    s.wait = 80;
    for (const p of s.players) {
      const side = p.team ? 1 : -1;
      if (this.jumps(p)) this.place(p, side * 0.75, 5.8); else if (p.id % 3 === 0) this.place(p, side * 2.6, 8.2); else this.place(p, side * 3.6, 4.4);
      p.face = p.team ? Math.PI : 0;
    }
    s.ball = newBall(0, 5.8, 1.4);
    s.fly = flight('loose', -1);
    s.side = -1;
  }
  /** A new attack from behind the arc. */
  private setUp(team: 0 | 1): void {
    const s = this.s;
    s.side = team;
    s.clear = true;
    s.clock = SHOT_CLOCK;
    s.phase = 'ready';
    s.wait = 45;
    const own = s.players.filter((p) => p.team === team);
    own.forEach((p, i) => { const [x, y] = i ? PLACES[p.role] : PLACES.PG; this.place(p, x, y); });
    for (const p of s.players) if (p.team !== team) {
      const man = own[p.id % 3];
      const d = toRim(man);
      const k = (d - (p.id % 3 ? 1.3 : 2)) / d;
      this.place(p, RIM.x + (man.x - RIM.x) * k, RIM.y + (man.y - RIM.y) * k);
      p.face = Math.atan2(man.y - p.y, man.x - p.x);
    }
    this.give(own[0], false);
  }
  private give(p: Player, tell = true): void {
    const s = this.s;
    s.ball.held = p.id;
    Object.assign(s.ball, { vx: 0, vy: 0, vz: 0 });
    p.has = 0;
    p.dribble = 0;
    p.call = 0;
    if (tell) this.events.push({ e: 'catch', id: p.id });
  }
  /** Somebody gets hold of a ball that nobody had. */
  private take(p: Player): void {
    const s = this.s;
    const f = s.fly;
    const lost = s.side !== p.team;
    const missed = f.kind === 'shot' && f.touched;
    if (missed || (f.kind === 'loose' && f.pts > 0)) { p.reb++; this.events.push({ e: 'rebound', id: p.id }); } else this.events.push({ e: 'grab', id: p.id });
    if (lost) { s.side = p.team; s.clear = false; s.clock = SHOT_CLOCK; }
    if (p.act.do === 'leap') p.act.done = true;
    this.give(p);
    if (s.phase === 'tip') s.phase = 'live';
  }
  private drop(p: Player, vx: number, vy: number, vz: number, z = 1): void {
    const s = this.s;
    s.ball = { ...newBall(p.x, p.y, Math.max(BALL_R, p.z + z)), vx, vy, vz };
    s.fly = flight('loose', p.id);
    p.numb = 26;
  }
  private stop(team: 0 | 1, wait: number): void { this.s.phase = 'dead'; this.s.wait = wait; this.s.next = team; }

  // ---- shooting -------------------------------------------------------------------------------------
  /** How likely a shot is to go in from here and now. */
  odds(p: Player, kind: ShotKind): number {
    const st = statsOf(p);
    const d = toRim(p);
    let k: number;
    if (kind === 'dunk') k = 0.86 + (st.close - 5) * 0.015;
    else if (kind === 'layup') k = 0.72 + (st.close - 5) * 0.022;
    else if (kind === 'hook') k = 0.55 + (st.close - 5) * 0.028;
    else if (beyond(p)) k = 0.32 + (st.three - 5) * 0.024 - Math.max(0, d - 7.4) * 0.09;
    else if (d > 2.6) k = 0.48 + (st.middle - 5) * 0.028 - Math.max(0, d - 4.5) * 0.02;
    else k = 0.58 + (st.close - 5) * 0.028;
    if (kind === 'fade') k -= 0.07;
    if (kind === 'jump' || kind === 'fade') { if (p.has < 50 && p.dribble === 0) k += 0.06; if (p.wait > DRIVE.wait - 14) k -= 0.05; }
    const soft = { jump: 1, fade: 0.45, hook: 0.5, layup: 0.75, dunk: 0.5 }[kind];
    let bother = 0;
    for (const q of this.foes(p)) {
      const dd = apart(p, q);
      if (dd > 2.1 || q.act.do === 'fall') continue;
      // From behind nobody is in the way.
      const ahead = ((q.x - p.x) * (RIM.x - p.x) + (q.y - p.y) * (RIM.y - p.y)) / (dd * d || 1);
      if (ahead < -0.3) continue;
      bother += (q.act.do === 'leap' ? 0.58 : q.pose === 'hands' ? 0.46 : 0.2) * Math.min(1, (2.1 - dd) * 0.95);
    }
    return clamp(k * (1 - Math.min(0.68, bother) * soft), 0.03, 0.97);
  }
  /** What the shoot button would do for somebody with the ball. */
  shotFor(p: Player, i: Input): ShotKind {
    const d = toRim(p);
    const can = CAN[p.role];
    const push = Math.hypot(i.x, i.y);
    const inward = push > 0.3 ? (i.x * (RIM.x - p.x) + i.y * (RIM.y - p.y)) / (push * (d || 1)) : 0;
    const going = inward > 0.35 || p.act.do === 'drive';
    if (going && p.dribble !== 2 && d < LAYUP && d > 0.2) return can.dunk && d < dunkFrom(statsOf(p)) + 0.9 ? 'dunk' : 'layup';
    if (can.hook && d < 3.4 && (p.pose === 'post' || inward < -0.35)) return 'hook';
    if (can.fade && inward < -0.35 && d > 1.8) return 'fade';
    return 'jump';
  }
  private letGo(p: Player, kind: ShotKind): void {
    const s = this.s;
    const pct = this.odds(p, kind);
    const good = this.rng.next() < pct;
    const pts = beyond(p.act.do === 'rush' ? p.act : p) ? 3 : 2;
    const from = this.hand(p);
    p.tried++;
    const f = flight('shot', p.id);
    Object.assign(f, { pts, good, how: kind, helper: s.gave.to === p.id && s.tick - s.gave.at < 200 ? s.gave.by : -1 });
    s.fly = f;
    p.numb = 20;
    this.events.push({ e: 'shot', id: p.id, pct, kind, pts });
    s.ball = newBall(from.x, from.y, from.z);
    const d = toRim(from);
    const back = Math.atan2(RIM.y - from.y, RIM.x - from.x);
    // A miss is aimed at the iron, and what comes of it is up to the ball, as long as it does not fall in after all.
    for (let round = 0; round < 8; round++) {
      if (kind === 'dunk') {
        const a = this.rng.range(0, Math.PI * 2);
        const off = good ? 0 : 0.3 + round * 0.01;
        s.ball = { ...newBall(RIM.x + Math.cos(a) * off, RIM.y + Math.sin(a) * off, RIM.z + 0.28), vz: -5.5 };
      } else {
        const a = back + (this.rng.next() < 0.5 ? 0 : Math.PI) + this.rng.range(-0.8, 0.8);
        const off = good ? 0 : this.rng.range(0.27, 0.46);
        const to = { x: RIM.x + Math.cos(a) * off, y: RIM.y + Math.sin(a) * off, z: RIM.z + (good ? 0 : 0.08) };
        Object.assign(s.ball, newBall(from.x, from.y, from.z), toss(from, to, kind === 'layup' ? 0.42 + d * 0.1 : 0.62 + d * 0.11, RULES));
      }
      if (good || !this.falls(s.ball)) return;
    }
  }
  /** Whether a ball on its way will go through the rim. */
  private falls(b: Ball): boolean {
    const c = { ...b };
    for (let i = 0; i < 260 && c.z > RIM.z - 0.6 - (i < 30 ? 9 : 0); i++) { const over = c.z; stepBall(c, RULES, SOLIDS, DT); if (through(c, over)) return true; }
    return false;
  }
  /** Where the ball is when somebody holds it up. */
  hand(p: Player): { x: number; y: number; z: number } {
    const a = Math.atan2(RIM.y - p.y, RIM.x - p.x);
    return { x: p.x + Math.cos(a) * 0.25, y: p.y + Math.sin(a) * 0.25, z: p.z + REACH };
  }

  // ---- passing -------------------------------------------------------------------------------------
  aimPass(p: Player, i: Input): Player {
    const push = Math.hypot(i.x, i.y);
    let best = this.mates(p)[0];
    let most = -Infinity;
    for (const q of this.mates(p)) {
      const d = apart(p, q) || 1;
      const v = push > 0.3 ? ((q.x - p.x) * i.x + (q.y - p.y) * i.y) / (d * push) : -d * 0.03 + Math.min(3, ...this.foes(p).map((f) => apart(f, q)));
      if (v > most) { most = v; best = q; }
    }
    return best;
  }
  private send(p: Player, q: Player): void {
    const s = this.s;
    const from = { x: p.x, y: p.y, z: p.z + 1.35 };
    s.ball = newBall(from.x, from.y, from.z);
    const f = flight('pass', p.id);
    f.to = q.id;
    f.of = Math.round((0.12 + apart(p, q) / (11.5 + statsOf(p).pass * 0.45)) * HZ);
    Object.assign(f, from);
    s.fly = f;
    p.numb = 10;
    this.events.push({ e: 'pass', id: p.id });
  }

  // ---- one step -------------------------------------------------------------------------------------
  step(inputs: Record<number, Input> = {}): void {
    const s = this.s;
    this.events = [];
    this.rng.state = s.seed;
    s.tick++;
    if (s.phase === 'over') return;
    if (s.phase === 'ready') { if (--s.wait <= 0) { s.phase = 'live'; this.events.push({ e: 'start' }); } s.seed = this.rng.state; return; }
    if (s.phase === 'dead') {
      this.flyBall();
      for (const p of s.players) this.act(p, idle());
      if (--s.wait <= 0) this.after();
      s.seed = this.rng.state;
      return;
    }
    if (s.phase === 'tip') {
      if (s.wait > 0) { if (--s.wait === 0) { s.ball.vz = 7.4; this.events.push({ e: 'start' }); } }
    }
    const h = this.holder;
    for (const p of s.players) if (p !== h) p.has = 0; else p.has++;
    const all = s.players.map((p) => (s.phase === 'tip' && (s.wait > 0 || !this.jumps(p)) ? idle() : inputs[p.id] ?? bot(this, p)));
    s.players.forEach((p, i) => this.act(p, all[i]));
    this.push();
    this.flyBall();
    this.hands();
    this.clocks();
    s.seed = this.rng.state;
  }

  private act(p: Player, i: Input): void {
    const s = this.s;
    const st = statsOf(p);
    const a = p.act;
    const mine = s.ball.held === p.id;
    const attack = s.side === p.team;
    const hit = { shoot: i.shoot && !p.was.shoot, pass: i.pass && !p.was.pass, move: i.move && !p.was.move };
    p.was = { shoot: i.shoot, pass: i.pass, move: i.move };
    const push = Math.min(1, Math.hypot(i.x, i.y));
    const dir = push > 0.15 ? Math.atan2(i.y, i.x) : null;
    for (const k of ['slow', 'wait', 'call', 'numb'] as const) if (p[k] > 0) p[k]--;
    a.t++;
    p.pose = '';
    let want = 0;
    let turn = dir;

    if (a.do === 'free') {
      let speed = runOf(st);
      const upInAir = s.ball.held < 0 && s.fly.kind !== 'pass' && s.phase !== 'tip';
      if (i.guard) {
        if (mine) { p.pose = 'post'; speed *= 0.42; if (p.dribble !== 2) p.dribble = 1; }
        else if (upInAir) { if (CAN[p.role].box) { p.pose = 'box'; speed *= 0.62; } else { p.pose = 'stance'; speed *= 0.6; } }
        else if (attack) { p.pose = 'screen'; speed = 0; }
        else { p.pose = 'stance'; speed *= 0.72; }
      } else if (i.move && !mine && !attack && s.side >= 0) { p.pose = 'hands'; speed *= 0.55; }
      if (mine) {
        speed *= 0.9 + st.dribble * 0.007;
        if (p.dribble === 2) speed = 0; else if (push > 0.15) p.dribble = 1;
      }
      if (p.slow > 0) speed *= 0.35;
      want = speed * push;
      // Those who stand face what matters: the rim, the ball, or the one they guard.
      if (dir === null || p.pose === 'stance' || p.pose === 'hands' || p.pose === 'box') {
        const at = mine ? RIM : s.ball.held >= 0 && !attack ? s.players[s.ball.held] : s.ball;
        turn = Math.atan2(at.y - p.y, at.x - p.x);
      }
      if (p.pose === 'post') turn = Math.atan2(p.y - RIM.y, p.x - RIM.x);

      if (mine && s.phase === 'live') {
        if (hit.shoot) {
          if (!s.clear) this.events.push({ e: 'uncleared', id: p.id });
          else this.aim(p, i);
        } else if (hit.pass) {
          const to = this.aimPass(p, i);
          p.act = { ...free(), do: 'throw', tx: to.id };
          this.send(p, to);
        } else if (hit.move && p.wait <= 0) {
          if (p.dribble === 2) this.events.push({ e: 'stuck', id: p.id });
          else this.drive(p, dir ?? Math.atan2(RIM.y - p.y, RIM.x - p.x));
        } else if (p.dribble === 2 && push > 0.5 && p.has % 40 === 1) this.events.push({ e: 'stuck', id: p.id });
      } else if (!mine) {
        const loose = s.ball.held < 0 && s.fly.kind !== 'pass';
        if (hit.shoot && (loose || !attack)) this.leap(p);
        else if (hit.pass && attack && s.ball.held >= 0) { p.call = 70; this.events.push({ e: 'call', id: p.id }); }
        else if (hit.pass && !attack && s.ball.held >= 0) p.act = { ...free(), do: 'steal' };
      }
    } else if (a.do === 'aim') {
      turn = Math.atan2(RIM.y - p.y, RIM.x - p.x);
      if (!i.shoot && a.t < SHOT.least) { p.act = { ...free(), do: 'fake' }; if (p.dribble === 1) p.dribble = 2; this.events.push({ e: 'fake', id: p.id }); }
      else if (a.t >= SHOT.least) p.act = { ...a, do: 'shot', t: 0 };
    } else if (a.do === 'fake') { turn = p.face; if (a.t >= FAKE) p.act = free(); }
    else if (a.do === 'shot') {
      turn = Math.atan2(RIM.y - p.y, RIM.x - p.x);
      if (a.t === SHOT.up) { p.vz = leapOf(st) * (a.kind === 'hook' ? 0.6 : 0.74); if (a.kind === 'fade') { p.vx = -Math.cos(turn) * 1.7; p.vy = -Math.sin(turn) * 1.7; } }
      if (a.t === SHOT.go && mine) { a.done = true; this.letGo(p, a.kind); }
      if (a.t >= SHOT.end) p.act = free();
      want = -1;
    } else if (a.do === 'rush') {
      const n = a.kind === 'dunk' ? 30 : 24;
      const go = a.kind === 'dunk' ? 27 : 19;
      const f = Math.min(1, a.t / n);
      p.x = a.x + (a.tx - a.x) * f;
      p.y = a.y + (a.ty - a.y) * f;
      p.z = (a.kind === 'dunk' ? 1.05 : 0.72) * Math.sin(Math.min(1, a.t / (n * 1.12)) * Math.PI * 0.58) ;
      p.vx = p.vy = p.vz = 0;
      turn = Math.atan2(RIM.y - a.y, RIM.x - a.x);
      if (a.t === go && mine) {
        a.done = true;
        this.letGo(p, a.kind);
        if (a.kind === 'dunk' && s.fly.good) for (const q of this.foes(p)) if (q.act.do === 'leap' && apart(p, q) < 1.2) { q.act = { ...free(), do: 'fall' }; this.events.push({ e: 'fall', id: q.id }); }
      }
      if (a.t >= n) { p.act = { ...free(), do: 'throw' }; p.vz = 0; }
      p.face = turn;
      return;
    } else if (a.do === 'throw') { want = -1; if (a.t >= 14) p.act = free(); }
    else if (a.do === 'leap') { want = -1; if (a.t > 6 && p.z <= 0) p.act = { ...free(), do: 'throw', t: 4 }; }
    else if (a.do === 'steal') {
      if (a.t < STEAL.hit) want = runOf(st) * 1.15;
      turn = p.face;
      if (a.t === STEAL.hit) this.swipe(p);
      if (a.t >= (a.done ? STEAL.end : STEAL.miss)) p.act = free();
    } else if (a.do === 'fall') { if (a.t > 48) p.act = free(); }
    else if (a.do === 'drive') {
      turn = a.tx;
      want = runOf(st) * DRIVE.k * (1 - (a.t / DRIVE.t) * 0.35);
      if (hit.shoot && mine) { if (s.clear) this.aim(p, i); else this.events.push({ e: 'uncleared', id: p.id }); }
      else if (hit.pass && mine) { const to = this.aimPass(p, i); p.act = { ...free(), do: 'throw', tx: to.id }; this.send(p, to); }
      else if (a.t >= DRIVE.t) p.act = free();
    }

    // Legs.
    if (p.z <= 0 && want >= 0) {
      const at = p.act.do === 'drive' ? p.act.tx : p.act.do === 'steal' ? p.face : dir ?? 0;
      const k = p.act.do === 'drive' ? 0.5 : 0.2;
      p.vx += (Math.cos(at) * want - p.vx) * k;
      p.vy += (Math.sin(at) * want - p.vy) * k;
    } else if (p.z <= 0) { p.vx *= 0.8; p.vy *= 0.8; }
    if (turn !== null) { const d = Math.atan2(Math.sin(turn - p.face), Math.cos(turn - p.face)); p.face += d * 0.3; }
    p.x += p.vx * DT;
    p.y += p.vy * DT;
    if (p.vz !== 0 || p.z > 0) { p.z += p.vz * DT; p.vz -= GRAVITY * DT; if (p.z <= 0) { p.z = 0; p.vz = 0; } }
    p.x = clamp(p.x, -COURT.half, COURT.half);
    p.y = clamp(p.y, 0.25, COURT.deep);
  }
  private aim(p: Player, i: Input): void {
    const kind = this.shotFor(p, i);
    if (kind === 'layup' || kind === 'dunk') {
      const d = toRim(p) || 1;
      const stop = kind === 'dunk' ? 0.5 : 0.75;
      const [ux, uy] = [(p.x - RIM.x) / d, Math.max(-0.1, (p.y - RIM.y) / d)];
      p.act = { ...free(), do: 'rush', kind, x: p.x, y: p.y, tx: RIM.x + ux * stop, ty: Math.max(RIM.y - 0.1, RIM.y + uy * stop) };
      this.events.push({ e: 'leap', id: p.id });
    } else p.act = { ...free(), do: 'aim', kind };
  }
  private leap(p: Player): void {
    p.act = { ...free(), do: 'leap' };
    p.vz = leapOf(statsOf(p));
    p.vx *= 0.75;
    p.vy *= 0.75;
    this.events.push({ e: 'leap', id: p.id });
  }
  private drive(p: Player, dir: number): void {
    p.act = { ...free(), do: 'drive', tx: dir };
    p.dribble = 1;
    p.wait = DRIVE.wait + DRIVE.t;
    this.events.push({ e: 'drive', id: p.id });
    for (const q of this.foes(p)) {
      if (apart(p, q) > 1.6 || (q.act.do !== 'free' && q.act.do !== 'steal')) continue;
      if (this.rng.next() < 0.4 - (q.pose === 'stance' ? 0.24 : 0) + (statsOf(p).dribble - statsOf(q).run) * 0.04) { q.slow = 30; this.events.push({ e: 'fooled', id: q.id }); }
    }
  }
  private swipe(p: Player): void {
    const s = this.s;
    const h = this.holder;
    if (!h || h.team === p.team || apart(p, h) > STEAL.reach || h.z > 0.2 || h.act.do === 'shot' || h.act.do === 'rush') return;
    let k = 0.16 + (statsOf(p).steal - statsOf(h).dribble) * 0.022;
    if (h.act.do === 'drive') k += 0.12;
    if (h.pose === 'post' || h.dribble === 2) k -= 0.08;
    if (h.has > 240) k += 0.08;
    if (this.rng.next() > clamp(k, 0.04, 0.5)) return;
    p.act.done = true;
    p.stl++;
    this.events.push({ e: 'steal', id: p.id });
    const a = Math.atan2(p.y - h.y, p.x - h.x) + this.rng.range(-0.7, 0.7);
    this.drop(h, Math.cos(a) * 2.6, Math.sin(a) * 2.6, 2);
    h.slow = 18;
  }

  /** Nobody stands in anybody else, and those who set themselves are hard to move. */
  private push(): void {
    const ps = this.s.players;
    const solid = (p: Player) => p.pose === 'screen' || p.pose === 'box' || p.pose === 'stance' || p.pose === 'post';
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const [p, q] = [ps[i], ps[j]];
      if (p.z > 0.35 || q.z > 0.35 || p.act.do === 'rush' || q.act.do === 'rush') continue;
      const need = BODY * 2 + (solid(p) ? 0.12 : 0) + (solid(q) ? 0.12 : 0) - (p.team === q.team ? 0.2 : 0);
      let d = apart(p, q);
      if (d >= need) continue;
      if (d < 1e-4) { p.x += 0.01; d = 0.01; }
      const mp = (6 + statsOf(p).power) * (solid(p) ? 3.5 : 1);
      const mq = (6 + statsOf(q).power) * (solid(q) ? 3.5 : 1);
      const [nx, ny] = [(q.x - p.x) / d, (q.y - p.y) / d];
      const gap = need - d;
      p.x -= (nx * gap * mq) / (mp + mq); p.y -= (ny * gap * mq) / (mp + mq);
      q.x += (nx * gap * mp) / (mp + mq); q.y += (ny * gap * mp) / (mp + mq);
      if (p.team === q.team) continue;
      for (const [a, b, x, y] of [[p, q, nx, ny], [q, p, -nx, -ny]] as const) {
        const into = a.vx * x + a.vy * y;
        if (!solid(b) || into < 1.5) continue;
        a.vx -= x * into; a.vy -= y * into;
        if (b.pose === 'screen' && a.slow < 4) { a.slow = 26; this.events.push({ e: 'bump', id: b.id }); }
        else if (a.act.do === 'drive') { a.act = free(); this.events.push({ e: 'bump', id: b.id }); }
      }
    }
    for (const p of ps) { p.x = clamp(p.x, -COURT.half, COURT.half); p.y = clamp(p.y, 0.25, COURT.deep); }
  }

  private flyBall(): void {
    const s = this.s;
    const b = s.ball;
    const h = this.holder;
    if (h) { b.x = h.x + Math.cos(h.face) * 0.4; b.y = h.y + Math.sin(h.face) * 0.4; b.z = h.z + (h.act.do === 'shot' || h.act.do === 'rush' ? 2.3 : 0.9); return; }
    const f = s.fly;
    f.t++;
    if (s.phase === 'tip' && s.wait > 0) return;
    if (f.kind === 'pass') {
      const q = s.players[f.to];
      const k = Math.min(1, f.t / f.of);
      const far = Math.hypot(q.x - f.x, q.y - f.y);
      b.x = f.x + (q.x - f.x) * k;
      b.y = f.y + (q.y - f.y) * k;
      b.z = f.z + (q.z + 1.35 - f.z) * k + Math.sin(k * Math.PI) * far * 0.045;
      if (k >= 1 && s.phase !== 'dead') {
        const by = s.players[f.by];
        this.give(q);
        s.gave = { by: f.by, to: q.id, at: s.tick };
        // Only a playmaker finds somebody at full speed.
        if (!CAN[by.role].through) { q.vx *= 0.35; q.vy *= 0.35; }
      }
      return;
    }
    const over = b.z;
    const knocks = stepBall(b, RULES, f.good ? [] : SOLIDS, DT);
    for (const k of knocks) {
      if (k.id === 'ground') { this.events.push({ e: 'bounce', speed: k.speed }); if (f.kind === 'shot') { f.kind = 'loose'; } continue; }
      this.events.push({ e: k.id as 'rim' | 'board', speed: k.speed });
      if (f.kind === 'shot' && !f.touched) { f.touched = true; if (s.phase === 'live') s.clock = SHOT_CLOCK; }
    }
    if (f.kind === 'shot' && through(b, over)) this.score();
    if (f.good && b.z < RIM.z && b.vz < 0) { b.vx *= 0.8; b.vy *= 0.8; }
  }
  private score(): void {
    const s = this.s;
    const f = s.fly;
    if (s.phase === 'dead') return;
    const p = s.players[f.by];
    s.score[p.team] += f.pts;
    p.pts += f.pts;
    p.made++;
    if (f.helper >= 0) s.players[f.helper].ast++;
    this.events.push({ e: 'score', id: p.id, pts: f.pts, kind: f.how, helper: f.helper });
    s.fly = { ...flight('loose', p.id), good: true };
    this.stop((1 - p.team) as 0 | 1, 85);
  }

  /** Blocks, cut-off passes, rebounds and balls on the ground. */
  private hands(): void {
    const s = this.s;
    const b = s.ball;
    const f = s.fly;
    if (s.phase === 'dead' || s.phase === 'over' || (s.phase === 'tip' && s.wait > 0)) return;
    const h = this.holder;
    const up = h && ((h.act.do === 'shot' && h.act.t > SHOT.up) || (h.act.do === 'rush' && h.act.t > 7)) ? h : !h && f.kind === 'shot' && !f.touched && f.t < 6 ? s.players[f.by] : null;
    if (up) {
      const at = h ? this.hand(h) : b;
      for (const q of this.foes(up)) {
        const st = statsOf(q);
        if (q.act.do !== 'leap' || q.act.done || q.act.t < 4 || q.act.t > 18 + st.block || Math.hypot(at.x - q.x, at.y - q.y) > 0.95 + st.block * 0.045 || at.z > q.z + REACH + 0.45) continue;
        q.act.done = true;
        const kind = up.act.do === 'shot' || up.act.do === 'rush' ? up.act.kind : f.how;
        const k = 0.42 + st.block * 0.042 - { jump: 0, layup: 0.12, fade: 0.42, hook: 0.46, dunk: 0.24 + (statsOf(up).power - st.power) * 0.03 }[kind];
        if (this.rng.next() > k) continue;
        q.blk++;
        this.events.push({ e: 'block', id: q.id });
        const a = Math.atan2(up.y - RIM.y, up.x - RIM.x) + this.rng.range(-0.9, 0.9);
        if (h) up.tried++;
        this.drop(up, Math.cos(a) * 3.4, Math.sin(a) * 3.4, 1.2, REACH);
        return;
      }
    }
    if (h) return;
    if (f.kind === 'pass') {
      for (const q of s.players) {
        if (q.team === s.players[f.by].team || f.tried.includes(q.id) || f.t < 4 || q.act.do === 'fall') continue;
        const st = statsOf(q);
        if (Math.hypot(b.x - q.x, b.y - q.y) > 0.5 + st.steal * 0.025 || b.z > q.z + 2.3) continue;
        f.tried.push(q.id);
        if (this.rng.next() > 0.3 + (st.steal - statsOf(s.players[f.by]).pass) * 0.035 + (q.pose === 'hands' ? 0.15 : 0)) continue;
        q.stl++;
        this.events.push({ e: 'steal', id: q.id });
        if (this.rng.next() < 0.5) this.take(q);
        else { const v = { vx: this.rng.range(-2.5, 2.5), vy: this.rng.range(-1, 3), vz: 2.5 }; s.ball = { ...b, ...v }; s.fly = flight('loose', f.by); }
        return;
      }
      return;
    }
    if (f.kind === 'shot' && !f.touched) return;
    let best: Player | null = null;
    let most = -Infinity;
    for (const q of s.players) {
      if (q.numb > 0 || q.act.do === 'fall' || q.act.do === 'steal') continue;
      const st = statsOf(q);
      const jump = q.act.do === 'leap' && q.act.t >= 4 && !q.act.done;
      const d = Math.hypot(b.x - q.x, b.y - q.y);
      if (d > 0.62 + (jump ? 0.2 + st.board * 0.045 : 0) || b.z > q.z + (jump ? REACH + 0.1 : 1.7) || b.z < q.z - 0.2) continue;
      const v = st.board * 0.1 + this.rng.next() * 0.8 - d + (jump ? 0.5 : 0);
      if (v > most) { most = v; best = q; }
    }
    if (best) { if (f.kind === 'loose' && f.touched && s.phase === 'live' && s.side === best.team && f.by >= 0) s.clock = Math.max(s.clock, 6 * HZ); this.take(best); }
  }

  private clocks(): void {
    const s = this.s;
    if (s.phase !== 'live') return;
    const h = this.holder;
    if (h && !s.clear && beyond(h)) { s.clear = true; this.events.push({ e: 'cleared', id: h.id }); }
    const b = s.ball;
    if (!h && s.fly.kind !== 'pass' && (Math.abs(b.x) > COURT.half + 0.3 || b.y < -0.3 || b.y > COURT.deep + 0.4)) {
      const last = s.fly.by >= 0 ? s.players[s.fly.by].team : 0;
      this.events.push({ e: 'out', team: last });
      this.stop((1 - last) as 0 | 1, 50);
      return;
    }
    const inAir = !h && s.fly.kind === 'shot';
    if (s.left > 0) s.left--;
    if (s.left <= 0 && !inAir) { this.events.push({ e: 'whistle' }); this.stop(s.next, 40); return; }
    if (inAir || (h && (h.act.do === 'shot' || h.act.do === 'rush'))) return;
    if (--s.clock <= 0) {
      this.events.push({ e: 'late', team: s.side });
      if (h) this.drop(h, 0, 0, 0);
      this.stop((1 - Math.max(0, s.side)) as 0 | 1, 60);
    }
  }
  private after(): void {
    const s = this.s;
    if (s.left > 0) { this.setUp(s.next); return; }
    if (s.score[0] !== s.score[1]) { s.phase = 'over'; s.winner = s.score[0] > s.score[1] ? 0 : 1; this.events.push({ e: 'over' }); return; }
    s.left = OVERTIME;
    s.extra = true;
    s.clock = SHOT_CLOCK;
    this.events.push({ e: 'extra' });
    this.tip();
  }
}
