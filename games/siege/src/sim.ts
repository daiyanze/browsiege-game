// The rules of the siege. No drawing and no page in here: the balance tool runs it by itself.
// The whole state is plain data. Places are in cells, whole numbers being the middle of one.
import { ANIMALS, CALM, CRUMBS, DARK, EARLY, FED, FOES, GLASS, HOP, LAG, LEVELS, LITTER, LIVES, NOISE, RAISE, REFUND, RICH, SLAM, SPIT, STAND, bonus, growth, type BlockKind, type Cell, type FoeKind, type Kind, type Level } from './data';

export const HZ = 60;
const DT = 1 / HZ;
export const DIRS: Cell[] = [[0, 1], [1, 0], [-1, 0], [0, -1]];

export interface Block { id: number; kind: BlockKind; x: number; y: number; w: number; h: number }
export interface Pet { id: number; kind: Kind; x: number; y: number; lv: number; cd: number; dir: number; paid: number; fresh: boolean; act: number; kills: number; /** Cookies left in the hamster's cheeks, or pats before the panda's blow. */ mem: number; /** How much faster it works, next to a capybara. */ haste: number }
export interface Bug {
  id: number; kind: FoeKind; x: number; y: number; hp: number; max: number;
  /** The cell it is walking to. */
  tx: number; ty: number;
  slow: number; stun: number;
  /** Seconds of a slow walk left, and the speed; seconds until it can be stopped again. */
  lag: number; lagBy: number; calm: number;
  /** A bite that goes on: seconds left, damage a second, and the squirrel. */
  sting: number; stung: number; squirrel: number;
  /** Seconds under the owl's glass, and the share of damage on top. */
  glass: number; seen: number;
  /** Has been sent back to the way in, and from which it came. */
  back: boolean; from: number;
  hot: boolean; lane: number; walk: number; litter: number;
  /** On its way through the air after a shove or a pull. */
  air: { fx: number; fy: number; tx: number; ty: number; t: number; secs: number; pit: boolean; slam: number } | null;
}
export type Ev =
  | { t: 'smash' | 'spikes' | 'slime'; id: number; x: number; y: number; r: number }
  | { t: 'punch' | 'heavy'; id: number; x: number; y: number; dir: number }
  | { t: 'hook'; id: number; x: number; y: number; bug: number }
  | { t: 'heart'; id: number; x: number; y: number; bug: number; bx: number; by: number }
  | { t: 'shot'; id: number; kind: Kind; x: number; y: number; bug: number; bx: number; by: number; wait: number }
  | { t: 'blast' | 'shout'; kind: Kind; x: number; y: number; r: number }
  | { t: 'cone'; kind: Kind; x: number; y: number; bx: number; by: number; r: number; half: number }
  | { t: 'line'; kind: Kind; x: number; y: number; dir: number; n: number }
  | { t: 'dam'; kind: Kind; x: number; y: number }
  | { t: 'back'; x: number; y: number }
  | { t: 'kept' }
  | { t: 'hurt'; bug: number; x: number; y: number; dmg: number }
  | { t: 'slam'; x: number; y: number }
  | { t: 'die'; kind: FoeKind; x: number; y: number; pay: number }
  | { t: 'fall'; kind: FoeKind; x: number; y: number; pay: number }
  | { t: 'leak'; kind: FoeKind; bite: number }
  | { t: 'wave'; n: number } | { t: 'clear'; n: number; pay: number } | { t: 'won' } | { t: 'lost' };

export interface Dam { kind: 'beaver' | 'otter' | 'duck'; x: number; y: number; t: number; by: number; lv: number }
export interface State {
  tick: number; next: number; money: number; lives: number;
  /** Waves begun so far. */
  wave: number;
  phase: 'build' | 'wave' | 'won' | 'lost';
  blocks: Block[]; pets: Pet[]; bugs: Bug[];
  /** What the beavers, otters and ducks put on the road, and for how long yet. */
  dams: Dam[];
  /** How many the turtles have kept out in this wave. */
  kept: number;
  queue: { at: number; kind: FoeKind; wave: number; from: number }[];
  /** Waves that are begun but whose bonus is not paid. */
  owed: number[];
  stats: { killed: number; fell: number };
}

/** What somebody may do, as plain data. */
export type Order = { do: 'place'; kind: Kind; x: number; y: number } | { do: 'move'; id: number; x: number; y: number } | { do: 'turn' | 'raise' | 'sell'; id: number } | { do: 'call' };

/** The cells of a piece. */
export const cells = (x: number, y: number, w = 1, h = 1): Cell[] => Array.from({ length: w * h }, (_, i): Cell => [x + (i % w), y + Math.floor(i / w)]);

export class Sim {
  s: State;
  events: Ev[] = [];
  /** Steps to the home page from every cell, -1 where nobody can walk. */
  dist: Int16Array;

