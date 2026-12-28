// The rules of the escape, with no page, no clock and no sound: one step in, one sixtieth of a
// second on. Everybody, bots included, acts only through an Input, and the whole state is plain
// data. That is what playing over a network will need: one machine runs this and the others send
// their Input and draw the state and events they get back.
import { Rng } from '../engine/rng';
import { think } from './bots';
import { dodges, gift, pals } from './gifts';
import { CAST, HEROES, HZ, RAM, SAVINGS, WINGS, type HeroId } from './heroes';
import { BRIDGE, CAPTCHA, CELL, COLS, GATE, LURKERS, OPEN, PROPS, PAD, PICKUPS, ROWS, STAGES, START, WALL, buildGrid, type ItemKind, type Rect } from './map';

export { HZ };
const DT = 1 / HZ;
export const TEAM = 12;
/** Seconds before somebody turns. */
export const FUSE = 14;
export const BOARDING = 8;
export const SHOCK = 300;

export type GunKind = 'rifle' | 'shotgun' | 'smg';
export interface Gun { dmg: number; rate: number; mag: number; reload: number; push: number; range: number; spread: number; pellets: number; pace: number }
export const GUNS: Record<GunKind, Gun> = {
  rifle: { dmg: 11, rate: 7.5, mag: 30, reload: 1.6, push: 95, range: 430, spread: 0.05, pellets: 1, pace: 1 },
  shotgun: { dmg: 10, rate: 1.5, mag: 7, reload: 1.9, push: 75, range: 270, spread: 0.2, pellets: 7, pace: 1 },
  smg: { dmg: 9, rate: 13, mag: 70, reload: 2.6, push: 62, range: 380, spread: 0.09, pellets: 1, pace: 0.93 },
};
export const HUMAN_SPEED = 152;
export const TURNED_SPEED = 170;
/** What a turned teammate can take before going down. It falls with the number of humans
 * left, or the first bites would decide the round. */
export const TURNED_HP = 620;
/** How thick the popups come, on top of the numbers in map.ts; for tuning the whole round at once. */
export const TIDE = 2.7;
/** How much longer teammates wait for their gifts than a player. */
export const LAG = 2.4;

export interface Input { mx: number; my: number; aim: number; fire: boolean; use: boolean; reload: boolean }
export const idle = (): Input => ({ mx: 0, my: 0, aim: -Math.PI / 2, fire: false, use: false, reload: false });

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
}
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
  human: boolean; escaped: boolean;
  aim: number; mx: number; my: number;
  gun: GunKind; ammo: number; reload: number; cool: number;
  item: 'freeze' | 'wall' | null;
  used: boolean;
  /** Seconds left of turning into a zombie, of lying knocked down, of a leap and until the next. */
  turn: number; down: number; leap: number; leapCd: number;
  kills: number; bites: number;
  mind: { skill: number; sx: number; sy: number; post: number; dx: number; dy: number; aim: number; fire: boolean; use: boolean; wait: number };
}
export interface Popup extends Body { kind: 0 | 1 | 2; face: number }
export const POPUPS = [{ hp: 42, speed: 132, r: 14 }, { hp: 26, speed: 176, r: 12 }, { hp: 150, speed: 88, r: 19 }] as const;

/** `half` is half its length. The beaver's dam is one as well. */
export interface FireWall { x: number; y: number; dx: number; dy: number; t: number; half: number; dam?: boolean }
/** Helpers and baits of heroes. Zombies go for all but the bees. */
export interface Pal { id: number; kind: 'mail' | 'clone' | 'bee' | 'duck'; owner: number; x: number; y: number; ox: number; oy: number; t: number; hp: number; cd: number; face: number }
export type GameEvent =
  | { t: 'shot'; x: number; y: number; to: [number, number][]; gun: GunKind; id: number }
  | { t: 'hit'; x: number; y: number }
  | { t: 'pop'; x: number; y: number; kind: number }
  | { t: 'floor'; x: number; y: number }
  | { t: 'turned'; id: number; by: number; how: 'claw' | 'crash' | 'first' }
  | { t: 'reload' | 'leap' | 'claw' | 'pick' | 'freeze' | 'wall'; id: number; x: number; y: number; what?: ItemKind }
  | { t: 'gift'; id: number; hero: HeroId; x: number; y: number; a: number; end?: boolean }
  | { t: 'dart'; look: string; x: number; y: number; to: [number, number][]; id: number }
  | { t: 'hold' | 'open' | 'board'; stage: number }
  | { t: 'over' };

