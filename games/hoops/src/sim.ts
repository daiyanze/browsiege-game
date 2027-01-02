// The rules, without a picture: two to four on each side, on half a court or on a whole one. Everybody acts through an Input,
// bots too, a step is 1/50 of a second, chance comes only from the seed, and `s` is plain data: saved and read back it goes on
// the same way. What belongs to a basket is worked out as if it stood at y = 0 (`local`), for on a whole court each team has its own.
import { Rng, newBall, stepBall, toss, type Ball, type BallRules, type Solid } from '../../../shared/engine';
import { bot, freshMind, type Mind } from './bots';
import { ARC, BALL_R, BANK, BEAT, BOARD, BODY, CAN, CHAIN, CLOCK, COURTS, DIVE, DUNKER, FAKE, FALL, FINISH, FIXED, FLICK, GATHER, GRAVITY, GRIP, HANDLE, HIGH, HOLD, isTrick, HERO_OF, HEROES, HZ, KNOCK, LAYUP, LURE, MATCH, MOVE, OVERTIME, PAINT, QUICK, REACH, TALL, READY, RIM, RING, SHOT, SLAMS, SPRING, SPRINT, STEAL, SWAT, TIMING, TIP, dunkFrom, easeOf, leapOf, reachOf, runOf, TRICKS, type Ground, type HeroId, type Move, type Trick, type Role, type Size, type Stats } from './data';
import { MOST, ODDS, canOf, raised, usual, type SkillId } from './skills';
import { hyp } from '../../../shared/content/hyp';

/** x to the right and y towards the camera of the first view, each from -1 to 1; the four buttons are held or not. */
export interface Input { x: number; y: number; shoot: boolean; pass: boolean; move: boolean; guard: boolean; /** Flat out, as long as the breath lasts. */ run: boolean }
export const idle = (): Input => ({ x: 0, y: 0, shoot: false, pass: false, move: false, guard: false, run: false });
interface P2 { x: number; y: number }

export const KINDS = ['jump', 'side', 'fade', 'step', 'hook', 'float', 'layup', 'switch', 'dunk', 'tip', 'putback', 'alley'] as const;
export type ShotKind = (typeof KINDS)[number];
export interface Act {
  /** aim: bending down before a shot; rush: a layup or dunk on its way; leap: a jump for the ball; land: getting ready again after it; drive: a move past somebody. */
  do: 'free' | 'aim' | 'fake' | 'shot' | 'rush' | 'throw' | 'leap' | 'land' | 'steal' | 'fall' | 'drive' | 'dive';
  t: number;
  /** Ticks on the ground before a dunk or a layup takes off. */
  pre: number;
  /** How long it takes, and at which tick the ball leaves. */
  long: number; go: number;
  /** The moment to let go of a shot, and the height it gains in the air: a layup floats its own way. */
  best: number; up: number;
  /** After how many ticks of a move the next can follow, and how much slower than the quickest it goes. */
  next: number; rate: number;
  kind: ShotKind | 'pass'; how: Move; style: number;
  /** Where a rush starts and ends, and which way a move goes. */
  x: number; y: number; tx: number; ty: number;
  /** Which way was pushed when a layup took off. */
  ty2: number;
  /** When a layup was changed in the air, or a paw has swung at the ball. */
  x2: number;
  /** Its one try is over: the ball has left, or the block or the grab has been decided. */
  done: boolean;
  /** Asked for before the ball came. Until the button is held in the air, it lets go by itself. */
  set: boolean;
}
export interface Player {
  id: number; team: 0 | 1; hero: HeroId; role: Role; skills: SkillId[];
  /** Those of its skills that work right now. */
  on: SkillId[];
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** Which way it looks, in radians, 0 to the right and a quarter turn towards the camera. */
  face: number;
  act: Act;
  was: { shoot: boolean; pass: boolean; move: boolean };
  /** What the guard button does right now, or hands up on defence. */
  pose: '' | 'stance' | 'screen' | 'box' | 'post' | 'hands';
  /** 0 has just caught it, 1 is bouncing it, 2 has picked it up again and may not walk. */
  dribble: 0 | 1 | 2;
  /** The paw that has the ball: 1 the right one. */
  hand: 1 | -1;
  /** Ticks since it got the ball. */
  has: number;
  /** Ticks for which it can hardly move, may make no move past anybody, asks for the ball. */
  slow: number; wait: number; call: number;
  /** A moment in which it cannot pick up the ball it has just lost. */
  numb: number;
  /** The sides the stick was pushed to lately, seen towards the rim, for how many ticks they still count, where it is now, and a move that waits for the one before. */
  flicks: (1 | -1)[]; flick: number; side: -1 | 0 | 1; queue: number;
  /** Ticks for which it still wants to shoot as soon as the ball comes. */
  ready: number;
  /** Moves one after the other, and for how many ticks it is still the same row of them. */
  chain: number; row: number;
  /** Ticks for which it is faster, shoots better, has just stepped back, has just taken a rebound. */
  fast: number; gift: number; step: number; fresh: number; /** With which skill the ball of a block was caught, and for how many ticks that still counts. */ kept: SkillId | ''; grip: number;
  /** Breath left for running flat out, whether it was all gone and has to come back first, and whether it is running so right now. */
  wind: number; spent: boolean; run: boolean;
  /** Shots in a row that went in. */
  hot: number;
  mind: Mind;
  pts: number; reb: number; ast: number; stl: number; blk: number; made: number; tried: number;
}
export interface Flight { kind: 'shot' | 'pass' | 'loose'; by: number; to: number; t: number; of: number; pts: number; good: boolean; touched: boolean; /** Ticks since it hit the iron or the board. */ rang: number; x: number; y: number; z: number; tried: number[]; helper: number; how: ShotKind; /** Where and after how many ticks it comes off the board on its way in; no tick for one that misses. */ bank: { x: number; y: number; z: number; t: number } | null; /** Hit away hard. */ swat: boolean; /** 0 a pass anybody may cut off; more makes it harder; 9 nobody can. */ safe: number }
export interface State {
  ground: Ground; size: Size;
  tick: number; phase: 'tip' | 'live' | 'dead' | 'ready' | 'over'; wait: number;
  left: number; clock: number; extra: boolean;
  score: [number, number];
  /** Who attacks, or -1 before anybody has had the ball. */
  side: -1 | 0 | 1; clear: boolean;
  next: 0 | 1;
  /** Where the next attack begins on a whole court; no place is behind the end line. */
  spot: P2 | null;
  /** Ticks for which everything stands still: a paw has hit a shot. */
  still: number;
  players: Player[]; ball: Ball; fly: Flight; seed: number;
  /** Who threw the last pass that was caught, and when. */
  gave: { by: number; to: number; at: number };
  skill: [number, number];
  humans: number[];
  drill: Drill | '';
  /** Who scored last. */
  hero: number;
  winner: -1 | 0 | 1;
}
export type Ev =
  | { e: 'shot'; id: number; pct: number; kind: ShotKind; pts: number; /** Ticks too early, below 0, or too late; null when nobody has to time it. */ off: number | null; bank: boolean } | { e: 'score'; id: number; pts: number; kind: ShotKind; helper: number; style: number; bank: boolean }
  | { e: 'rim' | 'board' | 'bounce'; speed: number } | { e: 'block'; id: number; /** Whose shot, and whether it flies far. */ from: number; hard: boolean; /** Taken out of the air and kept. */ kept?: boolean } | { e: 'steal' | 'rebound' | 'catch' | 'pass' | 'call' | 'ready' | 'leap' | 'fake' | 'bump' | 'uncleared' | 'stuck' | 'cleared' | 'grab' | 'dive' | 'slam' | 'tip'; id: number }
  | { e: 'fooled' | 'fall' | 'knock'; id: number; /** Who got past them or ran them over, or -1. */ by: number } | { e: 'drive'; id: number; how: Move } | { e: 'skill'; id: number; skill: SkillId }
  | { e: 'late' | 'out'; team: number } | { e: 'whistle' | 'extra' | 'over' | 'start' };

export const RULES: BallRules = { r: BALL_R, gravity: GRAVITY, bounce: 0.7, grip: 0.8, roll: 1.2, air: 0.004, curl: 0, calm: 1 };
const DT = 1 / BEAT;
/** Metres a second to the side in a jump shot that goes there. */
const DRIFT = 2.2;
/** Ticks in which the ball comes down in the air and goes up again in the other paw. */
export const SWAP = 17;
/** The same place on a whole court, seen from the other end. */
const turned = (p: P2): P2 => ({ x: -p.x, y: COURTS.full.deep - p.y });
/** The first team plays towards the far end of a whole court. */
export const flips = (ground: Ground, team: number): boolean => ground === 'full' && team === 0;
/** A place as the team sees it that throws at the basket it belongs to: the rim stands at RIM. */
export const local = (ground: Ground, team: number, p: P2): P2 => (flips(ground, team) ? turned(p) : p);
export const rimOf = (ground: Ground, team: number): { x: number; y: number; z: number } => (flips(ground, team) ? { x: 0, y: COURTS.full.deep - RIM.y, z: RIM.z } : RIM);
const basket = (n: string, y: number, back: number): Solid[] => [
  { id: `rim${n}`, bounce: 0.5, kind: 'ring', x: 0, y, z: RIM.z, r: RIM.r, tube: RIM.tube },
  { id: `board${n}`, bounce: 0.6, kind: 'box', x0: -BOARD.half, x1: BOARD.half, y0: Math.min(back, back + (y > back ? -0.06 : 0.06)), y1: Math.max(back, back + (y > back ? -0.06 : 0.06)), z0: BOARD.low, z1: BOARD.high },
];
export const SOLIDS: Record<Ground, Solid[]> = { half: basket('', RIM.y, BOARD.y), full: [...basket('', RIM.y, BOARD.y), ...basket('2', COURTS.full.deep - RIM.y, COURTS.full.deep - BOARD.y)] };
/** From the rim at RIM, for a place that is `local`. */
export const toRim = (p: P2): number => hyp(p.x - RIM.x, p.y - RIM.y);
/** Whether a `local` place is worth three points. */
export const beyond = (p: P2): boolean => Math.abs(p.x) > ARC.side || (toRim(p) > ARC.r && p.y > RIM.y);
/** Whether a skill works right now: it comes by chance. */
/** Which skills keep the ball of a block, for shots from further out, at the rim, and dunks. */
const KEEPS: Record<'far' | 'near' | 'dunk', readonly SkillId[]> = { far: ['snip', 'mirror', 'takeover', 'vault'], near: ['skip', 'cutin', 'sandbox', 'takeover', 'vault'], dunk: ['skip', 'sandbox', 'vault'] };
export const has = (p: Player, s: SkillId): boolean => p.on.includes(s);
export const owns = (p: Player, s: SkillId): boolean => p.skills.includes(s);
export const statsOf = (p: Player): Stats => {
  const stats = raised(p.hero, p.skills);
  if (!has(p, 'adapt')) return stats;
  // What it is bad at gets a little better.
  return Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, v < 7 ? v + 1 : v])) as unknown as Stats;
};
/** What somebody can do, by position and by skills. */
export const canDo = (p: Player): (typeof CAN)[Role] => canOf(p.role, p.skills);
export const apart = (a: P2, b: P2): number => hyp(a.x - b.x, a.y - b.y);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const free = (): Act => ({ do: 'free', t: 0, pre: 0, long: 0, go: 0, best: 0, up: 0, next: 0, rate: 1, kind: 'jump', how: 'dash', style: 0, x: 0, y: 0, tx: 0, ty: 0, ty2: 0, x2: 0, done: false, set: false });
const flight = (kind: Flight['kind'], by: number): Flight => ({ kind, by, to: -1, t: 0, of: 0, pts: 0, good: false, touched: kind === 'loose', rang: 99, x: 0, y: 0, z: 0, tried: [], helper: -1, how: 'jump', bank: null, swat: false, safe: 0 });
export const isDunk = (k: Act['kind']): boolean => k === 'dunk' || k === 'alley' || k === 'putback';

