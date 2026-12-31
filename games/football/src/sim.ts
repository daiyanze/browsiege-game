// The rules of the match. It is all plain data and it draws no luck but its own, so that the same seed and
// the same keys give the same match. Nothing here knows how it looks.
import { Rng, clamp, foresee, newBall, stepBall, toss, type Ball } from '../../../shared/engine';
import { BALL, BOX, D, FORMATIONS, GH, GW, HZ, L, MINDS, PLAY, RING, SHIRTS, SIX, SKILLS, SOLIDS, SPOT, TEAMS, type AnimalId, type Role, type Skill } from './data';
import { act, guard, placeFor, steer } from './brain';

export interface Input { x: number; y: number; sprint: boolean; pass: boolean; through: boolean; lob: boolean; shoot: boolean; swap: boolean; /** How the team is to play from now on: a number of `MINDS`, or -1 for as before. */ mind: number }
export const idle = (): Input => ({ x: 0, y: 0, sprint: false, pass: false, through: false, lob: false, shoot: false, swap: false, mind: -1 });
export type Move = 'kick' | 'throw' | 'head' | 'slide' | 'dive' | 'fall' | 'cheer';
export type Order = { kind: 'pass' | 'through' | 'lob' | 'shoot'; power: number; x: number; y: number };
export interface Player {
  id: number; team: 0 | 1; slot: number; role: Role; animal: AnimalId; shirt: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** Which way it looks. */
  face: number;
  /** Where it wants to go and how fast, from 0 to 1. */
  tx: number; ty: number; go: number;
  move: Move | null; since: number; mx: number; my: number; mz: number;
  breath: number;
  /** Steps until it may touch the ball, tackle, or think again. */
  wait: number; tackle: number; think: number;
  /** The last kick it already had its chance at. */
  tried: number;
  /** Steps left of a run forward. */
  run: number;
  had: number; yellow: boolean; off: boolean;
  goals: number;
}
export type SetKind = 'kickoff' | 'throw' | 'goalkick' | 'corner' | 'free' | 'penalty';
export interface SetPiece { kind: SetKind; team: 0 | 1; x: number; y: number; taker: number; since: number; ready: boolean }
export interface Tally { shots: number; target: number; passes: number; done: number; fouls: number; corners: number; offsides: number; ball: number; saves: number }
export type Event =
  | { e: 'kick'; id: number; force: number } | { e: 'touch'; id: number } | { e: 'post' } | { e: 'net' } | { e: 'bounce'; force: number }
  | { e: 'whistle'; n: 1 | 2 | 3 } | { e: 'goal'; team: 0 | 1; id: number; own: boolean } | { e: 'save'; id: number } | { e: 'tackle'; id: number } | { e: 'slide'; id: number }
  | { e: 'foul'; id: number; on: number; card: '' | 'yellow' | 'red' } | { e: 'offside'; id: number } | { e: 'set'; kind: SetKind; team: 0 | 1 } | { e: 'cut' } | { e: 'half' } | { e: 'over' } | { e: 'miss'; team: 0 | 1 };

/** Somebody who plays: whom they steer now, and what their keys are up to. */
export interface Hand { seat: number; team: 0 | 1; me: number; swapped: number; charge: number; charging: '' | Order['kind']; order: (Order & { left: number }) | null; was: Input }

export interface State {
  t: number; phase: 'set' | 'play' | 'goal' | 'half' | 'over'; half: 1 | 2;
  /** Steps played in this half, and steps to add for the time lost. */
  clock: number; lost: number; hold: number;
  score: [number, number]; dir: [1 | -1, 1 | -1]; mind: [number, number];
  ball: Ball; players: Player[];
  /** The last to play the ball on purpose, the last it touched, and how often it was kicked. */
  last: number; touched: number; kicks: number; kicked: number; to: number; aimed: 'pass' | 'shot' | 'clear' | '';
  offside: number[]; hands: boolean; set: SetPiece | null; scored: { id: number; own: boolean; team: 0 | 1 }[]; people: Hand[]; tally: [Tally, Tally]; first: 0 | 1;
}
export const REACH = 1.55;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const tally = (): Tally => ({ shots: 0, target: 0, passes: 0, done: 0, fouls: 0, corners: 0, offsides: 0, ball: 0, saves: 0 });

export interface Setup {
  seed: number; formation: string; /** Red's, when it is not the usual one. */ other?: string; half: number;
  /** From 0 to 1: blue's helpers and red. */
  level: [number, number]; human: boolean;
  /** With friends: which side each of them is on. Instead of `human`. */
  sides?: (0 | 1)[];
}

export class Sim {
  s: State;
  events: Event[] = [];
  /** Where a loose ball is going to be, every four steps. */
  path: Ball[] = [];
  private pathAt = -99;
  /** The ball `path` was made from, and whether it has to be made again after the state has come from elsewhere. */
  private seen: Ball | null = null;
  private stale = false;
  private by: Record<number, Input> = {};
  private rng: Rng;

  constructor(public setup: Setup) {
    this.rng = new Rng(setup.seed);
    const forms = [this.slots(0), this.slots(1)];
    const players = ([0, 1] as const).flatMap((team) => forms[team].map((slot, i): Player => ({
      id: team * 11 + i, team, slot: i, role: slot.role, animal: TEAMS[team][i], shirt: SHIRTS[i], x: L / 2, y: D / 2, z: 0, vx: 0, vy: 0, vz: 0, face: 0, tx: 0, ty: 0, go: 0,
      move: null, since: 0, mx: 0, my: 0, mz: 0, breath: 1, wait: 0, tackle: 0, think: i, tried: -1, run: 0, had: 0, yellow: false, off: false, goals: 0,
    })));
    const first = this.rng.int(2) as 0 | 1;
    this.s = {
      t: 0, phase: 'set', half: 1, clock: 0, lost: 0, hold: 0, score: [0, 0], dir: [1, -1], mind: [1, 1], ball: newBall(L / 2, D / 2, BALL.r), players, last: -1, touched: -1, kicks: 0, kicked: 0, to: -1, aimed: '',
      offside: [], hands: false, set: null, scored: [], people: (setup.sides ?? (setup.human ? [0 as const] : [])).map((team, seat, all) => ({
        seat, team, me: team * 11 + [9, 10, 6, 7][all.slice(0, seat).filter((t) => t === team).length], swapped: 0, charge: 0, charging: '', order: null, was: idle(),
      })), tally: [tally(), tally()], first,
    };
    this.begin('kickoff', first, L / 2, D / 2, true);
  }