export interface State {
  tick: number; seed: number; rng: number; next: number;
  people: Person[]; popups: Popup[]; walls: FireWall[]; pals: Pal[];
  slime: { x: number; y: number; t: number; web?: boolean }[];
  pickups: { kind: ItemKind; x: number; y: number; back: number }[];
  stage: number; phase: 'run' | 'hold' | 'board' | 'over';
  /** Share of the current hold that is done, and seconds left of boarding. */
  done: number; board: number;
  /** Everything below this line has crashed. */
  crash: number; crashTo: number; crashIn: number;
  owed: number; lurked: number; bridge: number;
  first: boolean; escaped: number;
}

const has = (q: Rect, x: number, y: number) => x >= q.c * CELL && x < (q.c + q.w) * CELL && y >= q.r * CELL && y < (q.r + q.h) * CELL;
const mid = (q: Rect): [number, number] => [q.c + (q.w >> 1), q.r + (q.h >> 1)];

/** Walking distances to a set of cells: 10 a step, 14 across a corner. */
export class Field {
  readonly d = new Int32Array(COLS * ROWS);
  private queue: number[][] = Array.from({ length: 16 }, () => []);
  fill(grid: Uint8Array, from: number[]): void {
    const { d, queue } = this;
    d.fill(1e8);
    for (const q of queue) q.length = 0;
    let left = 0;
    for (const i of from) if (d[i]) { d[i] = 0; queue[0].push(i); left++; }
    for (let dist = 0; left > 0; dist++) {
      const q = queue[dist & 15];
      for (let n = 0; n < q.length; n++) {
        left--;
        const i = q[n];
        if (d[i] !== dist) continue;
        const c = i % COLS;
        const w = c > 0 && !grid[i - 1];
        const e = c < COLS - 1 && !grid[i + 1];
        const up = i >= COLS && !grid[i - COLS];
        const dn = i < COLS * (ROWS - 1) && !grid[i + COLS];
        const go = (j: number, cost: number) => {
          if (dist + cost < d[j]) { d[j] = dist + cost; queue[(dist + cost) & 15].push(j); left++; }
        };
        if (w) go(i - 1, 10);
        if (e) go(i + 1, 10);
        if (up) go(i - COLS, 10);
        if (dn) go(i + COLS, 10);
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
  readonly grid: Uint8Array;
  events: GameEvent[] = [];
  /** To the current goal, and to the nearest human. */
  readonly goal = new Field();
  readonly scents = new Field();
  readonly rng: Rng;

  /** 1 where a cell is solid because of something that stands there, which wings get over. */
  readonly props = new Uint8Array(COLS * ROWS);

  /** `heroes` says who has chosen whom. The others get what is left, no two alike. */
  constructor(seed: number, live: number[] = [0], heroes: Record<number, HeroId> = {}, private tide = TIDE) {
    this.rng = new Rng(seed);
    this.grid = buildGrid();
    const rng = this.rng;
    for (const q of PROPS) for (let r = q.r; r < q.r + q.h; r++) for (let c = q.c; c < q.c + q.w; c++) this.props[r * COLS + c] = 1;
    const rest = CAST.filter((h) => !Object.values(heroes).includes(h));
    const people: Person[] = Array.from({ length: TEAM }, (_, id) => {
      const x = (START.c + 1 + (id % 4) * 3) * CELL + 20;
      const y = (START.r + 1 + Math.floor(id / 4) * 2) * CELL;
      return {
        id, hero: heroes[id] || rest.splice(rng.int(rest.length), 1)[0], live: live.includes(id), human: true, escaped: false,
        x, y, ox: x, oy: y, kx: 0, ky: 0, hp: 1, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0, walk: 0,
        lag: live.includes(id) ? 1 : LAG, gift: 0, busy: 0, hid: 0, run: 0, still: 0, air: WINGS, dx: 0, dy: 0, mode: 0, trail: [],
        aim: -Math.PI / 2, mx: 0, my: 0, gun: 'rifle', ammo: 30, reload: 0, cool: 0, item: null, used: false,
        turn: 0, down: 0, leap: 0, leapCd: 0, kills: 0, bites: 0,
        mind: { skill: rng.range(0.35, 1), sx: 0, sy: 0, post: -1, dx: 0, dy: 0, aim: -Math.PI / 2, fire: false, use: false, wait: rng.int(20) },
      };
    });
    this.s = {
      tick: 0, seed, rng: 0, next: 100, people, popups: [], walls: [], pals: [], slime: [],
      pickups: PICKUPS.map(([kind, c, r]) => ({ kind, x: c * CELL + 20, y: r * CELL + 20, back: 0 })),
      stage: 0, phase: 'run', done: 0, board: 0, crash: ROWS * CELL + 400, crashTo: ROWS * CELL + 400, crashIn: 0,
      owed: 0, lurked: 0, bridge: 0, first: false, escaped: 0,
    };
    for (const p of people) if (p.hero === 'bee') for (let n = 0; n < 2; n++) this.addPal('bee', p, p.x, p.y, 1e9, 1);
    this.aimAtGoal();
  }
  addPal(kind: Pal['kind'], p: Person, x: number, y: number, t: number, hp: number): void {
    this.s.pals.push({ id: this.s.next++, kind, owner: p.id, x, y, ox: x, oy: y, t, hp, cd: 0, face: 1 });
  }

  /** The state as text, and back. A guest who joins or falls behind gets this. */
  save(): string {
    this.s.rng = this.rng.state;
    return JSON.stringify(this.s);
  }
  static load(text: string): Sim {
    const sim = new Sim(0);
    sim.s = JSON.parse(text);
    sim.rng.state = sim.s.rng;
    const past = sim.s.stage;
    for (let i = 0; i < past; i++) sim.openGate(i);
    sim.openBridge(sim.s.bridge);
    sim.aimAtGoal();
    sim.scent();
    return sim;
  }

  // ---- the map ----------------------------------------------------------------
  cell(x: number, y: number): number {
    const c = Math.floor(x / CELL);
    const r = Math.floor(y / CELL);
    return c < 0 || r < 0 || c >= COLS || r >= ROWS ? WALL : this.grid[r * COLS + c];
  }
  free(x: number, y: number, r: number): boolean {
    return !this.cell(x - r, y - r) && !this.cell(x + r, y - r) && !this.cell(x - r, y + r) && !this.cell(x + r, y + r);
  }
  /** Whether somebody is above a block, which only wings can do. */
  over(x: number, y: number): boolean {
    return !!this.props[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)];
  }
  /** Like free, for somebody with wings: blocks do not count, walls and gates and gaps do. */
  private open(x: number, y: number, r: number): boolean {
    for (const [u, v] of [[-r, -r], [r, -r], [-r, r], [r, r]]) if (this.cell(x + u, y + v) && !this.over(x + u, y + v)) return false;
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
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return this.ray(a.x, a.y, (b.x - a.x) / d, (b.y - a.y) / d, d) >= d;
  }
  private put(q: Rect, v: number): void {
    for (let r = q.r; r < q.r + q.h; r++) for (let c = q.c; c < q.c + q.w; c++) this.grid[r * COLS + c] = v;
  }
  private openGate(i: number): void {
    const g = STAGES[i].gate;
    if (g) this.put(g, OPEN);
  }
  private openBridge(rows: number): void {
    this.s.bridge = rows;
    if (rows) this.put({ ...BRIDGE, r: BRIDGE.r + BRIDGE.h - rows, h: rows }, OPEN);
  }
  private aimAtGoal(): void {
    const [c, r] = mid(STAGES[this.s.stage].post);
    this.goal.fill(this.grid, [r * COLS + c]);
  }
  private scent(): void {
    this.scents.fill(this.grid, this.prey().map((p) => Math.floor(p.y / CELL) * COLS + Math.floor(p.x / CELL)));
  }
  private slide(b: Body, dx: number, dy: number, r: number, wings = false): void {
    const free = (x: number, y: number) => (wings ? this.open(x, y, r) : this.free(x, y, r));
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
      const d = Math.hypot(x - b.x, y - b.y);
      if (!this.cell(x, y) && d < best) { best = d; to = [x, y]; }
    }
    if (to) { b.x += (to[0] - b.x) * 0.3; b.y += (to[1] - b.y) * 0.3; }
  }

  humans(): Person[] {
    return this.s.people.filter((p) => p.human && !p.escaped);
  }
  /** Humans that a zombie can see and get hold of. */
  prey(): Person[] {
    return this.humans().filter((p) => !p.hid);
  }
  /** Everything a human may shoot at. */
  zombies(): Body[] {
    return [...this.s.people.filter((p) => !p.human && !p.turn && !p.down), ...this.s.popups];
  }
  /** The zombie that a gun should point at: the closest in sight, claws up first. */
  target(p: Person): Body | null {
    const range = GUNS[p.gun].range;
    let best: Body | null = null;
    let score = Infinity;
    for (const z of this.zombies()) {
      const d = Math.hypot(z.x - p.x, z.y - p.y);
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
    s.tick++;
    if (s.tick % 12 === 1) this.scent();
    for (const p of s.people) {
      p.ox = p.x; p.oy = p.y;
      if (p.escaped) continue;
      this.act(p, p.live ? inputs[p.id] || idle() : think(this, p));
    }
    for (const z of s.popups) { z.ox = z.x; z.oy = z.y; this.shamble(z); }
    pals(this);
    this.goo();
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
    return b.ice || b.daze ? 0 : (b.slow ? 0.62 : 1) * (b.mire ? 0.5 : 1);
  }

  private act(p: Person, i: Input): void {
    p.cool = Math.max(0, p.cool - DT);
    p.leapCd = Math.max(0, p.leapCd - DT);
    const pace = this.feel(p, 13);
    p.aim = i.aim;
    const press = i.use && !p.used;
    p.used = i.use;
    if (p.turn) {
      p.turn = Math.max(0, p.turn - DT);
      return;
    }
    if (p.down) {
      p.down = Math.max(0, p.down - DT);
      if (!p.down) p.hp = this.toughness();
      return;
    }
    const n = Math.max(1, Math.hypot(i.mx, i.my));
    p.mx = i.mx / n;
    p.my = i.my / n;
    if (p.human) {
      const g = GUNS[p.gun];
      const h = HEROES[p.hero];
      gift(this, p);
      const above = this.over(p.x, p.y);
      p.air = above ? Math.max(0, p.air - DT) : Math.min(WINGS, p.air + DT * 0.5);
      const wings = !!h.flies && (above ? p.air > 0 : p.air > WINGS / 2);
      if (p.busy && (p.hero === 'opossum' || p.hero === 'shark' || p.hero === 'frog')) {
        // Lying still, or on the way without a say in it.
        const v = p.hero === 'opossum' ? 0 : p.hero === 'shark' ? 620 : 460;
        this.slide(p, p.dx * v * DT, p.dy * v * DT, 13);
        return;
      }
      let v = HUMAN_SPEED * g.pace * pace * h.speed;
      if (p.hero === 'goat' && p.run > RAM.after) v *= RAM.speed;
      if (p.hero === 'crab') v *= 1 + 0.14 * Math.abs(p.mx);
      const [x, y] = [p.x, p.y];
      this.slide(p, p.mx * v * DT, p.my * v * DT, 13, wings);
      // Running against a wall is no run-up.
      if (Math.hypot(p.x - x, p.y - y) < 0.4) p.run = 0;
      p.walk += Math.hypot(p.mx, p.my) * DT;
      if (p.reload) {
        p.reload = Math.max(0, p.reload - DT);
        if (!p.reload) p.ammo = g.mag;
      } else if (!p.ammo || (i.reload && p.ammo < g.mag)) {
        p.reload = g.reload;
        this.events.push({ t: 'reload', id: p.id, x: p.x, y: p.y });
      } else if (i.fire && !p.cool) this.shoot(p, g);
      this.pick(p);
      if (press && p.item) this.useItem(p);
      return;
    }
    // A zombie: walks into people, and leaps.
    if (press && !p.leapCd && !p.leap && !p.ice && !p.daze) {
      p.leap = 0.34;
      p.leapCd = 4.5;
      const a = p.mx || p.my ? Math.atan2(p.my, p.mx) : p.aim;
      p.mx = Math.cos(a);
      p.my = Math.sin(a);
      p.kx += p.mx * 700;
      p.ky += p.my * 700;
      this.events.push({ t: 'leap', id: p.id, x: p.x, y: p.y });
    }
    p.leap = Math.max(0, p.leap - DT);
    const v = p.leap ? 0 : TURNED_SPEED * pace * (p.claw ? 0.55 : 1);
    this.slide(p, p.mx * v * DT, p.my * v * DT, 13);
    p.walk += Math.hypot(p.mx, p.my) * DT;
    this.scratch(p, 38, 0.22, p);
  }

  private shoot(p: Person, g: Gun): void {
    p.cool = 1 / g.rate / (p.hero === 'panda' && !p.mode ? 1.3 : 1);
    const dmg = g.dmg * HEROES[p.hero].dmg * (p.hero === 'panda' && p.mode ? 1.3 : p.hero === 'pig' ? 1 + Math.min(SAVINGS.most, p.kills * SAVINGS.each) : 1);
    p.ammo--;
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
      if (hit) this.hurt(hit, dmg, dx * g.push, dy * g.push, p);
    }
    this.events.push({ t: 'shot', x, y, to, gun: p.gun, id: p.id });
  }

  hurt(z: Body, dmg: number, kx: number, ky: number, by: Person): void {
    if (z.hp <= 0) return;
    const heavy = 'kind' in z && (z as Popup).kind === 2 ? 0.45 : 'kind' in z ? 1 : 0.62;
    z.kx += kx * heavy;
    z.ky += ky * heavy;
    const v = Math.hypot(z.kx, z.ky);
    if (v > 420) { z.kx *= 420 / v; z.ky *= 420 / v; }
    z.slow = 0.35;
    z.hp -= dmg * (z.mark ? 1.6 : 1);
    // A good shove also knocks a raised claw aside.
    if (z.claw && Math.hypot(z.kx, z.ky) > 150) { z.claw = 0; z.clawCd = 0.25; }
    this.events.push({ t: 'hit', x: z.x, y: z.y });
    if (z.hp > 0) return;
    by.kills++;
    if ('kind' in z) this.events.push({ t: 'pop', x: z.x, y: z.y, kind: (z as Popup).kind });
    else {
      (z as Person).down = 6;
      z.claw = 0;
      this.events.push({ t: 'floor', x: z.x, y: z.y });
    }
  }

  private pick(p: Person): void {
    for (const k of this.s.pickups) {
      if (k.back > this.s.tick || Math.abs(k.x - p.x) > 30 || Math.abs(k.y - p.y) > 30) continue;
      if (k.kind === 'freeze' || k.kind === 'wall') {
        if (p.item) continue;
        p.item = k.kind;
      } else {
        if (p.gun === k.kind) continue;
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
        const d = Math.hypot(z.x - p.x, z.y - p.y) || 1;
        if (d > 210) continue;
        z.ice = 3.2;
        z.claw = 0;
        z.kx += ((z.x - p.x) / d) * 260;
        z.ky += ((z.y - p.y) / d) * 260;
      }
      this.events.push({ t: 'freeze', id: p.id, x: p.x, y: p.y });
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
    const bait = this.s.pals.find((q) => q.kind !== 'bee' && Math.hypot(q.x - z.x, q.y - z.y) < reach);
    if (z.claw) {
      z.claw = Math.max(0, z.claw - DT);
      if (z.claw) return;
      z.clawCd = 0.5;
      this.events.push({ t: 'claw', id: z.id, x: z.x, y: z.y });
      if (bait) { bait.hp--; return; }
      for (const h of this.prey()) if (Math.hypot(h.x - z.x, h.y - z.y) < reach + 6) {
        if (dodges(this, h)) return;
        if (by) by.bites++;
        this.turn(h, by ? by.id : -1, 'claw');
        // One bite at a time: a popup is used up by it, a teammate needs a moment.
        if (by) { z.clawCd = 2.5; z.slow = 1.6; } else z.hp = 0;
        return;
      }
      return;
    }
    if (z.clawCd) return;
    if (bait || this.prey().some((h) => Math.hypot(h.x - z.x, h.y - z.y) < reach)) z.claw = wind;
  }

  private toughness(): number {
    return TURNED_HP * Math.max(0.16, (this.humans().length / (TEAM - 1)) ** 1.6);
  }

  private turn(p: Person, by: number, how: 'claw' | 'crash' | 'first'): void {
    if (!p.human || p.escaped) return;
    p.human = false;
    p.turn = 2.2;
    p.hp = this.toughness();
    p.reload = p.cool = p.claw = p.gift = p.busy = p.hid = p.daze = p.mire = p.mark = 0;
    p.trail = [];
    p.leapCd = 2.5;
    p.item = null;
    this.events.push({ t: 'turned', id: p.id, by, how });
    // Turning gives off a shock that stuns the zombies around. It gives the others a moment to get
    // away; without it the first hole in the line ends the round for everybody.
    if (how === 'claw') for (const z of this.zombies()) {
      const d = Math.hypot(z.x - p.x, z.y - p.y) || 1;
      if (d > SHOCK) continue;
      z.ice = Math.max(z.ice, 1.8);
      z.claw = 0;
      z.kx += ((z.x - p.x) / d) * 380;
      z.ky += ((z.y - p.y) / d) * 380;
    }
  }

  /** Which way a zombie at this place should walk to reach a human. */
  hunt(z: Body): [number, number] {
    let near: { x: number; y: number } | null = null;
    let d = 230;
    for (const q of this.s.pals) {
      const e = Math.hypot(q.x - z.x, q.y - z.y) * 0.5;
      if (q.kind !== 'bee' && e < 135 && e < d) { d = e; near = q; }
    }
    for (const h of this.prey()) {
      const e = Math.hypot(h.x - z.x, h.y - z.y);
      if (e < d) { d = e; near = h; }
    }
    if (near && this.sees(z, near)) {
      const e = Math.hypot(near.x - z.x, near.y - z.y) || 1;
      return [(near.x - z.x) / e, (near.y - z.y) / e];
    }
    return this.along(this.scents, z.x, z.y);
  }
  /** One step down a field, towards the middle of the best neighbouring cell. */
  along(f: Field, x: number, y: number): [number, number] {
    const c = Math.floor(x / CELL);
    const r = Math.floor(y / CELL);
    let best = f.d[r * COLS + c];
    let to: [number, number] = [0, 0];
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      if (!u && !v) continue;
      if (u && v && (this.grid[r * COLS + c + u] || this.grid[(r + v) * COLS + c])) continue;
      const k = f.d[(r + v) * COLS + c + u];
      if (k < best) { best = k; to = [(c + u) * CELL + 20 - x, (r + v) * CELL + 20 - y]; }
    }
    const n = Math.hypot(to[0], to[1]) || 1;
    return [to[0] / n, to[1] / n];
  }

  private shamble(z: Popup): void {
    const k = POPUPS[z.kind];
    const pace = this.feel(z, 13);
    this.scratch(z, k.r + 22, z.kind === 1 ? 0.32 : 0.42, null);
    if (!pace || z.claw) return;
    const [dx, dy] = this.hunt(z);
    const v = k.speed * pace;
    this.slide(z, dx * v * DT, dy * v * DT, 13);
    z.walk += DT * pace;
    if (Math.abs(dx) > 0.2) z.face = Math.sign(dx);
  }

  /** Slime and webs. */
  private goo(): void {
    const s = this.s;
    if (!s.slime.length) return;
    for (const q of s.slime) q.t -= DT;
    s.slime = s.slime.filter((q) => q.t > 0);
    for (const z of this.zombies()) for (const q of s.slime) {
      const r = q.web ? 66 : 26;
      if (Math.abs(z.x - q.x) > r || Math.abs(z.y - q.y) > r) continue;
      z.mire = Math.max(z.mire, 0.4);
      if (q.web) z.slow = 0.3;
      break;
    }
  }

  /** Keeps bodies from standing in each other, and zombies out of a wall of fire. */
  private crowd(): void {
    const all: Body[] = [...this.s.people.filter((p) => !p.escaped && !p.down), ...this.s.popups];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (Math.abs(dx) > 26 || Math.abs(dy) > 26) continue;
      const d = Math.hypot(dx, dy) || 0.01;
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
    if (!s.first && s.tick >= FUSE * HZ) {
      s.first = true;
      // Never a player: the first one to turn has the longest wait.
      const pool = s.people.filter((p) => !p.live && p.human);
      const pickFrom = pool.length ? pool : this.humans();
      this.turn(this.rng.pick(pickFrom), -1, 'first');
    }
    const st = STAGES[s.stage];
    const alive = this.humans();
    if (s.phase === 'run' && alive.some((p) => has(st.zone, p.x, p.y))) {
      s.phase = 'hold';
      s.done = 0;
      this.events.push({ t: 'hold', stage: s.stage });
    } else if (s.phase === 'hold') {
      let pace = 1;
      if (st.kind === 'captcha') {
        const inside = alive.filter((p) => Math.hypot(p.x - CAPTCHA.x, p.y - CAPTCHA.y) < CAPTCHA.r).length;
        pace = inside ? 0.45 + 0.55 * Math.min(1, inside / Math.max(1, alive.length * 0.6)) : 0;
      }
      s.done = Math.min(1, s.done + (pace * DT) / st.time);
      if (st.kind === 'bridge') {
        const rows = Math.floor(s.done * BRIDGE.h + 1e-6);
        if (rows > s.bridge) this.openBridge(rows);
      }
      if (s.done >= 1) this.passed();
    } else if (s.phase === 'board') {
      s.board -= DT;
      if (s.board <= 0) {
        for (const p of alive) if (Math.hypot(p.x - PAD.x, p.y - PAD.y) < PAD.r) { p.escaped = true; s.escaped++; }
        this.end();
        return;
      }
    }
    this.climb();
    this.spawn(alive);
    if (s.first && !this.humans().length) this.end();
  }

  private passed(): void {
    const s = this.s;
    const st = STAGES[s.stage];
    s.crashTo = (st.crash + 1) * CELL;
    s.crashIn = 9;
    if (st.kind === 'lift') {
      s.phase = 'board';
      s.board = BOARDING;
      this.events.push({ t: 'board', stage: s.stage });
      return;
    }
    this.events.push({ t: 'open', stage: s.stage });
    this.openGate(s.stage);
    s.crash = Math.min(s.crash, (st.zone.r + st.zone.h + 12) * CELL);
    s.stage++;
    s.phase = 'run';
    s.done = 0;
    this.aimAtGoal();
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
      const v = this.vent();
      p.x = p.ox = v[0] + this.rng.range(-10, 10);
      p.y = p.oy = v[1] + this.rng.range(-10, 10);
      p.kx = p.ky = 0;
    }
    for (const z of s.popups) if (z.y > s.crash) z.hp = 0;
  }