/** Where a new attack begins: the first is with the ball. The others stand by their position. */
const PLACES: Record<Role, [number, number]> = { PG: [0, 10.6], SG: [5.2, 8.3], SF: [-5.8, 6.7], PF: [3.8, 5], C: [-2.5, 3.2] };
/** So far to the side somebody can stand with the ball at the start. */
const SIDE = COURTS.half.half - 0.3;
/** Which of the places of a team a position is for, with two, three and four on a side. */
export const slotOf = (r: Role, n: Size): number => (n === 2 ? (r === 'PG' || r === 'SG' || r === 'SF' ? 0 : 1) : n === 3 ? { PG: 0, SG: 0, SF: 1, PF: 1, C: 2 }[r] : { PG: 0, SG: 1, SF: 1, PF: 2, C: 3 }[r]);
const FOR: Record<Size, Role[][]> = { 2: [['PG', 'SG', 'SF'], ['PF', 'C']], 3: [['PG', 'SG'], ['SF', 'PF'], ['C']], 4: [['PG'], ['SG', 'SF'], ['PF'], ['C']] };
export const rolesFor = (n: Size, slot: number): Role[] => FOR[n][slot];

/** Animals for both sides, the same positions on each, with the chosen one among them. */
export function lineup(hero: HeroId, rng: Rng, n: Size = 3, mates: HeroId[] = []): [HeroId[], HeroId[]] {
  const own: (HeroId | undefined)[] = Array(n).fill(undefined);
  for (const h of [hero, ...mates]) { const at = slotOf(HERO_OF[h].role, n), k = own[at] ? own.findIndex((x) => !x) : at; if (k >= 0) own[k] = h; }
  const taken = new Set(own.filter((h): h is HeroId => !!h));
  const some = (r: Role): HeroId => { const h = rng.pick(HEROES.filter((o) => HERO_OF[o].role === r && !taken.has(o))); taken.add(h); return h; };
  const mine = own.map((h, i) => h ?? some(rng.pick(FOR[n][i])));
  return [mine, mine.map((h) => some(HERO_OF[h].role))];
}
/** Practice: nobody in the way, somebody to get past, or somebody to stop. The same side begins again every time and no clock runs. */
export const DRILLS = ['shoot', 'attack', 'defend'] as const;
export type Drill = (typeof DRILLS)[number];
export interface Setup { ground?: Ground; minutes?: number; drill?: Drill; /** What each player takes along, by their number; the others take what suits them. */ kits?: (SkillId[] | undefined)[] }

export class Sim {
  s: State;
  events: Ev[] = [];
  private rng: Rng;
  constructor(seed: number, teams: [HeroId[], HeroId[]], humans: number[] = [], skill: [number, number] = [0.6, 0.6], { ground = 'half', minutes, kits = [], drill }: Setup = {}) {
    this.rng = new Rng(seed);
    const size = teams[0].length as Size;
    const players = teams.flatMap((t, team) => t.map((hero, i): Player => ({
      id: team * size + i, team: team as 0 | 1, hero, role: HERO_OF[hero].role, skills: kits[team * size + i] ?? usual(hero), on: [], x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 0, act: free(), was: { shoot: false, pass: false, move: false },
      pose: '', dribble: 0, hand: 1, has: 0, slow: 0, wait: 0, call: 0, numb: 0, flicks: [], flick: 0, side: 0, queue: 0, ready: 0, chain: 0, row: 0, fast: 0, gift: 0, step: 0, fresh: 0, kept: '', grip: 0, wind: SPRINT.most, spent: false, run: false, hot: 0, mind: freshMind(), pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, made: 0, tried: 0,
    })));
    this.s = { ground, size, tick: 0, phase: 'tip', wait: 80, left: minutes && !FIXED ? Math.round(minutes * 60 * HZ) : MATCH, clock: CLOCK[ground], extra: false, score: [0, 0], side: -1, clear: true, next: 0, spot: null, still: 0, players, ball: newBall(0, 5.8, 1.2), fly: flight('loose', -1), seed, gave: { by: -1, to: -1, at: -999 }, skill, humans, drill: drill ?? '', hero: -1, winner: -1 };
    if (drill) this.setUp(drill === 'defend' ? 1 : 0); else this.tip();
  }
  static from(text: string): Sim {
    const s = JSON.parse(text) as State;
    const sim = new Sim(1, [s.players.slice(0, s.size).map((p) => p.hero), s.players.slice(s.size).map((p) => p.hero)]);
    sim.s = s;
    sim.rng.state = s.seed;
    return sim;
  }
  save(): string { return JSON.stringify(this.s); }
  get holder(): Player | null { const h = this.s.ball.held; return h < 0 ? null : this.s.players[h]; }
  get court(): (typeof COURTS)[Ground] { return COURTS[this.s.ground]; }
  mates(p: Player): Player[] { return this.s.players.filter((q) => q.team === p.team && q !== p); }
  foes(p: Player): Player[] { return this.s.players.filter((q) => q.team !== p.team); }
  /** Whom somebody guards: the one with the same place in the other team. */
  man(p: Player): Player { const n = this.s.size; return this.s.players[(p.team ? 0 : n) + (p.id % n)]; }
  chance(): number { return this.rng.next(); }
  /** The rim a team throws at, a place as seen from there, and back. */
  rim(team: number): { x: number; y: number; z: number } { return rimOf(this.s.ground, team); }
  local(team: number, p: P2): P2 { return local(this.s.ground, team, p); }
  far(p: P2, team: number): number { return toRim(this.local(team, p)); }
  /** Who goes up for the first ball: a big one if there is any. */
  private jumps(p: Player): boolean { return p.id % this.s.size === this.s.size - 1; }
  /** Draws which skills come this time. */
  private draw(p: Player): void { const luck = Array.from({ length: MOST }, () => this.rng.next()); p.on = p.skills.filter((k, i) => luck[i % MOST] < ODDS[k]); }
  private tell(p: Player, skill: SkillId): void { this.events.push({ e: 'skill', id: p.id, skill }); }

  // ---- beginnings ----------------------------------------------------------------------------------
  private place(p: Player, x: number, y: number): void {
    const r = this.rim(p.team);
    Object.assign(p, { x, y, z: 0, vx: 0, vy: 0, vz: 0, act: free(), pose: '', slow: 0, wait: 0, call: 0, numb: 0, flicks: [], flick: 0, side: 0, queue: 0, ready: 0, dribble: 0, has: 0, chain: 0, row: 0, step: 0, face: Math.atan2(r.y - y, r.x - x), mind: freshMind() });
  }
  private tip(): void {
    const s = this.s, full = s.ground === 'full', mid = full ? COURTS.full.deep / 2 : PAINT.deep;
    s.phase = 'tip';
    s.wait = 80;
    for (const p of s.players) {
      const side = p.team ? 1 : -1, n = p.id % s.size;
      const [out, to] = this.jumps(p) ? [0.62, 0] : ([[2.6, 2.4], [3.4, -1.8], [4.6, 0.6]] as const)[n];
      if (full) { this.place(p, to * side, mid + out * side); p.face = p.team ? -Math.PI / 2 : Math.PI / 2; } else { this.place(p, side * out, mid + to); p.face = p.team ? Math.PI : 0; }
    }
    s.ball = newBall(0, mid, 1.4);
    s.fly = flight('loose', -1);
    s.side = -1;
  }
  /** A new attack: on half a court from behind the arc, on a whole one from where the ball was lost or from behind the end line. */
  private setUp(team: 0 | 1): void {
    const s = this.s, own = s.players.filter((p) => p.team === team), n = s.size;
    // In practice it is the player who begins with the ball, or the one they guard.
    if (s.drill && s.humans.length) own.sort((a, b) => +(b.id % n === s.humans[0] % n) - +(a.id % n === s.humans[0] % n));
    s.side = team;
    s.clear = true;
    s.clock = CLOCK[s.ground];
    s.phase = 'ready';
    if (s.ground === 'full') {
      s.wait = 24;
      const from = s.spot ?? (() => { const back = this.rim(1 - team); return { x: 1.3, y: back.y + (back.y > 12 ? 1 : -1) }; })();
      for (const p of s.players) { p.act = free(); p.dribble = 0; p.slow = Math.min(p.slow, 20); }
      this.place(own[0], clamp(from.x, -SIDE, SIDE), clamp(from.y, 0.4, COURTS.full.deep - 0.4));
      for (const q of s.players) if (q.team !== team && apart(q, own[0]) < 2.4) { const a = Math.atan2(this.rim(team).y - own[0].y, -own[0].x); q.x = clamp(own[0].x + Math.cos(a) * 2.6, -SIDE, SIDE); q.y = clamp(own[0].y + Math.sin(a) * 2.6, 0.4, COURTS.full.deep - 0.4); }
      s.spot = null;
      this.give(own[0], false);
      return;
    }
    s.wait = 40;
    const used: number[] = [];
    own.forEach((p, i) => { let [x, y] = i ? PLACES[p.role] : PLACES.PG; if (used.some((u) => Math.abs(u - x) < 1)) x = -x; used.push(x); this.place(p, x, y); });
    for (const p of s.players) if (p.team !== team) {
      const man = own.find((q) => q.id % n === p.id % n)!, d = toRim(man), k = (d - (man === own[0] ? 1.9 : 1.2)) / d;
      this.place(p, RIM.x + (man.x - RIM.x) * k, RIM.y + (man.y - RIM.y) * k);
      p.face = Math.atan2(man.y - p.y, man.x - p.x);
    }
    // Those who would only be in the way wait in the corners.
    if (s.drill === 'shoot') for (const p of s.players) if (p.team) { this.place(p, p.id % 2 ? 8.2 : -8.2, 12.1); p.on = []; }
    this.give(own[0], false);
  }
  private give(p: Player, tell = true): void {
    const s = this.s;
    s.ball.held = p.id;
    Object.assign(s.ball, { vx: 0, vy: 0, vz: 0 });
    p.has = p.dribble = p.call = p.step = p.chain = p.row = 0;
    this.draw(p);
    if (tell) this.events.push({ e: 'catch', id: p.id });
  }
  /** Somebody gets hold of a ball that nobody had. */
  private take(p: Player, quiet = false): void {
    const s = this.s, f = s.fly, lost = s.side !== p.team, missed = f.touched && (f.kind === 'shot' || f.pts > 0);
    if (missed) { p.reb++; p.fresh = 110; this.events.push({ e: 'rebound', id: p.id }); } else if (!quiet) this.events.push({ e: 'grab', id: p.id });
    if (lost) {
      if (s.side >= 0) for (const q of s.players) if (q.team === p.team && has(q, 'fast')) { q.fast = 300; if (q === p) this.tell(q, 'fast'); }
      s.side = p.team; s.clear = s.ground === 'full'; s.clock = CLOCK[s.ground];
    }
    if (p.act.do === 'leap' || p.act.do === 'dive') p.act.done = true;
    this.give(p);
    if (s.phase === 'tip') s.phase = 'live';
  }
  private drop(p: Player, vx: number, vy: number, vz: number, z = 1): void {
    const s = this.s;
    s.ball = { ...newBall(p.x, p.y, Math.max(BALL_R, p.z + z)), vx, vy, vz };
    s.fly = flight('loose', p.id);
    p.numb = 26;
    p.hot = 0;
  }
  private stop(team: 0 | 1, wait: number, spot: P2 | null = null): void { this.s.phase = 'dead'; this.s.wait = wait; this.s.next = team; this.s.spot = spot && { x: spot.x, y: spot.y }; }

