// The rules of the escape, with no page, no clock and no sound: one step in, one sixtieth of a
// second on. Everybody, bots included, acts only through an Input, and the whole state is plain
// data. That is what playing over a network will need: one machine runs this and the others send
// their Input and draw the state and events they get back.
import { times, type Boosts } from '../../../shared/boosts';
import { Rng } from '../../../shared/engine';
import { think } from './bots';
import { dodges, gift, pals } from './gifts';
import { FOUND, GUNS, NADE, after, bolts, launch, special, type Bolt, type Gun, type GunKind } from './guns';
import { CAST, HEROES, HZ, RAM, SAVINGS, WINGS, type HeroId } from './heroes';
import { BAR, BARRED, CELL, COLS, GATE, LOW, OPEN, SLIT, STAND, STEP, TRAM, VOID, WALL, fill, type GameMap, type ItemKind, type MapId, type Plan, type Rect, type Stage, type Tram } from './map';
import { WAY_COUNT, mapOf } from './maps';

import { BYTE, DROPS, DROP_TURNED, PREP, PREP_BOTS, buy, type Goods } from './shop';
import { hyp } from '../../../shared/content/hyp';

export { HZ };
const DT = 1 / HZ;
export const TEAM = 12;
/** Seconds from the opening of the first door until somebody turns. */
export let FUSE = 14;
export let BOARDING = 8;
export const SHOCK = 300;

export { GUNS, type GunKind };
export let HUMAN_SPEED = 152;
export let TURNED_SPEED = 170;
/** What a turned teammate can take before going down. It falls with the number of humans
 * left, or the first bites would decide the round. */
export let TURNED_HP = 620;
/** How thick the popups come, on top of the numbers in map.ts; for tuning the whole round at once. */
export let TIDE = 3;
/** How much longer teammates wait for their gifts than a player. */
export let LAG = 2.4;
/** The most bytes a teammate brings along. */
const PURSE = 65;
/** A jump: how fast it goes up, what pulls it down, and how fast it goes forward at least, so that
 * nobody is too slow for a hole. That makes 0.6 seconds, 90 across and 40 up. */
const HOP = 267;
const PULL = 890;
const FORWARD = 150;
/** Seconds it takes a zombie to get up a step, by kind of popup; those who have turned are in between. */
const CLIMB = [1, 0.5, 1.7, 0.8];
/** Seconds down in a hole. Zombies climb out of it, and so does everybody who falls in: as a zombie. */
export let PIT = 1.3;
export const CLIMB_TURNED = CLIMB[3];
/** Seconds of getting ready between two chapters, and from the last bite until a chapter begins again. */
export const REST = 15;
const WIPE = 2.6;

/** A player who has turned takes more than a teammate of the computer, and is not on the floor for long: watching is no fun. */
const LIVE = { hp: 2, down: 6, full: 3 };

export type Level = 0 | 1 | 2;
/** How hard it is. The zombies get tougher and quicker rather than more. */
export const LEVELS: readonly {
  /** Shares of the usual: how many come, what popups and turned ones take, how fast they go, how long they need for a step and to strike,
   * how far shots throw them, how fast they still go when hit, and how long a bite stuns those around. */
  tide: number; hp: number; tough: number; /** The least of it, when hardly anybody is left to shoot, and what gets through in a leap. */ least: number; dive: number; pace: number; climb: number; wind: number; push: number; slow: number; shock: number;
  /** Seconds between two leaps of a popup, 0 for never, and of a turned one, how often teammates who have turned dare to, seconds until they
   * are up again, how long a bite keeps the biter busy, whether a popup lives on after one, and how many more turn at first. */
  lunge: number; leap: number; dare: number; down: number; full: number; stays: boolean; firsts: number;
}[] = [
  { tide: 1, hp: 1, tough: 1, least: 0.4, dive: 1, pace: 1, climb: 1, wind: 1, push: 1, slow: 0.62, shock: 1, lunge: 0, leap: 4.5, dare: 0.3, down: 6, full: 2.5, stays: false, firsts: 0 },
  { tide: 0.6, hp: 1.9, tough: 0.7, least: 0.36, dive: 0.45, pace: 1.2, climb: 0.35, wind: 0.85, push: 0.7, slow: 0.76, shock: 2.3, lunge: 2.4, leap: 4, dare: 0.35, down: 28, full: 12, stays: true, firsts: 0 },
  { tide: 0.48, hp: 2.3, tough: 0.75, least: 0.4, dive: 0.45, pace: 1.25, climb: 0.2, wind: 0.8, push: 0.55, slow: 0.82, shock: 1.8, lunge: 1.9, leap: 3.4, dare: 0.45, down: 18, full: 7, stays: true, firsts: 0 },
];

export interface Input { mx: number; my: number; aim: number; fire: boolean; use: boolean; reload: boolean; jump: boolean;
  /** While getting ready: something to buy in this step, and being done with it. */
  buy: Goods | null; ready: boolean }
export const idle = (): Input => ({ mx: 0, my: 0, aim: -Math.PI / 2, fire: false, use: false, reload: false, jump: false, buy: null, ready: false });

/** What people and popups have in common. */
export interface Body {
  id: number; x: number; y: number;
  /** Place one step ago, to draw in between. */
  ox: number; oy: number;
  /** Speed from being hit, which dies down by itself. */
  kx: number; ky: number;
  hp: number;
  /** Seconds left of being slowed by a hit, and of being frozen. */
  slow: number; ice: number;
  /** The same from the gifts of heroes: standing still, being slowed for long, and being easier to hurt. */
  daze: number; mire: number; mark: number;
  /** Seconds left until a raised claw comes down; 0 when none is raised. */
  claw: number; clawCd: number;
  walk: number;
  /** Height of the feet and how fast that changes, whether they are off the ground, and seconds until the next jump. */
  up: number; vup: number; off: boolean; hopCd: number;
  /** Which way a jump goes, seconds spent at the foot of a step, seconds left in a hole, and the last place before it. */
  hx: number; hy: number; climb: number; pit: number; bx: number; by: number;
}
/** What somebody new has of all that. */
export const grounded = (x: number, y: number) => ({ up: 0, vup: 0, off: false, hopCd: 0, hx: 0, hy: 0, climb: 0, pit: 0, bx: x, by: y });
export interface Person extends Body {
  hero: HeroId;
  /** Seconds until the next gift, left of the one going on, and left of being out of reach. */
  gift: number; busy: number; hid: number;
  /** How many times as long as a player's a gift takes to come back. A dozen of them at full speed would let nobody be bitten. */
  lag: number;
  /** For the gifts: seconds of walking and of standing, breath left for flying, a dash, places passed. */
  run: number; still: number; air: number; dx: number; dy: number; mode: number; trail: [number, number][];
  /** Played by a person. Without an Input for this step they stand still. */
  live: boolean;
  /** What they have brought along from the lobby, if anything. */
  boosts?: Boosts;
  human: boolean; escaped: boolean;
  aim: number; mx: number; my: number;
  gun: GunKind; ammo: number; reload: number; cool: number;
  item: 'freeze' | 'wall' | 'nade' | null;
  /** Bytes to spend, picked up in this round, and paid for the gun and the item in hand. */
  bytes: number; got: number; paid: [number, number]; ready: boolean;
  used: boolean;
  /** Seconds left of turning into a zombie, of lying knocked down, of a leap and until the next. */
  turn: number; down: number; leap: number; leapCd: number;
  kills: number; bites: number;
  mind: { skill: number; sx: number; sy: number; post: number; dx: number; dy: number; aim: number; fire: boolean; use: boolean; wait: number; perch: boolean; hop: boolean; leg: Leg; /** Which of several rooms it is, or -1, and whether they have looked for one with a player in it. */ room: number; joined: boolean };
}
export interface Popup extends Body { kind: 0 | 1 | 2; face: number; /** Seconds until it can leap, and left of a leap. */ lunge: number; leap: number }
export const POPUPS: readonly { hp: number; speed: number; r: number }[] = [{ hp: 42, speed: 132, r: 14 }, { hp: 26, speed: 176, r: 12 }, { hp: 150, speed: 88, r: 19 }];

/** `half` is half its length. The beaver's dam is one as well. */
export interface FireWall { x: number; y: number; dx: number; dy: number; t: number; half: number; dam?: boolean }
/** Helpers and baits of heroes. Zombies go for all but the small squirrels. */
export interface Pal { id: number; kind: 'mail' | 'clone' | 'squirrel' | 'duck'; owner: number; x: number; y: number; ox: number; oy: number; t: number; hp: number; cd: number; face: number }
export type GameEvent =
  | { t: 'shot'; x: number; y: number; to: [number, number][]; gun: GunKind; id: number }
  | { t: 'hit'; x: number; y: number }
  | { t: 'pop'; x: number; y: number; kind: number }
  | { t: 'floor'; x: number; y: number }
  | { t: 'turned'; id: number; by: number; how: 'claw' | 'crash' | 'pit' | 'first' }
  | { t: 'reload' | 'leap' | 'claw' | 'pick' | 'freeze' | 'wall' | 'nade' | 'buy' | 'byte'; id: number; x: number; y: number; what?: ItemKind }
  | { t: 'gift'; id: number; hero: HeroId; x: number; y: number; a: number; end?: boolean }
  /** Something from the lobby went off. */
  | { t: 'used'; what: 'again'; id: number; x: number; y: number }
  | { t: 'dart'; look: string; x: number; y: number; to: [number, number][]; id: number }
  | { t: 'jump' | 'land' | 'fell'; id: number; x: number; y: number }
  | { t: 'boom'; x: number; y: number; r: number; id: number }
  | { t: 'hold' | 'open' | 'board' | 'barred'; stage: number }
  | { t: 'bar'; x: number; y: number; broken: boolean }
  /** Somebody has barred a door; another minute of holding out begins. */
  | { t: 'built'; n: number; id: number; x: number; y: number }
  | { t: 'minute'; n: number; last: boolean }
  | { t: 'go'; stage: number }
  | { t: 'plate'; n: number; x: number; y: number }
  | { t: 'ram'; id: number; x: number; y: number }
  | { t: 'chapter' | 'again'; n: number }
  | { t: 'over' };

