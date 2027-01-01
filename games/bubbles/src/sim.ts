// The rules: up to eight on a field of tiles, bubbles that go off in four directions, hanging and helping, tools, and
// fetching attachments. No picture and no sound in here. Everybody, the computer too, acts only through an Input,
// chance comes from the seed alone and the state is plain data, so that a host can run it for others later.
import { Rng } from '../../../shared/engine';
import { think, type Mind } from './bots';
import { BACK, BASE, BELT, CAST, CLOSE, COLS, COOL, DIRECT, EXTRA, FASTER, FIRST, FLAME, FLOOR, FOLD, FUSE, GHOST, HANG, HAUL, HELD, HOME1, HOME2, HZ, ITEMS, LEFT, LINK1, LINK2, MATE, MOST, MUTE, ODDS, PHOTO, PLANS, POP, POPS, QUIET, RIGHT, ROUND, ROUNDS, ROWS, SAFE, SHUT, SLIDE, SPIRAL, SKILLS, TORN, TOUCH, WALK, WARN, WINS, hard, isTool, lay, mayTake, soft, type HeroId, type Item, type Mode, type Sides, type Skill, type Tool } from './data';
import { hyp } from '../../../shared/content/hyp';

/** `x` and `y` say where to, both for "whichever way is open". The other two count when they go down. */
export interface Input { x: number; y: number; drop: boolean; use: boolean }
export const idle = (): Input => ({ x: 0, y: 0, drop: false, use: false });

export interface Person {
  id: number; hero: HeroId; team: number; skill: Skill;
  /** In fields, the middle of the first is 0.5. */
  x: number; y: number;
  /** 0 down, 1 right, 2 left, 3 up. */
  dir: number; walk: number; moving: boolean;
  more: number; far: number; fast: number; push: boolean; tool: Tool | '';
  /** Seconds left of each. `gone` counts until one comes back, -1 for not at all. */
  hang: number; safe: number; mute: number; out: boolean; gone: number;
  /** Seconds until the skill is there again, and unseen for. */
  cool: number; ghost: number; /** Where one was, for the last seconds. */ trail: [number, number][];
  by: number; load: boolean; /** Seconds spent at the other folder, until it lets go of one. */ pull: number; linked: boolean;
  hits: number; helps: number; goods: number;
  held: { drop: boolean; use: boolean };
  mind: Mind | null;
}
export interface Bubble { id: number; by: number; team: number; x: number; y: number; vx: number; vy: number; far: number; t: number; held: boolean; /** The one way it goes, as in WAYS, or -1 for all. */ only: number }
/** Messages in the air: which fields, whose, for how long still. */
export interface Flame { cell: number; by: number; team: number; t: number }
export interface Thing { cell: number; kind: Item; t: number }
export interface Pack { cell: number; /** From whose folder. */ team: number }
export interface Setup { seed: number; mode: Mode; sides: Sides; map: number; level: number; hero: HeroId; skill: Skill; /** With friends: everybody who is not the computer, and how good the computer is on the first side. */ people?: { id: number; hero: HeroId; skill: Skill }[]; mates?: number }
export interface State {
  tick: number; rng: number; phase: 'count' | 'play' | 'between' | 'over'; wait: number;
  round: number; wins: number[]; won: number; clock: number; shut: number; map: number; next: number; gift: number;
  grid: number[]; people: Person[]; bubbles: Bubble[]; flames: Flame[]; things: Thing[]; packs: Pack[]; pops: { cell: number; t: number }[]; goods: number[];
}
export type GameEvent =
  | { e: 'count'; n: number } | { e: 'drop' | 'use' | 'link' | 'load' | 'freed' | 'back'; id: number; x: number; y: number }
  | { e: 'skill'; id: number; kind: Skill; x: number; y: number; toX: number; toY: number }
  | { e: 'send'; x: number; y: number; arms: [number, number, number, number]; team: number; by: number }
  | { e: 'box' | 'closed'; cell: number; was: number } | { e: 'item'; id: number; kind: Item; x: number; y: number } | { e: 'burnt'; cell: number }
  | { e: 'hung' | 'out'; id: number; by: number; x: number; y: number } | { e: 'push'; id: number; x: number; y: number }
  | { e: 'score'; id: number; team: number } | { e: 'saved'; cell: number } | { e: 'closing' } | { e: 'round'; team: number } | { e: 'over'; team: number };