  constructor(public map: Level = LEVELS[0], private hard = 1, s?: State) {
    let id = 1;
    this.s = s ?? {
      tick: 0, next: 100, money: map.money, lives: map.lives ?? LIVES, wave: 0, phase: 'build',
      blocks: map.blocks.map(([kind, x, y, w, h]) => ({ id: id++, kind, x, y, w, h })), pets: [], bugs: [], dams: [], kept: 0, queue: [], owed: [], stats: { killed: 0, fell: 0 },
    };
    this.dist = this.field();
  }
  /** Goes on with a state from elsewhere. */
  adopt(s: State): void {
    const key = (o: State) => [...o.blocks, ...o.pets].map((b) => `${b.id},${b.x},${b.y}`).join(' '), same = key(s) === key(this.s);
    this.s = s;
    if (!same) this.dist = this.field();
  }
  /** Does what was asked for, whoever asked, if it can be done now. */
  order(o: Order): boolean {
    if (o.do === 'call') return this.call();
    if (o.do === 'place') return !!this.place(o.kind, o.x, o.y);
    const pet = this.s.pets.find((p) => p.id === o.id);
    if (o.do === 'move') { const it = pet ?? this.s.blocks.find((b) => b.id === o.id); return !!it && this.move(it, o.x, o.y); }
    if (!pet || this.s.phase === 'won' || this.s.phase === 'lost') return false;
    if (o.do === 'raise') return this.raise(pet);
    if (o.do === 'turn') this.turn(pet); else this.sell(pet);
    return true;
  }
  /** Column that what flies comes from. */
  get airSide(): number { return this.map.home[0] < this.map.cols / 2 - 1 ? this.map.cols - 0.3 : -0.7; }
  private at(x: number, y: number): number { return y * this.map.cols + x; }
  inside(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.map.cols && y < this.map.rows; }
  isPit(x: number, y: number): boolean { return this.map.pits.some((p) => p[0] === x && p[1] === y); }
  private isEnd(x: number, y: number): boolean { return [this.map.home, ...this.map.starts].some((p) => p[0] === x && p[1] === y); }