export interface State {
  tick: number; seed: number; rng: number; next: number;
  /** Where this round is, and which of its ways the end goes. */
  map: MapId; way: number;
  level: Level;
  /** How often a chapter may still be begun again, and seconds left until that happens. */
  tries: number; wipe: number;
  people: Person[]; popups: Popup[]; walls: FireWall[]; pals: Pal[]; bolts: Bolt[];
  /** Parts of a byte that have not fallen yet. */
  crumbs: number;
  /** Bytes on the floor: how many, and seconds left. */
  bytes: { id: number; x: number; y: number; ox: number; oy: number; n: number; t: number }[];
  slime: { x: number; y: number; t: number; net?: boolean }[];
  pickups: { kind: ItemKind; x: number; y: number; back: number }[];
  stage: number; phase: 'run' | 'hold' | 'board' | 'over';
  /** Share of the current hold that is done, and seconds left of boarding. */
  done: number; board: number;
  /** Everything below this line has crashed. */
  crash: number; crashTo: number; crashIn: number;
  owed: number; lurked: number; bridge: number;
  /** Clawing left on each bar of this stage; empty as long as none is up. */
  bars: number[];
  /** Where people bar the doors themselves: seconds already spent on each, and seconds until each can be barred again. */
  built: number[]; rest: number[];
  /** How full each plate of this stage is; empty before the hold. */
  plates: number[];
  first: boolean; escaped: number;
  /** Seconds left of getting ready and until somebody turns, and the step in which the door opened. */
  prep: number; fuse: number; began: number;
  /** Where the zombies smelled somebody last, as cells. */
  smell: number[];
}

export const has = (q: Rect, x: number, y: number) => x >= q.c * CELL && x < (q.c + q.w) * CELL && y >= q.r * CELL && y < (q.r + q.h) * CELL;
const mid = (q: Rect): [number, number] => [q.c + (q.w >> 1), q.r + (q.h >> 1)];

/** How the next cell on the way is reached. */
export type Leg = '' | 'up' | 'gap';
const stands = (v: number) => v === OPEN || v === LOW || v === BAR;
/** What takes a jump to get onto. */
const high = (v: number) => v === LOW || v === BAR;

/** Ways to a set of cells: 10 a step, 14 across a corner, and 14 more for every jump. */
export class Field {
  readonly d: Int32Array;
  constructor(readonly map: GameMap) { this.d = new Int32Array(COLS * map.rows); }
  top(grid: Uint8Array, i: number): number { return grid[i] === LOW ? this.map.tops[i] : grid[i] === BAR ? STEP : 0; }
  private queue: number[][] = Array.from({ length: 64 }, () => []);
  fill(grid: Uint8Array, from: number[]): void {
    const { d, queue } = this, { rows } = this.map;
    d.fill(1e8);
    for (const q of queue) q.length = 0;
    let left = 0;
    for (const i of from) if (d[i]) { d[i] = 0; queue[0].push(i); left++; }
    for (let dist = 0; left > 0; dist++) {
      const q = queue[dist & 63];
      for (let n = 0; n < q.length; n++) {
        left--;
        const i = q[n];
        if (d[i] !== dist) continue;
        const c = i % COLS;
        const go = (j: number, cost: number) => {
          if (dist + cost < d[j]) { d[j] = dist + cost; queue[(dist + cost) & 63].push(j); left++; }
        };
        // Whoever walks here comes from there, so a jump is needed where there is lower.
        const h = this.top(grid, i);
        const side = (inside: boolean, by: number, room: number): boolean => {
          if (!inside) return false;
          const j = i + by;
          if (stands(grid[j])) {
            const rise = h - this.top(grid, j);
            if (rise <= STEP) go(j, rise > 0 ? 24 : 10);
            return !grid[j];
          }
          if (grid[j] === VOID && stands(grid[i])) for (let n = 2; n <= 3 && n <= room; n++) {
            const k = i + by * n;
            if (grid[k] === VOID) continue;
            if (stands(grid[k]) && h <= this.top(grid, k)) go(k, 10 * n + 14);
            break;
          }
          return false;
        };
        const r = (i - c) / COLS;
        const w = side(c > 0, -1, c);
        const e = side(c < COLS - 1, 1, COLS - 1 - c);
        const up = side(r > 0, -COLS, r);
        const dn = side(r < rows - 1, COLS, rows - 1 - r);
        if (high(grid[i])) continue;
        if (w && up && !grid[i - COLS - 1]) go(i - COLS - 1, 14);
        if (e && up && !grid[i - COLS + 1]) go(i - COLS + 1, 14);
        if (w && dn && !grid[i + COLS - 1]) go(i + COLS - 1, 14);
        if (e && dn && !grid[i + COLS + 1]) go(i + COLS + 1, 14);
      }
      q.length = 0;
    }
  }
  at(x: number, y: number): number {
    return this.d[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)] ?? 1e8;
  }
}

export class Sim {
  s: State;
  map!: GameMap;
  grid!: Uint8Array;
  events: GameEvent[] = [];
  /** To the current goal, and to the nearest human. */
  goal!: Field;
  scents!: Field;
  /** To each of the rooms of this stage. */
  rooms: Field[] = [];
  readonly rng: Rng;

  /** 1 where a cell is solid because of something that stands there, which wings get over. */
  props!: Uint8Array;

  /** `heroes` says who has chosen whom. The others get what is left, no two alike. `purse` is what players have saved up. */
  constructor(seed: number, live: number[] = [0], heroes: Record<number, HeroId> = {}, private tide = TIDE, purse: Record<number, number> = {}, prep = live.length ? PREP : PREP_BOTS, map: MapId = 'page', way = map === 'jump' ? Math.abs(Math.imul(seed, 2654435761) >> 9) % WAY_COUNT : 0, level: Level = 0, boosts: Record<number, Boosts> = {}) {
    this.rng = new Rng(seed);
    this.lay(map, way);
    const rng = this.rng;
    const { start: START, pickups: PICKUPS } = this.plan, foot = this.map.rows * CELL + 400;
    const rest = CAST.filter((h) => !Object.values(heroes).includes(h));
    const people: Person[] = Array.from({ length: TEAM }, (_, id) => {
      let x = (START.c + 1 + (id % 4) * 3) * CELL + 20;
      let y = (START.r + 1 + Math.floor(id / 4) * 2) * CELL;
      // Among what stands about on a map to hold out in.
      if (this.map.stand) for (let n = 0; n < 60; n++) {
        x = (START.c + Math.floor(rng.next() * START.w)) * CELL + 20;
        y = (START.r + Math.floor(rng.next() * START.h)) * CELL + 20;
        if (this.free(x, y, 14)) break;
      }
      return {
        id, hero: heroes[id] || rest.splice(rng.int(rest.length), 1)[0], live: live.includes(id), human: true, escaped: false,
        x, y, ox: x, oy: y, kx: 0, ky: 0, hp: 1, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0, walk: 0, ...grounded(x, y),
        lag: live.includes(id) ? 1 : LAG, gift: 0, busy: 0, hid: 0, run: 0, still: 0, air: WINGS, dx: 0, dy: 0, mode: 0, trail: [], ...(boosts[id] && Object.keys(boosts[id]).length ? { boosts: { ...boosts[id] } } : {}),
        aim: -Math.PI / 2, mx: 0, my: 0, gun: 'rifle', ammo: 30, reload: 0, cool: 0, item: null, used: false, bytes: purse[id] ?? 0, got: 0, paid: [0, 0], ready: false,
        turn: 0, down: 0, leap: 0, leapCd: 0, kills: 0, bites: 0,
        mind: { skill: rng.range(0.35, 1), sx: 0, sy: 0, post: -1, dx: 0, dy: 0, aim: -Math.PI / 2, fire: false, use: false, wait: rng.int(20), perch: false, hop: false, leg: '', room: -1, joined: false },
      };
    });
    const guns = [...FOUND];
    let n = 0;
    for (let i = guns.length - 1; i > 0; i--) { const j = rng.int(i + 1); [guns[i], guns[j]] = [guns[j], guns[i]]; }
    this.s = {
      tick: 0, seed, map, way, level, tries: this.plan.tries ?? 0, wipe: 0, rng: 0, next: 100, people, popups: [], walls: [], pals: [], bolts: [], bytes: [], crumbs: 0, slime: [],
      // Where which gun lies is different in every round.
      pickups: PICKUPS.map(([kind, c, r]) => ({ kind: kind === 'gun' ? guns[guns.length - 1 - (n++ % guns.length)] : kind, x: c * CELL + 20, y: r * CELL + 20, back: 0 })),
      stage: 0, phase: 'run', done: 0, board: 0, crash: foot, crashTo: foot, crashIn: 0,
      owed: 0, lurked: 0, bridge: 0, bars: [], built: [], rest: [], plates: [], first: false, escaped: 0, prep, fuse: this.fuse, began: 0, smell: [],
    };
    // Teammates have what they have: some a lot, most not much.
    for (const p of people) if (!p.live) p.bytes = Math.round(rng.next() ** 2 * PURSE);
    if (this.map.stand) { const n = this.stage.bars!.length; for (const k of ['bars', 'built', 'rest'] as const) this.s[k] = Array<number>(n).fill(0); }
    if (!prep) this.openStart();
    for (const p of people) if (p.hero === 'squirrel') for (let n = 0; n < 2; n++) this.addPal('squirrel', p, p.x, p.y, 1e9, 1);
    this.aimAtGoal();
  }
  addPal(kind: Pal['kind'], p: Person, x: number, y: number, t: number, hp: number): void {
    this.s.pals.push({ id: this.s.next++, kind, owner: p.id, x, y, ox: x, oy: y, t, hp, cd: 0, face: 1 });
  }