export const cellOf = (x: number, y: number): number => Math.floor(y) * COLS + Math.floor(x);
export const WAYS: [number, number][] = [[0, 1], [1, 0], [-1, 0], [0, -1]];
export const HOMES = [HOME1, HOME2];

export class Sim {
  s: State;
  events: GameEvent[] = [];
  readonly teams: number;
  private rng: Rng;

  /** `alone` lets the computer play the first one too, with a level of its own. */
  constructor(readonly set: Setup, readonly alone = -1, state?: State) {
    this.rng = new Rng(state ? state.rng : set.seed);
    const solo = set.sides === 'solo' && set.mode === 'clear';
    const n = set.sides === 'two' ? 4 : 8;
    this.teams = solo ? 8 : 2;
    if (state) { this.s = state; return; }
    const friends = new Map((set.people ?? [{ id: 0, hero: set.hero, skill: set.skill }]).map((p) => [p.id, p])), taken = [...friends.values()];
    const others = this.rng.shuffle(CAST.filter((h) => !taken.some((p) => p.hero === h)));
    const own = taken.some((p) => p.skill && mayTake(p.skill, solo));
    const pool = SKILLS.filter((k) => k && mayTake(k, solo));
    const people = Array.from({ length: n }, (_, id): Person => ({
      id, hero: friends.get(id)?.hero ?? others[id - 1 < 0 ? others.length - 1 : id - 1], team: solo ? id : id < n / 2 ? 0 : 1, skill: friends.has(id) ? (mayTake(friends.get(id)!.skill, solo) ? friends.get(id)!.skill : '') : own ? this.rng.pick(pool) : '', x: 0, y: 0, dir: 0, walk: 0, moving: false,
      more: 1, far: 2, fast: 0, push: false, tool: '', hang: 0, safe: 0, mute: 0, out: false, gone: -1, cool: 0, ghost: 0, trail: [], by: -1, load: false, pull: 0, linked: false,
      hits: 0, helps: 0, goods: 0, held: { drop: false, use: false }, mind: !friends.has(id) || alone >= 0 ? { level: !id && alone >= 0 ? alone : solo || id >= n / 2 ? set.level : set.mates ?? MATE, wait: 0, path: [], goal: '', act: '' } : null,
    }));
    this.s = { tick: 0, rng: 0, phase: 'count', wait: 3 * HZ, round: 0, wins: new Array(this.teams).fill(0), won: -1, clock: 0, shut: 0, map: 0, next: 0, gift: 0, grid: [], people, bubbles: [], flames: [], things: [], packs: [], pops: [], goods: [0, 0] };
    this.begin();
    this.s.rng = this.rng.state;
  }
  static from(set: Setup, text: string, alone = -1): Sim { return new Sim(set, alone, JSON.parse(text) as State); }
  load(s: State): void { this.s = s; this.rng.state = s.rng; }
  /** Somebody has gone, and the computer goes on for them. */
  leave(id: number): void { this.s.people[id].mind = { level: MATE, wait: 0, path: [], goal: '', act: '' }; }
  get plan() { return PLANS[this.s.map]; }

  private begin(): void {
    const { s, set } = this;
    s.round++;
    // By chance, but never the same one twice in a row.
    s.map = set.map >= 0 ? set.map : s.round === 1 ? this.rng.int(PLANS.length) : (s.map + 1 + this.rng.int(PLANS.length - 1)) % PLANS.length;
    const { grid } = lay(this.plan);
    if (set.mode === 'clear') grid.forEach((v, i) => { if (v === HOME1 || v === HOME2) grid[i] = FLOOR; });
    Object.assign(s, { grid, phase: 'count', wait: 3 * HZ, won: -1, clock: 0, shut: 0, gift: 0, bubbles: [], flames: [], things: [], packs: [], pops: [], goods: [0, 0] });
    for (const p of s.people) this.place(p, true);
  }
  /** Where somebody begins, or comes back. */
  private place(p: Person, fresh: boolean): void {
    const { starts } = lay(this.plan);
    const all = this.teams > 2 ? [starts[0][0], starts[1][3], starts[1][0], starts[0][3], starts[0][1], starts[1][2], starts[1][1], starts[0][2]] : starts[p.team];
    const k = this.teams > 2 ? p.id : p.id % (this.s.people.length / 2);
    const cell = all[this.teams > 2 || this.s.people.length > 4 ? k : [0, 3][k]];
    p.x = (cell % COLS) + 0.5; p.y = Math.floor(cell / COLS) + 0.5;
    if (fresh) { Object.assign(p, this.first(p)); p.push = p.skill === 'push'; p.tool = ''; p.cool = FIRST[p.skill] ?? 0; }
    p.hang = 0; p.safe = fresh ? 0 : 2; p.mute = 0; p.out = false; p.gone = -1; p.load = false; p.pull = 0; p.linked = false; p.moving = false; p.ghost = 0; p.trail = [];
    p.dir = p.x < COLS / 2 ? 1 : 2;
    if (p.mind) { p.mind.path = []; p.mind.goal = ''; p.mind.act = ''; p.mind.wait = this.rng.int(20); }
  }