  // ---- shooting -------------------------------------------------------------------------------------
  /** How likely a shot is to go in from here and now. */
  odds(p: Player, kind: ShotKind, off = 0): number {
    const st = statsOf(p), at = this.local(p.team, p), d = toRim(at), three = beyond(this.local(p.team, this.off(p))), catches = p.has < 50 && p.dribble === 0;
    let k: number;
    if (isDunk(kind)) k = (kind === 'dunk' ? 0.84 : 0.78) + (st.dunk - 5) * 0.022;
    else if (kind === 'tip') k = 0.5 + (st.close - 5) * 0.025 + (has(p, 'patch') ? 0.12 : 0) - Math.max(0, d - 1) * 0.15;
    else if (kind === 'layup' || kind === 'switch') k = 0.74 + (st.close - 5) * 0.022 - (kind === 'switch' && !has(p, 'drag') ? 0.05 : 0);
    else if (kind === 'hook') k = 0.5 + (st.close - 5) * 0.024 + (has(p, 'hook') ? 0.07 : 0) - Math.max(0, d - 3) * 0.05;
    else if (kind === 'float') k = 0.47 + (st.close + st.middle - 10) * 0.013 + (has(p, 'float') ? 0.05 : 0) - Math.max(0, d - 4) * 0.03;
    else if (three) k = 0.35 + (st.three - 5) * 0.022 - Math.max(0, d - (has(p, 'remote') ? ARC.r + 2.9 : ARC.r + 0.7)) * 0.09;
    else if (d > 2.4) k = 0.46 + (st.middle - 5) * 0.026 - Math.max(0, d - 4.5) * 0.02;
    else k = 0.56 + (st.close - 5) * 0.026;
    if (kind === 'fade') k += (has(p, 'tilt') ? 0 : CAN[p.role].fade ? -0.05 : -0.12) - (three && !has(p, 'tilt') ? 0.06 : 0) + (has(p, 'page') ? 0.05 : 0);
    if (kind === 'side') k -= (CAN[p.role].fade ? 0.03 : 0.06) + (three ? 0.03 : 0);
    if (kind === 'step' && has(p, 'back')) k += 0.06;
    if (this.banks(p, kind)) k += BANK.gain;
    if (kind === 'jump' || kind === 'side' || kind === 'fade' || kind === 'step') {
      if (catches) k += has(p, 'hide') ? 0.1 : 0.05;
      if (p.gift > 0) k += 0.07;
      if (this.grips(p, 'mirror')) k += 0.1;
      if (p.wait > CHAIN.wait - 12 && kind === 'jump') k -= 0.04;
      if (has(p, 'trend')) k += Math.min(4, p.hot) * 0.03;
      if (has(p, 'corner') && Math.abs(at.x) > 6.3 && at.y < 4.4) k += 0.08;
    }
    // Nobody gets better at the rim than their position allows.
    if (isDunk(kind)) k = Math.min(k, FINISH[p.role].dunk); else if (kind === 'layup' || kind === 'switch') k = Math.min(k, FINISH[p.role].layup);
    const soft = { jump: 1, side: 0.72, fade: 0.5, step: 0.85, hook: 0.62, float: 0.4, layup: 0.75, switch: 0.34, dunk: clamp(0.5 - (st.dunk - 5) * 0.045, 0.25, 0.6), alley: 0.45, putback: 0.5, tip: 0.5 }[kind];
    let bother = 0;
    for (const q of this.foes(p)) {
      const dd = apart(p, q), rim = this.rim(p.team);
      if (dd > 2 || q.act.do === 'fall' || q.act.do === 'dive') continue;
      // From behind nobody is in the way.
      const ahead = ((q.x - p.x) * (rim.x - p.x) + (q.y - p.y) * (rim.y - p.y)) / (dd * d || 1);
      if (ahead < -0.3) continue;
      bother += (q.act.do === 'leap' ? 0.58 : q.pose === 'hands' ? 0.46 : 0.2) * Math.min(1, (2 - dd) * 0.95) * clamp(1 + (TALL[q.hero] - TALL[p.hero]) * 0.006, 0.8, 1.2);
      if (has(q, 'guard') && dd < 1.5 && (isDunk(kind) || kind === 'layup' || kind === 'switch')) bother += 0.24;
    }
    const wrong = Math.max(0, Math.abs(off) - easeOf(kind).exact);
    return clamp(k * (1 - Math.min(0.68, bother) * soft) * (1 - Math.min(TIMING.most, wrong * easeOf(kind).loss)), 0.03, 0.97);
  }
  /** Where the feet left the ground for a shot, or where they are. */
  private off(p: Player): P2 { return p.act.do === 'rush' || (p.act.do === 'shot' && p.act.t >= SHOT.up) ? p.act : p; }
  /** Whether a shot from here goes off the board: from the side of the rim, and not from far away. */
  banks(p: Player, kind: ShotKind): boolean {
    const up = kind === 'layup' || kind === 'switch';
    if (!up && kind !== 'jump' && kind !== 'side' && kind !== 'fade' && kind !== 'hook') return false;
    const at = this.local(p.team, this.off(p)), d = toRim(at), a = (Math.atan2(Math.abs(at.x), at.y - RIM.y) * 180) / Math.PI, [from, to] = up ? BANK.layup : BANK.shot;
    return a >= from && a <= to && (up || (d >= BANK.near && d <= BANK.far));
  }
  /** From where somebody can take off for a dunk. */
  dunks(p: Player): number { return dunkFrom(statsOf(p)) + 0.9 + (has(p, 'full') ? 1.1 : 0); }
  /**
   * Whether it will be a dunk, near enough for one, and not a layup. That depends on who it is and on who is in the way, and
   * is decided anew for each attack, not for each look at it: the button has to mean the same from one tick to the next.
   */
  slams(p: Player): boolean {
    const rim = this.rim(p.team), d = this.far(p, p.team) || 1;
    const over = this.foes(p).some((q) => { const a = apart(p, q); return a < 1.5 && q.act.do !== 'fall' && q.act.do !== 'dive' && ((q.x - p.x) * (rim.x - p.x) + (q.y - p.y) * (rim.y - p.y)) / (a * d || 1) > -0.2; });
    let n = (this.s.seed ^ Math.imul(this.s.gave.at + 1000, 2654435761) ^ Math.imul(p.tried * 11 + p.id + 1, 1597334677)) >>> 0;
    n = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0; n = (n ^ (n >>> 13)) >>> 0;
    const [free2, hard, most] = SLAMS[p.role], more = (statsOf(p).dunk - DUNKER[p.role]) * 0.03;
    return n / 4294967296 < Math.min(over ? most * 0.6 : most, (over ? hard : free2) + more + (p.run || (p.act.do === 'drive' && p.act.how === 'dash') ? 0.15 : 0) + (owns(p, 'brute') || owns(p, 'full') ? 0.15 : 0));
  }
  /** Whether the guard button holds a place: while the ball is in the air, and in defence against somebody close who does not have it. */
  boxes(p: Player): boolean {
    const s = this.s, h = this.holder;
    if (!h) return s.fly.kind !== 'pass' && s.phase !== 'tip';
    if (s.side === p.team) return false;
    const q = this.foes(p).reduce((a, b) => (apart(p, a) < apart(p, b) ? a : b));
    return q !== h && apart(p, q) < 1.7 && apart(p, h) > 2;
  }
  /** What the shoot button would do for somebody with the ball. */
  shotFor(p: Player, i: Input): ShotKind {
    const rim = this.rim(p.team), d = this.far(p, p.team), can = canDo(p), push = hyp(i.x, i.y);
    const inward = push > 0.3 ? (i.x * (rim.x - p.x) + i.y * (rim.y - p.y)) / (push * (d || 1)) : 0;
    // The big ones right under the rim put it down, unless they lean away from it for a hook.
    if (can.dunk && d < (p.pose === 'post' ? 2 : 1.5) && inward > -0.35) return this.slams(p) ? 'dunk' : 'layup';
    const going = inward > 0.35 || (p.act.do === 'drive' && p.act.how !== 'back' && p.act.how !== 'hesi');
    if (going && p.dribble !== 2 && d > 0.2) {
      if (can.dunk && d < this.dunks(p) && this.slams(p)) return 'dunk';
      if (d < LAYUP) return 'layup';
      if (can.float && d < (owns(p, 'float') ? 5.6 : 4.3)) return 'float';
    }
    if (can.hook && d < (owns(p, 'hook') ? 4.6 : 3.4) && (p.pose === 'post' || inward < -0.35)) return 'hook';
    if (p.step > 0) return 'step';
    if (inward < -0.35 && d > 1.8) return 'fade';
    if (push > 0.5 && inward <= 0.35 && d > 1.8) return 'side';
    return 'jump';
  }
  private letGo(p: Player, kind: ShotKind, at: P2 | null = null): void {
    const s = this.s, rim = this.rim(p.team), off = p.act.best && !isDunk(kind) && kind !== 'tip' ? p.act.go - p.act.best : null, pct = Math.min(0.97, this.odds(p, kind, off ?? 0) + (off !== null && Math.abs(off) <= easeOf(kind).exact ? TIMING.gain : 0)), good = this.rng.next() < pct;
    const pts = beyond(this.local(p.team, at ?? p)) ? 3 : 2, from = this.hand(p), style = p.act.style;
    p.tried++;
    const f = flight('shot', p.id);
    const bank = this.banks(p, kind), there = this.local(p.team, from), deep = RIM.y - BOARD.y - BALL_R, across = clamp((there.x * deep) / (deep + Math.max(0.1, there.y - BOARD.y - BALL_R)), -0.5, 0.5);
    const onBoard = (x: number, y: number, z: number) => ({ ...this.local(p.team, { x, y }), z });
    if (bank) f.bank = { ...onBoard(across, BOARD.y + BALL_R, BANK.z), t: -1 };
    Object.assign(f, { pts, good, how: kind, of: style, helper: s.gave.to === p.id && s.tick - s.gave.at < 200 ? s.gave.by : -1 });
    s.fly = f;
    p.numb = 20;
    this.events.push({ e: 'shot', id: p.id, pct, kind, pts, off, bank });
    const told: Partial<Record<SkillId, boolean>> = {
      forward: false, float: kind === 'float', tilt: kind === 'fade', page: kind === 'fade', back: kind === 'step', hook: kind === 'hook', top: kind === 'hook', drag: kind === 'switch', patch: kind === 'tip', refresh: kind === 'putback', brute: isDunk(kind), quick: kind === 'jump' || kind === 'side' || kind === 'step',
      trend: p.hot > 1 && !isDunk(kind), remote: pts === 3 && this.far(p, p.team) > 7.9, corner: pts === 3 && Math.abs(p.x) > 5.6 && this.local(p.team, p).y < 4, full: isDunk(kind) && this.far(at ?? p, p.team) > dunkFrom(statsOf(p)) + 0.9,
    };
    const one = p.on.find((k) => told[k]);
    if (one) this.tell(p, one);
    const d = hyp(from.x - rim.x, from.y - rim.y), back = Math.atan2(rim.y - from.y, rim.x - from.x);
    // A miss is aimed at the iron, and what comes of it is up to the ball, as long as it does not fall in after all.
    for (let round = 0; round < 8; round++) {
      if (isDunk(kind)) {
        const a = this.rng.range(0, Math.PI * 2), off = good ? 0 : 0.27 + round * 0.01;
        s.ball = { ...newBall(rim.x + Math.cos(a) * off, rim.y + Math.sin(a) * off, rim.z + 0.24), vz: -5.5 };
      } else if (f.bank && (good || round < 5)) {
        // Off the board: where a mirror would show the rim, and a little beside that if it misses.
        const ticks = Math.round((kind === 'layup' || kind === 'switch' ? 0.36 : 0.56 + d * 0.11) * BEAT), miss = this.rng.range(0.16, 0.42) * (this.rng.next() < 0.5 ? -1 : 1);
        if (good) f.bank.t = ticks;
        s.ball = newBall(from.x, from.y, from.z);
        Object.assign(s.ball, toss(from, good ? f.bank : onBoard(across + miss, BOARD.y + BALL_R, BANK.z + this.rng.range(0, 0.25)), ticks * DT, RULES));
      } else {
        const a = back + (this.rng.next() < 0.5 ? 0 : Math.PI) + this.rng.range(-0.8, 0.8), off = good ? 0 : this.rng.range(0.24, 0.42);
        const to = { x: rim.x + Math.cos(a) * off, y: rim.y + Math.sin(a) * off, z: rim.z + (good ? 0 : 0.08) };
        const secs = kind === 'tip' ? 0.4 : kind === 'layup' || kind === 'switch' ? 0.42 + d * 0.1 : kind === 'float' ? 0.86 + d * 0.09 : 0.62 + d * 0.11;
        s.ball = newBall(from.x, from.y, from.z);
        Object.assign(s.ball, toss(from, to, secs, RULES));
      }
      if (good || !this.falls(s.ball)) return;
    }
  }
  private through(b: Ball, over: number, team: number): boolean { const r = this.rim(team); return over > r.z && b.z <= r.z && hyp(b.x - r.x, b.y - r.y) < RIM.r - 0.04 && b.vz < 0; }
  /** Whether a ball on its way will go through a rim. */
  private falls(b: Ball): boolean {
    const c = { ...b }, solids = SOLIDS[this.s.ground];
    for (let i = 0; i < 260 && c.z > RIM.z - 0.6 - (i < 30 ? 9 : 0); i++) { const over = c.z; stepBall(c, RULES, solids, DT); if (this.through(c, over, 0) || this.through(c, over, 1)) return true; }
    return false;
  }
  /** Where the ball is when somebody holds it up. */
  hand(p: Player): { x: number; y: number; z: number } {
    const r = this.rim(p.team), a = Math.atan2(r.y - p.y, r.x - p.x);
    return { x: p.x + Math.cos(a) * 0.2, y: p.y + Math.sin(a) * 0.2, z: p.z + reachOf(p.hero) };
  }