  /** The state with its chance, and going on from one. The map follows from it. */
  keep(): State { this.s.rng = this.rng.state; return this.s; }
  take(s: State): void {
    this.s = s;
    this.rng.state = s.rng;
    this.stale = true;
    if (s.map !== this.plan.id || s.way !== (this.plan.way ?? 0)) { this.lay(s.map, s.way); this.laid = ''; }
    const { stage, bridge } = s, key = `${!s.prep} ${stage} ${bridge} ${s.phase !== 'run'} ${s.bars.map((v) => +(v > 0))}`;
    if (key === this.laid) return;
    this.laid = key;
    this.relay();
  }
  /** Opens and shuts everything the way the state says. */
  private relay(): void {
    const { s } = this, st = this.stage, { stages } = this.plan;
    this.grid.set(this.map.grid());
    if (!s.prep || s.stage) this.openStart();
    for (let i = 0; i < s.stage; i++) if (!(s.prep && i === s.stage - 1)) this.openGate(i);
    for (let i = 1; i <= s.stage; i++) if (stages[i].kind === 'ride' && (i < s.stage || s.phase !== 'run')) this.shutBehind(i);
    if (st.bridge) this.openBridge(s.bridge);
    s.bars.forEach((v, n) => { if (v > 0) this.put(st.bars![n], BAR); });
  }
  /** What the map was last made for by `take`, and whether the ways on it have to be looked for before the next step. */
  private laid = '';
  private stale = false;
  save(): string { return JSON.stringify(this.keep()); }
  static load(text: string): Sim { const sim = new Sim(0); sim.take(JSON.parse(text)); sim.aimAtGoal(); sim.scent(); return sim; }
  /** Somebody has gone, and the computer goes on for them. */
  leave(id: number): void { const p = this.s.people[id]; p.live = false; p.lag = LAG; }

