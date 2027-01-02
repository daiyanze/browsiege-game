// The rules of the island, in fixed steps and without a page, so that tests can play them.
import { Rng } from '../../../shared/engine';
import type { Dino } from './art';
import { BAG, ARM, BACK, BOSS_EVERY, BUILDS, CALL, CALL_BOSS, CATAPULT, CELL, DAY, DINOS, FAN, FIRE, FIRST, FULL, GEAR, H, HERDS, HZ, LEASH, LEVELS, MAKES, MAST_HP, ME, MEAL, MENDER, NIGHT, PEACE, POWER, RAIDERS, SPIKES, TOP, TOUGH, TURRET, W, WARN, pack, upgrade, type BuildKind, type Cost, type GearKind, type Mode } from './data';
import { CAMP, SAND, shore, spot } from './land';
import { hyp } from '../../../shared/content/hyp';

export interface Input { x: number; y: number; hit: boolean; shoot: boolean; eat: boolean; place: boolean; up: boolean;
  /** Takes the building down that an upgrade would go to. */
  raze: boolean;
  /** Where the mouse, a finger or the right stick points, or null when what is in front of the player counts. */
  at: { x: number; y: number } | null;
  /** Goes on putting down in front as long as it is held. */
  lay: boolean;
  /** Held while pointing: draws a row, which is put up when this ends. */
  drag: boolean;
  /** Takes this in hand, or makes it, or with null puts away what is in hand. */
  want?: BuildKind | GearKind | null;
  /** Gives up the row that is being drawn. */
  undo?: boolean;
}
export const idle = (): Input => ({ x: 0, y: 0, hit: false, shoot: false, eat: false, place: false, up: false, raze: false, at: null, lay: false, drag: false });
export type NodeKind = 'tree' | 'rock' | 'bush';
export interface Node { id: number; kind: NodeKind; x: number; y: number; r: number; left: number; back: number; look: number }
export interface Build { id: number; kind: BuildKind | 'mast'; x: number; y: number; hp: number; max: number; wait: number; level: number }
export interface Beast {
  id: number; kind: Dino; x: number; y: number; hp: number; top: number; face: 1 | -1; a: number; wait: number; think: number;
  /** calm: walks about its home. hunt: after somebody. run: away. */
  mood: 'calm' | 'hunt' | 'run'; home: { x: number; y: number }; raid: boolean; atMast: boolean; bite: number; hurt: number; moving: boolean; guard: boolean;
  /** Seconds until it comes, after it has seen somebody by day. */
  warn: number;
}
export interface Shot { x: number; y: number; vx: number; vy: number; left: number; hit: number; kind: 'arrow' | 'stone' | 'spit'; of: number; id: number }
export interface Part { x: number; y: number; at: 'land' | 'hand' | 'mast';
  /** Who carries it. */
  by?: number }
export type Event =
  | { e: 'swing' | 'miss' | 'shoot' | 'eat' | 'full' | 'none' | 'hurt' | 'starve' | 'part' | 'fix' | 'call' | 'boss' | 'night' | 'day' | 'won' | 'lost' | 'howl' | 'down'; n?: number }
  | { e: 'chop' | 'thud' | 'bitten' | 'broke' | 'dead' | 'built' | 'repair' | 'poor' | 'upgrade' | 'razed' | 'made' | 'blast' | 'top'; x: number; y: number; what?: string; n?: number };
/** `by` is whose doing it was, for what only concerns that one. */
export type Said = Event & { by: number };
export interface Setup { seed: number; mode: Mode; level: number; people?: number }
/** Somebody on the island. */
export interface Hand {
  x: number; y: number; hp: number; full: number; a: number; face: 1 | -1; wait: number; swing: number; hurt: number; moving: boolean; eatWait: number;
  /** What is about to be put up. */
  plan: BuildKind | null;
  aim: Input['at'];
  /** The row that is being drawn, from one cell to another. */
  row: { from: { x: number; y: number }; to: { x: number; y: number } } | null;
  /** With friends: seconds until this one is on its feet again. */
  down: number;
  /** Has left for good. */
  gone: boolean;
}
/** Seconds that somebody who fell stays away, while there are others who go on. */
export const REST = 15;
/** How many more come for each friend. */
export const MORE = 0.3;
/** What of the rules is needed to go on from here. */
const KEPT = ['crew', 'bag', 'gear', 'nodes', 'builds', 'beasts', 'shots', 'parts', 'tick', 'day', 'dark', 'left', 'call', 'phase', 'kills', 'ids', 'due', 'bossIn', 'restock'] as const;

const near = (a: { x: number; y: number }, b: { x: number; y: number }) => hyp(a.x - b.x, a.y - b.y);
const LEFT: Record<NodeKind, number> = { tree: 5, rock: 6, bush: 2 };
const GIVES: Record<NodeKind, ['wood' | 'stone' | 'food', number]> = { tree: ['wood', 2], rock: ['stone', 2], bush: ['food', 2] };
const AGAIN: Record<NodeKind, number> = { tree: 110, rock: 120, bush: 60 };

