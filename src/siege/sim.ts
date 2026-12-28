// The rules of the siege. No drawing and no page in here: the balance tool runs it by itself.
// The whole state is plain data. Places are in cells, whole numbers being the middle of one.
import { ANIMALS, CRUMBS, EARLY, FISTS, FOES, LEVELS, LITTER, LIVES, NOISE, RAISE, REFUND, SLAM, SLIME, bonus, growth, type BlockKind, type Cell, type FoeKind, type Kind, type Level } from './data';

export const HZ = 60;
const DT = 1 / HZ;
export const DIRS: Cell[] = [[0, 1], [1, 0], [-1, 0], [0, -1]];

export interface Block { id: number; kind: BlockKind; x: number; y: number; w: number; h: number }
export interface Pet { id: number; kind: Kind; x: number; y: number; lv: number; cd: number; dir: number; paid: number; fresh: boolean; act: number; kills: number }
export interface Bug {
  id: number; kind: FoeKind; x: number; y: number; hp: number; max: number;
  /** The cell it is walking to. */
  tx: number; ty: number;
  slow: number; stun: number; hot: boolean; lane: number; walk: number; litter: number;
  /** On its way through the air after a shove or a pull. */
  air: { fx: number; fy: number; tx: number; ty: number; t: number; secs: number; pit: boolean; slam: number } | null;
}
export type Ev =
  | { t: 'smash' | 'spikes' | 'slime'; id: number; x: number; y: number; r: number }
  | { t: 'punch' | 'heavy'; id: number; x: number; y: number; dir: number }
  | { t: 'hook'; id: number; x: number; y: number; bug: number }
  | { t: 'heart'; id: number; x: number; y: number; bug: number; bx: number; by: number }
  | { t: 'hurt'; bug: number; x: number; y: number; dmg: number }
  | { t: 'slam'; x: number; y: number }
  | { t: 'die'; kind: FoeKind; x: number; y: number; pay: number }
  | { t: 'fall'; kind: FoeKind; x: number; y: number; pay: number }
  | { t: 'leak'; kind: FoeKind; bite: number }
  | { t: 'wave'; n: number } | { t: 'clear'; n: number; pay: number } | { t: 'won' } | { t: 'lost' };