  /** A place to come up: one of the vents of this stage, out of reach of any human. */
  private vent(): [number, number] {
    const s = this.s;
    const done = s.phase === 'board' ? 1 : s.phase === 'hold' ? s.done : 0;
    const list = STAGES[s.stage].vents.filter((v) => done >= v[2]).map(([c, r]): [number, number] => [c * CELL + 20, r * CELL + 20]).filter((v) => v[1] < s.crash - 30);
    const gap = (v: [number, number]) => Math.min(...this.humans().map((h) => Math.hypot(h.x - v[0], h.y - v[1])));
    const far = list.filter((v) => gap(v) > 260);
    if (far.length) return this.rng.pick(far);
    return list.sort((a, b) => gap(b) - gap(a))[0] || [STAGES[s.stage].vents[0][0] * CELL + 20, STAGES[s.stage].vents[0][1] * CELL + 20];
  }

  private popup(x: number, y: number): void {
    const n = this.rng.next();
    const hard = this.s.stage;
    const kind = n < 0.08 + hard * 0.02 ? 2 : n < 0.2 + hard * 0.06 ? 1 : 0;
    this.s.popups.push({ id: this.s.next++, kind, face: 1, x, y, ox: x, oy: y, kx: 0, ky: 0, hp: POPUPS[kind].hp, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0.4, walk: this.rng.next() });
  }

  private spawn(alive: Person[]): void {
    const s = this.s;
    const st = STAGES[s.stage];
    if (s.first && s.lurked <= s.stage) {
      for (const [c, r] of LURKERS[s.stage]) {
        const x = c * CELL + 20;
        const y = r * CELL + 20;
        if (alive.every((h) => Math.hypot(h.x - x, h.y - y) > 300)) this.popup(x, y);
      }
      s.lurked = s.stage + 1;
    }
    if (s.phase === 'run') return;
    // Fewer people left to shoot, fewer popups to shoot at.
    const few = 0.12 + 0.88 * Math.min(1, alive.length / 11) ** 1.4;
    s.owed += this.tide * st.rate * few * (0.7 + 0.6 * s.done) * DT;
    if (s.owed < 1) return;
    s.owed -= 1;
    if (s.popups.length >= this.tide * st.cap * few) return;
    const v = this.vent();
    this.popup(v[0] + this.rng.range(-8, 8), v[1] + this.rng.range(-8, 8));
  }

  private end(): void {
    this.s.phase = 'over';
    this.events.push({ t: 'over' });
  }
}