/** What the player gets through. */
const OPEN = (k: BuildKind | 'mast') => k === 'door' || k === 'spikes';

export class Sim {
  crew: Hand[];
  /** Whose turn it is within a step, and between steps who sits at this device. `me` and what is in hand are always of this one. */
  who = 0;
  mine = 0;
  get me(): Hand { return this.crew[this.who]; }
  get plan() { return this.me.plan; }
  set plan(v) { this.me.plan = v; }
  get aim() { return this.me.aim; }
  set aim(v) { this.me.aim = v; }
  get row() { return this.me.row; }
  set row(v) { this.me.row = v; }
  bag = { ...BAG };
  gear: Record<GearKind, boolean> = { tool: false, bow: false, coat: false };
  nodes: Node[] = [];
  builds: Build[] = [];
  beasts: Beast[] = [];
  shots: Shot[] = [];
  parts: Part[] = [];
  /** Steps since the start. */
  tick = 0;
  day = 1;
  dark = false;
  /** Seconds until day or night is over. */
  left = FIRST;
  /** Seconds until help is there, or -1 while nobody was called. */
  call = -1;
  phase: 'play' | 'won' | 'lost' = 'play';
  kills = 0;
  events: Said[] = [];
  private rng: Rng;
  private ids = 1;
  private due: { at: number; kind: Dino }[] = [];
  private bossIn = -1;
  private restock = 0;

  constructor(readonly set: Setup) {
    this.rng = new Rng(set.seed);
    this.crew = Array.from({ length: set.people ?? 1 }, (_, i) => ({ x: CAMP.x + [60, -60, 60, -60][i], y: CAMP.y + [30, 30, 70, 70][i], hp: ME.hp, full: 100, a: 0, face: 1, wait: 0, swing: 0, hurt: 0, moving: false, eatWait: 0, plan: null, aim: null, row: null, down: 0, gone: false }));
    if (set.mode === 'rescue') {
      this.builds.push({ id: this.ids++, kind: 'mast', x: this.snap(CAMP.x), y: this.snap(CAMP.y - 60), hp: MAST_HP, max: MAST_HP, wait: 0, level: 1 });
      // One west, one north, one east, each with somebody around it.
      [1.02, 1.5, 1.98].forEach((a, i) => {
        const p = spot(Math.PI * (a + this.span(-0.05, 0.05)), this.span(0.66, 0.76));
        this.parts.push({ ...p, at: 'land' });
        const [kind, n] = ([['quick', 3], ['crumb', 4], ['spit', 2]] as [Dino, number][])[i];
        for (let k = 0; k < n; k++) this.beast(kind, p.x + this.span(-60, 60), p.y + this.span(-50, 50), { guard: true });
      });
    }
    for (const [kind, n, gap] of [['tree', 120, 62], ['rock', 38, 80], ['bush', 34, 80]] as [NodeKind, number, number][]) for (let i = 0, tries = 0; i < n && tries < 4000; tries++) {
      const p = spot(this.span(0, Math.PI * 2), Math.sqrt(this.span(0.004, (SAND - 0.03) ** 2)));
      if (near(p, CAMP) < 150 || this.parts.some((q) => near(p, q) < 60) || this.nodes.some((q) => near(p, q) < gap)) continue;
      this.nodes.push({ id: this.ids++, kind, ...p, r: kind === 'tree' ? 9 : 17, left: LEFT[kind], back: 0, look: i });
      i++;
    }
    for (const [kind, n] of HERDS) for (let i = 0; i < n; i++) this.stray(kind);
  }

  private span(a: number, b: number): number { return a + this.rng.next() * (b - a); }
  private snap(v: number): number { return Math.floor(v / CELL) * CELL + CELL / 2; }
  private say(e: Event): void { this.events.push({ ...e, by: this.who }); }
  /** Those on their feet. */
  private get up(): Hand[] { return this.crew.filter((h) => !h.gone && h.down <= 0); }
  private get people(): number { return this.crew.reduce((n, h) => n + +!h.gone, 0); }
  /** More come when there are more to stand against them. */
  private get more(): number { return 1 + MORE * (this.people - 1); }
  /** Whether somebody on their feet is closer than this. */
  private by(o: { x: number; y: number }, r: number): boolean { return this.up.some((h) => near(o, h) < r); }
  /** Whoever is closest. */
  private closest(o: { x: number; y: number }): number {
    let best = this.who, d = Infinity;
    this.crew.forEach((h, i) => { const q = near(h, o); if (!h.gone && h.down <= 0 && q < d) { d = q; best = i; } });
    return best;
  }
  save(): object { return { ...Object.fromEntries(KEPT.map((k) => [k, this[k as 'crew']])), rng: this.rng.state }; }
  adopt(s: any): void {
    for (const k of KEPT) (this as any)[k] = s[k];
    this.rng.state = s.rng;
  }
  /** Leaves for good. */
  quit(who: number): void { this.fall(who); this.crew[who].gone = true; }
  private fall(who: number): void {
    const h = this.crew[who];
    Object.assign(h, { hp: 0, down: REST, plan: null, aim: null, row: null, moving: false });
    for (const p of this.parts) if (p.at === 'hand' && p.by === who) Object.assign(p, { at: 'land', x: h.x, y: h.y });
  }
  private stray(kind: Dino): void {
    for (let i = 0; i < 60; i++) {
      const p = spot(this.span(0, Math.PI * 2), Math.sqrt(this.span(0.02, 0.6)));
      if (near(p, CAMP) > (DINOS[kind].bite ? PEACE : 300) && !this.by(p, 480)) { this.beast(kind, p.x, p.y); return; }
    }
  }
  beast(kind: Dino, x: number, y: number, more: Partial<Beast> = {}): Beast {
    const b: Beast = { id: this.ids++, kind, x, y, hp: DINOS[kind].hp, top: 0, face: 1, a: this.span(0, 6), wait: 0, think: 0, mood: 'calm', home: { x, y }, raid: false, atMast: false, bite: 0, hurt: 0, moving: false, guard: false, warn: 0, ...more };
    b.top = b.hp;
    this.beasts.push(b);
    return b;
  }