  // ---- small things others ask for ------------------------------------------------------------------
  rnd(): number { return this.rng.next(); }
  /** About -1 to 1, mostly near 0. */
  err(): number { return this.rng.next() + this.rng.next() + this.rng.next() - 1.5; }
  skill(p: Player): Skill { return SKILLS[p.animal]; }
  slots(team: 0 | 1) { return FORMATIONS[team ? this.setup.other ?? '4-3-3' : this.setup.formation]; }
  /** Who steers this player, if anybody does. */
  hand(id: number): Hand | undefined { return this.s.people.find((h) => h.me === id); }
  /** Whether people play on this side. */
  led(team: 0 | 1): boolean { return this.s.people.some((h) => h.team === team); }
  /** Somebody has left: the computer steers for them. */
  leave(seat: number): void { this.s.people = this.s.people.filter((h) => h.seat !== seat); }
  /** All it takes to go on from here. */
  whole() { return { s: this.s, seen: this.seen && (this.stale || this.path.length) ? this.seen : null, at: this.pathAt, luck: this.rng.state }; }
  adopt(w: ReturnType<Sim['whole']>): void { this.s = w.s; this.seen = w.seen; this.stale = true; this.pathAt = w.at; this.rng.state = w.luck; }
  mind(team: 0 | 1): number { return MINDS[this.s.mind[team]]; }
  /** How far up the pitch something is for a team, from 0 at its own goal line to L. */
  up(team: 0 | 1, x: number): number { return this.s.dir[team] > 0 ? x : L - x; }
  /** And back from there to a real place. */
  px(team: 0 | 1, up: number): number { return this.s.dir[team] > 0 ? up : L - up; }
  goalX(team: 0 | 1): number { return this.px(team, L); }
  own(team: 0 | 1): number { return this.px(team, 0); }
  side(team: 0 | 1): Player[] { return this.s.players.filter((p) => p.team === team && !p.off); }
  keeper(team: 0 | 1): Player { return this.s.players[team * 11]; }
  owner(): Player | null { return this.s.ball.held >= 0 ? this.s.players[this.s.ball.held] : null; }
  /** Whether the ball is this side's, or on its way from one of them to another. Then the keys are kicks. */
  ours(team: 0 | 1 = 0): boolean { const s = this.s; const o = this.owner(); return o ? o.team === team : s.set ? s.set.team === team : s.last >= 0 && s.players[s.last].team === team; }
  level(p: Player): number { return this.setup.level[p.team]; }
  top(p: Player): number { return (PLAY.pace + this.skill(p).pace * PLAY.quick) * (0.86 + 0.14 * p.breath) * (this.led(p.team) ? 1 : 0.94 + 0.1 * this.level(p)); }
  /** The line behind which an attacker of `team` is offside, counted up the pitch. */
  line(team: 0 | 1): number {
    const backs = this.side((1 - team) as 0 | 1).map((p) => this.up(team, p.x)).sort((a, b) => b - a);
    return Math.max(L / 2, backs[1] ?? L, this.up(team, this.s.ball.x));
  }
  inBox(team: 0 | 1, x: number, y: number): boolean { return this.up(team, x) < BOX.deep && Math.abs(y - D / 2) < BOX.half; }
  /** The nearest player of the other team, and how far off. */
  foe(p: Player): { p: Player; d: number } {
    let best = p;
    let d = 1e9;
    for (const q of this.s.players) if (q.team !== p.team && !q.off) { const e = dist(p, q); if (e < d) [best, d] = [q, e]; }
    return { p: best, d };
  }
  /** After how many steps a player can be at the loose ball, and where. */
  reachBall(p: Player): { n: number; x: number; y: number } {
    const v = this.top(p) / HZ;
    for (let i = 0; i < this.path.length; i++) {
      const b = this.path[i];
      if (b.z > 2.6) continue;
      if (Math.max(0, dist(p, b) - REACH) <= v * (i + 1) * 4 * 0.93) return { n: (i + 1) * 4, x: b.x, y: b.y };
    }
    const b = this.path.at(-1) || this.s.ball;
    return { n: 200 + dist(p, b) / v, x: b.x, y: b.y };
  }

  // ---- one step ----------------------------------------------------------------------------------------
  /** `input` is what the first one does; with friends `by` has everybody's, by their number. */
  step(input: Input = idle(), by: Record<number, Input> = { 0: input }): void {
    const s = this.s;
    this.events = [];
    this.by = by;
    s.t++;
    if (s.phase === 'over') return;
    if (s.phase === 'half') { if (++s.hold > 150) this.secondHalf(); return; }
    this.foresee();
    for (const h of s.people) this.listen(h, by[h.seat] ?? idle());
    if (s.phase === 'goal') {
      if (++s.hold > 210) { const team = (1 - s.scored.at(-1)!.team) as 0 | 1; this.begin('kickoff', team, L / 2, D / 2, true); }
    } else if (s.set) this.runSet();
    if (s.phase === 'play') { s.clock++; const o = this.owner(); if (o || s.last >= 0) s.tally[o ? o.team : s.players[s.last].team].ball++; } else s.lost++;
    this.minds();
    for (const p of s.players) if (!p.off) this.walk(p);
    this.spread();
    this.carry();
    const hits = stepBall(s.ball, BALL, SOLIDS, 1 / HZ);
    for (const h of hits) if (h.id === 'post') this.events.push({ e: 'post' }); else if (h.id === 'net' && h.speed > 6) this.events.push({ e: 'net' }); else if (h.id === 'ground' && h.speed > 3) this.events.push({ e: 'bounce', force: h.speed });
    if (s.phase === 'play') { this.contact(); this.lines(); this.time(); }
    for (const h of s.people) h.was = { ...(by[h.seat] ?? idle()) };
  }