  // ---- the map ----------------------------------------------------------------
  get plan(): Plan { return this.map.plan; }
  get stage(): Stage { return this.plan.stages[this.s.stage]; }
  get hard() { return LEVELS[this.s.level]; }
  /** Seconds from the opening of the first door until somebody turns. */
  get fuse(): number { return this.map.stand ? STAND.fuse : FUSE; }
  /** How many turn at first. */
  get firsts(): number { return (this.plan.firsts ?? 1) + this.hard.firsts; }
  /** The stages that chapters begin with, and which of them this is. */
  get chapters(): number[] { return [0, ...this.plan.stages.flatMap((q, n) => (q.rest ? [n + 1] : []))]; }
  get chapter(): number { return this.chapters.filter((n) => n <= this.s.stage).length - 1; }
  /** Where the front car of a tram begins, from the left, while it is on the map; and how many seconds until it is next at this place. */
  tram(q: Tram, ahead = 0): number | null {
    const t = (this.s.tick * DT + q.at + ahead) % q.every - TRAM.warn, x = t * TRAM.speed - TRAM.long;
    return t < 0 || x > COLS * CELL ? null : q.dir > 0 ? x : COLS * CELL - x - TRAM.long;
  }
  /** Whether going on this way would mean stepping in front of a tram. */
  risky(b: Body, dy: number): boolean {
    for (const q of this.plan.trams ?? []) {
      const [y0, y1] = [q.r * CELL - 16, (q.r + q.h) * CELL + 16];
      if ((b.y > y0 && b.y < y1) || !(b.y + dy * 40 > y0 && b.y + dy * 40 < y1)) continue;
      for (let t = 0; t < 1.15; t += 0.1) { const x = this.tram(q, t); if (x !== null && b.x > x - 30 && b.x < x + TRAM.long + 30) return true; }
    }
    return false;
  }
  private lay(id: MapId, way: number): void {
    this.map = mapOf(id, way);
    this.grid = this.map.grid();
    this.props = this.map.blocks;
    this.goal = new Field(this.map);
    this.scents = new Field(this.map);
    this.rooms = [];
  }
  cell(x: number, y: number): number {
    const c = Math.floor(x / CELL);
    const r = Math.floor(y / CELL);
    return c < 0 || r < 0 || c >= COLS || r >= this.map.rows ? WALL : this.grid[r * COLS + c];
  }
  free(x: number, y: number, r: number): boolean {
    return !this.cell(x - r, y - r) && !this.cell(x + r, y - r) && !this.cell(x - r, y + r) && !this.cell(x + r, y + r);
  }
  /** Whether somebody is above a tall block, which only wings can do. */
  over(x: number, y: number): boolean {
    return !!this.props[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)] && this.cell(x, y) !== LOW;
  }
  /** How high the ground is here. */
  level(x: number, y: number): number {
    const v = this.cell(x, y);
    return v === LOW ? this.map.tops[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)] : v === BAR ? STEP : 0;
  }
  /** Like free, for feet at this height: low things below them do not count, and in the air neither
   * do holes. Around a hole it is the middle that counts, so one can walk right up to it. */
  clear(x: number, y: number, r: number, up: number, off: boolean, tame = true): boolean {
    // All four corners. This is asked thousands of times a second, so without a list of them.
    for (let n = 0; n < 4; n++) {
      const px = n & 1 ? x + r : x - r, py = n & 2 ? y + r : y - r, k = this.cell(px, py);
      if (k === WALL || k === GATE || k === SLIT || (k === BAR && !tame) || ((k === LOW || k === BAR) && this.level(px, py) > up + 6)) return false;
    }
    return off || (this.cell(x - 4, y - 4) !== VOID && this.cell(x + 4, y - 4) !== VOID && this.cell(x - 4, y + 4) !== VOID && this.cell(x + 4, y + 4) !== VOID);
  }
  /** What the feet stand on: the highest thing below any part of them. */
  private ground(b: Body): number {
    return Math.max(this.level(b.x - 12, b.y - 12), this.level(b.x + 12, b.y - 12), this.level(b.x - 12, b.y + 12), this.level(b.x + 12, b.y + 12));
  }
  /** Whether a jump this way would lead anywhere: up a step, or over a hole. */
  ahead(b: Body, dx: number, dy: number): Leg {
    const n = hyp(dx, dy);
    if (n < 0.2 || b.off || b.pit) return '';
    const [u, v] = [dx / n, dy / n];
    for (const side of [0, -9, 9]) {
      const rise = this.level(b.x + u * 19 - v * side, b.y + v * 19 + u * side) - b.up;
      if (rise > 6 && rise <= STEP + 6) return 'up';
    }
    if (this.cell(b.x + u * 13, b.y + v * 13) !== VOID) return '';
    for (let d = 40; d <= 96; d += 8) if (stands(this.cell(b.x + u * d, b.y + v * d)) && this.level(b.x + u * d, b.y + v * d) <= b.up + STEP) return 'gap';
    return '';
  }
  private hop(b: Body, dx: number, dy: number, v = HOP): void {
    if (b.off || b.pit || b.hopCd || b.ice || b.daze) return;
    b.vup = v;
    b.off = true;
    b.climb = 0;
    b.hx = dx;
    b.hy = dy;
    this.events.push({ t: 'jump', id: b.id, x: b.x, y: b.y });
  }
  /** Up and down: jumping, stepping off something, falling into a hole. */
  private fall(b: Body): void {
    b.hopCd = Math.max(0, b.hopCd - DT);
    if (b.pit) {
      b.pit = Math.max(0, b.pit - DT);
      if (b.pit) return;
      // Out again where they came from.
      b.x = b.ox = b.bx;
      b.y = b.oy = b.by;
      b.up = this.ground(b);
      return;
    }
    const floor = this.ground(b);
    if (b.vup || b.up > floor + 0.01) {
      b.off = true;
      b.vup -= PULL * DT;
      b.up += b.vup * DT;
      if (b.up > floor || b.vup > 0) return;
      if (b.vup < -160) { b.hopCd = 0.16; b.clawCd = Math.max(b.clawCd, 0.5); this.events.push({ t: 'land', id: b.id, x: b.x, y: b.y }); }
      b.up = floor;
      b.vup = 0;
      b.off = false;
    } else {
      b.off = false;
      if (b.up < floor) b.up = Math.min(floor, b.up + 300 * DT);
    }
    if (this.cell(b.x, b.y) !== VOID) {
      if (this.clear(b.x, b.y, 12, b.up, false)) { b.bx = b.x; b.by = b.y; }
      return;
    }
    // Toes over the edge are enough.
    for (const [u, v] of [[0, -14], [0, 14], [-14, 0], [14, 0]]) if (stands(this.cell(b.x + u, b.y + v))) { b.x += u; b.y += v; return; }
    b.pit = PIT;
    b.kx = b.ky = b.claw = 0;
    this.events.push({ t: 'fell', id: b.id, x: b.x, y: b.y });
    // Popups stay down there.
    if ('kind' in b) b.hp = 0;
  }
  /** Like clear, for somebody with wings: blocks do not count, walls and gates do, and holes as for anybody. */
  private open(x: number, y: number, r: number, off: boolean): boolean {
    for (const [u, v] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const k = this.cell(x + u, y + v);
      if (k && k !== LOW && !(k === BAR && off) && !(off && k === VOID) && !this.over(x + u, y + v)) return false;
    }
    return true;
  }
  /** How far along a ray something solid is, up to max. */
  ray(x: number, y: number, dx: number, dy: number, max: number): number {
    for (let d = 0; d < max; d += 10) {
      const v = this.cell(x + dx * d, y + dy * d);
      if (v === WALL || v === GATE) return d;
    }
    return max;
  }
  sees(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
    const d = hyp(b.x - a.x, b.y - a.y) || 1;
    return this.ray(a.x, a.y, (b.x - a.x) / d, (b.y - a.y) / d, d) >= d;
  }
  private put(q: Rect, v: number): void {
    fill(this.grid, q, v);
  }
  private openStart(): void { const { startGate } = this.plan; if (startGate) this.put(startGate, OPEN); }
  private openGate(i: number): void {
    const { gate, bridge } = this.plan.stages[i];
    if (gate) this.put(gate, OPEN);
    if (bridge) { this.put(bridge, OPEN); this.tear(bridge); }
  }
  private openBridge(rows: number): void {
    const { bridge } = this.stage;
    this.s.bridge = rows;
    if (rows) this.put({ ...bridge!, r: bridge!.r + bridge!.h - rows, h: rows }, OPEN);
    this.tear(bridge!);
  }
  /** Holes within this part of the map stay holes. */
  private tear(q: Rect): void { for (const o of this.plan.holes) if (o.r >= q.r && o.r < q.r + q.h) this.put(o, VOID); }
  /** The door through which people came into a cabin. */
  private shutBehind(i: number): void { const g = this.plan.stages[i - 1]?.gate; if (g) this.put(g, GATE); }
  private aimAtGoal(): void {
    const cell = (q: Rect) => { const [c, r] = mid(q); return [r * COLS + c]; };
    const { post, rooms } = this.stage;
    this.rooms = (rooms ?? []).map((q) => { const f = new Field(this.map); f.fill(this.grid, cell(q)); return f; });
    this.goal.fill(this.grid, rooms ? rooms.filter((_, n) => !(this.s.plates[n] >= 1)).flatMap(cell) : cell(post));
  }
  private scent(): void {
    this.s.smell = this.prey().map((p) => (this.cell(p.x, p.y) === VOID ? Math.floor(p.by / CELL) * COLS + Math.floor(p.bx / CELL) : Math.floor(p.y / CELL) * COLS + Math.floor(p.x / CELL)));
    this.scents.fill(this.grid, this.s.smell);
  }
  private slide(b: Body, dx: number, dy: number, r: number, wings = false): void {
    const tame = !!(b as Person).human;
    const free = (x: number, y: number) => (wings ? this.open(x, y, r, b.off) : this.clear(x, y, r, b.up, b.off, tame));
    // Whoever ends up inside something, as when two bodies push each other, may still walk out.
    const stuck = !free(b.x, b.y);
    if (stuck || free(b.x + dx, b.y)) b.x += dx;
    if (stuck || free(b.x, b.y + dy)) b.y += dy;
    if (stuck && !free(b.x, b.y)) this.settle(b);
  }
  private settle(b: Body): void {
    const c0 = Math.floor(b.x / CELL);
    const r0 = Math.floor(b.y / CELL);
    let best = Infinity;
    let to: [number, number] | null = null;
    for (let r = r0 - 2; r <= r0 + 2; r++) for (let c = c0 - 2; c <= c0 + 2; c++) {
      const x = c * CELL + 20;
      const y = r * CELL + 20;
      const d = hyp(x - b.x, y - b.y);
      if (stands(this.cell(x, y)) && this.level(x, y) <= b.up + 6 && d < best) { best = d; to = [x, y]; }
    }
    if (to) { b.x += (to[0] - b.x) * 0.3; b.y += (to[1] - b.y) * 0.3; }
  }

  humans(): Person[] {
    return this.s.people.filter((p) => p.human && !p.escaped);
  }
  /** Humans that a zombie can see and get hold of. */
  prey(): Person[] {
    return this.humans().filter((p) => !p.hid && !p.pit);
  }
  /** Everything a human may shoot at. */
  zombies(): Body[] {
    return [...this.s.people.filter((p) => !p.human && !p.turn && !p.down && !p.pit), ...this.s.popups];
  }
  /** The zombie that a gun should point at: the closest in sight, claws up first. */
  target(p: Person): Body | null {
    const range = GUNS[p.gun].range;
    let best: Body | null = null;
    let score = Infinity;
    for (const z of this.zombies()) {
      const d = hyp(z.x - p.x, z.y - p.y);
      if (d > range || d - (z.claw ? 60 : 0) >= score || !this.sees(p, z)) continue;
      score = d - (z.claw ? 60 : 0);
      best = z;
    }
    return best;
  }

  // ---- one step -----------------------------------------------------------------
  /** Inputs by person id, for those who are played by people. */
  step(inputs: Record<number, Input>): void {
    const s = this.s;
    this.events = [];
    if (s.phase === 'over') return;
    if (this.stale) { this.stale = false; this.laid = ''; this.aimAtGoal(); this.scents.fill(this.grid, s.smell); }
    s.tick++;
    if (s.tick % 12 === 1) this.scent();
    for (const p of s.people) {
      p.ox = p.x; p.oy = p.y;
      if (p.escaped) continue;
      this.act(p, p.live ? inputs[p.id] || idle() : think(this, p));
    }
    for (const z of s.popups) { z.ox = z.x; z.oy = z.y; this.shamble(z); }
    pals(this);
    bolts(this, DT);
    this.roll();
    this.goo();
    this.traffic();
    this.crowd();
    for (const w of s.walls) w.t -= DT;
    if (s.walls.some((w) => w.t <= 0)) s.walls = s.walls.filter((w) => w.t > 0);
    if (s.popups.some((z) => z.hp <= 0)) s.popups = s.popups.filter((z) => z.hp > 0);
    this.direct();
  }

  /** Being pushed, slowed and frozen. Returns the share of the usual pace that is left. */
  private feel(b: Body, r: number): number {
    if (b.kx || b.ky) {
      this.slide(b, b.kx * DT, b.ky * DT, r);
      const f = Math.exp(-8 * DT);
      b.kx = Math.abs(b.kx) < 3 ? 0 : b.kx * f;
      b.ky = Math.abs(b.ky) < 3 ? 0 : b.ky * f;
    }
    b.slow = Math.max(0, b.slow - DT);
    b.ice = Math.max(0, b.ice - DT);
    b.daze = Math.max(0, b.daze - DT);
    b.mire = Math.max(0, b.mire - DT);
    b.mark = Math.max(0, b.mark - DT);
    b.clawCd = Math.max(0, b.clawCd - DT);
    return b.ice || b.daze ? 0 : (b.slow ? ((b as Person).human ? 0.62 : this.hard.slow) : 1) * (b.mire ? 0.5 : 1);
  }

  private act(p: Person, i: Input): void {
    p.cool = Math.max(0, p.cool - DT);
    p.leapCd = Math.max(0, p.leapCd - DT);
    this.fall(p);
    if (p.pit && p.human) { this.turn(p, -1, 'pit'); p.turn = 0.9; }
    if (p.pit) { p.used = i.use; return; }
    const pace = this.feel(p, 13) * (p.hopCd ? 0.7 : 1);
    p.aim = i.aim;
    if (this.s.prep) { if (i.buy) buy(this, p, i.buy); if (i.ready) p.ready = true; }
    const press = i.use && !p.used;
    p.used = i.use;
    if (p.turn) {
      p.turn = Math.max(0, p.turn - DT);
      return;
    }
    if (p.down) {
      p.down = Math.max(0, p.down - DT);
      if (!p.down) { p.hp = this.toughness(p); if (this.map.stand) this.rise(p); }
      return;
    }
    const n = Math.max(1, hyp(i.mx, i.my));
    p.mx = i.mx / n;
    p.my = i.my / n;
    if (i.jump && !p.busy) this.hop(p, p.mx, p.my);
    if (p.human) {
      const g = GUNS[p.gun];
      const h = HEROES[p.hero];
      gift(this, p);
      const above = this.over(p.x, p.y);
      p.air = above ? Math.max(0, p.air - DT) : Math.min(WINGS, p.air + DT * 0.5);
      const wings = !!h.flies && (above ? p.air > 0 : p.air > WINGS / 2);
      if (p.busy && (p.hero === 'opossum' || p.hero === 'shark' || p.hero === 'frog')) {
        // Lying still, or on the way without a say in it.
        // Somebody who drops dead in the middle of a jump still comes down on the other side.
        if (p.hero === 'opossum') { if (p.off) this.slide(p, p.hx * FORWARD * DT, p.hy * FORWARD * DT, 13); return; }
        const v = p.hero === 'shark' ? 620 : 460;
        this.slide(p, p.dx * v * DT, p.dy * v * DT, 13);
        return;
      }
      let v = HUMAN_SPEED * g.pace * pace * h.speed * times(p.boosts, 'speed');
      if (p.hero === 'goat' && p.run > RAM.after) v *= RAM.speed;
      if (p.off && pace) v = Math.max(v, FORWARD);
      if (p.hero === 'crab') v *= 1 + 0.14 * Math.abs(p.mx);
      const [x, y] = [p.x, p.y];
      this.slide(p, p.mx * v * DT, p.my * v * DT, 13, wings);
      // Running against a wall is no run-up.
      if (hyp(p.x - x, p.y - y) < 0.4) p.run = 0;
      p.walk += hyp(p.mx, p.my) * DT;
      if (p.reload) {
        p.reload = Math.max(0, p.reload - DT);
        if (!p.reload) p.ammo = g.mag;
      } else if (g.mag && (!p.ammo || (i.reload && p.ammo < g.mag))) {
        p.reload = g.reload;
        this.events.push({ t: 'reload', id: p.id, x: p.x, y: p.y });
      } else if (i.fire && !p.cool) this.shoot(p, g);
      this.pick(p);
      const door = i.use ? this.door(p) : -1;
      if (door >= 0) this.build(p, door);
      else if (press && p.item) this.useItem(p);
      return;
    }
    // A zombie: walks into people, and leaps.
    if (press && !p.leapCd && !p.leap && !p.ice && !p.daze) {
      p.leap = 0.34;
      p.leapCd = this.hard.leap;
      const a = p.mx || p.my ? Math.atan2(p.my, p.mx) : p.aim;
      p.mx = Math.cos(a);
      p.my = Math.sin(a);
      p.kx += p.mx * 700;
      p.ky += p.my * 700;
      this.hop(p, p.mx, p.my, HOP * 0.8);
      this.events.push({ t: 'leap', id: p.id, x: p.x, y: p.y });
    }
    p.leap = Math.max(0, p.leap - DT);
    this.claws(p, p.mx, p.my);
    const full = TURNED_SPEED * (1 + (this.hard.pace - 1) * 0.4);
    const v = p.leap ? 0 : p.off && pace ? full : full * pace * (p.claw ? 0.55 : 1);
    this.slide(p, p.mx * v * DT, p.my * v * DT, 13);
    p.walk += hyp(p.mx, p.my) * DT;
    this.scratch(p, 38, 0.22, p);
  }

  /** The door next to somebody that can be barred now, or -1. Only people can do it, and only where the map leaves it to them. */
  door(p: Person): number {
    const { s } = this;
    if (!this.map.stand || s.prep || !p.human || p.off || p.pit) return -1;
    const { bars } = this.stage;
    let best = -1, near = STAND.near;
    for (let n = 0; n < bars!.length; n++) {
      if (s.bars[n] > 0 || s.rest[n] > 0) continue;
      const q = bars![n], x = Math.max(q.c * CELL, Math.min((q.c + q.w) * CELL, p.x)), y = Math.max(q.r * CELL, Math.min((q.r + q.h) * CELL, p.y)), d = hyp(x - p.x, y - p.y);
      if (d < near && !this.parted(p, x, y)) { near = d; best = n; }
    }
    return best;
  }
  /** Whether there is a wall between somebody and a place close by. */
  private parted(p: Person, x: number, y: number): boolean { const v = this.cell((p.x + x) / 2, (p.y + y) / 2); return v === WALL || v === SLIT; }
  private build(p: Person, n: number): void {
    const { s } = this;
    // A step counts twice what runs down again below, so that it only goes up as long as somebody is at it.
    s.built[n] += DT * 2;
    if (s.built[n] < STAND.build) return;
    const q = this.stage.bars![n];
    s.built[n] = 0;
    s.bars[n] = STAND.hp;
    this.put(q, BAR);
    this.scent();
    this.events.push({ t: 'built', n, id: p.id, x: (q.c + q.w / 2) * CELL, y: (q.r + q.h / 2) * CELL });
  }

  /** What a hero makes of the damage of a gun. */
  power(p: Person): number {
    return HEROES[p.hero].dmg * times(p.boosts, 'damage') * (p.hero === 'panda' && p.mode ? 1.3 : p.hero === 'pig' ? 1 + Math.min(SAVINGS.most, p.kills * SAVINGS.each) : 1);
  }
  private shoot(p: Person, g: Gun): void {
    p.cool = 1 / g.rate / (p.hero === 'panda' && !p.mode ? 1.3 : 1);
    const dmg = g.dmg * this.power(p);
    if (g.mag) p.ammo--;
    if (special(this, p, g, dmg)) return;
    const x = p.x + Math.cos(p.aim) * 22;
    const y = p.y + Math.sin(p.aim) * 22;
    const to: [number, number][] = [];
    const all = this.zombies();
    for (let n = 0; n < g.pellets; n++) {
      const a = p.aim + this.rng.range(-g.spread, g.spread);
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      let d = this.ray(p.x, p.y, dx, dy, g.range);
      let hit: Body | null = null;
      for (const z of all) {
        if (z.hp <= 0) continue;
        const along = (z.x - p.x) * dx + (z.y - p.y) * dy;
        const off = Math.abs((z.x - p.x) * dy - (z.y - p.y) * dx);
        if (along > 0 && along < d && off < ('kind' in z ? POPUPS[(z as Popup).kind].r + 4 : 18)) { d = along; hit = z; }
      }
      to.push([p.x + dx * d, p.y + dy * d]);
      if (hit) { this.hurt(hit, dmg, dx * g.push, dy * g.push, p); after(p, hit); }
    }
    this.events.push({ t: 'shot', x, y, to, gun: p.gun, id: p.id });
  }

  hurt(z: Body, dmg: number, kx: number, ky: number, by: Person): void {
    if (z.hp <= 0) return;
    const heavy = 'kind' in z && (z as Popup).kind === 2 ? 0.45 : 'kind' in z ? 1 : 0.62;
    const { push, climb, dive } = this.hard;
    // In the middle of a leap shots neither stop them nor do all their harm.
    const leaps = dive < 1 && !('kind' in z) && ((z as Person).leap > 0 || (z.off && (z as Person).leapCd > this.hard.leap - 0.8));
    if (leaps) { dmg *= dive; kx *= dive; ky *= dive; }
    z.kx += kx * heavy * push;
    z.ky += ky * heavy * push;
    const v = hyp(z.kx, z.ky);
    if (v > 420) { z.kx *= 420 / v; z.ky *= 420 / v; }
    z.slow = 0.35;
    // Shooting at whoever is climbing makes them start over, and in the air it takes their swing.
    if (climb < 1) z.climb *= 0.8; else z.climb = z.hx = z.hy = 0;
    z.hp -= dmg * (z.mark ? 1.6 : 1);
    // A good shove also knocks a raised claw aside.
    if (z.claw && hyp(z.kx, z.ky) > 150) { z.claw = 0; z.clawCd = 0.25; }
    this.events.push({ t: 'hit', x: z.x, y: z.y });
    if (z.hp > 0) return;
    by.kills++;
    this.drop(z, 'kind' in z ? DROPS[(z as Popup).kind] : DROP_TURNED);
    if ('kind' in z) this.events.push({ t: 'pop', x: z.x, y: z.y, kind: (z as Popup).kind });
    else {
      (z as Person).down = this.lies(z as Person);
      z.claw = 0;
      this.events.push({ t: 'floor', x: z.x, y: z.y });
    }
  }

  /** Leaves bytes where somebody went down, on firm ground. */
  private drop(z: Body, more: number): void {
    const { s } = this, n = Math.floor((s.crumbs += more) + 1e-6);
    if (n < 1) return;
    s.crumbs -= n;
    const [x, y] = this.cell(z.x, z.y) === VOID ? [z.bx, z.by] : [z.x, z.y];
    s.bytes.push({ id: s.next++, x, y, ox: x, oy: y, n, t: BYTE.secs });
    if (s.bytes.length > BYTE.most) s.bytes.shift();
  }
  /** Bytes fly to players who come near. Teammates leave them alone. */
  private roll(): void {
    const { s } = this;
    if (!s.bytes.length) return;
    const who = s.people.filter((p) => p.live && p.human && !p.escaped && !p.pit);
    for (const b of s.bytes) {
      b.t -= DT;
      b.ox = b.x;
      b.oy = b.y;
      let near: Person | null = null;
      let best = BYTE.magnet;
      for (const p of who) { const d = hyp(p.x - b.x, p.y - b.y); if (d < best) { best = d; near = p; } }
      if (!near) continue;
      const v = BYTE.speed * DT;
      if (best > v + 12) { b.x += ((near.x - b.x) / best) * v; b.y += ((near.y - b.y) / best) * v; continue; }
      near.bytes += b.n;
      near.got += b.n;
      b.t = 0;
      this.events.push({ t: 'byte', id: near.id, x: b.x, y: b.y });
    }
    s.bytes = s.bytes.filter((b) => b.t > 0);
  }

  private pick(p: Person): void {
    for (const k of this.s.pickups) {
      if (k.back > this.s.tick || Math.abs(k.x - p.x) > 30 || Math.abs(k.y - p.y) > 30) continue;
      if (k.kind === 'freeze' || k.kind === 'wall' || k.kind === 'nade') {
        if (p.item) continue;
        p.item = k.kind;
      } else {
        // Teammates keep the first thing they like, and leave the clubs to the brave.
        if (p.gun === k.kind || (!p.live && (p.gun !== 'rifle' || GUNS[k.kind].near))) continue;
        p.gun = k.kind;
        p.ammo = GUNS[k.kind].mag;
        p.reload = 0;
      }
      k.back = this.s.tick + 9 * HZ;
      this.events.push({ t: 'pick', id: p.id, x: k.x, y: k.y, what: k.kind });
    }
  }

  private useItem(p: Person): void {
    if (p.item === 'freeze') {
      for (const z of this.zombies()) {
        const d = hyp(z.x - p.x, z.y - p.y) || 1;
        if (d > 210) continue;
        z.ice = 3.2;
        z.claw = 0;
        z.kx += ((z.x - p.x) / d) * 260;
        z.ky += ((z.y - p.y) / d) * 260;
      }
      this.events.push({ t: 'freeze', id: p.id, x: p.x, y: p.y });
    } else if (p.item === 'nade') {
      launch(this, p, 'nade', NADE.fuse);
      this.events.push({ t: 'nade', id: p.id, x: p.x, y: p.y });
    } else {
      const dx = Math.cos(p.aim);
      const dy = Math.sin(p.aim);
      this.s.walls.push({ x: p.x + dx * 70, y: p.y + dy * 70, dx, dy, t: 7, half: 105 });
      this.events.push({ t: 'wall', id: p.id, x: p.x, y: p.y });
    }
    p.item = null;
  }

  /** Raises a claw at a human in reach, and turns them if they are still there when it falls. */
  private scratch(z: Body, reach: number, wind: number, by: Person | null): void {
    if (z.ice || z.daze) { z.claw = 0; return; }
    const bait = this.s.pals.find((q) => q.kind !== 'squirrel' && hyp(q.x - z.x, q.y - z.y) < reach);
    if (z.claw) {
      z.claw = Math.max(0, z.claw - DT);
      if (z.claw) return;
      z.clawCd = 0.5;
      this.events.push({ t: 'claw', id: z.id, x: z.x, y: z.y });
      if (bait) { bait.hp--; return; }
      for (const h of this.prey()) if (hyp(h.x - z.x, h.y - z.y) < reach + 6 && this.evenWith(z, h)) {
        if (dodges(this, h)) return;
        if (by) by.bites++;
        this.turn(h, by ? by.id : -1, 'claw');
        // One bite at a time: a popup is used up by it, a teammate needs a moment.
        if (by || this.hard.stays) { z.clawCd = by?.live ? Math.min(LIVE.full, this.hard.full) : this.hard.full; z.slow = 1.6; } else z.hp = 0;
        return;
      }
      return;
    }
    if (z.clawCd) return;
    if (bait || this.prey().some((h) => hyp(h.x - z.x, h.y - z.y) < reach && this.evenWith(z, h))) z.claw = wind * this.hard.wind;
  }

  /** Claws do not reach up a step, zombies have to come up first. What counts is the ground below:
   * jumping up and down on the spot does not get anybody out of their way. */
  private evenWith(z: Body, h: Body): boolean {
    return Math.abs(this.ground(z) - this.ground(h)) < 10;
  }
  private lies(p: Person): number { const { down } = this.hard; return p.live ? Math.min(LIVE.down, down) : this.map.stand ? Math.max(STAND.down, down) : down; }
  private toughness(p: Person): number {
    return (p.live ? LIVE.hp : 1) * (this.map.stand ? STAND.tough[this.s.level] : 1) * TURNED_HP * this.hard.tough * Math.max(this.hard.least, (this.humans().length / (TEAM - 1)) ** 1.6);
  }

  private turn(p: Person, by: number, how: 'claw' | 'crash' | 'pit' | 'first'): void {
    if (!p.human || p.escaped) return;
    p.human = false;
    p.turn = 2.2;
    p.hp = this.toughness(p);
    p.reload = p.cool = p.claw = p.gift = p.busy = p.hid = p.daze = p.mire = p.mark = 0;
    p.trail = [];
    p.leapCd = 2.5;
    p.item = null;
    this.events.push({ t: 'turned', id: p.id, by, how });
    // Turning gives off a shock that stuns the zombies around. It gives the others a moment to get
    // away; without it the first hole in the line ends the round for everybody.
    if (how === 'claw') for (const z of this.zombies()) {
      const d = hyp(z.x - p.x, z.y - p.y) || 1;
      if (d > SHOCK) continue;
      z.ice = Math.max(z.ice, 1.8 * this.hard.shock);
      z.claw = 0;
      z.kx += ((z.x - p.x) / d) * 380;
      z.ky += ((z.y - p.y) / d) * 380;
    }
  }

  /** Which way a zombie at this place should walk to reach a human. */
  hunt(z: Body): [number, number, Leg?] {
    let near: { x: number; y: number } | null = null;
    let d = 230;
    for (const q of this.s.pals) {
      const e = hyp(q.x - z.x, q.y - z.y) * 0.5;
      if (q.kind !== 'squirrel' && e < 135 && e < d) { d = e; near = q; }
    }
    for (const h of this.prey()) {
      const e = hyp(h.x - z.x, h.y - z.y);
      if (e < d) { d = e; near = h; }
    }
    if (near && this.plain(z, near)) {
      const e = hyp(near.x - z.x, near.y - z.y) || 1;
      return [(near.x - z.x) / e, (near.y - z.y) / e];
    }
    return this.along(this.scents, z.x, z.y);
  }
  /** Whether one can walk straight from here to there, without a wall, a hole or a step up; `up` is what a leap would get over. */
  plain(z: Body, to: { x: number; y: number }, up = 0): boolean {
    const d = hyp(to.x - z.x, to.y - z.y);
    if (d < 24) return true;
    for (let q = 12; q < d; q += 12) {
      const x = z.x + ((to.x - z.x) * q) / d, y = z.y + ((to.y - z.y) * q) / d;
      if (!stands(this.cell(x, y)) || this.level(x, y) > z.up + 6 + up) return false;
    }
    return true;
  }
  /** One step down a field, towards the middle of the best neighbouring cell or of the far side of a hole. */
  along(f: Field, x: number, y: number): [number, number, Leg] {
    const c = Math.floor(x / CELL);
    const r = Math.floor(y / CELL);
    let best = f.d[r * COLS + c];
    let to: [number, number] = [0, 0];
    let leg: Leg = '';
    const { grid } = this;
    const h = f.top(grid, r * COLS + c);
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      if (!u && !v) continue;
      const j = (r + v) * COLS + c + u;
      if (u && v && (grid[r * COLS + c + u] || grid[(r + v) * COLS + c] || grid[j] || high(grid[r * COLS + c]))) continue;
      let n = 1;
      if (!(u && v) && grid[j] === VOID) {
        n = grid[j + v * COLS + u] === VOID ? 3 : 2;
        if (!stands(grid[(r + v * n) * COLS + c + u * n])) continue;
      }
      const at = (r + v * n) * COLS + c + u * n;
      const rise = f.top(grid, at) - h;
      if (rise > (n > 1 ? 0 : STEP)) continue;
      const k = f.d[at];
      if (k < best) { best = k; to = [(c + u * n) * CELL + 20 - x, (r + v * n) * CELL + 20 - y]; leg = n > 1 ? 'gap' : rise > 0 ? 'up' : ''; }
    }
    const n = hyp(to[0], to[1]) || 1;
    return [to[0] / n, to[1] / n, leg];
  }

  private shamble(z: Popup): void {
    this.fall(z);
    if (z.pit) return;
    const k = POPUPS[z.kind], { hard } = this;
    const pace = this.feel(z, 13);
    z.lunge = Math.max(0, z.lunge - DT);
    z.leap = z.off ? z.leap : 0;
    this.scratch(z, k.r + 22, z.kind === 1 ? 0.32 : 0.42, null);
    if (!pace || z.claw) return;
    let [dx, dy] = z.off ? [z.hx, z.hy] : this.hunt(z);
    // From close by they leap, also up to somebody who thinks they are safe on a box.
    if (hard.lunge && !z.lunge && !z.off && z.kind < 2) for (const h of this.prey()) {
      const d = hyp(h.x - z.x, h.y - z.y);
      if (d < 58 || d > (z.kind ? 170 : 125) || !this.plain(z, h, STEP)) continue;
      [dx, dy] = [(h.x - z.x) / d, (h.y - z.y) / d];
      this.hop(z, dx, dy);
      z.leap = 1;
      z.lunge = hard.lunge * this.rng.range(0.7, 1.3);
      break;
    }
    if (!this.claws(z, dx, dy) && this.toClimb(z, dx, dy, CLIMB[z.kind])) this.hop(z, dx, dy);
    const fast = k.speed * hard.pace;
    const v = z.off ? Math.max(FORWARD, fast) * (z.leap ? 1.45 : 1) : fast * pace;
    this.slide(z, dx * v * DT, dy * v * DT, 13);
    z.walk += DT * pace;
    if (Math.abs(dx) > 0.2) z.face = Math.sign(dx);
  }

  /** Counts the seconds at the foot of a step or the edge of a hole; true when it is time to jump. */
  toClimb(z: Body, dx: number, dy: number, need: number): boolean {
    const leg = this.ahead(z, dx, dy);
    z.climb = leg ? z.climb + DT * (z.slow || z.mire ? 0.5 : 1) : 0;
    return !!leg && z.climb >= need * this.hard.climb * (leg === 'gap' ? 0.4 : 1);
  }

  /** Slime and webs. */
  private goo(): void {
    const s = this.s;
    if (!s.slime.length) return;
    for (const q of s.slime) q.t -= DT;
    s.slime = s.slime.filter((q) => q.t > 0);
    for (const z of this.zombies()) for (const q of s.slime) {
      const r = q.net ? 66 : 26;
      if (Math.abs(z.x - q.x) > r || Math.abs(z.y - q.y) > r) continue;
      z.mire = Math.max(z.mire, 0.4);
      if (q.net) z.slow = 0.3;
      break;
    }
  }

  /** Keeps bodies from standing in each other, and zombies out of a wall of fire. */
  private crowd(): void {
    const all: Body[] = [...this.s.people.filter((p) => !p.escaped && !p.down && !p.pit), ...this.s.popups];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (Math.abs(dx) > 26 || Math.abs(dy) > 26 || Math.abs(a.up - b.up) > 20) continue;
      const d = hyp(dx, dy) || 0.01;
      if (d >= 26) continue;
      const m = (26 - d) * 0.16;
      this.slide(a, (-dx / d) * m, (-dy / d) * m, 13);
      this.slide(b, (dx / d) * m, (dy / d) * m, 13);
    }
    for (const w of this.s.walls) for (const z of this.zombies()) {
      const across = (z.x - w.x) * w.dx + (z.y - w.y) * w.dy;
      const side = Math.abs((z.x - w.x) * w.dy - (z.y - w.y) * w.dx);
      if (side > w.half || Math.abs(across) > 30) continue;
      const s = across < 0 ? -1 : 1;
      z.kx = w.dx * s * 190;
      z.ky = w.dy * s * 190;
      z.claw = 0;
      z.slow = 0.3;
    }
  }

  // ---- how the round goes --------------------------------------------------------
  private direct(): void {
    const s = this.s;
    if (s.prep) {
      const live = s.people.filter((p) => p.live);
      s.prep = live.length && live.every((p) => p.ready) ? 0 : Math.max(0, s.prep - DT);
      if (s.prep) return;
      s.began ||= s.tick;
      if (s.stage) this.moveOn(s.stage - 1); else this.openStart();
      this.aimAtGoal();
      this.events.push({ t: 'go', stage: s.stage });
    }
    if (s.wipe) {
      s.wipe = Math.max(0, s.wipe - DT);
      if (!s.wipe) { s.tries--; this.camp(this.chapters[this.chapter], true); this.events.push({ t: 'again', n: this.chapter }); }
      return;
    }
    if (this.map.stand) for (let n = 0; n < s.rest.length; n++) {
      if (s.rest[n] > 0) s.rest[n] = Math.max(0, s.rest[n] - DT);
      if (s.built[n] > 0) s.built[n] = Math.max(0, s.built[n] - DT);
    }
    if (!s.first) s.fuse = Math.max(0, s.fuse - DT);
    if (!s.first && !s.fuse) {
      s.first = true;
      // Never a player: the first one to turn has the longest wait.
      const pool = s.people.filter((p) => !p.live && p.human);
      const pickFrom = pool.length ? pool : this.humans();
      for (let n = this.firsts; n > 0 && pickFrom.length; n--) {
        const p = this.rng.pick(pickFrom);
        pickFrom.splice(pickFrom.indexOf(p), 1);
        this.turn(p, -1, 'first');
        // Where nobody runs away there would be no distance between them and the others.
        if (this.map.stand) this.rise(p);
      }
    }
    const st = this.stage;
    const alive = this.humans();
    if (s.phase === 'run' && (st.kind === 'stand' ? s.first : st.kind === 'ride' ? this.aboard(alive, st) : st.rooms ? alive.some((p) => st.rooms!.some((q) => has(q, p.x, p.y))) : alive.some((p) => has(st.zone, p.x, p.y)))) {
      s.phase = 'hold';
      s.done = 0;
      s.bridge = 0;
      this.events.push({ t: 'hold', stage: s.stage });
    } else if (s.phase === 'hold') {
      let pace = 1;
      if (st.kind === 'captcha') {
        const inside = alive.filter((p) => hyp(p.x - st.ring!.x, p.y - st.ring!.y) < st.ring!.r).length;
        pace = inside ? 0.45 + 0.55 * Math.min(1, inside / Math.max(1, alive.length * 0.6)) : 0;
      }
      if (st.kind === 'perch') {
        // Only from up there one is seen.
        const up = alive.filter((p) => p.up > STEP - 6 && has(st.zone, p.x, p.y)).length;
        pace = up ? 0.4 + 0.6 * Math.min(1, up / Math.max(1, alive.length * 0.5)) : 0;
      }
      if (st.kind === 'plates') this.press(alive, st);
      else {
        const was = this.minute;
        s.done = Math.min(1, s.done + (pace * DT) / st.time);
        if (st.kind === 'stand' && this.minute > was && s.done < 1) this.events.push({ t: 'minute', n: this.minute, last: st.vents.some((v) => v[2] > 0 && s.done >= v[2] && s.done - v[2] < 2 * DT / st.time) });
      }
      if (st.bars && !s.bars.length && s.done * st.time >= BARRED.after) {
        s.bars = st.bars.map(() => BARRED.hp);
        for (const q of st.bars) this.put(q, BAR);
        this.scent();
        this.events.push({ t: 'barred', stage: s.stage });
      }
      if (st.bridge) {
        const rows = Math.floor(s.done * st.bridge.h + 1e-6);
        if (rows > s.bridge) this.openBridge(rows);
      }
      if (s.done >= 1) this.passed();
    } else if (s.phase === 'board') {
      s.board -= DT;
      if (s.board <= 0) {
        const pad = this.plan.pad!;
        for (const p of alive) if (hyp(p.x - pad.x, p.y - pad.y) < pad.r) { p.escaped = true; s.escaped++; }
        this.end();
        return;
      }
    }
    this.climb();
    this.spawn(alive);
    if (s.first && !this.humans().length) { if (s.tries && s.phase !== 'board') s.wipe = WIPE; else this.end(); }
  }

  /** Which minute of a hold it is, from 0. */
  get minute(): number { return Math.floor((this.s.done * this.stage.time) / 60 + 1e-6); }
  /** Plates fill up under whoever stands on them, a little faster for two or three, and those not yet full run down once nobody is there. */
  private press(alive: Person[], st: Stage): void {
    const { s } = this, q = st.rooms!;
    if (!s.plates.length) s.plates = q.map(() => 0);
    q.forEach((o, n) => {
      const v = s.plates[n];
      if (v >= 1) return;
      const on = alive.filter((p) => has(o, p.x, p.y)).length;
      s.plates[n] = on ? Math.min(1, v + ((0.7 + 0.15 * Math.min(3, on)) * DT) / st.time) : Math.max(0, v - (0.3 * DT) / st.time);
      if (s.plates[n] >= 1) this.events.push({ t: 'plate', n, x: (o.c + o.w / 2) * CELL, y: (o.r + o.h / 2) * CELL });
    });
    if (this.events.some((e) => e.t === 'plate')) this.aimAtGoal();
    s.done = s.plates.every((v) => v >= 1) ? 1 : Math.min(0.999, s.plates.reduce((a, b) => a + b, 0) / q.length);
  }
  /** Before a chapter: everybody is human again and gets ready behind the shut door. After a lost one all go back to where it began. */
  private camp(stage: number, back: boolean): void {
    const { s } = this, before = this.plan.stages[stage - 1], place = before ? before.zone : this.plan.start;
    Object.assign(s, { stage, phase: 'run', done: 0, owed: 0, bridge: 0, bars: [], plates: [], first: false, fuse: this.fuse, lurked: stage, popups: [], walls: [], bolts: [], slime: [], crashIn: 0 });
    s.pals = s.pals.filter((q) => q.kind === 'squirrel');
    s.crash = s.crashTo = before ? (place.r + place.h + 2) * CELL : this.map.rows * CELL + 400;
    s.prep = s.people.some((p) => p.live) ? REST : PREP_BOTS;
    this.relay();
    const post = before?.post ?? place;
    for (const p of s.people) {
      const was = p.human;
      p.ready = false;
      Object.assign(p.mind, { post: -1, room: -1, dx: 0, dy: 0, fire: false, perch: false });
      if (was && !back) continue;
      let [x, y] = [0, 0];
      for (let n = 0; n < 40; n++) {
        x = (post.c + this.rng.next() * post.w) * CELL;
        y = (post.r + this.rng.next() * post.h) * CELL;
        if (this.free(x, y, 14)) break;
      }
      Object.assign(p, { human: true, x, y, ox: x, oy: y, kx: 0, ky: 0, hp: 1, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0, turn: 0, down: 0, leap: 0, leapCd: 0, reload: 0, ammo: GUNS[p.gun].mag, trail: [], ...grounded(x, y) });
      for (const q of s.pals) if (q.owner === p.id) { q.x = q.ox = x; q.y = q.oy = y; }
    }
    this.aimAtGoal();
    this.scent();
  }
  /** Trams throw whoever they hit off the rails. It does people no lasting harm, unlike zombies. */
  private traffic(): void {
    for (const q of this.plan.trams ?? []) {
      const x = this.tram(q);
      if (x === null) continue;
      const mid = (q.r + q.h / 2) * CELL, half = (q.h * CELL) / 2;
      for (const b of [...this.s.people.filter((p) => !p.escaped && !p.down && !p.turn && !p.pit), ...this.s.popups]) {
        if (b.x < x - 12 || b.x > x + TRAM.long + 12 || Math.abs(b.y - mid) > half + 6) continue;
        const side = b.y < mid ? -1 : 1;
        if ('kind' in b) { b.hp = 0; this.events.push({ t: 'pop', x: b.x, y: b.y, kind: b.kind }); continue; }
        b.kx = q.dir * 240;
        b.ky = side * 420;
        if (b.daze) continue;
        this.events.push({ t: 'ram', id: b.id, x: b.x, y: b.y });
        if (b.human) b.daze = 0.9; else { b.down = this.lies(b); b.claw = 0; }
      }
    }
  }

  /** Everybody is in the cabin, or whoever is not has been eaten. Then it shuts. */
  private aboard(alive: Person[], st: Stage): boolean {
    const { s } = this;
    if (!alive.length || !((s.crashIn <= 0 && s.crash <= s.crashTo) || alive.every((p) => has(st.zone, p.x, p.y)))) return false;
    this.shutBehind(s.stage);
    s.crashIn = 0;
    s.crash = s.crashTo = Math.min(s.crash, (st.zone.r + st.zone.h + 2) * CELL);
    for (const p of alive) if (!has(st.zone, p.x, p.y)) this.turn(p, -1, 'crash');
    for (const p of s.people) if (!p.human && !p.escaped && !has(st.zone, p.x, p.y)) this.rise(p);
    s.popups = s.popups.filter((z) => has(st.zone, z.x, z.y));
    return true;
  }
  /** Up again behind the others. */
  private rise(p: Person): void {
    const v = this.vent();
    p.x = p.ox = v[0] + this.rng.range(-10, 10);
    p.y = p.oy = v[1] + this.rng.range(-10, 10);
    p.kx = p.ky = 0;
    Object.assign(p, grounded(p.x, p.y));
  }
  /** Zombies in front of a bar claw at it. True when there is one in the way. */
  private claws(z: Body, dx: number, dy: number): boolean {
    const { s } = this;
    if (!s.bars.length || (!dx && !dy)) return false;
    const [x, y] = [z.x + dx * 24, z.y + dy * 24];
    if (this.cell(x, y) !== BAR && this.cell(z.x, y) !== BAR) return false;
    const st = this.stage, n = st.bars!.findIndex((q, i) => s.bars[i] > 0 && has({ c: q.c - 1, r: q.r - 1, w: q.w + 2, h: q.h + 2 }, x, y));
    if (n < 0) return false;
    if (z.clawCd || z.ice || z.daze) return true;
    z.clawCd = 0.6;
    s.bars[n]--;
    this.events.push({ t: 'bar', x, y, broken: s.bars[n] <= 0 });
    if (s.bars[n] <= 0) { this.put(st.bars![n], OPEN); this.scent(); if (this.map.stand) s.rest[n] = STAND.rest; }
    return true;
  }

  private passed(): void {
    const s = this.s;
    const st = this.stage;
    if (!this.plan.pad && s.stage === this.map.last) {
      // Nothing left to press: everybody who is still themselves has made it.
      for (const p of this.humans()) { p.escaped = true; s.escaped++; }
      this.end();
      return;
    }
    if (st.kind === 'lift') {
      s.crashTo = (st.crash + 1) * CELL;
      s.crashIn = this.plan.chase ?? 9;
      s.phase = 'board';
      s.board = BOARDING;
      this.events.push({ t: 'board', stage: s.stage });
      return;
    }
    if (st.rest) {
      this.camp(s.stage + 1, false);
      s.tries = this.plan.tries ?? 0;
      this.events.push({ t: 'chapter', n: this.chapter });
      return;
    }
    s.bars.forEach((v, n) => { if (v > 0) this.put(st.bars![n], OPEN); });
    s.bars = [];
    s.plates = [];
    s.stage++;
    s.phase = 'run';
    s.done = 0;
    this.moveOn(s.stage - 1);
    this.aimAtGoal();
  }
  /** The way on from a stage opens, and the crash comes up behind. */
  private moveOn(n: number): void {
    const { s } = this, st = this.plan.stages[n];
    s.crashTo = (st.crash + 1) * CELL;
    s.crashIn = this.plan.chase ?? 9;
    this.events.push({ t: 'open', stage: n });
    this.openGate(n);
    s.crash = Math.min(s.crash, (st.zone.r + st.zone.h + 12) * CELL);
  }

  /** The page crashes from the bottom up, so that nobody can stay behind. */
  private climb(): void {
    const s = this.s;
    if (s.crashIn > 0) { s.crashIn -= DT; return; }
    if (s.crash <= s.crashTo) return;
    s.crash -= 105 * DT;
    for (const p of s.people) if (!p.escaped && p.y > s.crash) {
      this.turn(p, -1, 'crash');
      // Zombies are not lost down there: they come up again behind the others.
      this.rise(p);
    }
    for (const z of s.popups) if (z.y > s.crash) z.hp = 0;
  }

  /** A place to come up: one of the vents of this stage, out of reach of any human. */
  vent(): [number, number] {
    const s = this.s;
    const done = s.phase === 'board' ? 1 : s.phase === 'hold' ? s.done : 0;
    const { vents } = this.stage;
    const list = vents.filter((v) => done >= v[2]).map(([c, r]): [number, number] => [c * CELL + 20, r * CELL + 20]).filter((v) => v[1] < s.crash - 30);
    const gap = (v: [number, number]) => Math.min(...this.humans().map((h) => hyp(h.x - v[0], h.y - v[1])));
    const far = list.filter((v) => gap(v) > 260);
    if (far.length) return this.rng.pick(far);
    return list.sort((a, b) => gap(b) - gap(a))[0] || [vents[0][0] * CELL + 20, vents[0][1] * CELL + 20];
  }

  popup(x: number, y: number): void {
    const n = this.rng.next();
    const hard = (this.map.last ? this.s.stage / this.map.last : this.s.done) * 3;
    const kind = n < 0.08 + hard * 0.02 ? 2 : n < 0.2 + hard * 0.06 ? 1 : 0;
    this.s.popups.push({ id: this.s.next++, kind, face: 1, x, y, ox: x, oy: y, kx: 0, ky: 0, hp: POPUPS[kind].hp * this.hard.hp, lunge: 0.8, leap: 0, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0.4, walk: this.rng.next(), ...grounded(x, y) });
  }

  private spawn(alive: Person[]): void {
    const s = this.s;
    const st = this.stage;
    const tide = this.tide * (this.plan.tide ?? 1) * (this.s.level ? this.plan.more ?? 1 : 1) * this.hard.tide;
    if (s.first && s.lurked <= s.stage) {
      for (const [c, r] of this.plan.lurkers[s.stage]) {
        const x = c * CELL + 20;
        const y = r * CELL + 20;
        if (alive.every((h) => hyp(h.x - x, h.y - y) > 300)) this.popup(x, y);
      }
      s.lurked = s.stage + 1;
    }
    if (s.phase === 'run') return;
    // Fewer people left to shoot, fewer popups to shoot at.
    const few = 0.12 + 0.88 * Math.min(1, alive.length / 11) ** 1.4;
    s.owed += tide * st.rate * few * (this.map.stand ? STAND.tide + STAND.rise * this.minute : 0.7 + 0.6 * s.done) * DT;
    if (s.owed < 1) return;
    s.owed -= 1;
    if (s.popups.length >= tide * st.cap * few) return;
    const v = this.vent();
    this.popup(v[0] + this.rng.range(-8, 8), v[1] + this.rng.range(-8, 8));
  }

  private end(): void {
    this.s.phase = 'over';
    this.events.push({ t: 'over' });
  }
}

/** For a mod, before anything has begun. */
export function tune(t: { fuse?: number; boarding?: number; speed?: number; turnedSpeed?: number; turnedHp?: number; tide?: number; lag?: number; pit?: number }): void { FUSE = t.fuse ?? FUSE; BOARDING = t.boarding ?? BOARDING; HUMAN_SPEED = t.speed ?? HUMAN_SPEED; TURNED_SPEED = t.turnedSpeed ?? TURNED_SPEED; TURNED_HP = t.turnedHp ?? TURNED_HP; TIDE = t.tide ?? TIDE; LAG = t.lag ?? LAG; PIT = t.pit ?? PIT; }