  can(c: Cost): boolean { return this.bag.wood >= c.wood && this.bag.stone >= c.stone; }
  private pay(c: Cost): void { this.bag.wood -= c.wood; this.bag.stone -= c.stone; }
  /** Takes a building in hand or puts it away, or makes a piece of gear at once. False when there is too little. */
  choose(what: BuildKind | GearKind | null): boolean {
    this.row = null;
    if (what === null) { this.plan = null; return true; }
    if (what in GEAR) {
      const g = what as GearKind;
      if (this.gear[g] || !this.can(GEAR[g])) return false;
      this.pay(GEAR[g]);
      this.gear[g] = true;
      this.say({ e: 'built', x: this.me.x, y: this.me.y, what });
      return true;
    }
    if (!this.can(BUILDS[what as BuildKind])) return false;
    this.plan = what as BuildKind;
    return true;
  }
  /** The cell that is pointed at, as far as the arm goes, or the one in front of the player. */
  private cell(): { x: number; y: number } {
    const m = this.me, t = this.aim;
    if (!t) return { x: this.snap(m.x + Math.cos(m.a) * 44), y: this.snap(m.y + Math.sin(m.a) * 44) };
    const k = Math.min(1, ARM / Math.max(1, near(t, m)));
    return { x: this.snap(m.x + (t.x - m.x) * k), y: this.snap(m.y + (t.y - m.y) * k) };
  }
  /** Where a building would go. Without a pointer it is the free cell closest to the one in front, so that nobody has to shuffle about. */
  ahead(): { x: number; y: number } {
    const p = this.cell();
    if (this.aim || this.fits(p)) return p;
    const all: { x: number; y: number }[] = [];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) all.push({ x: p.x + i * CELL, y: p.y + j * CELL });
    return all.sort((a, b) => near(a, p) - near(b, p) || near(a, this.me) - near(b, this.me)).find((q) => this.fits(q)) ?? p;
  }
  /** A door may take the place of a wall. Nothing solid goes where the player stands. */
  fits(p: { x: number; y: number }, kind = this.plan): boolean {
    const half = CELL / 2 + ME.r - 1;
    if (kind && !OPEN(kind) && this.up.some((m) => hyp(Math.max(0, Math.abs(m.x - p.x) - CELL / 2), Math.max(0, Math.abs(m.y - p.y) - CELL / 2)) < half - CELL / 2)) return false;
    return shore(p.x, p.y) < 0.95 && !this.builds.some((b) => Math.abs(b.x - p.x) < CELL - 1 && Math.abs(b.y - p.y) < CELL - 1 && !(kind === 'door' && b.kind === 'wall' && near(b, p) < 1)) && !this.nodes.some((n) => n.left > 0 && near(n, p) < n.r + 16) && !this.beasts.some((b) => near(b, p) < DINOS[b.kind].r + 14);
  }
  private place(p = this.ahead()): void {
    const kind = this.plan!;
    if (!this.can(BUILDS[kind]) || !this.fits(p)) return this.say({ e: 'poor', ...p });
    this.pay(BUILDS[kind]);
    this.builds = this.builds.filter((b) => near(b, p) > 1);
    this.builds.push({ id: this.ids++, kind, ...p, hp: BUILDS[kind].hp, max: BUILDS[kind].hp, wait: MAKES[kind]?.[1] ?? 0, level: 1 });
    this.say({ e: 'built', ...p, what: kind });
    if (!this.can(BUILDS[kind])) this.plan = null;
  }

  /** While the button is held on a walk, every free cell in front gets one. */
  private lay(): void { const p = this.cell(); if (this.fits(p)) this.place(p); }
  /** The cells of the row that is being drawn, side by side without a gap, and which of them would get a building. */
  line(): { x: number; y: number; ok: boolean }[] {
    if (!this.row || !this.plan) return [];
    const { from, to } = this.row, c = BUILDS[this.plan], all: { x: number; y: number; ok: boolean }[] = [];
    const w = Math.round(Math.abs(to.x - from.x) / CELL), h = Math.round(Math.abs(to.y - from.y) / CELL), sx = Math.sign(to.x - from.x) * CELL, sy = Math.sign(to.y - from.y) * CELL;
    let { x, y } = from, paid = 0;
    for (let i = 0, j = 0; ; ) {
      const ok = this.fits({ x, y }) && this.can({ wood: c.wood * (paid + 1), stone: c.stone * (paid + 1) });
      if (ok) paid++;
      all.push({ x, y, ok });
      if (i === w && j === h) return all;
      if (j === h || (i < w && (i + 0.5) * h < (j + 0.5) * w)) { i++; x += sx; } else { j++; y += sy; }
    }
  }
  /** Lets go of the button: the whole row is put up at once. */
  private deploy(): void {
    const all = this.line(), good = all.filter((p) => p.ok);
    this.row = null;
    if (!good.length) return this.say({ e: 'poor', x: all[0].x, y: all[0].y });
    for (const p of good) this.place(p);
  }

  /** The building an upgrade would go to: the one that is pointed at, else the one in front of the player. */
  facing(): Build | undefined {
    const t = this.aim, over = t && this.builds.filter((b) => b.kind !== 'mast' && Math.abs(b.x - t.x) <= 20 && t.y > b.y - 34 && t.y < b.y + 22 && near(b, this.me) < ARM + 20).sort((a, b) => near(a, t) - near(b, t))[0];
    if (over) return over;
    const m = this.me, x = m.x + Math.cos(m.a) * 26, y = m.y + Math.sin(m.a) * 26;
    // What is put down in front stands on a grid, up to 63 away.
    return this.builds.filter((b) => b.kind !== 'mast' && near(b, m) < 66).sort((a, b) => near(a, { x, y }) - near(b, { x, y }))[0];
  }
  private raise(): void {
    const w = this.facing();
    if (!w) return;
    const kind = w.kind as BuildKind;
    if (w.level >= TOP) return this.say({ e: 'top', x: w.x, y: w.y });
    const c = upgrade(kind, w.level);
    if (!this.can(c)) return this.say({ e: 'poor', x: w.x, y: w.y, what: 'upgrade' });
    this.pay(c);
    w.level++;
    w.hp = w.max = Math.round(BUILDS[kind].hp * TOUGH[w.level - 1]);
    this.say({ e: 'upgrade', x: w.x, y: w.y, what: kind, n: w.level });
  }

  private raze(): void {
    const w = this.facing();
    if (!w) return;
    const kind = w.kind as BuildKind;
    for (const g of ['wood', 'stone'] as const) { let n = BUILDS[kind][g]; for (let l = 1; l < w.level; l++) n += upgrade(kind, l)[g]; this.bag[g] += Math.floor(n * BACK * (w.hp / w.max)); }
    this.builds = this.builds.filter((b) => b !== w);
    this.say({ e: 'razed', x: w.x, y: w.y, what: kind });
  }

  step(i: Input = idle(), by: Record<number, Input> = { 0: i }): void {
    this.events = [];
    if (this.phase !== 'play') return;
    this.tick++;
    const dt = 1 / HZ;
    this.clock(dt);
    this.crew.forEach((h, n) => {
      this.who = n;
      if (h.gone) return;
      if (h.down > 0) { if ((h.down -= dt) <= 0) Object.assign(h, { x: CAMP.x + 60, y: CAMP.y + 30, hp: ME.hp * 0.6, full: Math.max(h.full, 60) }); return; }
      const i = by[n] ?? idle();
      h.aim = i.at;
      if (i.undo) h.row = null;
      if (i.want !== undefined) this.choose(i.want);
      this.player(i, dt);
    });
    for (const b of this.beasts) { this.who = this.closest(b); this.live(b, dt); }
    this.stand(dt);
    this.fly(dt);
    for (const n of this.nodes) if (n.back > 0 && (n.back -= dt) <= 0) { if (this.by(n, 40) || this.builds.some((b) => near(b, n) < 36)) n.back = 5; else n.left = LEFT[n.kind]; }
    this.beasts = this.beasts.filter((b) => b.hp > 0 && !(b.mood === 'run' && b.raid && !this.by(b, 620)));
    this.builds = this.builds.filter((b) => b.hp > 0);
    if (this.phase === 'play') {
      const up = this.up;
      if (up.every((h) => h.hp <= 0)) this.end('lost');
      else if (this.set.mode === 'rescue' && !this.builds.some((b) => b.kind === 'mast')) this.end('lost');
      else for (const h of up) if (h.hp <= 0) { this.who = this.crew.indexOf(h); this.fall(this.who); this.say({ e: 'down' }); }
    }
    this.who = this.mine;
  }
  private end(how: 'won' | 'lost'): void { this.phase = how; this.say({ e: how }); }

  private clock(dt: number): void {
    if (this.call >= 0) {
      const was = this.call;
      this.call -= dt;
      if (was > CALL - CALL_BOSS && this.call <= CALL - CALL_BOSS) this.boss();
      // A few at a time until the end.
      if (Math.floor(was / 13) !== Math.floor(this.call / 13)) for (let n = 0; n < Math.round((2 + this.day * 0.7) * LEVELS[this.set.level].many * this.more); n++) this.due.push({ at: this.tick + n * 25, kind: this.raider() });
      if (this.call <= 0) return this.end('won');
    } else if ((this.left -= dt) <= 0) {
      this.dark = !this.dark;
      if (this.dark) {
        this.left = NIGHT;
        this.say({ e: 'night', n: this.day });
        const n = Math.round(pack(this.day, this.set.level) * (this.set.mode === 'endless' ? 1 + 0.05 * (this.day - 1) : 1) * this.more);
        for (let k = 0; k < n; k++) this.due.push({ at: this.tick + Math.round((2 + (k / n) * NIGHT * 0.6) * HZ), kind: this.raider() });
        if (this.set.mode === 'endless' && this.day % BOSS_EVERY === 0) this.bossIn = 10;
      } else {
        this.day++;
        this.left = DAY;
        this.due = [];
        for (const b of this.beasts) if (b.raid && b.kind !== 'cache') b.mood = 'run';
        this.say({ e: 'day', n: this.day });
      }
    }
    if (this.bossIn > 0 && (this.bossIn -= dt) <= 0) this.boss();
    for (const d of this.due.filter((q) => q.at <= this.tick)) this.raid(d.kind);
    this.due = this.due.filter((q) => q.at > this.tick);
    // Whoever was hunted comes back in time, so that nobody has to starve.
    if ((this.restock += dt) > 25) { this.restock = 0; for (const [k, n] of HERDS) if (this.beasts.filter((b) => b.kind === k && !b.raid && !b.guard).length < n) this.stray(k); }
  }
  private raider(): Dino {
    const all = RAIDERS.filter((r) => r[1] <= this.day);
    let at = this.span(0, all.reduce((n, r) => n + r[2], 0));
    return (all.find((r) => (at -= r[2]) < 0) ?? all[0])[0];
  }
  /** More of them at once, from where those of the night come. For the rules of a mod. */
  send(kind: Dino, n: number): void { while (n-- > 0) this.raid(kind); }
  private raid(kind: Dino): Beast {
    const up = this.up;
    if (up.length > 1) this.who = this.crew.indexOf(up[this.rng.int(up.length)]);
    let p = { x: this.me.x, y: this.me.y };
    for (let i = 0; i < 40; i++) {
      const a = this.span(0, Math.PI * 2);
      p = { x: this.me.x + Math.cos(a) * 560, y: this.me.y + Math.sin(a) * 560 };
      if (shore(p.x, p.y) < 0.93) break;
      p = spot(-Math.PI / 2 + this.span(-1, 1), 0.4);
    }
    // Where there is no end, they get tougher with every night.
    const hp = DINOS[kind].hp * (this.set.mode === 'endless' ? 1 + 0.09 * (this.day - 1) : 1);
    return this.beast(kind, p.x, p.y, { hp, raid: true, mood: 'hunt', atMast: this.call >= 0 && this.rng.next() < 0.5 });
  }
  private boss(): void {
    const b = this.raid('cache');
    b.atMast = this.call >= 0;
    b.top = b.hp *= [0.75, 1, 1.3][this.set.level] * this.more;
    this.say({ e: 'boss' });
  }

  private player(i: Input, dt: number): void {
    const m = this.me;
    m.wait -= dt; m.swing -= dt; m.hurt -= dt; m.eatWait -= dt;
    const d = hyp(i.x, i.y);
    m.moving = d > 0.1;
    if (m.moving) {
      const k = Math.min(1, d) / d;
      m.a = Math.atan2(i.y, i.x);
      if (Math.abs(i.x) > 0.2) m.face = i.x > 0 ? 1 : -1;
      this.move(m, ME.r, i.x * k * ME.speed * dt, i.y * k * ME.speed * dt, false);
    }
    m.full = Math.max(0, m.full - (100 / FULL) * dt);
    if (!m.full) { m.hp -= 2 * dt; if (this.tick % (2 * HZ) === 0) this.say({ e: 'starve' }); }
    if (i.eat && m.eatWait <= 0) {
      m.eatWait = 0.5;
      if (!this.bag.food) this.say({ e: 'none' });
      else if (m.full > 96 && m.hp > ME.hp - 3) this.say({ e: 'full' });
      else { this.bag.food--; m.full = Math.min(100, m.full + MEAL.fill); m.hp = Math.min(ME.hp, m.hp + MEAL.heal); this.say({ e: 'eat' }); }
    }
    if (this.plan) { if (i.drag) { const p = this.cell(); if (!this.row) this.row = { from: p, to: p }; else if (this.aim) this.row.to = p; } else if (this.row) this.deploy(); else if (i.place) this.place(); else if (i.lay) this.lay(); } else if (i.hit && m.wait <= 0) this.swing();
    if (i.up && !this.plan) this.raise();
    if (i.raze && !this.plan) this.raze();
    if (i.shoot && this.gear.bow && m.wait <= 0) this.shoot();
    for (const p of this.parts) if (p.at === 'land' && near(p, m) < 30) { p.at = 'hand'; p.by = this.who; this.say({ e: 'part', n: this.parts.filter((q) => q.at !== 'land').length }); }
    const mast = this.builds.find((b) => b.kind === 'mast');
    if (mast && near(mast, m) < 80) for (const p of this.parts) if (p.at === 'hand' && (p.by ?? this.who) === this.who) {
      p.at = 'mast';
      const n = this.parts.filter((q) => q.at === 'mast').length;
      this.say({ e: 'fix', n });
      if (n === this.parts.length) { this.call = CALL; mast.hp = mast.max; this.dark = true; this.say({ e: 'call' }); }
    }
  }
  /** Hits whoever is close, else takes what grows here, else mends what is broken. */
  private swing(): void {
    const m = this.me;
    m.wait = ME.every; m.swing = 0.2;
    const close = <T extends { x: number; y: number }>(all: T[], r: (t: T) => number): T | undefined => all.map((t) => [near(t, m) - r(t), t] as const).filter(([d]) => d < ME.reach).sort((a, b) => a[0] - b[0])[0]?.[1];
    const turn = (t: { x: number; y: number }) => { m.a = Math.atan2(t.y - m.y, t.x - m.x); m.face = t.x < m.x ? -1 : 1; };
    const b = close(this.beasts.filter((q) => q.hp > 0), (q) => DINOS[q.kind].r);
    if (b) { turn(b); this.harm(b, this.gear.tool ? ME.better : ME.hit, true); return this.say({ e: 'swing' }); }
    const n = close(this.nodes.filter((q) => q.left > 0), (q) => q.r);
    if (n) {
      turn(n);
      const [good, much] = GIVES[n.kind];
      const got = this.gear.tool ? much + 1 : much;
      this.bag[good] += got;
      if (!--n.left) n.back = AGAIN[n.kind];
      return this.say({ e: 'chop', x: n.x, y: n.y, what: good, n: got });
    }
    const w = close(this.builds.filter((q) => q.hp < q.max), () => 24);
    if (w && this.bag.wood > 0) { turn(w); this.bag.wood--; w.hp = Math.min(w.max, w.hp + 30 * TOUGH[w.level - 1]); return this.say({ e: 'repair', x: w.x, y: w.y }); }
    this.say({ e: 'miss' });
  }
  private shoot(): void {
    const m = this.me;
    const t = this.beasts.filter((b) => b.hp > 0 && near(b, m) < ME.bowFar && (b.mood === 'hunt' || near(b, m) < 220)).sort((a, b) => +(b.mood === 'hunt') - +(a.mood === 'hunt') || near(a, m) - near(b, m))[0];
    m.wait = ME.bowEvery;
    if (!this.bag.wood) return this.say({ e: 'none', n: 1 });
    this.bag.wood--;
    if (t) { m.a = Math.atan2(t.y - m.y, t.x - m.x); m.face = t.x < m.x ? -1 : 1; }
    this.arrow(m.x, m.y - 6, m.a, ME.arrow);
    m.swing = 0.2;
    this.say({ e: 'shoot' });
  }
  private arrow(x: number, y: number, a: number, hit: number): void { this.shots.push({ x, y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, left: 0.7, of: 0.7, hit, kind: 'arrow', id: this.ids++ }); }
  /** Lands where `to` is now, in so many seconds. */
  private lob(kind: 'stone' | 'spit', from: { x: number; y: number }, to: { x: number; y: number }, secs: number, hit: number): void { this.shots.push({ x: from.x, y: from.y, vx: (to.x - from.x) / secs, vy: (to.y - from.y) / secs, left: secs, of: secs, hit, kind, id: this.ids++ }); }
  private fly(dt: number): void {
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.left -= dt;
      if (s.kind === 'arrow') {
        const b = this.beasts.find((q) => q.hp > 0 && near(q, s) < DINOS[q.kind].r + 6);
        if (b) { this.harm(b, s.hit * (DINOS[b.kind].shell ?? 1), false); s.left = 0; }
      } else if (s.left <= 0) {
        this.say({ e: 'blast', x: s.x, y: s.y, what: s.kind });
        if (s.kind === 'stone') { for (const b of this.beasts) if (near(b, s) < CATAPULT.blast + DINOS[b.kind].r && !DINOS[b.kind].flies) this.harm(b, s.hit, false); }
        else if (this.by(s, 26)) this.crew.forEach((m, i) => { this.who = i; if (!m.gone && m.down <= 0 && near(m, s) < 26) this.wound(s.hit); });
        else { const w = this.builds.find((q) => near(q, s) < 34); if (w) this.gnaw(w, s.hit); }
      }
    }
    this.shots = this.shots.filter((s) => s.left > 0);
  }
  private wound(n: number): void { this.me.hp -= n * (this.gear.coat ? ME.coat : 1); this.me.hurt = 0.25; this.say({ e: 'hurt' }); }
  private gnaw(w: Build, n: number): void { w.hp -= n; this.say({ e: w.hp > 0 ? 'bitten' : 'broke', x: w.x, y: w.y, what: w.kind }); }
  private harm(b: Beast, n: number, close: boolean): void {
    if (b.hp <= 0) return;
    b.hp -= n; b.hurt = 0.15;
    if (!DINOS[b.kind].bite) { b.mood = 'run'; b.think = 4; } else if (b.mood !== 'run' || !b.raid) b.mood = 'hunt';
    if (close && DINOS[b.kind].r < 15) { const a = Math.atan2(b.y - this.me.y, b.x - this.me.x); this.move(b, DINOS[b.kind].r, Math.cos(a) * 14, Math.sin(a) * 14, true); }
    if (b.hp > 0) return this.say({ e: 'thud', x: b.x, y: b.y, n });
    this.kills++;
    this.bag.food += DINOS[b.kind].food;
    this.say({ e: 'dead', x: b.x, y: b.y, what: b.kind, n: DINOS[b.kind].food });
  }

  /** Buildings that do their work by themselves. */
  private stand(dt: number): void {
    const hunting = this.beasts.filter((b) => b.hp > 0 && b.mood === 'hunt');
    for (const w of this.builds) {
      w.wait -= dt;
      const power = POWER[w.level - 1];
      if (w.kind === 'fire') for (const m of this.up) if (near(w, m) < FIRE.r && m.full > 0) m.hp = Math.min(ME.hp, m.hp + FIRE.heal * power * dt);
      if (w.kind === 'mender') for (const q of this.builds) if (q.hp < q.max && near(q, w) < MENDER.r) q.hp = Math.min(q.max, q.hp + MENDER.hp * power * dt);
      if (w.wait > 0) continue;
      const makes = MAKES[w.kind as BuildKind];
      if (makes) { w.wait = makes[1] / power; this.bag[makes[0]]++; this.say({ e: 'made', x: w.x, y: w.y, what: makes[0] }); }
      if (w.kind === 'turret') {
        const t = hunting.filter((b) => near(b, w) < TURRET.r).sort((a, b) => near(a, w) - near(b, w))[0];
        if (t) { w.wait = TURRET.every; this.arrow(w.x, w.y - 10, Math.atan2(t.y - w.y + 10, t.x - w.x), TURRET.hit * power); this.say({ e: 'shoot' }); }
      }
      if (w.kind === 'catapult') {
        // At whoever has the most others around them.
        const all = hunting.filter((b) => !DINOS[b.kind].flies && near(b, w) < CATAPULT.r && near(b, w) > CATAPULT.near);
        const t = all.map((b) => [all.filter((q) => near(q, b) < CATAPULT.blast).length + DINOS[b.kind].hp / 200, b] as const).sort((a, b) => b[0] - a[0])[0]?.[1];
        if (t) { w.wait = CATAPULT.every; this.lob('stone', w, t, 0.75, CATAPULT.hit * power); this.say({ e: 'shoot' }); }
      }
      if (w.kind === 'spikes') {
        const on = this.beasts.filter((b) => b.hp > 0 && !DINOS[b.kind].flies && near(b, w) < 20 + DINOS[b.kind].r * 0.6);
        if (on.length) { w.wait = 1; for (const b of on) { this.harm(b, SPIKES.hit * power, false); w.hp -= SPIKES.wear; } }
      }
    }
  }

  private live(b: Beast, dt: number): void {
    const k = DINOS[b.kind];
    const m = this.me;
    if (!k.bite && b.mood === 'hunt') b.mood = 'calm';
    b.wait -= dt; b.bite -= dt; b.hurt -= dt; b.think -= dt;
    b.moving = false;
    if (b.hp <= 0) return;
    if (b.mood === 'calm') {
      if (b.warn > 0) {
        this.turn(b, m.x - b.x);
        if ((b.warn -= dt) <= 0) { if (near(b, m) < k.sees * 1.3) b.mood = 'hunt'; b.think = 0; }
        return;
      }
      // On the first day they do not look very hard, and only a few come at once.
      const sees = k.sees * (this.day === 1 && !this.dark ? 0.7 : 1);
      if (k.bite && b.wait <= 0 && near(b, m) < sees && (b.guard || this.beasts.filter((q) => q.mood !== 'run' && !q.raid && !q.guard && (q.warn > 0 || q.mood === 'hunt')).length < LEVELS[this.set.level].chase * this.people)) { b.warn = WARN; this.say({ e: 'howl' }); return; }
      // Back home first, and at a good pace.
      if (near(b, b.home) > 200) return void this.go(b, Math.atan2(b.home.y - b.y, b.home.x - b.x), k.speed * 0.8, dt);
      if (b.think <= 0) { b.think = this.span(1.5, 5); b.a = near(b, b.home) > 140 ? Math.atan2(b.home.y - b.y, b.home.x - b.x) : this.span(0, Math.PI * 2); }
      // Walks for the first part of each thought and stands for the rest.
      if (b.think > 1.8) this.go(b, b.a, k.speed * 0.45, dt);
      return;
    }
    if (b.mood === 'run') {
      this.go(b, Math.atan2(b.y - m.y, b.x - m.x), k.speed * (b.raid ? 1.5 : 1.7), dt);
      if (!b.raid && b.think <= 0) { b.mood = 'calm'; b.home = { x: b.x, y: b.y }; }
      return;
    }
    // Those that only live here give up in the end.
    if (!b.raid && (near(b, m) > 300 || near(b, b.home) > LEASH)) { b.mood = 'calm'; b.wait = 5; return; }
    const mast = b.atMast ? this.builds.find((w) => w.kind === 'mast') : undefined;
    const goal: { x: number; y: number } = mast && near(b, m) > (b.kind === 'cache' ? 70 : 110) ? mast : m;
    const far = near(b, goal);
    if (goal === m && far < k.r + ME.r + 10) { this.turn(b, m.x - b.x); return this.biteMe(b); }
    if (k.spits && far < k.spits && (goal === m || far > 40)) {
      this.turn(b, goal.x - b.x);
      if (b.wait <= 0) { b.wait = k.every; b.bite = 0.35; this.lob('spit', b, goal, 0.6, k.bite * this.fierce()); }
      return;
    }
    let lit = 1;
    for (const w of this.builds) {
      if (w.kind === 'fire' && k.r < 15 && near(w, b) < FIRE.r) lit = Math.min(lit, FIRE.slow);
      if (w.kind === 'fan' && near(w, b) < FAN.r) lit = Math.min(lit, b.kind === 'cache' ? (1 + FAN.slow[w.level - 1]) / 2 : FAN.slow[w.level - 1]);
    }
    const hit = this.go(b, Math.atan2(goal.y - b.y, goal.x - b.x), k.speed * lit, dt);
    if (hit && b.wait <= 0) {
      b.wait = k.every; b.bite = 0.3;
      this.gnaw(hit, k.bite * this.fierce() * (k.smash ?? 1));
    }
  }
  private fierce(): number { return LEVELS[this.set.level].bite * (this.set.mode === 'endless' ? 1 + 0.05 * (this.day - 1) : 1); }
  private biteMe(b: Beast): void {
    if (b.wait > 0) return;
    const k = DINOS[b.kind];
    b.wait = k.every; b.bite = 0.3;
    this.wound(k.bite * this.fierce());
  }
  private turn(b: Beast, dx: number): void { if (Math.abs(dx) > 4) b.face = dx > 0 ? 1 : -1; }
  private go(b: Beast, a: number, speed: number, dt: number): Build | null {
    b.moving = true;
    this.turn(b, Math.cos(a) * 20);
    return this.move(b, DINOS[b.kind].r, Math.cos(a) * speed * dt, Math.sin(a) * speed * dt, true, DINOS[b.kind].flies);
  }
  /** Moves and is pushed out of what is in the way. Tells which building stopped a beast. The player gets through doors and over spikes. */
  private move(o: { x: number; y: number }, r: number, dx: number, dy: number, beast: boolean, flies = false): Build | null {
    const x = o.x + dx, y = o.y + dy;
    let stop: Build | null = null;
    if (shore(x, y) < 0.985) { o.x = x; o.y = y; } else if (shore(x, o.y) < 0.985) o.x = x; else if (shore(o.x, y) < 0.985) o.y = y;
    if (!flies) for (const n of this.nodes) {
      if (n.left <= 0 || n.kind === 'bush' || Math.abs(n.x - o.x) > 60 || Math.abs(n.y - o.y) > 60) continue;
      const d = near(n, o), least = n.r + Math.min(r, 16);
      // A little to the side as well, so that nobody stands before a tree for ever.
      if (d < least && d > 0) { const k = (least - d) / d, ox = o.x - n.x, oy = o.y - n.y; o.x += ox * k - oy * 0.06; o.y += oy * k + ox * 0.06; }
    }
    {
      if (!flies) for (const w of this.builds) {
        if (w.kind === 'spikes' || (!beast && OPEN(w.kind))) continue;
        const half = CELL / 2 + (w.kind === 'mast' ? 8 : 0), q = Math.min(r, 20);
        const px = Math.max(w.x - half, Math.min(w.x + half, o.x)), py = Math.max(w.y - half, Math.min(w.y + half, o.y));
        const ox = o.x - px, oy = o.y - py, d = hyp(ox, oy);
        if (d >= q) continue;
        stop = w;
        if (d > 0) { o.x += (ox / d) * (q - d); o.y += (oy / d) * (q - d); } else if (beast) o.y = w.y + half + q;
      }
      if (beast) for (const b of this.beasts) if (b !== o && b.hp > 0 && Math.abs(b.x - o.x) < 60 && Math.abs(b.y - o.y) < 60) { const d = near(b, o), least = (DINOS[b.kind].r + r) * 0.75; if (d < least && d > 0) { o.x += ((o.x - b.x) / d) * (least - d) * 0.3; o.y += ((o.y - b.y) / d) * (least - d) * 0.3; } }
    }
    o.x = Math.max(20, Math.min(W - 20, o.x)); o.y = Math.max(20, Math.min(H - 20, o.y));
    return stop;
  }
}