  // ---- passing -------------------------------------------------------------------------------------
  aimPass(p: Player, i: Input): Player {
    const push = hyp(i.x, i.y);
    let best = this.mates(p)[0], most = -Infinity;
    for (const q of this.mates(p)) {
      const d = apart(p, q) || 1;
      const v = push > 0.3 ? ((q.x - p.x) * i.x + (q.y - p.y) * i.y) / (d * push) - d * 0.012 : -d * 0.03 + Math.min(3, ...this.foes(p).map((f) => apart(f, q)));
      if (v > most) { most = v; best = q; }
    }
    return best;
  }
  /** Whether somebody running at the rim could take a pass in the air and put it down. */
  flies(q: Player): boolean {
    const d = this.far(q, q.team), r = this.rim(q.team), in2 = (q.vx * (r.x - q.x) + q.vy * (r.y - q.y)) / (d || 1);
    return canDo(q).dunk && q.act.do === 'free' && q.slow <= 0 && d > 1 && d < 4 && in2 > 2.4;
  }
  private send(p: Player, q: Player): void {
    const s = this.s, st = statsOf(p), from = { x: p.x, y: p.y, z: p.z + 1.25 };
    s.ball = newBall(from.x, from.y, from.z);
    const f = flight('pass', p.id), lob = s.clear && this.flies(q) && apart(p, q) > 1.5, quick = (has(p, 'link') ? 1.35 : 1) * (p.fresh > 0 && has(p, 'upload') || this.grips(p, 'cutin') ? 1.5 : 1);
    f.to = q.id;
    f.of = Math.round((0.12 + apart(p, q) / ((11.5 + st.pass * 0.45) * quick)) * BEAT);
    // The first pass after a rebound goes out over everybody's head.
    f.safe = (has(p, 'link') ? 0.2 : 0) + (p.fresh > 0 && !s.clear ? 0.15 : 0) + (p.fresh > 0 && has(p, 'upload') || this.grips(p, 'cutin') ? 9 : 0);
    Object.assign(f, from);
    if (lob) {
      // The one who catches it takes off so that both meet at the rim.
      const rim = this.rim(q.team), d = this.far(q, q.team), go = Math.round(clamp(30 + d * 4, 34, 46));
      f.how = 'alley';
      f.of = Math.max(f.of, go - HOLD);
      q.act = { ...free(), do: 'rush', kind: 'alley', x: q.x, y: q.y, ...this.spotAt(q, 0.42), go, long: go + 24, style: this.rng.next() < 0.5 ? 1 : 0, t: go - HOLD - f.of };
      q.vx = (rim.x - q.x) * 0.6; q.vy = (rim.y - q.y) * 0.6;
    }
    s.fly = f;
    p.numb = 10;
    if (p.fresh > 0 && has(p, 'upload')) this.tell(p, 'upload'); else if (has(p, 'link') && apart(p, q) > 5) this.tell(p, 'link');
    this.events.push({ e: 'pass', id: p.id });
  }
  private passes(p: Player, i: Input): void { const to = this.aimPass(p, i); p.act = { ...free(), do: 'throw' }; this.send(p, to); }
  /** A place this far before the rim, on the side somebody comes from. */
  private spotAt(p: P2 & { team: number }, stop: number): { tx: number; ty: number } {
    const at = this.local(p.team, p), d = toRim(at) || 1, w = this.local(p.team, { x: RIM.x + ((at.x - RIM.x) / d) * stop, y: Math.max(RIM.y - 0.1, RIM.y + (at.y - RIM.y) / d * stop) });
    return { tx: w.x, ty: w.y };
  }

  // ---- one step -------------------------------------------------------------------------------------
  step(inputs: Record<number, Input> = {}): void {
    const s = this.s;
    this.events = [];
    this.rng.state = s.seed;
    s.tick++;
    if (s.phase === 'over') return;
    if (s.still > 0) { s.still--; return; }
    if (s.phase === 'dead') {
      this.flyBall();
      for (const p of s.players) this.act(p, idle());
      if (--s.wait <= 0) this.after();
      s.seed = this.rng.state;
      return;
    }
    if (s.phase === 'ready') {
      if (--s.wait <= 0) { s.phase = 'live'; this.events.push({ e: 'start' }); }
      // On a whole court the others are on their way already.
      if (s.ground === 'full') { const h = this.holder; for (const p of s.players) this.act(p, p === h ? idle() : inputs[p.id] ?? bot(this, p)); this.push(); this.flyBall(); }
      s.seed = this.rng.state;
      return;
    }
    if (s.phase === 'tip' && s.wait > 0 && --s.wait === 0) { s.ball.vz = 7.4; this.events.push({ e: 'start' }); }
    const h = this.holder;
    for (const p of s.players) if (p !== h) p.has = 0; else p.has++;
    const all = s.players.map((p) => ((s.drill === 'shoot' && p.team) || (s.phase === 'tip' && (s.wait > 0 || !this.jumps(p))) ? idle() : inputs[p.id] ?? bot(this, p)));
    s.players.forEach((p, i) => this.act(p, all[i]));
    this.push();
    this.knocks();
    this.flyBall();
    this.hands();
    this.clocks();
    s.seed = this.rng.state;
  }