  private foresee(): void {
    const s = this.s;
    if (this.stale) { this.path = this.seen ? foresee(this.seen, BALL, SOLIDS, 1 / HZ, 45, 4) : []; this.stale = false; }
    if (s.ball.held >= 0) { this.path = []; this.pathAt = -99; return; }
    if (this.path.length && s.t - this.pathAt < 8) return;
    this.pathAt = s.t;
    this.seen = { ...s.ball };
    this.path = foresee(s.ball, BALL, SOLIDS, 1 / HZ, 45, 4);
  }

  // ---- the player's own hands ----------------------------------------------------------------------------
  private listen(h: Hand, i: Input): void {
    const s = this.s;
    if (i.mind >= 0) s.mind[h.team] = i.mind;
    let me = s.players[h.me];
    const press = (k: 'pass' | 'through' | 'lob' | 'shoot' | 'swap') => i[k] && !h.was[k];
    const o = this.owner();
    const go = (id: number, wait = 0) => { h.me = id; h.swapped = wait; };
    h.swapped++;
    if (s.set) {
      if (s.set.team === h.team) this.follow(h.team, s.set.taker);
      if (h.me !== s.set.taker && (me.off || me.role === 'gk')) h.me = this.closest(h, false);
      h.charge = h.charging ? h.charge : 0;
    } else if (o?.team === h.team) {
      this.follow(h.team, o.id);
      // With a friend on the ball one may be somebody else.
      if (h.me !== o.id && (me.off || press('swap'))) go(this.closest(h, true));
    } else if (press('swap')) go(this.closest(h, true), -50);
    else if (me.off || (h.swapped > 25 && s.t % 12 === 0)) {
      // The one who is clearly nearer takes over, but not right after the player chose somebody.
      const next = this.closest(h, false);
      const cost = (p: Player) => (o ? dist(p, s.ball) * 5 : this.reachBall(p).n);
      if (me.off || (next !== h.me && cost(s.players[next]) < cost(me) - (o ? 25 : 14))) go(next);
    }
    me = s.players[h.me];
    // With the ball, or with it on its way, the keys are kicks. Else they are for winning it.
    const ours = this.ours(h.team);
    if (ours) {
      for (const kind of ['pass', 'through', 'lob', 'shoot'] as const) {
        if (press(kind)) { h.charging = kind; h.charge = 0; }
        if (h.charging !== kind) continue;
        h.charge++;
        // A shot and a high ball gather strength while the key is down; a short pass goes at once.
        if ((kind === 'pass' || kind === 'through') || !i[kind] || h.charge >= 50) {
          h.order = { kind, power: clamp((h.charge - 4) / 42, 0, 1), x: i.x, y: i.y, left: o ? 6 : 45 };
          h.charging = '';
        }
      }
    } else { h.charging = ''; h.charge = 0; h.order = null; if (!s.set && press('lob') && !me.move && me.role !== 'gk') this.slide(me, i.x || i.y ? Math.atan2(i.y, i.x) : me.face); }
    if (h.order && --h.order.left < 0) h.order = null;
    if (me.move) return;
    const fast = i.sprint;
    if (o === me && me.role === 'gk' && s.hands) { me.go = 0; if (i.x || i.y) me.face = Math.atan2(i.y, i.x); return; }
    if (i.x || i.y) {
      const n = Math.hypot(i.x, i.y);
      me.tx = me.x + (i.x / n) * 9;
      me.ty = me.y + (i.y / n) * 9;
      me.go = (fast ? 1 : 0.72) * Math.min(1, n);
      // A ball on its way is met half way by itself, unless the player clearly wants to go elsewhere.
      if (!o && s.to === me.id && s.aimed === 'pass') { const r = this.reachBall(me); const a = Math.atan2(r.y - me.y, r.x - me.x); if (Math.cos(a - Math.atan2(i.y, i.x)) > -0.3) [me.tx, me.ty, me.go] = [r.x, r.y, 1]; }
    } else if (!o && (s.to === me.id || (ours && s.phase === 'play'))) { const r = this.reachBall(me); [me.tx, me.ty, me.go] = [r.x, r.y, 1]; }
    else me.go = 0;
    if (!ours && i.pass && s.phase === 'play') {
      const b = o ? { x: s.ball.x + o.vx * 0.12, y: s.ball.y + o.vy * 0.12 } : this.reachBall(me);
      [me.tx, me.ty, me.go] = [b.x, b.y, fast ? 1 : 0.9];
      if (o && !me.tackle) this.tackle(me, o, 0.85);
    }
  }
  /** Somebody of this side gets this player to steer: whoever is nearest, if nobody has them already. */
  private follow(team: 0 | 1, id: number): void {
    const all = this.s.people.filter((h) => h.team === team);
    if (!all.length || all.some((h) => h.me === id)) return;
    const far = (h: Hand) => (this.s.players[h.me].off ? -1 : dist(this.s.players[h.me], this.s.players[id]));
    const h = all.reduce((a, b) => (far(b) < far(a) ? b : a));
    h.me = id;
    h.swapped = 0;
  }
  /** Nobody's order counts any more. */
  private drop(): void { for (const h of this.s.people) h.order = null; }
  private calm(): void { for (const h of this.s.people) { h.order = null; h.charging = ''; } }
  /** Whom somebody should steer: whoever is first at the ball, but for those whom friends have. */
  private closest(h: Hand, other: boolean): number {
    const s = this.s;
    const o = this.owner();
    const goal = { x: this.own(h.team), y: D / 2 };
    const cost = (p: Player) => (o ? dist(p, s.ball) + Math.max(0, dist(p, goal) - dist(s.ball, goal)) * 0.8 : this.reachBall(p).n);
    const all = this.side(h.team).filter((p) => p.role !== 'gk' && (p.id === h.me ? !other : !this.hand(p.id))).sort((a, b) => cost(a) - cost(b));
    return all[0]?.id ?? h.me;
  }