  // ---- the map ------------------------------------------------------------------------------
  private solid(skip = 0): Uint8Array {
    const g = new Uint8Array(this.map.cols * this.map.rows);
    for (const [x, y] of this.map.pits) g[this.at(x, y)] = 1;
    for (const w of this.map.walls) for (const [x, y] of cells(...w)) g[this.at(x, y)] = 1;
    for (const b of this.s.blocks) if (b.id !== skip) for (const [x, y] of cells(b.x, b.y, b.w, b.h)) g[this.at(x, y)] = 1;
    for (const p of this.s.pets) if (p.id !== skip) g[this.at(p.x, p.y)] = 1;
    return g;
  }
  /** The distances with some more cells filled, and the thing `skip` taken away. */
  field(extra: Cell[] = [], skip = 0): Int16Array {
    const g = this.solid(skip);
    for (const [x, y] of extra) g[this.at(x, y)] = 1;
    const d = new Int16Array(this.map.cols * this.map.rows).fill(-1);
    d[this.at(...this.map.home)] = 0;
    const q: Cell[] = [this.map.home];
    for (const [x, y] of q) for (const [dx, dy] of DIRS) {
      const [u, v] = [x + dx, y + dy];
      if (!this.inside(u, v) || g[this.at(u, v)] || d[this.at(u, v)] >= 0) continue;
      d[this.at(u, v)] = d[this.at(x, y)] + 1;
      q.push([u, v]);
    }
    return d;
  }
  private step1(x: number, y: number, d = this.dist): Cell {
    const n = d[this.at(x, y)];
    for (const [dx, dy] of DIRS) if (this.inside(x + dx, y + dy) && d[this.at(x + dx, y + dy)] === n - 1) return [x + dx, y + dy];
    return [x, y];
  }
  /** The way from one of the entrances. */
  path(d = this.dist, from = 0): Cell[] {
    const out: Cell[] = [this.map.starts[from]];
    if (d[this.at(...out[0])] < 0) return [];
    while (d[this.at(...out[out.length - 1])] > 0) out.push(this.step1(...out[out.length - 1], d));
    return out;
  }
  paths(d = this.dist): Cell[][] { return this.map.starts.map((_, i) => this.path(d, i)); }
  petAt(x: number, y: number): Pet | undefined { return this.s.pets.find((p) => p.x === x && p.y === y); }
  blockAt(x: number, y: number): Block | undefined { return this.s.blocks.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h); }

  /** Whether something may stand on these cells: the distances it would leave, or why not. */
  fits(spots: Cell[], skip = 0): Int16Array | 'taken' | 'closed' {
    const g = this.solid(skip);
    const ground = this.s.bugs.filter((b) => b.kind !== 'note');
    for (const [x, y] of spots) {
      if (!this.inside(x, y) || g[this.at(x, y)] || this.isEnd(x, y)) return 'taken';
      for (const b of ground) if ((b.tx === x && b.ty === y) || (Math.round(b.x) === x && Math.round(b.y) === y) || (b.air && b.air.tx === x && b.air.ty === y)) return 'taken';
    }
    const d = this.field(spots, skip);
    if (this.map.starts.some((c) => d[this.at(...c)] < 0)) return 'closed';
    for (const b of ground) if (!b.air?.pit && d[this.at(b.tx, b.ty)] < 0) return 'closed';
    return d;
  }

  // ---- what the player does -----------------------------------------------------------------
  get locked(): boolean { return this.s.phase !== 'build'; }
  place(kind: Kind, x: number, y: number, dir?: number): Pet | null {
    const { s } = this;
    if (s.phase === 'won' || s.phase === 'lost' || s.money < ANIMALS[kind].cost) return null;
    const d = this.fits([[x, y]]);
    if (typeof d === 'string') return null;
    s.money -= ANIMALS[kind].cost;
    this.dist = d;
    const pet: Pet = { id: s.next++, kind, x, y, lv: 0, cd: 0.3, dir: dir ?? this.facing(x, y, kind), paid: ANIMALS[kind].cost, fresh: !this.locked, act: 0, kills: 0, mem: ANIMALS[kind].n?.[0] ?? 0, haste: 0 };
    s.pets.push(pet);
    return pet;
  }
  /** The way it had best look from here: at a pit beyond a free cell, else at as much road as can be. */
  facing(x: number, y: number, kind: Kind = 'kangaroo'): number {
    const free = (u: number, v: number) => this.inside(u, v) && this.dist[this.at(u, v)] >= 0 && !(u === x && v === y);
    let best = 1;
    let score = -1;
    const road = new Set(this.paths().flat().map((c) => this.at(...c)));
    const far = kind === 'kangaroo' ? 1 : 2;
    DIRS.forEach(([dx, dy], i) => {
      let n = 0;
      for (const side of kind === 'crab' ? [1, -1] : [1]) for (let k = 1; k <= far; k++) {
        const [u, v] = [x + dx * k * side, y + dy * k * side];
        if (!free(u, v)) break;
        n += 1 + (road.has(this.at(u, v)) ? 2 : 0) + (kind !== 'crab' && this.isPit(u + dx, v + dy) ? 4 : 0);
      }
      if (n > score) { score = n; best = i; }
    });
    return best;
  }
  turn(p: Pet): void { p.dir = [2, 0, 3, 1][p.dir]; }
  raiseCost(p: Pet): number { return p.lv > 1 ? 0 : Math.round((ANIMALS[p.kind].cost * RAISE[p.lv]) / 5) * 5; }
  raise(p: Pet): boolean {
    const n = this.raiseCost(p);
    if (!n || this.s.money < n) return false;
    this.s.money -= n;
    p.paid += n;
    p.lv++;
    return true;
  }
  worth(p: Pet): number { return p.fresh ? p.paid : Math.floor(p.paid * REFUND); }
  sell(p: Pet): void {
    this.s.money += this.worth(p);
    this.s.pets = this.s.pets.filter((q) => q !== p);
    this.dist = this.field();
  }
  /** Drags a block or an animal elsewhere, between waves only. */
  move(o: Block | Pet, x: number, y: number): boolean {
    if (this.locked) return false;
    const d = this.fits('w' in o ? cells(x, y, o.w, o.h) : [[x, y]], o.id);
    if (typeof d === 'string') return false;
    o.x = x;
    o.y = y;
    this.dist = d;
    if ('lv' in o) o.dir = this.facing(x, y, o.kind);
    return true;
  }
  get mayCall(): boolean { return (this.s.phase === 'build' || (this.s.phase === 'wave' && !this.s.queue.length)) && this.s.wave < this.map.waves.length; }
  call(): boolean {
    const { s } = this;
    if (!this.mayCall) return false;
    if (s.phase === 'wave') s.money += EARLY;
    for (const [kind, n, gap, wait] of this.map.waves[s.wave]) for (let i = 0; i < n; i++) s.queue.push({ at: s.tick + (wait + i * gap) * HZ, kind, wave: s.wave, from: (i + s.wave) % this.map.starts.length });
    s.queue.sort((a, b) => a.at - b.at);
    s.owed.push(s.wave);
    s.wave++;
    s.kept = 0;
    s.phase = 'wave';
    for (const p of s.pets) p.fresh = false;
    this.events.push({ t: 'wave', n: s.wave });
    return true;
  }

  // ---- foes ---------------------------------------------------------------------------------
  /** For mods: some more foes from the ways in, while a wave is on. */
  send(kind: FoeKind, n: number): void {
    const { s } = this;
    if (s.phase !== 'wave') return;
    for (let i = 0; i < n && s.queue.length + s.bugs.length < 400; i++) s.queue.push({ at: s.tick + 1 + i * 0.5 * HZ, kind, wave: s.wave - 1, from: i % this.map.starts.length });
    s.queue.sort((a, b) => a.at - b.at);
  }
  /** For mods: a blow for everybody on the map. */
  strike(dmg: number): void { for (const b of this.s.bugs.slice()) this.hurt(b, dmg, null); }
  private spawn(kind: FoeKind, x: number, y: number, hp: number): Bug {
    const id = this.s.next++;
    const [tx, ty] = kind === 'note' ? this.map.home : [Math.round(x), Math.round(y)];
    const b: Bug = { id, kind, x, y, hp, max: hp, tx, ty, slow: 0, stun: 0, lag: 0, lagBy: 1, calm: 0, sting: 0, stung: 0, squirrel: 0, glass: 0, seen: 0, back: false, from: 0, hot: false, lane: ((id * 7919) % 13) / 13 - 0.5, walk: 0, litter: LITTER, air: null };
    this.s.bugs.push(b);
    return b;
  }
  heft(b: Bug): number { return FOES[b.kind].weight * (b.hp / b.max); }
  private hurt(b: Bug, dmg: number, by: Pet | null): void {
    if (b.hp <= 0) return;
    if (!by || !ANIMALS[by.kind].raw) dmg = Math.max(1, dmg - (FOES[b.kind].hide ?? 0));
    if (b.glass > 0) dmg *= 1 + b.seen;
    b.hp -= dmg;
    this.events.push({ t: 'hurt', bug: b.id, x: b.x, y: b.y, dmg });
    if (b.hp > 0) return;
    const pay = FOES[b.kind].pay + (by?.kind === 'raccoon' ? ANIMALS.raccoon.n![by.lv] : 0);
    this.s.money += pay;
    this.s.stats.killed++;
    if (by) by.kills++;
    this.events.push({ t: 'die', kind: b.kind, x: b.x, y: b.y, pay });
    if (b.kind === 'cookie') for (let i = 0; i < CRUMBS; i++) {
      const [x, y] = [b.air ? b.air.tx : b.tx, b.air ? b.air.ty : b.ty];
      const from = this.dist[this.at(x, y)] < 0 ? null : [x, y];
      if (!from) break;
      const c = this.spawn('crumb', b.x, b.y, FOES.crumb.hp * (b.max / FOES.cookie.hp));
      [c.tx, c.ty] = from;
      c.stun = i * 0.22;
    }
  }
  /** Where a foe ends up that is moved from its cell: up to `n` cells, less if something is in the way. */
  throwTo(b: Bug, dir: number, n: number): { x: number; y: number; pit: boolean; wall: boolean; n: number } {
    let [x, y] = [Math.round(b.x), Math.round(b.y)];
    const [dx, dy] = DIRS[dir];
    for (let i = 0; i < n; i++) {
      const [u, v] = [x + dx, y + dy];
      if (this.inside(u, v) && this.isPit(u, v)) return { x: u, y: v, pit: true, wall: false, n: i + 1 };
      if (!this.inside(u, v) || this.dist[this.at(u, v)] < 0) return { x, y, pit: false, wall: true, n: i };
      [x, y] = [u, v];
    }
    return { x, y, pit: false, wall: false, n };
  }
  private fling(b: Bug, to: { x: number; y: number; pit: boolean; wall: boolean; n: number }, slam: number): void {
    b.air = { fx: b.x, fy: b.y, tx: to.x, ty: to.y, t: 0, secs: 0.16 + 0.07 * to.n, pit: to.pit, slam: to.wall ? slam : 0 };
    b.tx = to.pit ? Math.round(b.x) : to.x;
    b.ty = to.pit ? Math.round(b.y) : to.y;
  }
  private owner(d: Dam): Pet | null { return this.s.pets.find((p) => p.id === d.by) ?? null; }
  /** Makes a foe walk slowly for a while. */
  private tire(b: Bug, to: number): void {
    b.lagBy = b.lag > 0 ? Math.min(b.lagBy, to) : to;
    b.lag = LAG;
  }
  /** Makes a foe stand still. Not again right after, or it would never get on. */
  private stop(b: Bug, secs: number): void {
    if (b.calm > 0) return;
    if (b.kind === 'boss') secs /= 2;
    b.stun = Math.max(b.stun, secs);
    b.calm = secs + CALM;
  }
  private walkBug(b: Bug): void {
    if (b.air) {
      const a = b.air;
      a.t += DT;
      const k = Math.min(1, a.t / a.secs);
      b.x = a.fx + (a.tx - a.fx) * k;
      b.y = a.fy + (a.ty - a.fy) * k;
      if (k < 1) return;
      b.air = null;
      if (a.pit) {
        const pay = Math.ceil(FOES[b.kind].pay / 2);
        this.s.money += pay;
        this.s.stats.fell++;
        b.hp = 0;
        this.events.push({ t: 'fall', kind: b.kind, x: b.x, y: b.y, pay });
      } else if (a.slam) {
        this.events.push({ t: 'slam', x: b.x, y: b.y });
        this.hurt(b, a.slam, null);
        b.stun = Math.max(b.stun, 0.35);
      }
      return;
    }
    if (b.calm > 0) b.calm -= DT;
    if (b.stun > 0) { b.stun -= DT; return; }
    if (b.kind !== 'note' && b.calm <= 0) {
      const dam = this.s.dams.find((d) => d.kind === 'beaver' && d.x === b.tx && d.y === b.ty);
      if (dam) { this.stop(b, ANIMALS.beaver.n![dam.lv]); this.hurt(b, ANIMALS.beaver.dmg[dam.lv], this.owner(dam)); return; }
    }
    let v = FOES[b.kind].speed * (b.hot ? NOISE.haste : 1);
    if (b.slow > 0) { v *= b.slow; }
    let go = v * DT;
    b.walk += go;
    if (b.kind === 'boss' && (b.litter -= DT) <= 0) {
      b.litter = LITTER;
      const p = this.spawn('popup', b.x, b.y, FOES.popup.hp * growth(this.map.waves.length - 1, this.hard * this.map.hard));
      p.tx = b.tx;
      p.ty = b.ty;
    }
    while (go > 0) {
      const dx = b.tx - b.x;
      const dy = b.ty - b.y;
      const d = Math.hypot(dx, dy);
      if (d > go) { b.x += (dx / d) * go; b.y += (dy / d) * go; return; }
      b.x = b.tx;
      b.y = b.ty;
      go -= d;
      if (b.tx === this.map.home[0] && b.ty === this.map.home[1]) {
        const { bite } = FOES[b.kind];
        b.hp = 0;
        // The best of the turtles, not all of them together.
        const shell = this.s.pets.reduce((n, p) => (p.kind === 'turtle' ? Math.max(n, ANIMALS.turtle.n![p.lv]) : n), 0);
        if (b.kind !== 'boss' && this.s.kept < shell) { this.s.kept++; this.events.push({ t: 'kept' }); return; }
        this.s.lives = Math.max(0, this.s.lives - bite);
        this.events.push({ t: 'leak', kind: b.kind, bite });
        return;
      }
      const [x, y] = this.step1(b.tx, b.ty);
      if (x === b.tx && y === b.ty) return;
      [b.tx, b.ty] = [x, y];
    }
  }

  // ---- animals --------------------------------------------------------------------------------
  /** On the map already, so that it can be hit. */
  private seen(b: Bug): boolean { return this.inside(Math.round(b.x), Math.round(b.y)); }
  /** Steps left for a foe: the smaller, the more urgent. */
  private left(b: Bug): number {
    if (b.kind === 'note') return Math.hypot(this.map.home[0] - b.x, this.map.home[1] - b.y);
    return this.dist[this.at(b.tx, b.ty)] + Math.hypot(b.tx - b.x, b.ty - b.y);
  }
  private near(p: Pet, r: number, air: boolean): Bug[] {
    return this.s.bugs.filter((b) => b.hp > 0 && (air || b.kind !== 'note') && this.seen(b) && Math.hypot(b.x - p.x, b.y - p.y) <= r + 0.25);
  }
  private face(p: Pet, b: Bug): void {
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    p.dir = Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx > 0 ? 1 : 2) : dy > 0 ? 0 : 3;
  }
  /** The one nearest to the home page. */
  private first(all: Bug[]): Bug { return all.reduce((a, b) => (this.left(b) < this.left(a) ? b : a)); }
  /** Those in the row of cells that begins next to an animal. */
  private row(p: Pet, dir: number, n: number): Bug[] {
    const [dx, dy] = DIRS[dir];
    return this.s.bugs.filter((b) => {
      if (b.hp <= 0 || b.air || b.kind === 'note' || !this.seen(b)) return false;
      const along = (b.x - p.x) * dx + (b.y - p.y) * dy;
      return along > 0.44 && along < n + 0.56 && Math.abs((b.x - p.x) * dy + (b.y - p.y) * dx) < 0.56;
    });
  }
  /** Shoves by a cell or into a pit, or only hits what is too heavy. True if it moved. */
  private shove(p: Pet, b: Bug, dir: number): boolean {
    const dmg = ANIMALS[p.kind].dmg[p.lv];
    if (this.heft(b) > ANIMALS[p.kind].power![p.lv]) {
      this.hurt(b, dmg, p);
      b.stun = Math.max(b.stun, 0.15);
      return false;
    }
    const to = this.throwTo(b, dir, 1);
    if (to.pit) p.kills++;
    else this.hurt(b, dmg, p);
    if (b.hp > 0) this.fling(b, to, dmg * (SLAM - 1));
    return true;
  }
  private punch(p: Pet): boolean {
    const a = ANIMALS.kangaroo;
    const there = this.row(p, p.dir, 1);
    if (!there.length) return false;
    // Those it can shift come first, and of them the one with most health.
    const power = a.power![p.lv];
    there.sort((u, v) => +(this.heft(v) <= power) - +(this.heft(u) <= power) || v.hp - u.hp);
    let moved = false;
    for (const b of there.slice(0, a.n![p.lv])) moved = this.shove(p, b, p.dir) || moved;
    const [dx, dy] = DIRS[p.dir];
    this.events.push({ t: moved ? 'punch' : 'heavy', id: p.id, x: p.x + dx, y: p.y + dy, dir: p.dir });
    return true;
  }
  private hook(p: Pet): boolean {
    const a = ANIMALS.fox;
    const dmg = a.dmg[p.lv];
    const r = a.range[p.lv];
    const power = a.power![p.lv];
    let best: { b: Bug; dir: number; n: number; to: ReturnType<Sim['throwTo']> } | null = null;
    let top = 0;
    for (const b of this.s.bugs) {
      if (b.hp <= 0 || b.air || !this.seen(b) || b.kind === 'note' || this.heft(b) > power) continue;
      const [x, y] = [Math.round(b.x), Math.round(b.y)];
      const [dx, dy] = [p.x - x, p.y - y];
      const n = Math.abs(dx + dy) - 1;
      if ((dx && dy) || n < 1 || n + 1 > r) continue;
      const dir = DIRS.findIndex(([u, v]) => u === Math.sign(dx) && v === Math.sign(dy));
      const to = this.throwTo(b, dir, n);
      if (to.wall && to.n < n) continue;
      // Into a pit, or back along the road. Never forward.
      const gain = to.pit ? 100 + b.hp : this.dist[this.at(to.x, to.y)] - this.dist[this.at(b.tx, b.ty)];
      if (gain > Math.max(1, top)) { top = gain; best = { b, dir, n, to }; }
    }
    if (!best) return false;
    this.face(p, best.b);
    this.events.push({ t: 'hook', id: p.id, x: p.x, y: p.y, bug: best.b.id });
    if (best.to.pit) p.kills++;
    else this.hurt(best.b, dmg, p);
    if (best.b.hp > 0) { this.fling(best.b, best.to, 0); best.b.stun = 0.5; }
    return true;
  }
  /** Those that can be moved back to a cell of road further from home, and are not still dizzy. */
  private light(p: Pet): Bug[] {
    const a = ANIMALS[p.kind];
    return this.near(p, a.range[p.lv], false).filter((b) => !b.air && b.calm <= 0 && this.heft(b) <= a.power![p.lv]);
  }
  private scare(p: Pet, all: Bug[]): void {
    const a = ANIMALS.opossum;
    const light = this.light(p);
    for (const b of all) this.hurt(b, a.dmg[p.lv], p);
    for (const b of light) if (b.hp > 0) {
      let [x, y] = [b.tx, b.ty];
      let n = 0;
      for (; n < a.n![p.lv]; n++) {
        const d = DIRS.find(([u, v]) => this.inside(x + u, y + v) && this.dist[this.at(x + u, y + v)] === this.dist[this.at(x, y)] + 1);
        if (!d) break;
        [x, y] = [x + d[0], y + d[1]];
      }
      if (n) { this.fling(b, { x, y, pit: false, wall: false, n }, 0); b.calm = CALM; }
    }
  }
  private inhale(p: Pet): boolean {
    const a = ANIMALS.elephant;
    // The cells around it, the one furthest from home first.
    const round = [-1, 0, 1].flatMap((v) => [-1, 0, 1].map((u): Cell => [p.x + u, p.y + v])).filter(([x, y]) => this.inside(x, y) && this.dist[this.at(x, y)] > 0).sort((u, v) => this.dist[this.at(...v)] - this.dist[this.at(...u)]);
    let any = false;
    for (const b of this.light(p)) {
      const now = this.dist[this.at(b.tx, b.ty)];
      const to = round.find((c) => { const gain = this.dist[this.at(...c)] - now; return gain > 1 && gain <= a.n![p.lv]; });
      if (!to) continue;
      any = true;
      this.hurt(b, a.dmg[p.lv], p);
      if (b.hp > 0) { this.fling(b, { x: to[0], y: to[1], pit: false, wall: false, n: 2 }, 0); b.calm = CALM; }
    }
    if (any) this.events.push({ t: 'shout', kind: p.kind, x: p.x, y: p.y, r: a.range[p.lv] });
    return any;
  }
  private useful(p: Pet): boolean {
    const { kind, lv } = p;
    const a = ANIMALS[kind];
    const dmg = a.dmg[lv];
    const r = a.range[lv];
    const { x, y } = p;
    if (kind === 'capybara') return false;
    if (kind === 'kangaroo') return this.punch(p);
    if (kind === 'fox') return this.hook(p);
    if (kind === 'elephant') return this.inhale(p);
    if (kind === 'goat') {
      const [dx, dy] = DIRS[p.dir];
      const all = this.row(p, p.dir, r).sort((u, v) => (v.x - u.x) * dx + (v.y - u.y) * dy);
      if (!all.length) return false;
      for (const b of all) this.shove(p, b, p.dir);
      this.events.push({ t: 'line', kind, x, y, dir: p.dir, n: r });
      return true;
    }
    if (kind === 'crab') {
      const back = 3 - p.dir;
      const all = [...this.row(p, p.dir, r), ...this.row(p, back, r)];
      if (!all.length) return false;
      for (const b of all) this.hurt(b, dmg, p);
      for (const dir of [p.dir, back]) this.events.push({ t: 'line', kind, x, y, dir, n: r });
      return true;
    }
    if (kind === 'shark') {
      const rows = DIRS.map((_, i) => this.row(p, i, r));
      const dir = rows.reduce((best, o, i) => (o.length > rows[best].length ? i : best), 0);
      if (!rows[dir].length) return false;
      p.dir = dir;
      for (const b of rows[dir]) this.hurt(b, dmg, p);
      this.events.push({ t: 'line', kind, x, y, dir, n: r });
      return true;
    }
    const all = this.near(p, r, !!a.air);
    if (!all.length) return false;
    const shot = (b: Bug, wait = 0, from: { x: number; y: number } = p) => this.events.push({ t: 'shot', id: p.id, kind, x: from.x, y: from.y, bug: b.id, bx: b.x, by: b.y, wait });
    switch (kind) {
      case 'flamingo': {
        const b = this.first(all);
        this.face(p, b);
        this.events.push({ t: 'heart', id: p.id, x, y, bug: b.id, bx: b.x, by: b.y });
        this.hurt(b, dmg, p);
        return true;
      }
      case 'croc': {
        const b = all.reduce((u, v) => (v.hp > u.hp ? v : u));
        this.face(p, b);
        shot(b);
        this.hurt(b, dmg, p);
        return true;
      }
      case 'chameleon': {
        const whole = all.filter((b) => b.hp === b.max);
        const b = this.first(whole.length ? whole : all);
        this.face(p, b);
        shot(b);
        this.hurt(b, dmg * (whole.length ? a.n![lv] : 1), p);
        return true;
      }
      case 'squirrel': {
        const fresh = all.filter((b) => b.sting <= 0);
        if (!fresh.length) return false;
        const b = this.first(fresh);
        this.face(p, b);
        shot(b);
        b.sting = a.n![lv];
        b.stung = dmg;
        b.squirrel = p.id;
        return true;
      }
      case 'hamster': {
        const b = this.first(all);
        this.face(p, b);
        shot(b);
        this.hurt(b, dmg, p);
        if (--p.mem <= 0) p.mem = a.n![lv]; else p.cd = SPIT;
        return true;
      }
      case 'octopus': {
        all.sort((u, v) => this.left(u) - this.left(v));
        for (const b of all.slice(0, a.n![lv])) { shot(b); this.hurt(b, dmg, p); }
        this.face(p, all[0]);
        return true;
      }
      case 'penguin': {
        let b: Bug | undefined = this.first(all);
        this.face(p, b);
        const hit = new Set<number>();
        let from: { x: number; y: number } = p;
        for (let i = 0; b && i < a.n![lv]; i++) {
          shot(b, i * 0.09, from);
          hit.add(b.id);
          from = { x: b.x, y: b.y };
          this.hurt(b, dmg, p);
          b = this.s.bugs.filter((o) => o.hp > 0 && o.kind !== 'note' && !hit.has(o.id) && this.seen(o) && Math.hypot(o.x - from.x, o.y - from.y) < a.wide!)
            .sort((u, v) => Math.hypot(u.x - from.x, u.y - from.y) - Math.hypot(v.x - from.x, v.y - from.y))[0];
        }
        return true;
      }
      case 'raccoon': case 'gorilla': {
        // Where most of them stand together.
        const around = (c: Bug) => this.s.bugs.filter((b) => b.hp > 0 && b.kind !== 'note' && this.seen(b) && Math.hypot(b.x - c.x, b.y - c.y) <= a.wide!);
        let b = all[0];
        let hit: Bug[] = [];
        for (const c of all) { const o = around(c); if (o.length > hit.length || (o.length === hit.length && this.left(c) < this.left(b))) { b = c; hit = o; } }
        this.face(p, b);
        if (kind === 'raccoon') shot(b);
        this.events.push({ t: 'blast', kind, x: b.x, y: b.y, r: a.wide! });
        for (const o of hit) { this.hurt(o, dmg, p); if (kind === 'gorilla') this.stop(o, a.n![lv]); }
        return true;
      }
      case 'bat': case 'sloth': case 'peacock': {
        const b = this.first(all);
        this.face(p, b);
        const way = Math.atan2(b.y - y, b.x - x);
        this.events.push({ t: 'cone', kind, x, y, bx: b.x, by: b.y, r, half: a.wide! });
        for (const o of all) {
          const off = Math.abs(((Math.atan2(o.y - y, o.x - x) - way + 9 * Math.PI) % (2 * Math.PI)) - Math.PI);
          if (off > a.wide!) continue;
          this.hurt(o, dmg, p);
          if (kind !== 'peacock') this.tire(o, a.n![lv]);
        }
        return true;
      }
      case 'beaver': case 'otter': case 'duck': {
        // Right before the first one that has not just been held up.
        const some = all.filter((b) => !b.air && (kind === 'beaver' ? b.calm <= 0 : kind === 'duck' || b.lag <= 0));
        if (!some.length) return false;
        const b = this.first(some);
        const [u, v] = this.step1(b.tx, b.ty);
        if (this.isEnd(u, v) || this.s.dams.some((d) => d.kind === kind && d.x === u && d.y === v)) return false;
        this.face(p, b);
        this.s.dams.push({ kind, x: u, y: v, t: STAND[kind], by: p.id, lv });
        this.events.push({ t: 'dam', kind, x: u, y: v });
        return true;
      }
      case 'panda': {
        if (p.mem > 0) {
          p.mem--;
          const b = this.first(all);
          this.face(p, b);
          shot(b);
          this.hurt(b, dmg, p);
          return true;
        }
        p.mem = a.n![lv];
        p.cd = 2 * a.cd[lv];
        this.events.push({ t: 'blast', kind, x, y, r });
        for (const b of all) this.hurt(b, dmg * DARK, p);
        return true;
      }
      case 'rabbit': {
        const some = all.filter((b) => b.kind !== 'boss' && b.kind !== 'crumb' && !b.back && !b.air);
        if (!some.length) return false;
        // The healthiest is worth most.
        const b = some.reduce((u, v) => (v.hp > u.hp ? v : u));
        this.face(p, b);
        this.events.push({ t: 'back', x: b.x, y: b.y });
        this.hurt(b, dmg, p);
        [b.x, b.y] = [b.tx, b.ty] = this.map.starts[b.from];
        b.back = true;
        b.calm = CALM;
        this.events.push({ t: 'back', x: b.x, y: b.y });
        return true;
      }
      case 'frog': {
        // From one to the next, or again and again on the same if it is alone.
        let b = this.first(all);
        this.face(p, b);
        const hit = new Set<number>();
        let from: { x: number; y: number } = p;
        for (let i = 0; i < a.n![lv]; i++) {
          shot(b, i * 0.12, from);
          hit.add(b.id);
          from = { x: b.x, y: b.y };
          this.hurt(b, dmg * HOP ** i, p);
          const near = this.s.bugs.filter((o) => o.hp > 0 && o.kind !== 'note' && this.seen(o) && Math.hypot(o.x - from.x, o.y - from.y) < a.wide!);
          if (!near.length) break;
          b = near.find((o) => !hit.has(o.id)) ?? near[0];
        }
        return true;
      }
      case 'owl': {
        const some = all.filter((b) => b.glass <= 0);
        const b = (some.length ? some : all).reduce((u, v) => (v.hp > u.hp ? v : u));
        this.face(p, b);
        shot(b);
        b.seen = b.glass > 0 ? Math.max(b.seen, a.n![lv]) : a.n![lv];
        b.glass = GLASS;
        this.hurt(b, dmg, p);
        return true;
      }
      case 'lemur': case 'pig': {
        const b = this.first(all);
        this.face(p, b);
        shot(b);
        this.hurt(b, dmg * (1 + a.n![lv] * Math.min(1, kind === 'lemur' ? p.kills / FED : this.s.money / RICH)), p);
        return true;
      }
      case 'llama': {
        // Nobody knows what comes next, but the same game always goes the same way.
        const b = this.first(all);
        const how = ((this.s.tick * 7919 + p.id * 104729) >>> 3) % 4;
        this.face(p, b);
        shot(b);
        if (how === 0) this.hurt(b, dmg * 2, p);
        else if (how === 1) {
          this.events.push({ t: 'blast', kind, x: b.x, y: b.y, r: a.wide! });
          for (const o of this.s.bugs.slice()) if (o.hp > 0 && this.seen(o) && Math.hypot(o.x - b.x, o.y - b.y) <= a.wide!) this.hurt(o, dmg, p);
        } else {
          if (how === 2) this.tire(b, a.n![lv]); else this.stop(b, 0.7);
          this.hurt(b, dmg, p);
        }
        return true;
      }
      case 'lion': {
        const free = all.filter((b) => b.calm <= 0);
        const b = (free.length ? free : all).reduce((u, v) => (v.hp > u.hp ? v : u));
        this.face(p, b);
        shot(b);
        this.stop(b, a.n![lv]);
        this.hurt(b, dmg, p);
        return true;
      }
      case 'rooster': case 'opossum':
        this.events.push({ t: 'shout', kind, x, y, r });
        if (kind === 'opossum') { this.scare(p, all); return true; }
        for (const b of all) { this.hurt(b, dmg, p); this.stop(b, a.n![lv]); }
        return true;
      default:
        if (kind === 'badger' || kind === 'puffer') this.events.push({ t: kind === 'badger' ? 'smash' : 'spikes', id: p.id, x, y, r });
        for (const b of all) this.hurt(b, dmg, p);
        return true;
    }
  }

  /** One sixtieth of a second. The events of the step are in `events` until the next. */
  step(): void {
    const { s } = this;
    this.events.length = 0;
    if (s.phase !== 'wave') return;
    s.tick++;
    while (s.queue.length && s.queue[0].at <= s.tick) {
      const q = s.queue.shift()!;
      const [x, y] = this.map.starts[q.from];
      // From beyond the edge that the way in is on. What flies comes all along the side that is far from home.
      const { cols, rows } = this.map;
      const off: Cell = q.kind === 'note' ? [this.airSide, y] : x === 0 ? [-0.7, y] : x === cols - 1 ? [cols - 0.3, y] : y === 0 ? [x, -0.7] : [x, rows - 0.3];
      const b = this.spawn(q.kind, ...off, FOES[q.kind].hp * growth(q.wave, this.hard * this.map.hard));
      b.from = q.from;
      if (q.kind !== 'note') [b.tx, b.ty] = this.map.starts[q.from];
      else b.y = (b.lane * 0.8 + 0.5) * (this.map.rows - 1);
    }
    const noisy = s.bugs.filter((b) => b.kind === 'video');
    const armadillos = s.pets.filter((p) => p.kind === 'armadillo');
    for (const b of s.bugs) {
      b.hot = b.kind !== 'video' && b.kind !== 'boss' && noisy.some((v) => Math.hypot(v.x - b.x, v.y - b.y) < NOISE.range);
      b.slow = 0;
      if (b.kind !== 'note') for (const p of armadillos) if (Math.hypot(p.x - b.x, p.y - b.y) <= ANIMALS.armadillo.range[p.lv] + 0.25) b.slow = b.slow ? Math.min(b.slow, ANIMALS.armadillo.n![p.lv]) : ANIMALS.armadillo.n![p.lv];
      if (b.glass > 0) b.glass -= DT;
      if (b.lag > 0) { b.lag -= DT; b.slow = b.slow ? Math.min(b.slow, b.lagBy) : b.lagBy; }
      if (b.sting > 0) {
        // Half a second's worth at a time.
        const half = Math.floor(b.sting * 2);
        b.sting -= DT;
        if (Math.floor(b.sting * 2) < half) this.hurt(b, b.stung / 2, s.pets.find((p) => p.id === b.squirrel) ?? null);
      }
    }
    for (const d of s.dams) {
      d.t -= DT;
      const a = ANIMALS[d.kind];
      if (d.kind === 'otter') {
        for (const b of s.bugs) if (b.hp > 0 && b.kind !== 'note' && !b.air && b.lag <= 0 && Math.hypot(b.x - d.x, b.y - d.y) < 0.6) { this.tire(b, a.n![d.lv]); this.hurt(b, a.dmg[d.lv], this.owner(d)); }
      } else if (d.kind === 'duck' && d.t <= 0) {
        this.events.push({ t: 'blast', kind: 'duck', x: d.x, y: d.y, r: a.wide! });
        for (const b of s.bugs.slice()) if (b.hp > 0 && b.kind !== 'note' && this.seen(b) && Math.hypot(b.x - d.x, b.y - d.y) <= a.wide!) this.hurt(b, a.dmg[d.lv], this.owner(d));
      }
    }
    s.dams = s.dams.filter((d) => d.t > 0);
    const calmers = s.pets.filter((p) => p.kind === 'capybara');
    for (const p of s.pets) {
      p.haste = 0;
      if (p.kind !== 'capybara') for (const q of calmers) if (Math.hypot(p.x - q.x, p.y - q.y) <= ANIMALS.capybara.range[q.lv]) p.haste = Math.max(p.haste, ANIMALS.capybara.n![q.lv]);
    }
    for (const b of s.bugs.slice()) if (b.hp > 0) this.walkBug(b);
    for (const p of s.pets) {
      if (p.act > 0) p.act -= DT;
      if ((p.cd -= DT * (1 + p.haste)) <= 0) {
        // Whoever has a pace of its own sets it in there.
        p.cd = 0;
        if (this.useful(p)) { p.cd ||= ANIMALS[p.kind].cd[p.lv]; p.act = 0.24; }
      }
    }
    s.bugs = s.bugs.filter((b) => b.hp > 0);
    if (s.lives <= 0) { s.phase = 'lost'; this.events.push({ t: 'lost' }); return; }
    if (s.queue.length || s.bugs.length) return;
    let pay = 0;
    for (const n of s.owed) pay += bonus(n);
    s.owed = [];
    s.money += pay;
    if (s.wave === this.map.waves.length) { s.phase = 'won'; this.events.push({ t: 'won' }); } else { s.phase = 'build'; this.events.push({ t: 'clear', n: s.wave, pay }); }
  }
}