  private act(p: Player, i: Input): void {
    const s = this.s, st = statsOf(p), a = p.act, rim = this.rim(p.team), mine = s.ball.held === p.id, attack = s.side === p.team;
    const hit = { shoot: i.shoot && !p.was.shoot, pass: i.pass && !p.was.pass, move: i.move && !p.was.move };
    p.was = { shoot: i.shoot, pass: i.pass, move: i.move };
    // With the ball on its way or with a teammate, a press on shoot waits for it; held down, it waits as long as it takes.
    if (!attack || (s.ball.held < 0 && s.fly.kind !== 'pass')) p.ready = 0;
    else if (hit.shoot && (!mine || a.do === 'throw' || a.do === 'land')) { if (!mine && !p.ready) this.events.push({ e: 'ready', id: p.id }); p.ready = READY.wait; }
    else if (p.ready > 0 && !i.shoot) p.ready--;
    const push = Math.min(1, hyp(i.x, i.y)), dir = push > 0.15 ? Math.atan2(i.y, i.x) : null, at = (t: P2) => (apart(p, t) < 0.75 ? p.face : Math.atan2(t.y - p.y, t.x - p.x));
    for (const k of ['slow', 'wait', 'call', 'numb', 'row', 'fast', 'gift', 'step', 'fresh', 'grip'] as const) if (p[k] > 0) p[k]--;
    p.wind = Math.min(SPRINT.most, p.wind + SPRINT.back);
    if (p.wind >= SPRINT.again) p.spent = false;
    if (p.row <= 0) p.chain = 0;
    a.t++;
    const flick = this.sides(p, dir, push);
    // With the button held, every push to another side is a move of its own.
    if (flick && i.move && !hit.move && mine && (a.do === 'free' || a.do === 'drive')) hit.move = true;
    if (a.do === 'free' && a.t % HZ === 1) this.draw(p);
    p.pose = '';
    p.run = false;
    let want = 0, turn = dir, go: number | null = dir;

    if (a.do === 'free' || (a.do === 'land' && !(a.t < a.long))) {
      if (a.do === 'land') p.act = free();
      let speed = runOf(st) * (p.fast > 0 ? 1.15 : 1), lean = 0;
      const upInAir = s.ball.held < 0 && s.fly.kind !== 'pass' && s.phase !== 'tip';
      if (!mine && s.side >= 0 && i.guard && this.boxes(p)) {
        // Back against whoever is near, between them and the hoop. Without steering it finds that place by itself.
        p.pose = 'box';
        speed *= canDo(p).box ? 0.62 : 0.56;
        const hoop = this.rim(s.side as 0 | 1), q = this.foes(p).reduce((x, y) => (apart(p, x) < apart(p, y) ? x : y)), far = apart(q, hoop) || 1, to = { x: q.x + ((hoop.x - q.x) / far) * 0.68, y: q.y + ((hoop.y - q.y) / far) * 0.68 };
        if (dir === null && apart(p, q) < 1.9 && far > 1 && apart(p, to) > 0.12) { lean = Math.min(1, apart(p, to) * 3); go = Math.atan2(to.y - p.y, to.x - p.x); }
      } else if (i.guard) {
        if (mine) { p.pose = 'post'; speed *= has(p, 'root') ? 0.58 : 0.42; if (p.dribble !== 2) p.dribble = 1; }
        else if (attack) { p.pose = 'screen'; speed = 0; }
        else { p.pose = 'stance'; speed *= 0.76; }
      } else if (i.move && !mine && !attack && s.side >= 0) { p.pose = 'hands'; speed *= 0.55; }
      if (mine) {
        speed *= 0.9 + st.dribble * 0.007;
        if (p.dribble === 2) speed = 0; else if (push > 0.15) p.dribble = 1;
      } else if (attack && has(p, 'hide')) speed *= 1.1;
      if (push > 0.5 && speed > 0 && !p.pose && this.sprints(p, i)) speed *= mine ? SPRINT.ball : SPRINT.free;
      if (p.slow > 0) speed *= 0.35;
      want = speed * (lean || push);
      // Those who stand face what matters: the rim, the ball, or the one they guard.
      if (dir === null || p.pose === 'stance' || p.pose === 'hands' || p.pose === 'box') turn = at(mine ? rim : p.pose === 'box' && !upInAir ? this.rim(s.side as 0 | 1) : s.ball.held >= 0 && !attack ? s.players[s.ball.held] : s.ball);
      if (p.pose === 'post') turn = apart(p, rim) < 0.75 ? p.face : Math.atan2(p.y - rim.y, p.x - rim.x);
      // The ball is in the paw that is further from whoever is close.
      if (mine && p.dribble === 1 && s.tick % 20 === 0) { const q = this.foes(p).reduce((x, y) => (apart(p, x) < apart(p, y) ? x : y)), side = Math.sin(at(q) - p.face); if (apart(p, q) < 1.6 && Math.abs(side) > 0.35) p.hand = side > 0 ? -1 : 1; }

      if (mine && s.phase === 'live') {
        if (hit.shoot || (p.ready > 0 && !hit.pass && !hit.move)) {
          p.ready = 0;
          if (!s.clear) this.events.push({ e: 'uncleared', id: p.id });
          else { this.aim(p, i); p.act.set = !hit.shoot; }
        } else if (hit.pass) {
          if (i.move) this.fakes(p, 'pass'); else this.passes(p, i);
        } else if (hit.move) {
          if (p.dribble === 2) this.events.push({ e: 'stuck', id: p.id });
          else if (p.wait <= 0) this.drive(p, dir);
        } else if (p.dribble === 2 && push > 0.5 && p.has % 40 === 1) this.events.push({ e: 'stuck', id: p.id });
      } else if (!mine) {
        const loose = s.ball.held < 0 && s.fly.kind !== 'pass';
        if (hit.shoot && (loose || !attack)) this.leap(p);
        else if (hit.pass && loose && s.phase === 'live') this.dive(p);
        else if (hit.pass && attack && s.ball.held >= 0) { p.call = 70; this.events.push({ e: 'call', id: p.id }); }
        else if (hit.pass && !attack && s.ball.held >= 0) p.act = { ...free(), do: 'steal' };
      }
    } else if (a.do === 'aim') {
      turn = at(rim);
      this.leans(p, i);
      if (hit.pass && mine) this.passes(p, i);
      else if (!i.shoot && !a.set && a.t < SHOT.least) this.fakes(p, a.kind);
      else if (a.t >= SHOT.least) { const fast = has(p, 'quick') && (a.kind === 'jump' || a.kind === 'side' || a.kind === 'step'), go2 = fast ? 16 : a.kind === 'float' ? 18 : SHOT.go; p.act = { ...a, do: 'shot', t: fast ? 2 : 0, go: go2, best: go2, long: go2 + SHOT.end - SHOT.go }; }
    } else if (a.do === 'fake') { turn = p.face; if (a.t >= 12 && mine && (hit.pass || hit.shoot)) { if (hit.pass) this.passes(p, i); else this.aim(p, i); } else if (a.t >= a.long) p.act = free(); }
    else if (a.do === 'shot') {
      turn = at(rim);
      if (a.t < SHOT.up) this.leans(p, i);
      // It leaves when the button is let go, but not before the paws are up, and not for ever.
      if (mine && a.t <= a.go) { a.go = this.holds(a, i, hit.shoot, SHOT.up) ? Math.max(a.best, Math.min(a.best + TIMING.late, a.t + 1)) : Math.min(a.go, Math.max(a.t + 1, SHOT.up + 5)); a.long = a.go + SHOT.end - SHOT.go; }
      if (a.t === SHOT.up) {
        p.vz = leapOf(st) * QUICK.shot * (a.kind === 'hook' ? 0.58 : a.kind === 'float' ? 0.62 : 0.72);
        a.x = p.x; a.y = p.y;
        if (a.kind === 'side') { p.vx = -Math.sin(turn) * a.tx * DRIFT; p.vy = Math.cos(turn) * a.tx * DRIFT; }
        if (a.kind === 'fade') { p.vx = -Math.cos(turn) * 1.9; p.vy = -Math.sin(turn) * 1.9; }
        if (a.kind === 'float') { p.vx = Math.cos(turn) * 2; p.vy = Math.sin(turn) * 2; }
      }
      if (mine && a.t > SHOT.up && a.t < a.go && hit.pass && has(p, 'undo')) { this.tell(p, 'undo'); this.send(p, this.aimPass(p, i)); a.done = true; }
      if (a.t === a.go && mine) { a.done = true; this.letGo(p, a.kind as ShotKind, a); }
      if (a.t >= a.long && p.z <= 0) p.act = free();
      want = -1;
    } else if (a.do === 'rush') { this.rush(p, i, hit); return; }
    else if (a.do === 'throw') { want = -1; if (a.t >= 11 && p.z <= 0) p.act = free(); else if (p.z <= 0 && a.t > 5) { want = runOf(st) * 0.6 * push; } }
    else if (a.do === 'leap') {
      want = -1;
      // Pressed again in the air, whoever gets hold of the ball puts it right back.
      if (hit.shoot && a.t > 1) a.set = true;
      if (mine && a.kind === 'tip') { turn = at(rim); if (a.t === a.go) this.letGo(p, 'tip'); }
      else if (mine && a.done) this.above(p, i);
      if (p.act === a && a.t > 5 && p.z <= 0) p.act = { ...free(), do: 'land', long: has(p, 'again') ? 1 : mine ? 4 : a.done ? 8 : 12 };
    } else if (a.do === 'land') { want = -1; if (has(p, 'again') && hit.shoot && !mine) this.leap(p); }
    else if (a.do === 'steal') {
      if (a.t < STEAL.hit) want = runOf(st) * 1.15;
      turn = go = p.face;
      if (a.t === STEAL.hit) this.swipe(p);
      if (a.t >= (a.done ? STEAL.end : STEAL.miss)) p.act = free();
    } else if (a.do === 'fall') { want = -1; if (a.t >= a.long) p.act = free(); }
    else if (a.do === 'dive') {
      want = -1;
      turn = a.tx;
      if (a.t < DIVE.go) { const v = DIVE.speed * (has(p, 'scroll') ? 1.35 : 1); p.vx = Math.cos(a.tx) * v; p.vy = Math.sin(a.tx) * v; } else { p.vx *= 0.93; p.vy *= 0.93; }
      if (mine && a.t > DIVE.go && hit.pass) this.send(p, this.aimPass(p, i));
      if (a.t >= a.long) p.act = free();
    } else if (a.do === 'drive') {
      const m = MOVE[a.how], of = (n: number) => Math.round(n / a.rate);
      turn = a.how === 'back' || a.how === 'hesi' ? at(rim) : this.lures(a.how) ? p.face + Math.atan2(Math.sin(a.tx - p.face), Math.cos(a.tx - p.face)) * 0.4 : a.tx;
      // First the wrong way, or hardly at all, and then off.
      const lure = of(this.lures(a.how)), show = isTrick(a.how) ? a.t < a.long * 0.66 : a.how === 'hesi' && a.t < a.long * 0.52;
      go = a.t < lure ? a.ty : a.tx;
      if (a.t === Math.max(1, lure)) this.beats(p);
      want = a.how === 'back' && a.t < 4 ? 0 : runOf(st) * a.rate ** 0.6 * (a.t < lure ? 1.05 : show ? (a.how === 'hesi' ? 0.25 : m.k * 0.75) : isTrick(a.how) ? 1.7 : m.k * (1.12 - ((a.t - lure) / (a.long - lure)) * 0.45)) * (p.fast > 0 ? 1.1 : 1) * (a.t >= lure && this.sprints(p, i) ? 1.12 : 1) * (a.how === 'back' && has(p, 'back') ? 1.35 : 1);
      if (a.t === Math.round(a.long / 2) && (this.lures(a.how) || a.how === 'hesi' || a.how === 'roller' || a.how === 'buffer' || a.how === 'split')) p.hand = p.hand > 0 ? -1 : 1;
      // Pressed a little too soon, the next one waits for its turn.
      if (p.queue > 0) p.queue--;
      if (hit.move && a.t < a.next) p.queue = 16;
      if (mine && a.t >= 4 && hit.shoot) { if (s.clear) this.aim(p, i); else this.events.push({ e: 'uncleared', id: p.id }); }
      else if (mine && a.t >= 4 && hit.pass) this.passes(p, i);
      else if (mine && a.t >= a.next && (hit.move || p.queue > 0) && p.wait <= 0) this.drive(p, dir);
      else if (a.t >= a.long) p.act = free();
    }

    // Legs.
    if (p.z <= 0 && want >= 0) {
      const to = go ?? 0, k = p.act.do === 'drive' ? 0.5 : 0.22;
      p.vx += (Math.cos(to) * want - p.vx) * k;
      p.vy += (Math.sin(to) * want - p.vy) * k;
    } else if (p.z <= 0 && p.act.do !== 'dive') { p.vx *= 0.8; p.vy *= 0.8; }
    this.legs(p, turn);
  }
  private legs(p: Player, turn: number | null): void {
    const c = this.court;
    if (turn !== null) p.face += Math.atan2(Math.sin(turn - p.face), Math.cos(turn - p.face)) * 0.3;
    p.x += p.vx * DT;
    p.y += p.vy * DT;
    if (p.vz !== 0 || p.z > 0) { p.z += p.vz * DT; p.vz -= FALL * (p.act.do === 'shot' || p.act.do === 'throw' ? QUICK.shot : QUICK.leap) ** 2 * DT; if (p.z <= 0) { p.z = 0; p.vz = 0; } }
    p.x = clamp(p.x, -c.half, c.half);
    p.y = clamp(p.y, 0.25, c.deep - (this.s.ground === 'full' ? 0.25 : 0));
  }
  /** On the way to the rim: a layup that can be changed, a dunk that hangs on, and for both a pass while there is time. */
  private rush(p: Player, i: Input, hit: { shoot: boolean; pass: boolean; move: boolean }): void {
    const s = this.s, a = p.act, rim = this.rim(p.team);
    if (a.t < 0) { p.x += p.vx * DT; p.y += p.vy * DT; a.x = p.x; a.y = p.y; Object.assign(a, this.spotAt(p, 0.42)); return; }
    const mine = s.ball.held === p.id;
    if (mine && hit.pass && a.t > 5 && a.t < a.go - 1) { a.done = true; this.send(p, this.aimPass(p, i)); }
    // To the other paw: another way is pushed than the one it took off with, or the button for moves is pressed. Asked for while the feet are still down, it comes in the air.
    const push = hyp(i.x, i.y), to = Math.atan2(i.y, i.x), ahead = Math.atan2(rim.y - a.y, rim.x - a.x), bend = (x: number) => Math.abs(Math.atan2(Math.sin(to - x), Math.cos(to - x)));
    // Out of a dunk the shoot button pressed once more does it too.
    if (mine && (hit.move || (a.kind === 'dunk' && hit.shoot && a.t > 1) || (push > 0.4 && bend(a.ty2) > (a.t < a.pre ? 0.7 : 0.5) && Math.abs(Math.sin(to - ahead)) > (a.t < a.pre ? 0.6 : 0.4)))) a.next = 1;
    if (mine && a.next && (a.kind === 'layup' || a.kind === 'dunk') && a.t > a.pre + 1 && a.t < (a.kind === 'dunk' ? a.go - 4 : a.best)) {
      // Out of a dunk it goes on as a layup, from as high as it is.
      if (a.kind === 'dunk') { const at = this.spotAt(p, 0.62), left = Math.max(0, HIGH.layup * 1.1 - p.z); a.tx = at.tx; a.ty = at.ty; a.style = 0; a.up = Math.sqrt(2 * HIGH.layup * 28 * left); a.best = 0; }
      a.kind = 'switch'; a.x2 = a.t; a.best = Math.max(a.best, a.t + SWAP + 8); a.go = a.best;
      // With the button up already it lets go by itself.
      if (!i.shoot) a.set = true;
    }
    if (isDunk(a.kind)) {
      const f = Math.min(1, a.t / a.go);
      p.x = a.x + (a.tx - a.x) * f;
      p.y = a.y + (a.ty - a.y) * f;
      // Two steps, up, a moment at the top, and down onto the rim, where it hangs.
      const high = HIGH.dunk + (statsOf(p).jump - 6) * 0.05 - (reachOf(p.hero) - REACH) * 1.5, air = (a.t - a.pre) / (a.go - a.pre);
      if (a.t <= a.go) p.z = air <= 0 ? 0 : high * (air < 0.68 ? Math.sin((air / 0.68) * Math.PI * 0.5) : 1 - ((air - 0.68) / 0.32) ** 2 * 0.2); else if (a.done && !mine && s.fly.good) p.z = high * 0.8 - Math.sin(Math.min(1, (a.t - a.go) / 9) * Math.PI) * 0.07;
    } else {
      if (mine && a.t <= a.go) a.go = this.holds(a, i, hit.shoot, a.pre) || a.t <= a.pre ? Math.max(a.best, Math.min(a.best + TIMING.late, a.t + 1)) : Math.min(a.go, Math.max(a.t + 1, a.pre + 9, a.kind === 'switch' ? a.x2 + SWAP : 0));
      // Only tapped, it goes by itself as well, a little later than is best.
      if (mine && a.kind === 'switch' && !i.shoot && a.t - a.x2 <= 9) { a.set = true; a.go = a.best; }
      a.long = a.go + 12;
      // What is left of the way is spread over what is left of the time, so that nothing jumps when that changes.
      const left = Math.max(1, a.best - a.t + 1);
      if (a.t <= a.best) { p.x += (a.tx - p.x) / left; p.y += (a.ty - p.y) / left; }
      if (a.t === a.pre) a.up = HIGH.layup * 7.5;
      if (a.t >= a.pre) { p.z = Math.max(0, p.z + a.up * DT); a.up -= (a.up > 0 ? HIGH.layup * 28 : a.t < a.best ? 3.5 : FALL * 1.4) * DT; }
    }
    const dunk = isDunk(a.kind);
    p.vx = p.vy = p.vz = 0;
    p.face = Math.atan2(rim.y - a.y, rim.x - a.x);
    if (a.t === a.go && mine) {
      a.done = true;
      this.letGo(p, a.kind as ShotKind, a);
      if (dunk && s.fly.good) {
        this.events.push({ e: 'slam', id: p.id });
        for (const q of this.foes(p)) if (q.act.do === 'leap' && apart(p, q) < 1.2 && this.rng.next() < 0.5) this.fell(q);
      }
    }
    if (a.t >= a.long || (a.t > a.go && (dunk ? !s.fly.good : p.z <= 0))) {
      p.act = { ...free(), do: 'land', long: 14 };
      if (dunk && a.done && has(p, 'shock')) { let n = 0; for (const q of this.foes(p)) if (apart(p, q) < 2.2) { q.slow = Math.max(q.slow, 60); n++; } if (n) this.tell(p, 'shock'); }
    }
  }
  /** Somebody has caught a ball in the air near the rim: put back, tapped to a friend, or taken down. */
  private above(p: Player, i: Input): void {
    const s = this.s, d = this.far(p, p.team), bot2 = !s.humans.includes(p.id);
    // Once for a bot and for a pass; a person may still tap on the way down.
    const first = !p.act.next;
    if (s.phase !== 'live' || (!first && !p.act.set)) return;
    p.act.next = 1;
    if (s.side === p.team && s.clear && (p.act.set || (bot2 && d < (has(p, 'patch') ? 2.3 : 1.5))) && p.fresh > 100) {
      if (has(p, 'refresh') && d < 2.4 && canDo(p).dunk) { p.act = { ...free(), do: 'rush', kind: 'putback', x: p.x, y: p.y, ...this.spotAt(p, 0.42), t: 9, go: 25, long: 49, style: 1 }; return; }
      if (d < (has(p, 'patch') ? 2.6 : 1.9)) { p.act.kind = 'tip'; p.act.go = p.act.t + TIP.go; p.vz = Math.max(p.vz, TIP.up); this.events.push({ e: 'tip', id: p.id }); return; }
    }
    if (first && has(p, 'push') && p.fresh > 100 && (i.pass || bot2)) {
      const q = this.mates(p).find((m) => m.act.do === 'free' && Math.min(...this.foes(p).map((f) => apart(f, m))) > 2.2);
      if (q) { this.tell(p, 'push'); this.send(p, q); }
    }
  }
  private fakes(p: Player, kind: Act['kind']): void { p.act = { ...free(), do: 'fake', kind, long: FAKE }; if (p.dribble === 1) p.dribble = 2; this.events.push({ e: 'fake', id: p.id }); }
  /** Whether the shot is still held. One that was asked for early lets go by itself, unless the button is down in the air. */
  private holds(a: Act, i: Input, hit: boolean, air: number): boolean {
    if (a.set && (hit || (i.shoot && a.t > air))) a.set = false;
    return a.set ? a.t < a.best + (a.kind === 'switch' ? easeOf('switch').exact + 2 : READY.go) : i.shoot;
  }
  private aim(p: Player, i: Input): void {
    const kind = this.shotFor(p, i), st = statsOf(p), d = this.far(p, p.team);
    if (kind === 'layup' || kind === 'dunk') {
      const at = this.local(p.team, p), dunk = kind === 'dunk', go = dunk ? Math.round(GATHER.dunk + clamp(26 + d * 5.5, 30, 46)) : GATHER.layup + 24;
      let style = 0;
      if (dunk) {
        const can = [0, 1];
        if (st.jump >= 7 && d > 1.6) can.push(2);
        if (st.jump >= 8 && d > 1.8) can.push(3, 2);
        if (at.y < 2.4 && Math.abs(at.x) > 0.9) can.push(4, 4);
        if (p.role === 'C') can.push(1, 1);
        style = this.rng.pick(can);
      }
      const pre = dunk ? GATHER.dunk : GATHER.layup;
      p.act = { ...free(), do: 'rush', kind, x: p.x, y: p.y, ...this.spotAt(p, dunk ? 0.42 : 0.62), pre, go, best: dunk ? 0 : go, long: go + (dunk ? 24 : 6), style, ty2: hyp(i.x, i.y) > 0.3 ? Math.atan2(i.y, i.x) : Math.atan2(this.rim(p.team).y - p.y, this.rim(p.team).x - p.x) };
      this.events.push({ e: 'leap', id: p.id });
    } else { p.act = { ...free(), do: 'aim', kind: kind === 'side' ? 'jump' : kind }; this.leans(p, i); }
  }
  /** Pushed to a side of the way to the rim, before the feet leave the ground or as they do, a jump shot goes up to that side. */
  private leans(p: Player, i: Input): void {
    const push = hyp(i.x, i.y), off = Math.sin(Math.atan2(i.y, i.x) - this.ahead(p));
    if ((p.act.kind !== 'jump' && p.act.kind !== 'side') || push <= 0.5 || Math.abs(off) < 0.75 || this.far(p, p.team) <= 1.8) return;
    p.act.kind = 'side';
    p.act.tx = Math.sign(off);
  }
  private leap(p: Player): void {
    // At a shot the paw is ready to hit, at a loose ball both reach for it.
    p.act = { ...free(), do: 'leap', style: this.s.side !== p.team && !(this.s.ball.held < 0 && (this.s.fly.kind === 'loose' || this.s.fly.touched)) ? 1 : 0 };
    p.vz = leapOf(statsOf(p)) * QUICK.leap * SPRING;
    p.vx *= 0.75;
    p.vy *= 0.75;
    // After somebody who is off to the rim already: the jump goes to where they will be.
    const h = this.holder, a = h?.act;
    if (p.act.style && h && a && a.do === 'rush' && a.t > 0 && apart(p, h) < 2.8) {
      const left = Math.max(1, (a.best || a.go) - a.t), k = Math.min(1, 12 / left), x = h.x + (a.tx - h.x) * k - p.x, y = h.y + (a.ty - h.y) * k - p.y, far = hyp(x, y) || 1, v = Math.min(runOf(statsOf(p)) * 1.35, Math.max(0, far - 0.45) / (12 * DT));
      p.vx = (x / far) * v; p.vy = (y / far) * v;
    }
    this.events.push({ e: 'leap', id: p.id });
  }
  /** Down after a ball that nobody has. */
  private dive(p: Player): void {
    const b = this.s.ball;
    p.act = { ...free(), do: 'dive', tx: Math.atan2(b.y + b.vy * 0.12 - p.y, b.x + b.vx * 0.12 - p.x), long: DIVE.t - (has(p, 'scroll') ? 15 : 0) };
    if (has(p, 'scroll')) this.tell(p, 'scroll');
    this.events.push({ e: 'dive', id: p.id });
  }
  private fell(q: Player, by = -1): void { q.act = { ...free(), do: 'fall', long: 52 }; q.slow = 0; this.events.push({ e: 'fall', id: q.id, by }); }
  /** Notes to which side of the way to the rim the stick goes, and tells when it has just got there. */
  private sides(p: Player, dir: number | null, push: number): boolean {
    const r = this.rim(p.team), lat = dir === null ? 0 : Math.sin(dir - Math.atan2(r.y - p.y, r.x - p.x)) * push, side = lat > 0.55 ? 1 : lat < -0.55 ? -1 : Math.abs(lat) < 0.4 ? 0 : p.side;
    if (p.flick > 0 && --p.flick === 0) p.flicks = [];
    const now = side !== 0 && side !== p.side;
    p.side = side;
    if (now) { p.flicks = [...p.flicks, side as 1 | -1].slice(-3); p.flick = FLICK; }
    return now;
  }
  /** Which move it is: by the sides pushed to just before, by where it goes, seen from the way to the rim, and by the one before. */
  moveFor(p: Player, dir: number | null): Move {
    if (dir === null && p.flicks.length < 2) return 'hesi';
    dir ??= this.ahead(p);
    const r = this.rim(p.team), off = Math.abs(Math.atan2(Math.sin(dir - Math.atan2(r.y - p.y, r.x - p.x)), Math.cos(dir - Math.atan2(r.y - p.y, r.x - p.x)))), last = p.act.do === 'drive' ? p.act.how : null;
    if (off > 2.3) return 'back';
    const [a, b, c] = [...p.flicks].reverse();
    if (p.pose !== 'post' && b) { if (a === b) return 'spin'; return c === a ? 'under' : 'behind'; }
    if (p.pose === 'post' || last === 'behind') return 'spin';
    if (last && isTrick(last)) return off > 0.7 ? 'cross' : 'dash';
    if (last === 'cross') return 'behind';
    if (last === 'spin') return 'cross';
    return off > 0.7 || last === 'dash' ? 'cross' : 'dash';
  }
  /** Whether somebody runs flat out now; it costs breath. */
  private sprints(p: Player, i: Input): boolean {
    if (!i.run || p.spent || p.slow > 0) return false;
    p.run = true;
    // What comes back in every step is taken as well.
    p.wind -= 1 + SPRINT.back;
    if (p.wind <= 0) { p.wind = 0; p.spent = true; }
    return true;
  }
  private ahead(p: Player): number { const r = this.rim(p.team); return Math.atan2(r.y - p.y, r.x - p.x); }
  private lures(how: Move): number { return how === 'cross' || how === 'behind' || how === 'under' ? LURE : 0; }
  private drive(p: Player, dir: number | null): void {
    const plain = this.moveFor(p, dir), close = Math.min(...this.foes(p).map((q) => apart(p, q)));
    // Close to somebody a skill turns it into something to look at.
    const bag = plain === 'back' || plain === 'hesi' || close > 2.3 ? [] : TRICKS.filter((k) => has(p, k)), trick: Trick | null = bag.length ? this.rng.pick(bag) : null, how: Move = trick ?? plain, st = statsOf(p), r = this.rim(p.team), m = MOVE[how], { rate, most } = HANDLE[p.role], straight = Math.atan2(r.y - p.y, r.x - p.x), row = p.flicks.length > 1 ? p.flicks.at(-1)! : 0, to = row && (dir === null || Math.abs(Math.sin(dir - straight)) < 0.4) ? straight + row * 0.95 : dir ?? straight;
    // The wrong way is as far on the other side of the way to the rim.
    const ahead = Math.atan2(r.y - p.y, r.x - p.x), off = Math.sin(to - ahead), side = Math.abs(off) > 0.2 ? Math.sign(off) : -p.hand;
    p.act = { ...free(), do: 'drive', how, tx: to, ty: ahead - side * 1.25, long: Math.round(m.t / rate), next: Math.round(m.next / rate), rate };
    p.flicks = []; p.flick = p.queue = 0;
    p.dribble = 1;
    p.chain++;
    p.row = p.act.long + 16;
    if (how === 'back') p.step = p.act.long + 26;
    if (p.chain >= most + (has(p, 'chain') ? 1 : 0)) { p.wait = CHAIN.wait + p.act.long; if (p.chain > most) this.tell(p, 'chain'); }
    this.events.push({ e: 'drive', id: p.id, how });
    if (trick) { this.tell(p, trick); p.on = p.on.filter((k) => k !== trick); }
  }
  /** The others around somebody who makes a move, at the moment it turns: who falls for it slides off to the wrong side. */
  private beats(p: Player): void {
    const { how, tx: to, ty } = p.act, st = statsOf(p), m = MOVE[how], trick = isTrick(how), away = this.lures(how) ? ty : to + Math.PI * 0.6 * p.hand;
    for (const q of this.foes(p)) {
      const d = apart(p, q);
      if (d > (trick ? 2.3 : 1.75) || (q.act.do !== 'free' && q.act.do !== 'steal' && q.act.do !== 'land')) continue;
      // Whoever is on their way to the wrong side is easily left behind.
      const wrong = -(q.vx * Math.cos(to) + q.vy * Math.sin(to)) > 1 && how !== 'hesi' ? 0.2 : 0;
      if (this.rng.next() >= m.fool + p.chain * 0.07 - 0.07 + wrong - (q.pose === 'stance' ? 0.2 : 0) + (st.dribble - statsOf(q).run) * 0.035) continue;
      if (this.rng.next() < 0.13 + p.chain * 0.05 + wrong * 0.5 + (trick ? 0.17 : 0) + (has(p, 'broken') ? 0.25 : 0)) { this.fell(q, p.id); if (has(p, 'broken')) this.tell(p, 'broken'); } else { q.slow = trick ? 50 : 42; this.events.push({ e: 'fooled', id: q.id, by: p.id }); }
      q.vx += Math.cos(away) * 3.4; q.vy += Math.sin(away) * 3.4;
      if (has(p, 'tab')) { p.fast = 120; this.tell(p, 'tab'); }
    }
  }
  private swipe(p: Player): void {
    const s = this.s, h = this.holder, long = has(p, 'popup');
    if (!h || h.team === p.team || apart(p, h) > STEAL.reach + (long ? 0.35 : 0) || h.z > 0.2 || h.act.do === 'shot' || h.act.do === 'rush' || (h.act.do === 'drive' && h.act.how === 'spin' && has(h, 'spin'))) return;
    if (this.grips(h, 'vault')) return;
    let k = 0.16 + (statsOf(p).steal - statsOf(h).dribble) * 0.022;
    if (h.act.do === 'drive') k += h.act.how === 'behind' || h.act.how === 'under' || h.act.how === 'spin' || isTrick(h.act.how) ? -0.06 : 0.12;
    if (h.pose === 'post' || h.dribble === 2) k -= 0.08;
    // Just down with a rebound and still holding it high.
    if (h.fresh > 0 && h.dribble === 0) k -= 0.1;
    if (h.run) k += 0.05;
    if (h.has > 240) k += 0.08;
    if (this.rng.next() > clamp(k, 0.04, 0.5)) return;
    p.act.done = true;
    p.stl++;
    this.events.push({ e: 'steal', id: p.id });
    const a = Math.atan2(p.y - h.y, p.x - h.x) + this.rng.range(-0.7, 0.7);
    this.drop(h, Math.cos(a) * 2.6, Math.sin(a) * 2.6, 2);
    h.slow = 18;
    if (h.act.do === 'drive') h.act = free();
    if (long) { this.tell(p, 'popup'); this.take(p); }
  }