  // ---- everybody else --------------------------------------------------------------------------------------
  private minds(): void {
    const s = this.s;
    for (const p of s.players) {
      if (p.wait > 0) p.wait--;
      if (p.tackle > 0) p.tackle--;
      if (p.run > 0) p.run--;
      if (p.off || p.move) continue;
      const mine = !!this.hand(p.id);
      if (s.phase === 'goal') { if (s.scored.at(-1)!.team === p.team) { p.tx = this.px(p.team, L - 10); p.ty = p.slot % 2 ? 8 : D - 8; p.go = p.slot < 2 ? 0 : 0.6; } else p.go = 0; continue; }
      if (s.set) { if (!mine) steer(this, p); continue; }
      if (p.role === 'gk' && !(mine && s.ball.held === p.id)) { guard(this, p); if (s.ball.held !== p.id) continue; }
      if (s.ball.held === p.id) {
        p.had++;
        if (!mine) { if (--p.think <= 0) { p.think = 5 + Math.round((1 - this.level(p)) * 9); act(this, p); } }
        else if (p.role === 'gk' && s.hands && p.had > 6 * HZ) act(this, p);
        continue;
      }
      if (!mine) steer(this, p);
    }
    const o = this.owner();
    const h = o && this.hand(o.id);
    if (h?.order && !o!.wait) { const q = h.order; h.order = null; this.obey(o!, q); }
  }
  private walk(p: Player): void {
    const dt = 1 / HZ;
    if (p.z > 0 || p.vz > 0) { p.vz -= BALL.gravity * dt; p.z = Math.max(0, p.z + p.vz * dt); if (!p.z) p.vz = 0; }
    if (p.move) {
      p.since++;
      const long = { kick: 16, throw: 20, head: 26, slide: 52, dive: 62, fall: 58, cheer: 60 }[p.move];
      const k = p.move === 'slide' ? 0.95 : p.move === 'dive' ? (p.since > 24 ? 0.88 : 1) : p.move === 'fall' ? 0.93 : 0.97;
      p.vx *= k;
      p.vy *= k;
      if (p.move === 'slide') this.sweep(p);
      if (p.since > long) { p.move = null; if (p.id === this.s.ball.held) p.wait = 0; }
    } else {
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      const has = this.s.ball.held === p.id;
      let v = this.top(p) * p.go * (has ? 0.9 : 1);
      if (d < 2.5) v *= d / 2.5;
      const [wx, wy] = d > 0.05 ? [(dx / d) * v, (dy / d) * v] : [0, 0];
      const most = (has ? 36 : 44) * dt;
      const ax = wx - p.vx;
      const ay = wy - p.vy;
      const a = Math.hypot(ax, ay);
      const f = a > most ? most / a : 1;
      p.vx += ax * f;
      p.vy += ay * f;
      const real = Math.hypot(p.vx, p.vy);
      if (real > 1.2) p.face = turn(p.face, Math.atan2(p.vy, p.vx), 0.24);
      else if (!has && this.s.phase !== 'goal') p.face = turn(p.face, Math.atan2(this.s.ball.y - p.y, this.s.ball.x - p.x), 0.12);
      p.breath = clamp(p.breath + (real > 10 ? -0.00016 : real > 5 ? 0.00001 : 0.00009), 0.15, 1);
    }
    p.x = clamp(p.x + p.vx * dt, -4, L + 4);
    p.y = clamp(p.y + p.vy * dt, -3.5, D + 3.5);
  }
  /** Nobody stands inside anybody else. */
  private spread(): void {
    const all = this.s.players;
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      if (a.off || a.move === 'slide') continue;
      for (let j = i + 1; j < all.length; j++) {
        const b = all[j];
        if (b.off || b.move === 'slide') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= 1.5 || d < 1e-4) continue;
        const f = ((1.5 - d) / d) * 0.25;
        a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f;
      }
    }
  }
  /** The ball goes along with whoever has it. */
  private carry(): void {
    const s = this.s;
    const o = this.owner();
    if (!o) return;
    const b = s.ball;
    if (s.hands) { b.x = o.x + Math.cos(o.face) * 0.6; b.y = o.y + Math.sin(o.face) * 0.6; b.z = 1.7 + o.z; b.vx = b.vy = b.vz = 0; return; }
    if (s.set) return;
    const v = Math.hypot(o.vx, o.vy);
    // It is pushed ahead with every stride, further when running fast.
    const ahead = 1.05 + (v > 10 ? 0.75 : 0.25) * (0.5 + 0.5 * Math.sin(s.t * 0.32)) * Math.min(1, v / 6);
    const x = o.x + Math.cos(o.face) * ahead;
    const y = o.y + Math.sin(o.face) * ahead;
    b.vx = (x - b.x) * 16; b.vy = (y - b.y) * 16; b.vz = 0;
    b.x += (x - b.x) * 0.34; b.y += (y - b.y) * 0.34; b.z = Math.max(BALL.r, b.z * 0.8);
    s.touched = o.id;
  }

  // ---- kicking ---------------------------------------------------------------------------------------------
  /** Sends the ball off. `to` is who it is meant for. */
  kick(p: Player, v: { vx: number; vy: number; vz: number }, aimed: State['aimed'], to = -1, spin = 0): void {
    const s = this.s;
    const b = s.ball;
    const from = s.set?.kind;
    const head = b.z > 1.9 && !s.hands;
    if (s.set) { s.set = null; s.phase = 'play'; for (const q of s.players) if (q.team !== p.team) q.think = 4; }
    Object.assign(b, v, { spin, held: -1 });
    s.hands = false;
    s.kicks++;
    s.kicked = s.t;
    s.last = s.touched = p.id;
    s.to = to;
    s.aimed = aimed;
    this.drop();
    p.wait = 18;
    p.had = 0;
    p.run = 110;
    p.move = from === 'throw' ? 'throw' : head ? 'head' : 'kick';
    p.since = 0;
    [p.mx, p.my] = [v.vx, v.vy];
    p.face = Math.atan2(v.vy, v.vx);
    if (aimed === 'pass') { s.tally[p.team].passes++; if (to >= 0) this.follow(p.team, to); }
    if (aimed === 'shot') s.tally[p.team].shots++;
    // Who is offside is decided at the moment of the pass. Not from a throw, a corner or a goal kick.
    const line = this.line(p.team);
    s.offside = from === 'throw' || from === 'corner' || from === 'goalkick' ? [] : this.side(p.team).filter((q) => q !== p && this.up(p.team, q.x) > line + 0.35).map((q) => q.id);
    this.path = [];
    this.pathAt = -99;
    this.foresee();
    this.events.push({ e: 'kick', id: p.id, force: Math.hypot(v.vx, v.vy, v.vz) });
  }
  /** A ball along the ground to a place. */
  roll(p: Player, x: number, y: number, to: number, hard = 0): void {
    const b = this.s.ball;
    const d = Math.hypot(x - b.x, y - b.y);
    const v = clamp(Math.sqrt(100 + 2 * BALL.roll * d * 1.25) + hard + d * 0.18, 17, 40);
    const a = Math.atan2(y - b.y, x - b.x) + this.err() * 0.1 * (1.15 - this.skill(p).pass) * (this.foe(p).d < 2.5 ? 1.5 : 1);
    this.kick(p, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0 }, 'pass', to);
  }
  /** A ball through the air to a place, to arrive at height `z`. */
  loft(p: Player, x: number, y: number, to: number, z = 1.2, secs = 0, spin = 0): void {
    const b = this.s.ball;
    const d = Math.hypot(x - b.x, y - b.y);
    const e = d * 0.075 * (1.2 - this.skill(p).pass);
    this.kick(p, toss(b, { x: x + this.err() * e, y: y + this.err() * e, z }, secs || 0.62 + d / 44, BALL, spin), 'pass', to, spin);
  }
  /** At goal: `y` and `z` are where it should cross the line, `power` runs from 0 to 1. */
  shoot(p: Player, y: number, z: number, power: number, spin = 0, calm = 1): void {
    const b = this.s.ball;
    const gx = this.goalX(p.team);
    const d = Math.hypot(gx - b.x, y - b.y);
    const head = b.z > 1.9;
    const v = head ? 25 : PLAY.shot + PLAY.power * power + this.skill(p).shot * 5;
    const near = this.foe(p).d;
    const e = d * 0.165 * (1.35 - this.skill(p).shot) * (near < 2.4 ? 1.45 : 1) * (0.75 + power * 0.6) * (head ? 1.3 : 1) * calm;
    this.kick(p, toss(b, { x: gx, y: y + this.err() * e, z: Math.max(0.3, z + this.err() * e * 0.62) }, d / v, BALL, spin), 'shot', -1, spin);
  }
  /** What the player asked for with the keys. */
  obey(p: Player, q: Order): void {
    const s = this.s;
    const aim = q.x || q.y ? Math.atan2(q.y, q.x) : p.face;
    const thrown = s.set?.kind === 'throw';
    if (s.set?.kind === 'penalty') q.kind = 'shoot';
    if (q.kind === 'shoot' && !thrown && this.up(p.team, p.x) > L * 0.42) {
      const gx = this.goalX(p.team);
      const k = this.keeper((1 - p.team) as 0 | 1);
      const far = q.y ? Math.sign(q.y) : k.y > D / 2 ? -1 : 1;
      const wide = q.y ? GW - 0.75 : GW - 1.7;
      // Too much of it and the ball goes over the bar.
      const z = s.ball.z > 1.9 ? 1.2 : 0.5 + q.power * q.power * 4.6;
      const free = s.set?.kind === 'free';
      const spin = free || Math.abs(p.y - D / 2) > 6 ? -Math.sign(gx - p.x) * far * (free ? 0.45 : 0.22) : 0;
      this.shoot(p, D / 2 + far * wide, free ? Math.max(1.6, z) : z, q.power, spin, 1.05);
      return;
    }
    const kind = q.kind === 'shoot' ? 'lob' : q.kind;
    const want = kind === 'lob' ? 12 + q.power * 44 : 0;
    let best: Player | null = null;
    let most = -1e9;
    for (const m of this.side(p.team)) {
      if (m === p) continue;
      const d = dist(p, m);
      const off = Math.abs(turnTo(aim, Math.atan2(m.y - p.y, m.x - p.x)));
      if (off > (kind === 'through' ? 1.15 : 0.95) || d < 3 || (thrown && d > 30)) continue;
      let v = -off * 26 - (kind === 'lob' && q.power > 0.12 ? Math.abs(d - want) * 0.9 : Math.max(0, d - 14) * 0.42);
      if (kind === 'through') v += (this.up(p.team, m.x) - this.up(p.team, p.x)) * 0.35;
      if (s.offside.length && kind !== 'pass' && this.up(p.team, m.x) > this.line(p.team) + 0.4) v -= 6;
      if (m.role === 'gk') v -= 8;
      if (v > most) [most, best] = [v, m];
    }
    const far = kind === 'lob' ? Math.max(14, want) : 17;
    if (thrown) { const m = best || this.side(p.team).filter((o) => o !== p).sort((a, b) => dist(a, p) - dist(b, p))[0]; this.loft(p, m.x + m.vx * 0.5, m.y + m.vy * 0.5, m.id, 1.2, 0.45 + dist(p, m) / 32); return; }
    if (!best) { const [x, y] = [p.x + Math.cos(aim) * far, p.y + Math.sin(aim) * far]; if (kind === 'lob') this.loft(p, x, y, -1); else this.roll(p, x, y, -1); return; }
    if (kind === 'lob') this.cross(p, best); else if (kind === 'through') this.thread(p, best); else this.feed(p, best);
  }
  /** To the feet of a teammate, or where they will be by then. */
  feed(p: Player, m: Player): void {
    const t = dist(p, m) / 25;
    this.roll(p, m.x + m.vx * t * 0.8, m.y + m.vy * t * 0.8, m.id);
  }
  /** Into the space ahead of a teammate, who goes after it. */
  thread(p: Player, m: Player): void {
    const d = dist(p, m);
    const go = clamp(d * 0.35, 5, 10);
    const room = L - 5 - this.up(p.team, m.x);
    const x = m.x + this.s.dir[p.team] * Math.min(go, Math.max(1, room)) + m.vx * 0.15;
    m.run = 130;
    this.roll(p, x, clamp(m.y + m.vy * 0.4, 3, D - 3), m.id, -2);
  }
  cross(p: Player, m: Player): void {
    const d = dist(p, m);
    const t = 0.62 + d / 44;
    const box = this.up(p.team, m.x) > L - BOX.deep - 4;
    this.loft(p, m.x + m.vx * t * 0.5 + (box ? 0 : this.s.dir[p.team] * 1.5), m.y + m.vy * t * 0.5, m.id, box ? 2.7 : 1.2, t);
  }

  // ---- winning the ball ----------------------------------------------------------------------------------------
  take(p: Player, hands = false): void {
    const s = this.s;
    const from = s.last;
    const by = s.players[from];
    if (s.offside.includes(p.id) && by?.team === p.team) { this.offside(p); return; }
    if (s.aimed === 'pass' && by && by.team === p.team && by !== p) s.tally[p.team].done++;
    s.ball.held = p.id;
    s.ball.spin = 0;
    s.hands = hands;
    s.touched = p.id;
    s.to = -1;
    s.offside = [];
    p.had = 0;
    p.wait = 0;
    p.think = 8 + Math.round((1 - this.level(p)) * 14 + (this.foe(p).d > 4 ? 10 + this.rnd() * 16 : 0));
    if (s.aimed === 'pass' && by?.team !== p.team) this.drop();
    this.events.push({ e: 'touch', id: p.id });
  }
  /** Tries to take the ball off somebody's feet. */
  tackle(p: Player, o: Player, keen: number): void {
    const s = this.s;
    if (p.tackle || p.move || s.set || (s.hands && o.role === 'gk') || dist(p, s.ball) > 1.75) return;
    p.tackle = 26;
    // Reaching round somebody's back is harder, and is how fouls happen.
    const behind = Math.cos(Math.atan2(o.y - p.y, o.x - p.x) - o.face) > 0.45;
    const win = PLAY.tackle + (this.skill(p).duel - this.skill(o).duel) * 0.5 - (behind ? 0.2 : 0) + (Math.hypot(o.vx, o.vy) > 10 ? 0.08 : 0) - (o.had < 14 ? 0.12 : 0);
    if (this.rnd() < win * keen) {
      this.events.push({ e: 'tackle', id: p.id });
      o.wait = 34;
      o.had = 0;
      if (this.rnd() < 0.62) { s.last = p.id; s.aimed = ''; s.offside = []; this.take(p); }
      else this.poke(p, o);
    } else if (this.rnd() < (behind ? 0.09 : 0.02) * PLAY.fouls) this.foul(p, o, 0.12);
  }
  /** The ball springs loose. */
  private poke(p: Player, o: Player): void {
    const s = this.s;
    const a = p.face + this.err() * 1.1;
    s.kicks++;
    Object.assign(s.ball, { held: -1, vx: Math.cos(a) * 13 + p.vx * 0.3, vy: Math.sin(a) * 13 + p.vy * 0.3, vz: 1.5, spin: 0 });
    s.last = s.touched = p.id;
    s.aimed = '';
    s.to = -1;
    s.offside = [];
    p.wait = 8;
    o.wait = Math.max(o.wait, 26);
    this.path = [];
    this.pathAt = -99;
  }
  slide(p: Player, a: number): void {
    p.move = 'slide';
    p.since = 0;
    p.face = a;
    p.tried = -1;
    const v = Math.max(15, Math.hypot(p.vx, p.vy) + 4);
    p.vx = Math.cos(a) * v;
    p.vy = Math.sin(a) * v;
    p.breath = Math.max(0.15, p.breath - 0.01);
    this.events.push({ e: 'slide', id: p.id });
  }
  private sweep(p: Player): void {
    const s = this.s;
    if (s.phase !== 'play' || p.since > 26 || p.since < 3) return;
    const o = this.owner();
    if (s.ball.z < 1.4 && dist(p, s.ball) < 1.75 && p.tried !== s.kicks && !(s.hands && o)) {
      if (o && o.team === p.team) return;
      const down = o && dist(p, o) < 2.4 ? o : null;
      this.poke(p, o || p);
      p.tried = s.kicks;
      this.events.push({ e: 'tackle', id: p.id });
      if (down) { down.move = 'fall'; down.since = 0; }
      return;
    }
    if (p.tried === s.kicks) return;
    for (const q of s.players) {
      if (q.team === p.team || q.off || q.move === 'fall' || q.z > 0.6 || dist(p, q) > 1.4) continue;
      const behind = Math.cos(p.face - q.face) > 0.3;
      if (q === o || dist(q, s.ball) < 5) this.foul(p, q, behind ? 0.6 : 0.3);
      else { q.move = 'fall'; q.since = 20; }
      return;
    }
  }
  private foul(p: Player, on: Player, hard: number): void {
    const s = this.s;
    s.tally[p.team].fouls++;
    on.move = 'fall';
    on.since = 0;
    let card: '' | 'yellow' | 'red' = '';
    // Bringing down somebody who only has the keeper left to beat costs more.
    const alone = this.side(p.team).filter((q) => q !== p && this.up(p.team, q.x) < this.up(p.team, on.x)).length <= 1 && this.up(on.team, on.x) > L * 0.6;
    if (this.rnd() < hard * (alone ? 1.6 : 0.8) * PLAY.cards) card = p.role !== 'gk' && (p.yellow || (alone && this.rnd() < 0.35)) ? 'red' : 'yellow';
    if (card === 'yellow') p.yellow = true;
    this.events.push({ e: 'foul', id: p.id, on: on.id, card }, { e: 'whistle', n: 1 });
    if (card === 'red') { p.off = true; p.x = -20; p.y = -20; }
    const box = this.inBox(p.team, on.x, on.y);
    this.begin(box ? 'penalty' : 'free', on.team, box ? this.px(on.team, L - SPOT) : clamp(on.x, 1, L - 1), box ? D / 2 : clamp(on.y, 1, D - 1));
  }
  private offside(p: Player): void {
    this.s.tally[p.team].offsides++;
    this.events.push({ e: 'offside', id: p.id }, { e: 'whistle', n: 1 });
    this.begin('free', (1 - p.team) as 0 | 1, clamp(p.x, 1, L - 1), clamp(p.y, 1, D - 1));
  }

  /** A loose ball against everybody near it. */
  private contact(): void {
    const s = this.s;
    const b = s.ball;
    if (b.held >= 0) return;
    let first: Player | null = null;
    let near = 1e9;
    for (const p of s.players) {
      if (p.off || p.wait > 0 || p.move === 'fall' || p.move === 'slide' || p.tried === s.kicks) continue;
      const d = dist(p, b);
      if (p.role === 'gk' && this.inBox(p.team, p.x, p.y) && this.save(p, d)) return;
      if (p.move || p.role === 'gk' && b.z > 1.9) continue;
      const jump = b.z > 1.9;
      // Just off the foot it can only be blocked by somebody right in its way.
      if (s.t - s.kicked < 9 && d > 0.8) continue;
      // With nobody near, whoever it is meant for lets it come down.
      if (b.z > 2.1 && b.vz < 3 && p.id === s.to && this.foe(p).d > 3.5 && this.up(p.team, p.x) < L - 14) continue;
      if (b.z > 3.9 + this.skill(p).air * 0.5 || d > (jump ? 1.35 : p.id !== s.to && b.vx * b.vx + b.vy * b.vy > 200 ? 1.15 : REACH)) continue;
      const e = d - (jump ? this.skill(p).air * 0.8 + this.rnd() * 0.5 : 0) - (p.id === s.to ? 0.25 : 0);
      if (e < near) [near, first] = [e, p];
    }
    if (!first) return;
    const p = first;
    const by = s.players[s.last];
    const v = Math.hypot(b.vx - p.vx, b.vy - p.vy, b.vz);
    const mate = by && by.team === p.team;
    if (s.offside.includes(p.id) && mate) { this.offside(p); return; }
    if (b.z > 1.9) { p.vz = 7; p.z = 0.01; }
    // A hard ball that wasn't meant for them runs past or off most players.
    if (p.id !== s.to && v > 17) {
      p.tried = s.kicks;
      const stop = clamp(1.12 - v / 42 + (this.skill(p).duel - 0.5) * 0.3, 0.12, 1) * (s.aimed === 'shot' && mate ? 0.1 : 1);
      if (this.rnd() > stop) {
        if (this.rnd() < 0.45 || mate) return;
        const a = Math.atan2(b.vy, b.vx) + this.err() * 1.6;
        const w = v * 0.45;
        Object.assign(b, { vx: Math.cos(a) * w, vy: Math.sin(a) * w, vz: 2 + this.rnd() * 5, spin: 0 });
        s.touched = p.id;
        if (!mate) s.offside = [];
        this.path = []; this.pathAt = -99;
        this.events.push({ e: 'touch', id: p.id });
        return;
      }
    }
    const high = b.z > 1.9;
    this.take(p);
    if (b.held !== p.id) return;
    const h = this.hand(p.id);
    if (h?.order) { const q = h.order; h.order = null; this.obey(p, q); return; }
    // A ball in the air is taken down when there is room, else played on with the head.
    if (high && !h && (this.foe(p).d < 2.6 || this.up(p.team, p.x) > L - 13 || this.up(p.team, p.x) < 16)) act(this, p, true);
  }
  /** What a keeper does with a ball at its hands. True when it got to it. */
  private save(p: Player, d: number): boolean {
    const s = this.s;
    const b = s.ball;
    const by = s.players[s.last];
    const dive = p.move === 'dive';
    // Lying in the air it reaches along the way it dives, else around itself.
    const bodyY = p.y + (dive ? Math.sign(p.my) * Math.min(1.5, p.since * 0.12) : 0);
    const reach = dive ? 1.45 : 1.35;
    const dx = Math.abs(b.x - p.x);
    if (dx > 1.5 || Math.abs(b.y - bodyY) > reach + (dive ? 0.35 : 0) || b.z > 3.5 + p.z * 0.7) return false;
    if (by?.team === p.team && s.aimed === 'pass' && by !== p) return false;
    const v = Math.hypot(b.vx, b.vy, b.vz);
    p.tried = s.kicks;
    const stretch = Math.abs(b.y - bodyY) / (reach + 0.35);
    if (this.rnd() < clamp((v - 26) / 60 + stretch * 0.2 - this.level(p) * 0.12, 0.02, 0.5) && v > 22) return false;
    const shot = s.aimed === 'shot';
    if (shot && by.team !== p.team) { s.tally[by.team].target++; s.tally[p.team].saves++; this.events.push({ e: 'save', id: p.id }); }
    if (this.rnd() < clamp(1.25 - v / 38 - stretch * 0.45, 0.05, 1)) { s.offside = []; s.aimed = ''; this.take(p, true); p.think = 70; return true; }
    // Pushed away, to the side and off the line.
    const side = Math.sign(b.y - D / 2) || 1;
    Object.assign(b, { vx: s.dir[p.team] * (this.rnd() * 11 - 5), vy: side * (9 + this.rnd() * 9), vz: 2 + this.rnd() * 5, spin: 0 });
    s.touched = p.id;
    s.last = p.id;
    s.aimed = '';
    s.kicks++;
    s.offside = [];
    p.wait = 20;
    this.path = []; this.pathAt = -99;
    void d;
    return true;
  }

  // ---- the lines -------------------------------------------------------------------------------------------------
  private lines(): void {
    const s = this.s;
    const b = s.ball;
    const r = BALL.r;
    if (b.x > -r && b.x < L + r && b.y > -r && b.y < D + r) return;
    const by = s.players[s.touched >= 0 ? s.touched : 0];
    if (b.x <= -r || b.x >= L + r) {
      const right = b.x > L / 2;
      const team = (s.dir[0] > 0) === right ? 0 : 1;
      if (Math.abs(b.y - D / 2) < GW && b.z < GH) { this.goal(team); return; }
      if (s.aimed === 'shot' && b.held < 0) this.events.push({ e: 'miss', team: s.players[s.last].team });
      const y = b.y < D / 2 ? -1 : 1;
      if (by.team === team) this.begin('goalkick', (1 - team) as 0 | 1, this.px(team, L - SIX.deep), D / 2 + y * 5);
      else { s.tally[team].corners++; this.begin('corner', team, this.px(team, L - 0.6), y < 0 ? 0.6 : D - 0.6); }
      return;
    }
    this.begin('throw', (1 - by.team) as 0 | 1, clamp(b.x, 1, L - 1), b.y < D / 2 ? 0 : D);
  }
  private goal(team: 0 | 1): void {
    const s = this.s;
    let by = s.players[Math.max(0, s.last)];
    if (by.team !== team) { const t = s.players[Math.max(0, s.touched)]; if (t.team === team) by = t; }
    const own = by.team !== team;
    s.score[team]++;
    if (!own) { by.goals++; if (s.aimed === 'shot') s.tally[team].target++; }
    s.scored.push({ id: by.id, own, team });
    s.ball.held = -1;
    s.hands = false;
    s.phase = 'goal';
    s.hold = 0;
    s.set = null;
    this.calm();
    this.events.push({ e: 'goal', team, id: by.id, own }, { e: 'whistle', n: 1 });
  }
  /** Time is up when it is, but never in the middle of an attack. */
  private time(): void {
    const s = this.s;
    const extra = clamp(s.lost * 0.22, 2 * HZ, 14 * HZ);
    const over = s.clock - this.setup.half * HZ - extra;
    if (over < 0) return;
    const x = this.up(s.players[Math.max(0, s.touched)].team, s.ball.x);
    if (over < 10 * HZ && (x > L * 0.62 || s.aimed === 'shot')) return;
    this.whistleEnd();
  }
  private whistleEnd(): void {
    const s = this.s;
    s.hold = 0;
    s.set = null;
    if (s.half === 1) { s.phase = 'half'; this.events.push({ e: 'half' }, { e: 'whistle', n: 2 }); } else { s.phase = 'over'; this.events.push({ e: 'over' }, { e: 'whistle', n: 3 }); }
  }
  private secondHalf(): void {
    const s = this.s;
    s.half = 2;
    s.clock = 0;
    s.lost = 0;
    s.dir = [s.dir[1], s.dir[0]];
    for (const p of s.players) p.breath = Math.min(1, p.breath + 0.25);
    this.begin('kickoff', (1 - s.first) as 0 | 1, L / 2, D / 2, true);
  }

  // ---- set pieces ----------------------------------------------------------------------------------------------------
  private begin(kind: SetKind, team: 0 | 1, x: number, y: number, now = false): void {
    const s = this.s;
    s.phase = 'set';
    s.ball.held = -1;
    s.hands = false;
    s.offside = [];
    this.calm();
    s.aimed = '';
    s.to = -1;
    const out = this.side(team).filter((p) => p.role !== 'gk');
    const nearest = [...out].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const best = (f: (p: Player) => number) => [...out].sort((a, b) => f(b) - f(a))[0];
    const taker = kind === 'goalkick' ? this.keeper(team) : kind === 'penalty' ? best((p) => this.skill(p).shot) : kind === 'corner' ? best((p) => this.skill(p).pass - (p.role === 'fw' ? 0.2 : 0)) : kind === 'kickoff' ? best((p) => this.slots(team)[p.slot].u - Math.abs(this.slots(team)[p.slot].v) * 0.3) : kind === 'free' && this.up(team, x) > L - 34 ? best((p) => this.skill(p).shot + this.skill(p).pass) : nearest[0];
    s.set = { kind, team, x, y, taker: taker.id, since: now ? 44 : 0, ready: false };
    this.events.push({ e: 'set', kind, team });
  }
  private runSet(): void {
    const s = this.s;
    const q = s.set!;
    const p = s.players[q.taker];
    q.since++;
    if (q.since === 48) this.arrange(q);
    if (q.since < 48) return;
    s.last = s.touched = p.id;
    if (q.kind === 'throw') { s.ball.z = 3.6; s.ball.x = p.x; s.ball.y = p.y; }
    const toGoal = Math.atan2(D / 2 - q.y, this.goalX(q.team) - q.x);
    p.go = 0;
    p.move = null;
    if (q.since < 78) return;
    q.ready = true;
    const h = this.hand(p.id);
    if (h) {
      const input = this.by[h.seat] ?? idle();
      if (input.x || input.y) p.face = turn(p.face, Math.atan2(input.y, input.x), 0.2);
      if (h.order) { const o = h.order; h.order = null; if (!o.x && !o.y) [o.x, o.y] = q.kind === 'penalty' || q.kind === 'free' ? [0, 0] : [Math.cos(p.face), Math.sin(p.face)]; this.obey(p, o); return; }
      if (q.since > 78 + 9 * HZ) act(this, p);
      return;
    }
    p.face = turn(p.face, toGoal, 0.1);
    if (q.since > 105 + (p.id % 4) * 12) act(this, p);
  }
  /** Puts everybody where the set piece wants them. */
  private arrange(q: SetPiece): void {
    const s = this.s;
    const b = s.ball;
    Object.assign(b, newBall(q.x, q.y, BALL.r), { held: q.taker });
    for (const p of s.players) { if (p.off) continue; p.move = null; p.z = p.vz = 0; p.wait = 0; p.run = 0; p.tried = -1; p.had = 0; }
    const taker = s.players[q.taker];
    const goal = Math.atan2(D / 2 - q.y, this.goalX(q.team) - q.x);
    const put = (p: Player, x: number, y: number) => { p.x = clamp(x, 0, L); p.y = clamp(y, 0, D); p.vx = p.vy = 0; [p.tx, p.ty] = [p.x, p.y]; };
    const near = q.kind === 'throw' || (q.kind === 'free' && this.up(q.team, q.x) < L - 36);
    if (!near) {
      this.events.push({ e: 'cut' });
      for (const p of s.players) if (!p.off) { const h = placeFor(this, p, q); put(p, h.x, h.y); p.face = Math.atan2(b.y - p.y, b.x - p.x); }
    }
    const back = q.kind === 'throw' ? 0 : 1.1;
    put(taker, q.x - Math.cos(goal) * back, q.y - Math.sin(goal) * back);
    if (q.kind === 'throw') taker.y = q.y;
    taker.face = q.kind === 'throw' ? (q.y ? -Math.PI / 2 : Math.PI / 2) : q.kind === 'corner' ? Math.atan2(D / 2 - q.y, this.px(q.team, L - 8) - q.x) : goal;
    const room = q.kind === 'throw' ? 4 : RING;
    for (const p of s.players) {
      if (p.off || p.team === q.team || p.role === 'gk') continue;
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < room) { const a = d > 0.1 ? Math.atan2(p.y - q.y, p.x - q.x) : goal; p.x = clamp(q.x + Math.cos(a) * room, 0, L); p.y = clamp(q.y + Math.sin(a) * room, 0, D); p.vx = p.vy = 0; }
    }
  }
}

export function turnTo(a: number, b: number): number { const d = (b - a) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; }
function turn(a: number, b: number, f: number): number { return a + turnTo(a, b) * f; }