  /** How far, how many and how fast at the beginning. */
  private first(p: Person): { more: number; far: number; fast: number } {
    const all = { ...BASE };
    if (p.skill === 'more' || p.skill === 'far' || p.skill === 'fast') all[p.skill] += EXTRA[p.skill];
    return all;
  }

  // ---- what is where -----------------------------------------------------------------------------
  at(c: number, r: number): number { return c < 0 || r < 0 || c >= COLS || r >= ROWS ? SHUT : this.s.grid[r * COLS + c]; }
  bubbleAt(cell: number): Bubble | undefined { return this.s.bubbles.find((b) => cellOf(b.x, b.y) === cell); }
  blocked(c: number, r: number): boolean { const v = this.at(c, r); return hard(v) || soft(v) || !!this.bubbleAt(r * COLS + c); }
  /** Whether somebody can still do something. */
  up(p: Person): boolean { return !p.out && (!p.hang || this.again(p)); }
  /** Whether they can free themselves. */
  again(p: Person): boolean { return p.tool === 'redo' || (p.skill === 'redo' && !p.cool); }
  speed(p: Person): number { return (WALK + FASTER * p.fast) * (p.load ? HAUL.slow : 1); }
  /** Whether that one cannot be seen by the other's team. */
  hidden(p: Person, from: Person): boolean {
    if (p.team === from.team || p.hang || p.load) return false;
    if (p.ghost) return true;
    if (this.s.grid[cellOf(p.x, p.y)] !== FOLD) return false;
    return !this.s.people.some((q) => q.team === from.team && !q.out && hyp(q.x - p.x, q.y - p.y) < 1.8);
  }
  /** How far the messages of a bubble get: left, right, up, down. */
  arms(cell: number, far: number, only = -1): [number, number, number, number] {
    const c = cell % COLS, r = Math.floor(cell / COLS);
    return ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).map(([dx, dy]) => {
      if (only >= 0 && (WAYS[only][0] !== dx || WAYS[only][1] !== dy)) return 0;
      for (let n = 1; n <= far; n++) {
        const v = this.at(c + dx * n, r + dy * n);
        if (hard(v)) return n - 1;
        if (soft(v)) return n;
      }
      return far;
    }) as [number, number, number, number];
  }
  reach(cell: number, far: number, only = -1): number[] {
    const [l, r, u, d] = this.arms(cell, far, only), out = [cell];
    for (let n = 1; n <= l; n++) out.push(cell - n);
    for (let n = 1; n <= r; n++) out.push(cell + n);
    for (let n = 1; n <= u; n++) out.push(cell - n * COLS);
    for (let n = 1; n <= d; n++) out.push(cell + n * COLS);
    return out;
  }

  // ---- a step ----------------------------------------------------------------------------------------
  step(inputs: Record<number, Input> = {}): void {
    const { s } = this;
    this.events = [];
    this.rng.state = s.rng;
    s.tick++;
    if (s.phase === 'count') {
      if (s.wait % HZ === 0) this.events.push({ e: 'count', n: s.wait / HZ });
      if (--s.wait < 0) { s.phase = 'play'; this.events.push({ e: 'count', n: 0 }); }
    } else if (s.phase === 'between') {
      if (--s.wait <= 0) this.begin();
    } else if (s.phase === 'play') this.play(inputs);
    s.rng = this.rng.state;
  }
  private play(inputs: Record<number, Input>): void {
    const { s } = this;
    const dt = 1 / HZ;
    s.clock++;
    // First all make up their minds, then all move, so that nobody knows more than the others.
    const all = s.people.map((p) => (p.out || p.hang ? inputs[p.id] ?? (p.mind && p.hang ? think(this, p, this.rng) : idle()) : inputs[p.id] ?? (p.mind ? think(this, p, this.rng) : idle())));
    for (const p of s.people) this.act(p, all[p.id], dt);
    this.roll(dt);
    this.burn(dt);
    this.fade(dt);
    this.close();
    if (this.set.mode === 'haul') this.haul(dt);
    this.judge();
  }

  private act(p: Person, i: Input, dt: number): void {
    const { s } = this;
    const drop = i.drop && !p.held.drop, use = i.use && !p.held.use;
    p.held = { drop: i.drop, use: i.use };
    p.moving = false;
    if (p.out) return;
    p.safe = Math.max(0, p.safe - dt);
    p.mute = Math.max(0, p.mute - dt);
    p.cool = Math.max(0, p.cool - dt);
    p.ghost = Math.max(0, p.ghost - dt);
    if (s.clock % 6 === 0) { p.trail.push([p.x, p.y]); if (p.trail.length > BACK * 10) p.trail.shift(); }
    if (p.hang) {
      p.hang = Math.max(0, p.hang - dt);
      if (use && this.again(p)) { if (p.tool === 'redo') p.tool = ''; else p.cool = COOL.redo!; this.events.push({ e: 'use', id: p.id, x: p.x, y: p.y }); this.free(p, -1); return; }
      if (!p.hang) return this.lose(p);
      for (const q of s.people) {
        if (q === p || q.out || q.hang || hyp(q.x - p.x, q.y - p.y) > TOUCH) continue;
        if (q.team === p.team) { q.helps++; return this.free(p, q.id); }
        p.by = q.id;
        return this.lose(p);
      }
      return;
    }
    const mine = s.grid[cellOf(p.x, p.y)];
    if (mine === RIGHT || mine === LEFT) this.go(p, mine === RIGHT ? 1 : -1, 0, BELT * dt, true);
    const x = Math.sign(i.x), y = Math.sign(i.y);
    if (x || y) {
      p.moving = true;
      p.walk += this.speed(p) * dt;
      const far = this.speed(p) * dt;
      if (x && y) {
        // Two ways at once: round the corner if it is there, else on along the way.
        const across = p.dir === 1 || p.dir === 2;
        const turn: [number, number] = across ? [0, y] : [x, 0], on: [number, number] = across ? [x, 0] : [0, y];
        if (!(this.free4(p, ...turn) && this.go(p, ...turn, far))) this.go(p, ...on, far) || this.go(p, ...turn, far);
      } else this.go(p, x, y, far);
    }
    const cell = cellOf(p.x, p.y);
    this.links(p, cell);
    this.take(p, cell);
    if (drop) this.drop(p, false);
    if (use) this.use(p);
  }
  /** Whether the way there is open right from where one stands, or nearly. */
  private free4(p: Person, dx: number, dy: number): boolean {
    const c = Math.floor(p.x), r = Math.floor(p.y);
    const off = dx ? p.y - r - 0.5 : p.x - c - 0.5;
    return !this.blocked(c + dx, r + dy) && Math.abs(off) < 0.36;
  }
  /** Walks along one way. Whoever is a little beside an opening is led into it. */
  private go(p: Person, dx: number, dy: number, far: number, belt = false): boolean {
    if (!belt) p.dir = dx > 0 ? 1 : dx < 0 ? 2 : dy > 0 ? 0 : 3;
    const c = Math.floor(p.x), r = Math.floor(p.y), d = dx || dy;
    let along = dx ? p.x : p.y, side = dx ? p.y : p.x;
    const mid = (dx ? c : r) + 0.5, lane = (dx ? r : c) + 0.5;
    const off = side - lane, to = Math.sign(off);
    const was = along + side * 1000;
    const shut = (n: number) => (dx ? this.blocked(c + d, r + n) : this.blocked(c + n, r + d));
    const before = (mid - along) * d;
    let left = far;
    if (before > 0) { const q = Math.min(left, before); along += q * d; left -= q; }
    if (left > 0) {
      if (!shut(0)) {
        if (Math.abs(off) > 1e-6 && shut(to)) { const q = Math.min(left, Math.abs(off)); side -= q * to; left -= q; }
        along += left * d;
      } else {
        const beside = to && (dx ? !this.blocked(c, r + to) : !this.blocked(c + to, r));
        if (!belt && beside && Math.abs(off) > 0.14 && !shut(to)) side += to * Math.min(left, 1 - Math.abs(off));
        else if (!belt && p.push && before > -0.2) this.shove(p, c + dx, r + dy, dx, dy);
      }
    }
    if (dx) { p.x = along; p.y = side; } else { p.y = along; p.x = side; }
    return Math.abs(along + side * 1000 - was) > 1e-7;
  }
  private shove(p: Person, c: number, r: number, dx: number, dy: number): void {
    const b = this.bubbleAt(r * COLS + c);
    if (!b || b.vx || b.vy || this.blocked(c + dx, r + dy) || this.someone(c + dx, r + dy)) return;
    b.vx = dx * SLIDE; b.vy = dy * SLIDE;
    this.events.push({ e: 'push', id: p.id, x: b.x, y: b.y });
  }
  private someone(c: number, r: number): boolean { return this.s.people.some((q) => !q.out && Math.floor(q.x) === c && Math.floor(q.y) === r); }
  private links(p: Person, cell: number): void {
    const v = this.s.grid[cell];
    if (v !== LINK1 && v !== LINK2) { p.linked = false; return; }
    const c = cell % COLS, r = Math.floor(cell / COLS);
    if (p.linked || hyp(p.x - c - 0.5, p.y - r - 0.5) > 0.3) return;
    const to = this.s.grid.findIndex((w, i) => w === v && i !== cell);
    // Not onto a bubble, and not when the other end is gone.
    if (to < 0 || this.bubbleAt(to)) return;
    p.linked = true;
    p.x = (to % COLS) + 0.5; p.y = Math.floor(to / COLS) + 0.5;
    if (p.mind) p.mind.path = [];
    this.events.push({ e: 'link', id: p.id, x: p.x, y: p.y });
  }
  take(p: Person, cell: number): void {
    const { s } = this;
    const n = s.things.findIndex((t) => t.cell === cell);
    if (n < 0) return;
    const { kind } = s.things[n];
    if (isTool(kind)) { if (p.tool) return; p.tool = kind; } else if (kind === 'push') p.push = true;
    else p[kind] = Math.min(MOST[kind], p[kind] + 1);
    s.things.splice(n, 1);
    this.events.push({ e: 'item', id: p.id, kind, x: p.x, y: p.y });
  }
  private drop(p: Person, held: boolean, only = -1): boolean {
    const { s } = this;
    const cell = cellOf(p.x, p.y), v = s.grid[cell];
    if (p.load || v === HOME1 || v === HOME2 || v === LINK1 || v === LINK2 || this.bubbleAt(cell) || s.bubbles.filter((b) => b.by === p.id).length >= p.more) return false;
    s.bubbles.push({ id: s.next++, by: p.id, team: p.team, x: (cell % COLS) + 0.5, y: Math.floor(cell / COLS) + 0.5, vx: 0, vy: 0, far: p.far + (only < 0 ? 0 : DIRECT), t: held ? HELD : FUSE, held, only });
    p.ghost = 0;
    this.events.push({ e: 'drop', id: p.id, x: p.x, y: p.y });
    return true;
  }
  private use(p: Person): void {
    const waits = this.s.bubbles.find((b) => b.by === p.id && b.held);
    if (waits) { waits.t = 0; waits.held = false; return; }
    if (p.tool === 'timer') { if (!this.drop(p, true)) return; } else if (p.tool === 'mute') p.mute = MUTE;
    else return this.trick(p);
    p.tool = '';
    this.events.push({ e: 'use', id: p.id, x: p.x, y: p.y });
  }
  /** What one took along, when nothing one found comes first. */
  private trick(p: Person): void {
    const { s } = this;
    if (p.cool || !p.skill || !COOL[p.skill]) return;
    const [x, y] = [p.x, p.y];
    let to: [number, number] = [x, y];
    if (p.skill === 'mute') p.mute = QUIET;
    else if (p.skill === 'ghost') { if (p.load) return; p.ghost = GHOST; } else if (p.skill === 'undo') {
      const b = this.latest(p);
      if (!b) return;
      s.bubbles.splice(s.bubbles.indexOf(b), 1);
      to = [b.x, b.y];
    } else if (p.skill === 'direct') { if (!this.drop(p, false, p.dir)) return; } else if (p.skill === 'popup') {
      const i = this.front(p);
      if (i < 0) return;
      s.grid[i] = POP; s.pops.push({ cell: i, t: POPS });
      to = [(i % COLS) + 0.5, Math.floor(i / COLS) + 0.5];
    } else if (p.skill === 'step' || p.skill === 'jump') {
      const i = p.skill === 'step' ? this.past(p) : this.over(p, p.dir);
      if (i < 0 || p.load) return;
      to = [(i % COLS) + 0.5, Math.floor(i / COLS) + 0.5];
      [p.x, p.y] = to; p.linked = true; p.trail = []; p.pull = 0;
      if (p.mind) p.mind.path = [];
    } else return;
    p.cool = COOL[p.skill]!;
    this.events.push({ e: 'skill', id: p.id, kind: p.skill, x, y, toX: to[0], toY: to[1] });
  }
  /** One's own bubble that was dropped last. */
  latest(p: Person): Bubble | undefined { return this.s.bubbles.filter((b) => b.by === p.id).at(-1); }
  /** The field in front for a pop-up, or -1. */
  front(p: Person, dir = p.dir): number {
    const c = Math.floor(p.x) + WAYS[dir][0], r = Math.floor(p.y) + WAYS[dir][1];
    return this.at(c, r) !== FLOOR || !this.bare(r * COLS + c) || this.someone(c, r) ? -1 : r * COLS + c;
  }
  /** Where one was a few seconds ago, or a little later when that is shut now. */
  past(p: Person): number {
    for (const [x, y] of p.trail) if (hyp(x - p.x, y - p.y) > 0.9 && !this.blocked(Math.floor(x), Math.floor(y))) return cellOf(x, y);
    return -1;
  }
  /** The field behind the one thing in the way, or -1. */
  over(p: Person, dir: number): number {
    const [dx, dy] = WAYS[dir], c = Math.floor(p.x), r = Math.floor(p.y);
    return this.at(c + dx * 2, r + dy * 2) === SHUT || !this.blocked(c + dx, r + dy) || this.blocked(c + dx * 2, r + dy * 2) ? -1 : (r + dy * 2) * COLS + c + dx * 2;
  }
  private fade(dt: number): void {
    const { s } = this;
    for (const q of s.pops) q.t -= dt;
    for (const q of s.pops) if (q.t <= 0 && s.grid[q.cell] === POP) s.grid[q.cell] = FLOOR;
    s.pops = s.pops.filter((q) => q.t > 0 && s.grid[q.cell] === POP);
  }
  private free(p: Person, by: number): void {
    p.hang = 0; p.safe = SAFE; p.by = -1;
    if (p.mind) p.mind.path = [];
    this.events.push({ e: 'freed', id: p.id, x: p.x, y: p.y });
    void by;
  }
  private lose(p: Person): void {
    const { s } = this;
    p.out = true; p.hang = 0; p.moving = false;
    if (p.by >= 0 && s.people[p.by].team !== p.team) s.people[p.by].hits++;
    this.events.push({ e: 'out', id: p.id, by: p.by, x: p.x, y: p.y });
    this.unload(p);
    // Half of what they had lies about for the others.
    const from = this.first(p);
    const lost: Item[] = [];
    for (const k of ['more', 'far', 'fast'] as const) { const n = Math.ceil((p[k] - from[k]) / 2); for (let i = 0; i < n; i++) lost.push(k); p[k] -= Math.max(0, n); }
    if (p.push && p.skill !== 'push') { lost.push('push'); p.push = false; }
    p.tool = '';
    const near = s.grid.map((v, i) => i).filter((i) => this.bare(i)).map((i) => [i, hyp((i % COLS) + 0.5 - p.x, Math.floor(i / COLS) + 0.5 - p.y) + this.rng.next()] as const).sort((a, b) => a[1] - b[1]);
    this.rng.shuffle(lost).slice(0, 6).forEach((kind, i) => { if (near[i]) s.things.push({ cell: near[i][0], kind, t: s.tick }); });
    if (this.set.mode === 'haul') p.gone = HAUL.back;
  }
  private bare(i: number): boolean { return this.s.grid[i] === FLOOR && !this.s.things.some((t) => t.cell === i) && !this.bubbleAt(i) && !this.s.packs.some((q) => q.cell === i); }
  private unload(p: Person): void {
    if (!p.load) return;
    p.load = false;
    this.s.packs.push({ cell: cellOf(p.x, p.y), team: 1 - p.team });
  }

  // ---- bubbles and messages --------------------------------------------------------------------------
  private roll(dt: number): void {
    for (const b of this.s.bubbles) {
      b.t -= dt;
      const v = this.s.grid[cellOf(b.x, b.y)];
      if (!b.vx && !b.vy) continue;
      const dx = Math.sign(b.vx), dy = Math.sign(b.vy);
      const c = Math.floor(b.x), r = Math.floor(b.y);
      const before = dx ? (c + 0.5 - b.x) * dx : (r + 0.5 - b.y) * dy;
      const step = SLIDE * dt;
      if (before <= step && before > -1e-6 && (this.blocked(c + dx, r + dy) || this.someone(c + dx, r + dy) || v === HOME1)) { b.x = c + 0.5; b.y = r + 0.5; b.vx = b.vy = 0; } else { b.x += dx * step; b.y += dy * step; }
    }
  }
  private burn(dt: number): void {
    const { s } = this;
    for (const f of s.flames) f.t -= dt;
    s.flames = s.flames.filter((f) => f.t > 0);
    const hot = new Set(s.flames.map((f) => f.cell));
    const due = s.bubbles.filter((b) => b.t <= 0 || hot.has(cellOf(b.x, b.y)));
    const broken = new Map<number, number>();
    for (let n = 0; n < due.length; n++) {
      const b = due[n], cell = cellOf(b.x, b.y);
      const arms = this.arms(cell, b.far, b.only);
      this.events.push({ e: 'send', x: (cell % COLS) + 0.5, y: Math.floor(cell / COLS) + 0.5, arms, team: b.team, by: b.by });
      for (const i of this.reach(cell, b.far, b.only)) {
        if (soft(s.grid[i])) { broken.set(i, b.by); continue; }
        const other = s.bubbles.find((q) => !due.includes(q) && cellOf(q.x, q.y) === i);
        if (other) due.push(other);
        const t = s.things.findIndex((q) => q.cell === i);
        if (t >= 0) { s.things.splice(t, 1); this.events.push({ e: 'burnt', cell: i }); }
        s.flames.push({ cell: i, by: b.by, team: b.team, t: FLAME });
      }
    }
    if (due.length) s.bubbles = s.bubbles.filter((b) => !due.includes(b));
    for (const i of broken.keys()) {
      const was = s.grid[i];
      this.events.push({ e: 'box', cell: i, was });
      if (was === PHOTO) { s.grid[i] = TORN; continue; }
      s.grid[i] = FLOOR;
      if (was !== POP && this.rng.next() < this.plan.drop) s.things.push({ cell: i, kind: this.some(), t: s.tick });
    }
    for (const p of s.people) {
      if (p.out || p.hang || p.safe || p.mute) continue;
      const f = s.flames.find((q) => q.cell === cellOf(p.x, p.y));
      if (!f) continue;
      p.hang = HANG; p.ghost = 0; p.pull = 0; p.by = f.by; p.moving = false;
      if (p.mind) { p.mind.path = []; p.mind.wait = 0; }
      this.unload(p);
      this.events.push({ e: 'hung', id: p.id, by: f.by, x: p.x, y: p.y });
    }
  }
  private some(): Item {
    let n = this.rng.next() * 100;
    for (const k of ITEMS) if ((n -= ODDS[k]) < 0) return k;
    return 'more';
  }

  // ---- the end of a round ------------------------------------------------------------------------------
  /** The next fields to close, for the warning and for those who think ahead. */
  closing(): number[] {
    const { s } = this;
    if (this.set.mode === 'haul' || s.clock < (ROUND - WARN) * HZ) return [];
    return SPIRAL.slice(s.shut, Math.max(s.shut, Math.ceil((s.clock / HZ - ROUND + WARN) / CLOSE)));
  }
  private close(): void {
    const { s } = this;
    if (this.set.mode === 'haul') return;
    if (s.clock === (ROUND - 3) * HZ) this.events.push({ e: 'closing' });
    while (s.shut < SPIRAL.length && s.clock / HZ - ROUND >= s.shut * CLOSE) {
      const i = SPIRAL[s.shut++];
      const was = s.grid[i];
      s.grid[i] = SHUT;
      this.events.push({ e: 'closed', cell: i, was });
      s.things = s.things.filter((t) => t.cell !== i);
      s.bubbles = s.bubbles.filter((b) => cellOf(b.x, b.y) !== i);
      for (const p of s.people) if (!p.out && cellOf(p.x, p.y) === i) this.lose(p);
    }
  }
  private haul(dt: number): void {
    const { s } = this;
    for (const p of s.people) {
      if (p.out) {
        if (p.gone >= 0 && (p.gone -= dt) <= 0) { this.place(p, false); this.events.push({ e: 'back', id: p.id, x: p.x, y: p.y }); }
        continue;
      }
      if (p.hang) continue;
      const cell = cellOf(p.x, p.y), v = s.grid[cell];
      const n = s.packs.findIndex((q) => q.cell === cell);
      if (n >= 0) {
        // One's own goes home at once, the other's one carries.
        if (s.packs[n].team === p.team) { s.packs.splice(n, 1); this.events.push({ e: 'saved', cell }); } else if (!p.load) { s.packs.splice(n, 1); p.load = true; this.events.push({ e: 'load', id: p.id, x: p.x, y: p.y }); }
      }
      p.pull = !p.load && v === HOMES[1 - p.team] ? p.pull + dt : 0;
      if (p.pull >= HAUL.pull) { p.pull = 0; p.load = true; this.events.push({ e: 'load', id: p.id, x: p.x, y: p.y }); }
      if (p.load && v === HOMES[p.team]) { p.load = false; p.goods++; s.goods[p.team]++; this.events.push({ e: 'score', id: p.id, team: p.team }); }
    }
    if ((s.gift += dt) >= HAUL.gift) {
      s.gift = 0;
      const free = s.grid.map((_, i) => i).filter((i) => this.bare(i) && !this.someone(i % COLS, Math.floor(i / COLS)));
      if (free.length && s.things.length < 12) s.things.push({ cell: this.rng.pick(free), kind: this.some(), t: s.tick });
    }
  }
  private judge(): void {
    const { s } = this;
    if (this.set.mode === 'haul') {
      const [a, b] = s.goods;
      // When the time is up and nobody leads, the next one decides.
      if (a >= HAUL.goal || b >= HAUL.goal || (s.clock >= HAUL.time * HZ && a !== b)) { s.won = a > b ? 0 : 1; s.wins[s.won]++; this.end(); }
      return;
    }
    const left = new Set(s.people.filter((p) => this.up(p)).map((p) => p.team));
    if (left.size > 1) return;
    s.won = left.size ? [...left][0] : this.ahead();
    if (s.won >= 0) s.wins[s.won]++;
    for (const p of s.people) if (p.hang) { p.hang = 0; if (p.team === s.won) p.safe = 9; else this.lose(p); }
    const top = Math.max(...s.wins);
    if (top >= WINS || s.round >= ROUNDS) { s.won = s.wins.filter((w) => w === top).length === 1 ? s.wins.indexOf(top) : -1; this.end(); return; }
    s.phase = 'between'; s.wait = Math.round(2.6 * HZ);
    this.events.push({ e: 'round', team: s.won });
  }
  /** The last ones went at once: whoever has knocked out more so far takes the round, or nobody. */
  private ahead(): number {
    const teams = new Set(this.s.people.filter((p) => p.hang).map((p) => p.team));
    for (const e of this.events) if (e.e === 'out') teams.add(this.s.people[e.id].team);
    const hits = [...teams].map((team) => ({ team, n: this.s.people.reduce((n, p) => n + (p.team === team ? p.hits : 0), 0) })).sort((a, b) => b.n - a.n);
    return hits.length && (hits.length < 2 || hits[0].n > hits[1].n) ? hits[0].team : -1;
  }
  private end(): void { this.s.phase = 'over'; this.events.push({ e: 'over', team: this.s.won }); }
}