export interface State {
  tick: number; next: number; money: number; lives: number;
  /** Waves begun so far. */
  wave: number;
  phase: 'build' | 'wave' | 'won' | 'lost';
  blocks: Block[]; pets: Pet[]; bugs: Bug[];
  queue: { at: number; kind: FoeKind; wave: number; from: number }[];
  /** Waves that are begun but whose bonus is not paid. */
  owed: number[];
  stats: { killed: number; fell: number };
}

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
      tick: 0, next: 100, money: map.money, lives: LIVES, wave: 0, phase: 'build',
      blocks: map.blocks.map(([kind, x, y, w, h]) => ({ id: id++, kind, x, y, w, h })), pets: [], bugs: [], queue: [], owed: [], stats: { killed: 0, fell: 0 },
    };
    this.dist = this.field();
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
    const pet: Pet = { id: s.next++, kind, x, y, lv: 0, cd: 0.3, dir: dir ?? this.facing(x, y), paid: ANIMALS[kind].cost, fresh: !this.locked, act: 0, kills: 0 };
    s.pets.push(pet);
    return pet;
  }
  /** The way a kangaroo had best look from here: at a pit beyond a free cell, else along the road. */
  facing(x: number, y: number): number {
    const free = (u: number, v: number) => this.inside(u, v) && this.dist[this.at(u, v)] >= 0 && !(u === x && v === y);
    let best = 1;
    let score = -1;
    const road = new Set(this.paths().flat().map((c) => this.at(...c)));
    DIRS.forEach(([dx, dy], i) => {
      if (!free(x + dx, y + dy)) return;
      const n = 1 + (this.isPit(x + 2 * dx, y + 2 * dy) ? 4 : 0) + (road.has(this.at(x + dx, y + dy)) ? 2 : 0);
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
    if ('lv' in o) o.dir = this.facing(x, y);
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
    s.phase = 'wave';
    for (const p of s.pets) p.fresh = false;
    this.events.push({ t: 'wave', n: s.wave });
    return true;
  }

  // ---- foes ---------------------------------------------------------------------------------
  private spawn(kind: FoeKind, x: number, y: number, hp: number): Bug {
    const id = this.s.next++;
    const [tx, ty] = kind === 'note' ? this.map.home : [Math.round(x), Math.round(y)];
    const b: Bug = { id, kind, x, y, hp, max: hp, tx, ty, slow: 0, stun: 0, hot: false, lane: ((id * 7919) % 13) / 13 - 0.5, walk: 0, litter: LITTER, air: null };
    this.s.bugs.push(b);
    return b;
  }
  heft(b: Bug): number { return FOES[b.kind].weight * (b.hp / b.max); }
  private hurt(b: Bug, dmg: number, by: Pet | null): void {
    if (b.hp <= 0) return;
    if (by?.kind !== 'snail') dmg = Math.max(1, dmg - (FOES[b.kind].hide ?? 0));
    b.hp -= dmg;
    this.events.push({ t: 'hurt', bug: b.id, x: b.x, y: b.y, dmg });
    if (b.hp > 0) return;
    const pay = FOES[b.kind].pay;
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
    if (b.stun > 0) { b.stun -= DT; return; }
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
  private useful(p: Pet): boolean {
    const a = ANIMALS[p.kind];
    const dmg = a.dmg[p.lv];
    const r = a.range[p.lv];
    if (p.kind === 'kangaroo') {
      const [dx, dy] = DIRS[p.dir];
      const power = a.power![p.lv];
      const there = this.s.bugs.filter((b) => b.hp > 0 && !b.air && this.seen(b) && b.kind !== 'note' && Math.abs(b.x - p.x - dx) < 0.56 && Math.abs(b.y - p.y - dy) < 0.56);
      if (!there.length) return false;
      // Those it can shift come first, and of them the one with most health.
      there.sort((u, v) => +(this.heft(v) <= power) - +(this.heft(u) <= power) || v.hp - u.hp);
      let moved = false;
      for (const b of there.slice(0, FISTS[p.lv])) {
        const to = this.throwTo(b, p.dir, 1);
        if (this.heft(b) <= power) {
          moved = true;
          if (to.pit) p.kills++;
          if (!to.pit) this.hurt(b, dmg, p);
          if (b.hp > 0) this.fling(b, to, dmg * (SLAM - 1));
        } else {
          this.hurt(b, dmg, p);
          b.stun = Math.max(b.stun, 0.15);
        }
      }
      this.events.push({ t: moved ? 'punch' : 'heavy', id: p.id, x: p.x + dx, y: p.y + dy, dir: p.dir });
      return true;
    }
    if (p.kind === 'fox') {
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
    const all = this.near(p, r, !!a.air);
    if (!all.length) return false;
    if (p.kind === 'flamingo') {
      let b = all[0];
      for (const o of all) if (this.left(o) < this.left(b)) b = o;
      this.face(p, b);
      this.events.push({ t: 'heart', id: p.id, x: p.x, y: p.y, bug: b.id, bx: b.x, by: b.y });
      this.hurt(b, dmg, p);
      return true;
    }
    if (p.kind !== 'snail') this.events.push({ t: p.kind === 'badger' ? 'smash' : 'spikes', id: p.id, x: p.x, y: p.y, r });
    for (const b of all) this.hurt(b, dmg, p);
    return true;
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
      if (q.kind !== 'note') [b.tx, b.ty] = this.map.starts[q.from];
      else b.y = (b.lane * 0.8 + 0.5) * (this.map.rows - 1);
    }
    const noisy = s.bugs.filter((b) => b.kind === 'video');
    const snails = s.pets.filter((p) => p.kind === 'snail');
    for (const b of s.bugs) {
      b.hot = b.kind !== 'video' && b.kind !== 'boss' && noisy.some((v) => Math.hypot(v.x - b.x, v.y - b.y) < NOISE.range);
      b.slow = 0;
      if (b.kind !== 'note') for (const p of snails) if (Math.hypot(p.x - b.x, p.y - b.y) <= ANIMALS.snail.range[p.lv] + 0.25) b.slow = b.slow ? Math.min(b.slow, SLIME[p.lv]) : SLIME[p.lv];
    }
    for (const b of s.bugs.slice()) if (b.hp > 0) this.walkBug(b);
    for (const p of s.pets) {
      if (p.act > 0) p.act -= DT;
      if ((p.cd -= DT) <= 0) {
        if (this.useful(p)) { p.cd = ANIMALS[p.kind].cd[p.lv]; p.act = 0.24; } else p.cd = 0;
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