  /** Close defence, body against body: now and then whoever has the ball is run over and loses it. Strength decides, and a good handle helps. */
  private knocks(): void {
    const s = this.s, h = this.holder;
    if (!h || s.phase !== 'live' || h.z > 0 || (h.act.do !== 'free' && h.act.do !== 'drive') || this.grips(h, 'vault') || has(h, 'root') || (h.fresh > 0 && h.dribble === 0)) return;
    for (const q of this.foes(h)) {
      if (q.pose !== 'stance' || q.act.do !== 'free' || (s.tick + q.id) % KNOCK.every || apart(q, h) > BODY * 2 + 0.3) continue;
      const a = statsOf(q), b = statsOf(h), d = apart(q, h) || 1, into = (h.vx * (q.x - h.x) + h.vy * (q.y - h.y)) / d;
      const k = KNOCK.base + (a.power - b.power) * KNOCK.power - (b.dribble - 5) * KNOCK.handle + (into > 1.5 ? 0.02 : 0) - (h.pose === 'post' ? 0.02 : 0);
      if (this.rng.next() > clamp(k, KNOCK.least, KNOCK.most)) continue;
      const way = Math.atan2(h.y - q.y, h.x - q.x), off = way + this.rng.range(-1.1, 1.1);
      this.drop(h, Math.cos(off) * 2.8, Math.sin(off) * 2.8, 2.4);
      h.numb = 40;
      this.fell(h);
      h.vx = Math.cos(way) * 2.6; h.vy = Math.sin(way) * 2.6;
      this.events.push({ e: 'knock', id: h.id, by: q.id });
      return;
    }
  }

  /** Nobody stands in anybody else, and those who set themselves are hard to move. */
  private push(): void {
    const ps = this.s.players, c = this.court;
    const solid = (p: Player) => p.pose === 'screen' || p.pose === 'box' || p.pose === 'stance' || p.pose === 'post';
    const mass = (p: Player) => (6 + statsOf(p).power) * (solid(p) ? (p.pose === 'box' && !canDo(p).box ? 2.6 : 3.5) : 1) * (has(p, 'root') ? 2.4 : 1) * (p.pose === 'box' && has(p, 'pin') ? 1.8 : 1);
    const girth = (p: Player) => (solid(p) ? 0.12 : 0) + (p.pose === 'screen' && has(p, 'wide') ? 0.24 : 0);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const [p, q] = [ps[i], ps[j]];
      if (p.z > 0.35 || q.z > 0.35 || p.act.do === 'rush' || q.act.do === 'rush' || p.act.do === 'dive' || q.act.do === 'dive' || p.act.do === 'fall' || q.act.do === 'fall') continue;
      const need = BODY * 2 + girth(p) + girth(q) - (p.team === q.team ? 0.12 : 0);
      let d = apart(p, q);
      if (d >= need) continue;
      if (d < 1e-4) { p.x += 0.01; d = 0.01; }
      const mp = mass(p), mq = mass(q), [nx, ny] = [(q.x - p.x) / d, (q.y - p.y) / d], gap = need - d;
      p.x -= (nx * gap * mq) / (mp + mq); p.y -= (ny * gap * mq) / (mp + mq);
      q.x += (nx * gap * mp) / (mp + mq); q.y += (ny * gap * mp) / (mp + mq);
      if (p.team === q.team) continue;
      for (const [a, b, x, y] of [[p, q, nx, ny], [q, p, -nx, -ny]] as const) {
        const into = a.vx * x + a.vy * y;
        if (!solid(b) || into < 1.5) continue;
        a.vx -= x * into; a.vy -= y * into;
        if (b.pose === 'screen') { if (a.slow < 4) { a.slow = has(b, 'wide') ? 42 : 26; this.events.push({ e: 'bump', id: b.id }); if (has(b, 'wide')) this.tell(b, 'wide'); if (has(b, 'pop')) { b.gift = 180; this.tell(b, 'pop'); } } }
        else if (a.act.do === 'drive' && !(a.act.how === 'spin' && has(a, 'spin')) && (has(b, 'wall') || (b.pose === 'stance' && statsOf(b).power - statsOf(a).power > 1))) { a.act = free(); a.wait = Math.max(a.wait, 24); this.events.push({ e: 'bump', id: b.id }); if (has(b, 'wall')) this.tell(b, 'wall'); }
      }
    }
    for (const p of ps) { p.x = clamp(p.x, -c.half, c.half); p.y = clamp(p.y, 0.25, c.deep); }
  }

  private flyBall(): void {
    const s = this.s, b = s.ball, h = this.holder;
    if (h) { const low = h.act.do === 'dive' || h.act.do === 'fall'; b.x = h.x + Math.cos(h.face) * 0.35; b.y = h.y + Math.sin(h.face) * 0.35; b.z = h.z + (h.act.do === 'shot' || h.act.do === 'rush' || h.act.do === 'leap' ? 2.2 : low ? 0.25 : 0.85); return; }
    const f = s.fly;
    f.t++;
    f.rang++;
    if (s.phase === 'tip' && s.wait > 0) return;
    if (f.kind === 'pass') {
      const q = s.players[f.to], k = Math.min(1, f.t / f.of), lob = f.how === 'alley', to = lob ? 2.35 : 1.25, far = hyp(q.x - f.x, q.y - f.y);
      b.x = f.x + (q.x - f.x) * k;
      b.y = f.y + (q.y - f.y) * k;
      b.z = f.z + (q.z + to - f.z) * k + Math.sin(k * Math.PI) * (far * 0.045 + (lob ? 0.9 : 0));
      if (k >= 1 && s.phase !== 'dead') {
        const by = s.players[f.by];
        this.give(q);
        s.gave = { by: f.by, to: q.id, at: s.tick };
        if (has(by, 'forward')) { q.gift = 75; this.tell(by, 'forward'); }
        // Only a playmaker finds somebody at full speed.
        if (!canDo(by).through && !lob) { q.vx *= 0.35; q.vy *= 0.35; }
      }
      return;
    }
    const over = b.z;
    for (const k of stepBall(b, RULES, f.good ? [] : SOLIDS[s.ground], DT)) {
      if (k.id === 'ground') { this.events.push({ e: 'bounce', speed: k.speed }); if (f.kind === 'shot') f.kind = 'loose'; continue; }
      this.events.push({ e: k.id.startsWith('rim') ? 'rim' : 'board', speed: k.speed });
      if (f.kind === 'shot' && !f.touched) { f.touched = true; f.rang = 0; s.players[f.by].hot = 0; if (s.phase === 'live') s.clock = CLOCK[s.ground]; }
    }
    if (f.good && f.bank && f.t === f.bank.t) {
      const { x, y, z } = f.bank;
      Object.assign(b, { x, y, z }, toss(f.bank, this.rim(s.players[f.by].team), BANK.secs, RULES));
      this.events.push({ e: 'board', speed: 4 });
    }
    if (f.kind === 'shot' && this.through(b, over, s.players[f.by].team)) this.score();
    if (f.good && b.z < RIM.z && b.vz < 0) { b.vx *= 0.8; b.vy *= 0.8; }
  }
  private score(): void {
    const s = this.s, f = s.fly;
    if (s.phase === 'dead') return;
    const p = s.players[f.by];
    s.score[p.team] += f.pts;
    p.pts += f.pts;
    p.made++;
    p.hot++;
    s.hero = p.id;
    if (f.helper >= 0) s.players[f.helper].ast++;
    this.events.push({ e: 'score', id: p.id, pts: f.pts, kind: f.how, helper: f.helper, style: f.of, bank: !!f.bank });
    s.fly = { ...flight('loose', p.id), good: true };
    this.stop((1 - p.team) as 0 | 1, s.drill ? 55 : s.ground === 'full' ? 62 : 80);
  }

  /** Whether somebody has just caught a block with this skill. */
  private grips(p: Player, skill: SkillId): boolean { return p.grip > 0 && p.kept === skill; }
  /** The skill with which somebody keeps the ball of a shot they block: each is for other shots, and one for those caught up with from behind. */
  private keeps(q: Player, kind: ShotKind, late: boolean): SkillId | null {
    // With a skill too it is rare, and for the small ones next to never.
    if (this.rng.next() > GRIP[q.role]) return null;
    if (late && has(q, 'runback')) return 'runback';
    const near = kind === 'float' && has(q, 'cutin') || isDunk(kind) || kind === 'layup' || kind === 'switch' || kind === 'tip';
    const list: readonly SkillId[] = near ? (isDunk(kind) ? KEEPS.dunk : KEEPS.near) : KEEPS.far;
    return list.find((k) => has(q, k)) ?? null;
  }
  /** Takes the ball of a shot out of the air with both paws and comes down with it. */
  private keep(q: Player, up: Player, held: boolean, skill: SkillId): void {
    const s = this.s, d = apart(q, up) || 1;
    if (held) up.tried++;
    this.drop(up, 0, 0, 0, reachOf(up.hero));
    s.still = 3;
    this.events.push({ e: 'block', id: q.id, from: up.id, hard: false, kept: true });
    this.tell(q, skill);
    up.vx += ((up.x - q.x) / d) * 1.3; up.vy += ((up.y - q.y) / d) * 1.3;
    if (up.act.do === 'shot' || up.act.do === 'rush') up.act = { ...free(), do: 'land', long: 24, style: 1 };
    this.take(q, true);
    // Style 2 is the move of both paws round the ball, from the moment of the catch on.
    q.act.style = 2; q.act.x2 = q.act.t;
    if (skill === 'takeover') q.fast = 150;
    if (skill === 'skip') s.clear = true;
    q.kept = skill; q.grip = skill === 'mirror' ? 200 : 100;
  }
  /** Blocks, cut-off passes, rebounds and balls on the ground. */
  private hands(): void {
    const s = this.s, b = s.ball, f = s.fly;
    if (s.phase === 'dead' || s.phase === 'over' || (s.phase === 'tip' && s.wait > 0)) return;
    const h = this.holder;
    const up = h && ((h.act.do === 'shot' && h.act.t > SHOT.up) || (h.act.do === 'rush' && h.act.t > h.act.pre + 3)) ? h : !h && f.kind === 'shot' && !f.touched && f.t < 8 && f.how !== 'tip' ? s.players[f.by] : null;
    if (up) {
      const at = h ? this.hand(h) : b, rim = this.rim(up.team), kind = (up.act.do === 'shot' || up.act.do === 'rush' ? up.act.kind : f.how) as ShotKind, dUp = this.far(up, up.team);
      for (const q of this.foes(up)) {
        const st = statsOf(q), wide = (has(q, 'blocker') ? 0.28 : 0) + (has(q, 'chase') ? 0.2 : 0);
        if (q.act.do !== 'leap' || q.act.done || q.act.t < 3 || q.act.t > 22 + st.block * 0.75 || hyp(at.x - q.x, at.y - q.y) > 0.85 + st.block * 0.045 + wide || at.z > q.z + reachOf(q.hero) + 0.5) continue;
        if (kind === 'hook' && has(up, 'top') && dUp < 3.2) continue;
        q.act.done = true;
        q.act.x2 = q.act.t;
        // From behind it is much harder.
        const dd = apart(q, up) || 1, late = dUp > 0.8 && ((q.x - up.x) * (rim.x - up.x) + (q.y - up.y) * (rim.y - up.y)) / (dd * dUp) < -0.2;
        const k = 0.24 + st.block * 0.058 - (late && !has(q, 'chase') && !has(q, 'runback') ? 0.1 : 0)
          - { jump: 0, side: 0.22, step: 0.14, layup: 0.12, switch: 0.36, fade: has(up, 'page') ? 0.56 : 0.4, hook: 0.36, float: has(up, 'float') ? 0.6 : 0.42, dunk: 0.24, alley: 0.34, putback: 0.3, tip: 0.3 }[kind]
          + (has(q, 'snip') && !isDunk(kind) && kind !== 'layup' && kind !== 'switch' && kind !== 'tip' ? 0.1 : 0)
          + (has(q, 'cutin') && (kind === 'layup' || kind === 'switch' || kind === 'float') ? 0.1 : 0) + (late && has(q, 'runback') ? 0.15 : 0)
          + (has(q, 'mirror') && (h ? beyond(this.local(up.team, this.off(up))) : f.pts === 3) ? 0.15 : 0)
          - (isDunk(kind) ? ((statsOf(up).dunk + statsOf(up).power) / 2 - st.power) * 0.04 + (has(up, 'brute') ? 0.25 : 0) : 0);
        if (this.rng.next() > k) continue;
        q.blk++;
        const keeps = this.keeps(q, kind, late);
        if (keeps) { this.keep(q, up, !!h, keeps); return; }
        if (has(up, 'resume')) {
          // Hit, and still not lost: it comes back into the paws of the one who threw it.
          if (h) up.tried++;
          s.fly = flight('loose', up.id);
          s.still = 2;
          q.numb = 30;
          up.act = { ...free(), do: 'land', long: 18 };
          this.events.push({ e: 'block', id: q.id, from: up.id, hard: false });
          this.tell(up, 'resume');
          this.give(up, false);
          return;
        }
        // Swatted far away, more rarely only tipped up, and never simply caught without a skill for it.
        const a = Math.atan2(up.y - rim.y, up.x - rim.x) + this.rng.range(-1, 1), hard = this.rng.next() < 0.68, v = hard ? this.rng.range(5.5, 8.5) : this.rng.range(1, 2.4);
        if (h) up.tried++;
        this.drop(up, Math.cos(a) * v, Math.sin(a) * v, hard ? this.rng.range(0.4, 2.2) : this.rng.range(3.2, 4.6), reachOf(up.hero));
        s.fly.by = q.id;
        s.fly.swat = hard;
        s.still = hard ? SWAT : 2;
        this.events.push({ e: 'block', id: q.id, from: up.id, hard });
        q.numb = 30;
        // The one who threw is pushed back by it, arms and all.
        up.vx += ((up.x - q.x) / dd) * 1.3; up.vy += ((up.y - q.y) / dd) * 1.3;
        if (up.act.do === 'shot') up.act = { ...free(), do: 'land', long: 24, style: 1 };
        if (up.act.do === 'rush') { up.act = { ...free(), do: 'land', long: 18, style: 1 }; if (hard && this.rng.next() < 0.35) this.fell(up); }
        if (has(q, 'blocker')) {
          // To the closest friend, who still has to get hold of it.
          const m = this.mates(q).reduce((x, y) => (apart(q, x) < apart(q, y) ? x : y)), t = 0.35 + apart(q, m) * 0.07;
          this.tell(q, 'blocker');
          Object.assign(s.ball, { vx: (m.x - s.ball.x) / t, vy: (m.y - s.ball.y) / t, vz: (1.2 - s.ball.z) / t + (GRAVITY * t) / 2 });
        } else if (late) this.tell(q, 'chase');
        return;
      }
    }
    if (h) return;
    if (f.kind === 'pass') {
      for (const q of s.players) {
        if (q.team === s.players[f.by].team || f.tried.includes(q.id) || f.t < 4 || q.act.do === 'fall') continue;
        const st = statsOf(q);
        if (hyp(b.x - q.x, b.y - q.y) > 0.46 + st.steal * 0.025 || b.z > q.z + 2.2) continue;
        f.tried.push(q.id);
        if (this.rng.next() > 0.3 - f.safe + (st.steal - statsOf(s.players[f.by]).pass) * 0.035 + (q.pose === 'hands' ? 0.15 : 0)) continue;
        q.stl++;
        this.events.push({ e: 'steal', id: q.id });
        if (this.rng.next() < 0.5) this.take(q);
        else { s.ball = { ...b, vx: this.rng.range(-2.5, 2.5), vy: this.rng.range(-2, 2), vz: 2.5 }; s.fly = flight('loose', f.by); }
        // Whoever was on the way up for it comes down again.
        const w = s.players[f.to];
        if (w.act.do === 'rush') w.act = { ...free(), do: 'land', long: 12 };
        return;
      }
      return;
    }
    // First it has to hit the iron or the board, and to come away from there.
    if (f.kind === 'shot' && (!f.touched || f.rang < RING)) return;
    let best: Player | null = null, most = -Infinity;
    for (const q of s.players) {
      if (q.numb > 0 || q.act.do === 'fall' || q.act.do === 'steal' || q.act.do === 'rush') continue;
      const st = statsOf(q), jump = q.act.do === 'leap' && q.act.t >= 3 && !q.act.done, low = q.act.do === 'dive';
      if (low && (q.act.t > DIVE.go + 12 || b.z > 1)) continue;
      const d = low ? hyp(b.x - q.x - Math.cos(q.act.tx) * 0.5, b.y - q.y - Math.sin(q.act.tx) * 0.5) : hyp(b.x - q.x, b.y - q.y), more = has(q, 'magnet') ? 0.24 : f.kind === 'loose' && f.pts === 0 && has(q, 'second') ? 0.4 : 0;
      if (d > (low ? DIVE.reach : 0.58 + more * 0.6 + (jump ? 0.2 + st.board * 0.045 + more * 0.4 : 0)) || b.z > q.z + (jump ? reachOf(q.hero) + 0.15 + (has(q, 'pin') ? 0.14 : 0) : 1.7) || b.z < q.z - 0.2) continue;
      const v = st.board * 0.1 + this.rng.next() * 0.8 - d + (jump || low ? 0.5 : 0) + more;
      if (v > most) { most = v; best = q; }
    }
    if (!best) return;
    if (f.kind === 'loose' && f.touched && s.phase === 'live' && s.side === best.team && f.by >= 0) s.clock = Math.max(s.clock, 6 * HZ);
    const board = f.kind === 'shot' || f.pts > 0;
    this.take(best);
    if (!board && has(best, 'second')) this.tell(best, 'second');
    if (board && has(best, 'magnet')) this.tell(best, 'magnet'); else if (board && has(best, 'pin') && best.act.do === 'leap') this.tell(best, 'pin');
  }

  private clocks(): void {
    const s = this.s, c = this.court;
    if (s.phase !== 'live') return;
    const h = this.holder, b = s.ball;
    if (h && !s.clear && beyond(h)) { s.clear = true; this.events.push({ e: 'cleared', id: h.id }); }
    if (!h && s.fly.kind !== 'pass' && (Math.abs(b.x) > c.half + 0.3 || b.y < -0.3 || b.y > c.deep + (s.ground === 'full' ? 0.3 : 0.4))) {
      const last = s.fly.by >= 0 ? s.players[s.fly.by].team : 0;
      this.events.push({ e: 'out', team: last });
      this.stop((1 - last) as 0 | 1, 50, b);
      return;
    }
    if (s.drill) {
      // The ball has changed sides: a moment to see it, and the same again.
      const team = s.drill === 'defend' ? 1 : 0;
      if (s.side === team) s.clock = CLOCK[s.ground]; else if (--s.clock < CLOCK[s.ground] - 40) this.stop(team, 12);
      return;
    }
    const inAir = !h && s.fly.kind === 'shot';
    if (s.left > 0) s.left--;
    if (s.left <= 0 && !inAir && !(h && (h.act.do === 'shot' || h.act.do === 'rush') && !h.act.done)) { this.events.push({ e: 'whistle' }); this.stop(s.next, 40); return; }
    if (inAir || (h && (h.act.do === 'shot' || h.act.do === 'rush'))) return;
    if (--s.clock <= 0) {
      this.events.push({ e: 'late', team: s.side });
      if (h) this.drop(h, 0, 0, 0);
      this.stop((1 - Math.max(0, s.side)) as 0 | 1, 60, b);
    }
  }
  private after(): void {
    const s = this.s;
    if (s.drill) { this.setUp(s.drill === 'defend' ? 1 : 0); return; }
    if (s.left > 0) { this.setUp(s.next); return; }
    if (s.score[0] !== s.score[1]) { s.phase = 'over'; s.winner = s.score[0] > s.score[1] ? 0 : 1; this.events.push({ e: 'over' }); return; }
    s.left = OVERTIME;
    s.extra = true;
    s.clock = CLOCK[s.ground];
    this.events.push({ e: 'extra' });
    this.tip();
  }
}
