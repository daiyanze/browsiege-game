// The rules of a table: balls, flippers and all that they run into, in steps of 1/60 s. `s` is plain data. No page in here.
import { Rng } from '../../../shared/engine';
import { AGAIN, ARM, ARROW, BEAST, BELT, DISC, FLIP, GUN, HARD, HOLD, HZ, KICK, MOST, PLUNGE, POST, PULL, PUSH, R, RING, SPRING, SUB, TOP_SPEED, WORTH, type Level, type TableId, type Tag } from './data';
import { EDGE, table, type Bump, type Flip, type P, type Table, type Target } from './tables';
import { hyp } from '../../../shared/content/hyp';

export interface Input { left: boolean; right: boolean; /** Pulls the plunger while held, and lets go when it is not. */ pull: boolean; /** Pushes the table, to the left, up or to the right. */ push: -1 | 0 | 1 | null }
export const idle = (): Input => ({ left: false, right: false, pull: false, push: null });
export interface Ball {
  id: number; x: number; y: number; vx: number; vy: number; /** Where it was a step ago, for the picture. */ ox: number; oy: number;
  /** Which rail it is on, how far along and how fast. */ rail: number; at: number; v: number;
  /** Which hole it is in, and for how long yet. */ hole: number; wait: number;
  /** Seconds in which holes, rails and lights leave it alone. */ free: number; /** Which light it is on, so that it lights it only once. */ lamp: number; /** Which turning plate it is on. */ disc: number; /** Is on the deck. */ deck: boolean; /** Seconds until paddles count again. */ calm: number;
  /** For balls that lie still: since when, and where. */ still: number; sx: number; sy: number;
  /** Plays itself out of the lane. */ auto: boolean;
}
export interface State {
  table: TableId; level: Level; tick: number; rng: number; phase: 'play' | 'over'; score: number; /** This one included. */ left: number; ball: number; mult: number;
  balls: Ball[]; /** Balls that still have to come into the lane by themselves. */ feed: number; next: number;
  angle: number[]; /** Up or down now. */ held: boolean[]; pull: number;
  /** Hits that a target still takes, 0 for down, and seconds until its row comes up again. */ hp: number[]; again: number[];
  lit: boolean[]; spin: number[]; turn: number[]; locked: number; multi: boolean;
  /** Caged balls: how far along and how fast. Beasts: hits until they open, and for how long yet. */ cage: { at: number; v: number }[]; beast: { hp: number; open: number }[];
  /** Kickers that are ready, seconds the post is up, which arrow is lit, and which of two tracks is next. */ kick: [boolean, boolean]; post: number; arrow: number; fork: 0 | 1;
  save: number; heat: number; tilt: boolean; done: [number, number, number]; /** Whether all three tasks are done, and how often. */ clears: number;
  /** For the coins and the end. */ hits: number; tasks: number;
}
export type Ev =
  | { e: 'hit'; tag: Tag; n: number; worth: number; x: number; y: number; id: number }
  | { e: 'knock'; hard: number; x: number; y: number } | { e: 'flip'; side: number } | { e: 'shot' } | { e: 'saved' } | { e: 'lost'; left: number } | { e: 'ball'; n: number }
  | { e: 'task'; n: number } | { e: 'clear'; n: number } | { e: 'mult'; n: number } | { e: 'push' } | { e: 'tilt' } | { e: 'rise'; group: number } | { e: 'open'; n: number } | { e: 'caught' } | { e: 'over' };

/** The end of a flipper. */
export const tip = (f: Flip, a: number): P => [f.x - f.side * f.len * Math.cos(a), f.y + f.len * Math.sin(a)];
/** Where a moon is, and how far off a target that moves. */
export const where = (b: Bump, secs: number): P => (b.turn ? [b.turn.x + b.turn.r * Math.cos(b.turn.a + b.turn.v * secs), b.turn.y + b.turn.r * Math.sin(b.turn.a + b.turn.v * secs)] : [b.x, b.y]);
export const moved = (k: Target, secs: number): P => { if (!k.move) return [0, 0]; const u = Math.sin((secs / k.move.secs) * 2 * Math.PI); return [k.move.dx * u, k.move.dy * u]; };
export const aim = (g: { dir: number; sweep: number }, secs: number): number => g.dir + g.sweep * Math.sin(secs * GUN.sweep);
const POWER: Record<number, number> = {};
/** How hard a ball has to be shot, for a longer table more. */
export const reach = (h: number): number => (POWER[h] ??= Math.sqrt(h / 180));

export class Sim {
  s: State; t: Table; events: Ev[] = [];
  private rng: Rng; /** A flipper went up in this step: cannons go off. */ private fire = false;
  constructor(seed: number, id: TableId, level: Level = 'normal') {
    this.t = table(id);
    const { t } = this, groups = Math.max(-1, ...t.targets.map((x) => x.group)) + 1;
    this.rng = new Rng(seed);
    this.s = {
      table: id, level, tick: 0, rng: this.rng.state, phase: 'play', score: 0, left: HARD[level].balls, ball: 1, mult: 1, balls: [], feed: 0, next: 1,
      angle: t.flips.map(() => FLIP.rest), held: t.flips.map(() => false), pull: 0, hp: t.targets.map((x) => x.hp), again: Array(groups).fill(0),
      lit: t.lamps.map(() => false), spin: t.spins.map(() => 0), turn: t.rings.map(() => 0), locked: 0, multi: false,
      cage: t.captives.map(() => ({ at: 0, v: 0 })), beast: t.beasts.map(() => ({ hp: BEAST.hits, open: 0 })), kick: [t.kicks, false], post: 0, arrow: 0, fork: 0,
      save: 0, heat: 0, tilt: false, done: [0, 0, 0], clears: 0, hits: 0, tasks: 0,
    };
    this.bring(false);
  }
  /** Goes on from what was kept. */
  static from(s: State): Sim { const sim = new Sim(1, s.table, s.level); sim.s = s; sim.rng.state = s.rng; return sim; }

  get pull(): number { return HARD[this.s.level].pull; }
  /** Whether a ball waits for the plunger. */
  get ready(): boolean { return this.s.balls.some((b) => this.waits(b) && !b.auto); }
  waits(b: Ball): boolean { return b.hole < 0 && b.rail < 0 && b.x > EDGE && b.y > this.t.h - 24 && Math.abs(b.vy) < 25; }
  magnetOn(i: number): boolean { const u = (this.s.tick / HZ / PULL.every + this.t.magnets[i].from) % 1; return u * PULL.every < PULL.on; }
  /** How often a task has to be done: more in every round. */
  need(i: number): number { return Math.ceil(this.t.tasks[i].n * (1 + this.s.clears)); }

  private bring(auto: boolean): void { const [x, y] = this.t.lane; this.s.balls.push({ id: this.s.next++, x, y, vx: 0, vy: 0, ox: x, oy: y, rail: -1, at: 0, v: 0, hole: -1, wait: 0, free: 0, lamp: -1, disc: -1, deck: false, calm: 0, still: 0, sx: x, sy: y, auto }); }
  /** More balls, one after the other. */
  more(n: number): void { this.s.feed = Math.min(6, this.s.feed + n); }
  award(n: number): number { const w = Math.round(n * this.s.mult * (this.s.clears ? 2 : 1)); this.s.score += w; return w; }

  hit(tag: Tag, x: number, y: number, id = -1): void {
    const { s } = this;
    if (s.tilt || s.phase !== 'play') return;
    s.hits++;
    this.events.push({ e: 'hit', tag, n: s.hits, worth: this.award(WORTH[tag]), x, y, id });
    const lit = this.t.arrows[s.arrow];
    if (lit && lit.tag === tag && (lit.id < 0 || lit.id === id)) { s.arrow = (s.arrow + 1) % this.t.arrows.length; this.hit('jackpot', x, y); }
    this.t.tasks.forEach((k, i) => {
      if (k.tag !== tag || s.done[i] >= this.need(i)) return;
      if (++s.done[i] < this.need(i)) return;
      s.tasks++;
      this.award(WORTH.task);
      this.events.push({ e: 'task', n: i });
      const all = s.done.filter((v, j) => v >= this.need(j)).length;
      if (all === 1) s.save = Math.max(s.save, 12);
      else if (all === 2) { if (s.balls.length < 3) this.more(1); s.save = Math.max(s.save, 8); }
      else { this.award(WORTH.clear); s.clears++; s.done = [0, 0, 0]; if (s.balls.length < 3) this.more(s.clears > 1 ? 1 : 2); s.save = Math.max(s.save, 10); this.events.push({ e: 'clear', n: s.clears }); }
    });
  }

  step(i: Input): void {
    const { s, t } = this, dt = 1 / HZ;
    this.events = [];
    if (s.phase !== 'play') return;
    s.tick++;
    s.heat = Math.max(0, s.heat - PUSH.calm * dt);
    // Only while a ball is on the table: the plunger gives as much time as one likes.
    if (s.save > 0 && s.balls.some((b) => b.x < EDGE)) s.save = Math.max(0, s.save - dt);
    if (i.push !== null) this.push(i.push);
    s.post = Math.max(0, s.post - dt);
    if (t.arrows.length && s.tick % (ARROW * HZ) === 0) s.arrow = (s.arrow + 1) % t.arrows.length;
    for (let n = 0, q = s.beast[0]; n < s.beast.length; q = s.beast[++n]) if (q.open > 0 && (q.open -= dt) <= 0) {
      const k = t.beasts[n];
      if (s.balls.some((b) => Math.abs(b.x - k.x) < k.w / 2 && b.y < k.y + R + 1 && b.y > k.y - k.h)) q.open = 0.2; else { q.open = 0; q.hp = BEAST.hits; }
    }
    for (let n = 0, f = t.flips[0]; n < t.flips.length; f = t.flips[++n]) { const up = !s.tilt && (f.side < 0 ? i.left : i.right); if (up && !s.held[n] && !this.events.some((e) => e.e === 'flip' && e.side === f.side)) { this.events.push({ e: 'flip', side: f.side }); this.shift(f.side); this.fire = true; } s.held[n] = up; }
    this.plunge(i.pull);
    for (let g = 0, v = s.again[0]; g < s.again.length; v = s.again[++g]) if (v > 0 && (s.again[g] = v - dt) <= 0) this.rise(g);
    for (let n = 0; n < s.spin.length; n++) if (s.spin[n] > 0) {
      const was = Math.ceil(s.spin[n]); s.spin[n] = Math.max(0, s.spin[n] - (1.2 + s.spin[n] * 1.5) * dt);
      const k = t.spins[n]; if (k.tag === 'spin') for (let j = was - Math.ceil(s.spin[n]); j > 0; j--) this.hit('spin', (k.x1 + k.x2) / 2, k.y1, n);
    }
    for (const b of s.balls) { b.ox = b.x; b.oy = b.y; b.free = Math.max(0, b.free - dt); b.calm = Math.max(0, b.calm - dt); }
    for (let k = 0; k < SUB; k++) this.move(dt / SUB);
    this.fire = false;
    for (const b of s.balls) { this.save(b); this.wake(b, dt); }
    this.lose();
    s.rng = this.rng.state;
  }

  /** The kicker of an outer lane, if it is ready. */
  private save(b: Ball): void {
    const { s, t } = this, side = b.x < 46 ? 0 : 1;
    if (!t.kicks || (b.x > 10 && b.x < 83) || b.x > EDGE || !s.kick[side] || s.tilt || b.vy < 0 || b.y < t.h - 22 || b.y > t.h - 6 || b.hole >= 0 || b.rail >= 0) return;
    s.kick[side] = false; b.vx = 0; b.vy = -KICK.out;
    this.hit('kick', b.x, b.y, side);
  }
  private push(side: -1 | 0 | 1): void {
    const { s } = this;
    if (s.tilt) return;
    s.heat += 1;
    this.events.push({ e: 'push' });
    for (const b of s.balls) if (b.rail < 0 && b.hole < 0 && b.x < EDGE) { b.vx += side * PUSH.side; b.vy -= PUSH.up; }
    if (s.heat > PUSH.most) { s.tilt = true; s.save = 0; this.events.push({ e: 'tilt' }); }
  }
  private plunge(on: boolean): void {
    const { s, t } = this, b = s.balls.find((q) => this.waits(q));
    // The next one only when the lane is empty.
    if (!b) { s.pull = 0; if (s.feed > 0 && !s.balls.some((q) => q.x > EDGE && q.y > 30)) { s.feed--; this.bring(true); } return; }
    if (b.auto) on = s.pull < 0.85;
    if (on) s.pull = Math.min(1, s.pull + 1 / HZ / PLUNGE.secs);
    else if (s.pull > 0) {
      // A ball that came back is no new one: it does not bring its own seconds.
      const own = !b.auto;
      b.vy = -(PLUNGE.least + (PLUNGE.most - PLUNGE.least) * s.pull) * reach(t.h); b.auto = false; b.free = 0.1;
      if (own && s.pull > 0.4 && s.balls.length === 1 && !s.multi) s.save = Math.max(s.save, HARD[s.level].save);
      s.pull = 0;
      this.events.push({ e: 'shot' });
    }
  }
  /** The lights that are on move along with each flip. */
  private shift(side: number): void {
    const { s, t } = this, groups = new Set(t.lamps.map((l) => l.group));
    for (const g of groups) { const at = t.lamps.flatMap((l, i) => (l.group === g ? [i] : [])), was = at.map((i) => s.lit[i]); at.forEach((i, k) => { s.lit[i] = was[(k - side + at.length) % at.length]; }); }
  }
  rise(g: number): void {
    const { s, t } = this;
    // Not under a ball.
    if (s.balls.some((b) => t.targets.some((x) => x.group === g && Math.abs(b.y - (x.y1 + x.y2) / 2) < 9 && b.x > Math.min(x.x1, x.x2) - 5 && b.x < Math.max(x.x1, x.x2) + 5))) { s.again[g] = 0.5; return; }
    s.again[g] = 0;
    t.targets.forEach((x, i) => { if (x.group === g) s.hp[i] = x.hp; });
    this.events.push({ e: 'rise', group: g });
  }
  private struck(i: number, b: Ball): void {
    const { s, t } = this, x = t.targets[i], mx = (x.x1 + x.x2) / 2, my = (x.y1 + x.y2) / 2;
    if (s.hp[i] <= 0 || s.tilt) return;
    if (x.move) { this.hit('mover', b.x, b.y, i); return; }
    s.hp[i]--;
    if (x.brick) { if (s.hp[i] <= 0) this.hit('brick', mx, my, i); else this.events.push({ e: 'knock', hard: 1, x: b.x, y: b.y }); } else this.hit('target', mx, my, i);
    if (t.targets.some((q, k) => q.group === x.group && s.hp[k] > 0)) return;
    this.hit(x.brick ? 'wall' : 'bank', mx, my);
    s.again[x.group] = x.brick ? AGAIN.wall : AGAIN.bank;
  }

  private move(dt: number): void {
    const { s, t } = this;
    for (let i = 0; i < t.flips.length; i++) { const a = s.angle[i]; s.angle[i] = s.held[i] ? Math.max(-FLIP.high, a - FLIP.up * dt) : Math.min(FLIP.rest, a + FLIP.back * dt); }
    for (let i = 0; i < t.rings.length; i++) s.turn[i] = (s.turn[i] + RING.turn * dt) % (2 * Math.PI);
    for (let i = 0, c = s.cage[0]; i < s.cage.length; c = s.cage[++i]) {
      const k = t.captives[i];
      if (c.at > 0 || c.v > 0) { c.v -= 95 * dt; c.at += c.v * dt; }
      if (c.at <= 0) { c.at = 0; c.v = Math.max(0, -c.v * 0.2 - 4); } else if (c.at >= k.long) { c.at = k.long; if (c.v > 25) this.hit('captive', k.x + k.ux * k.long, k.y + k.uy * k.long, i); c.v *= -0.4; }
    }
    for (const b of s.balls) {
      if (b.hole >= 0) { this.sit(b, dt); continue; }
      if (b.rail >= 0) { this.ride(b, dt); continue; }
      b.vy += this.pull * dt;
      const slow = 1 - 0.05 * dt; b.vx *= slow; b.vy *= slow;
      if (!b.deck) for (const k of t.belts) if (b.x > k.x && b.x < k.x + k.w && b.y > k.y && b.y < k.y + k.h && !s.tilt) { const f = this.flow * BELT.push * dt; b.vx += k.ux * f; b.vy += k.uy * f; }
      if (!b.deck) for (let i = 0, m = t.magnets[0]; i < t.magnets.length; m = t.magnets[++i]) if (this.magnetOn(i) && !s.tilt) {
        const dx = m.x - b.x, dy = m.y - b.y, d = hyp(dx, dy);
        if (d < m.r && d > 0.5) { const f = (PULL.force * (1 - d / m.r) * dt) / d; b.vx += dx * f; b.vy += dy * f; if (b.free <= 0 && d < m.r * 0.7) { b.free = 0.8; this.hit('magnet', m.x, m.y, i); } }
      }
      const on = b.deck ? -1 : t.discs.findIndex((k) => hyp(b.x - k.x, b.y - k.y) < k.r);
      if (on >= 0 && !s.tilt) { const k = t.discs[on], w = this.whirl(on) * DISC.turn, g = Math.min(1, DISC.grip * dt); b.vx += (-(b.y - k.y) * w - b.vx) * g; b.vy += ((b.x - k.x) * w - b.vy) * g; }
      if (on !== b.disc && (b.disc = on) >= 0 && !s.tilt) this.hit('disc', b.x, b.y, on);
      const v = hyp(b.vx, b.vy);
      if (v > TOP_SPEED) { b.vx *= TOP_SPEED / v; b.vy *= TOP_SPEED / v; }
      const px = b.x, py = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      this.meet(b, px, py);
    }
    for (let i = 1; i < s.balls.length; i++) for (let j = 0; j < i; j++) this.clash(s.balls[i], s.balls[j]);
  }
  /** Which way a plate turns now. Neighbours turn against each other. */
  whirl(i: number): 1 | -1 { return (Math.floor(this.s.tick / HZ / DISC.every) + i) % 2 ? -1 : 1; }
  /** Which way the belts run now, and whether a door is shut. */
  get flow(): 1 | -1 { return Math.floor(this.secs / BELT.every) % 2 ? -1 : 1; }
  shut(i: number): boolean { const k = this.t.doors[i]; return (this.secs / k.secs + k.from) % 1 < k.shut; }
  get secs(): number { return this.s.tick / HZ; }
  /** Out of what stands from a to b and is `r` thick. Gives how fast it ran into it, or -1. */
  private off(b: Ball, x1: number, y1: number, x2: number, y2: number, r: number, spring: number, only?: P, kick = 0): number {
    const far = r + R;
    if (b.x < Math.min(x1, x2) - far || b.x > Math.max(x1, x2) + far || b.y < Math.min(y1, y2) - far || b.y > Math.max(y1, y2) + far) return -1;
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / l)) : 0;
    let nx = b.x - x1 - dx * u, ny = b.y - y1 - dy * u;
    const d = hyp(nx, ny);
    if (d >= far) return -1;
    if (d < 1e-6) { nx = 0; ny = -1; } else { nx /= d; ny /= d; }
    const vn = b.vx * nx + b.vy * ny;
    if (only && (nx * only[0] + ny * only[1] < 0 || b.vx * only[0] + b.vy * only[1] > 0)) return -1;
    b.x += nx * (far - d); b.y += ny * (far - d);
    if (vn >= 0) return -1;
    // Rolling along is no bouncing.
    const e = vn > -9 ? 0 : spring;
    let out = -vn * e;
    if (kick && vn < -12) out = Math.max(out, kick);
    b.vx += nx * (out - vn); b.vy += ny * (out - vn);
    return -vn;
  }
  private meet(b: Ball, px: number, py: number): void {
    const { s, t } = this;
    for (const w of t.walls) { if (!!w.deck !== b.deck) continue; const hard = this.off(b, w.x1, w.y1, w.x2, w.y2, w.r, w.kind === 'pin' ? SPRING.pin : SPRING.wall, w.only); if (hard > 0 && w.kind === 'pin') this.peg(b, w.x1, w.y1, hard); if (hard > 60) this.events.push({ e: 'knock', hard: Math.min(1, hard / 260), x: b.x, y: b.y }); }
    if (b.x > EDGE) return;
    if (!b.deck) for (let i = 0, k = t.slings[0]; i < t.slings.length; k = t.slings[++i]) if (this.off(b, k.a[0], k.a[1], k.b[0], k.b[1], 1, SPRING.pin, undefined, s.tilt ? 0 : KICK.sling) > 12) { this.stray(b, 0.16); this.hit('sling', (k.a[0] + k.b[0]) / 2, (k.a[1] + k.b[1]) / 2, i); }
    for (let i = 0, k = t.bumps[0]; i < t.bumps.length; k = t.bumps[++i]) { if (!!k.deck !== b.deck) continue; const [x, y] = where(k, this.secs); if (this.off(b, x, y, x, y, k.r, SPRING.pin, undefined, s.tilt ? 0 : k.tag === 'core' ? KICK.core : KICK.bump) > 12) { this.stray(b, 0.12); this.hit(k.tag, x, y, i); } }
    if (b.deck) { this.upstairs(b); return; }
    if (s.post > 0) for (const [x, y] of t.posts) if (this.off(b, x, y, x, y, 1.6, SPRING.pin, undefined, KICK.post) > 0) this.events.push({ e: 'knock', hard: 1, x: b.x, y: b.y });
    for (let i = 0, k = t.beasts[0]; i < t.beasts.length; k = t.beasts[++i]) if (!s.beast[i].open && this.off(b, k.x - k.w / 2, k.y, k.x + k.w / 2, k.y, 1.4, SPRING.target) > 15 && !s.tilt) { const q = s.beast[i]; q.hp--; this.hit('beast', k.x, k.y, i); if (q.hp <= 0) { q.open = BEAST.open; this.events.push({ e: 'open', n: i }); } }
    for (let i = 0; i < t.captives.length; i++) this.cage(b, i);
    for (let i = 0, k = t.doors[0]; i < t.doors.length; k = t.doors[++i]) if (this.shut(i)) this.off(b, k.x1, k.y1, k.x2, k.y2, 0.9, SPRING.wall);
    for (let i = 0; i < t.arms.length; i++) this.paddle(b, i);
    for (let i = 0, k = t.targets[0]; i < t.targets.length; k = t.targets[++i]) if (s.hp[i] > 0 && !!k.deck === b.deck) { const [x, y] = moved(k, this.secs); if (this.off(b, k.x1 + x, k.y1 + y, k.x2 + x, k.y2 + y, k.brick ? 2.1 : 1.1, SPRING.target) > 8) this.struck(i, b); }
    for (let i = 0, k = t.rings[0]; i < t.rings.length; k = t.rings[++i]) this.ring(b, k, s.turn[i]);
    for (let i = 0, f = t.flips[0]; i < t.flips.length; f = t.flips[++i]) if (!f.deck) this.flipper(b, f, i);
    for (let i = 0, k = t.spins[0]; i < t.spins.length; k = t.spins[++i]) {
      const up = k.x1 === k.x2, p = up ? px : py, q = up ? b.x : b.y, line = up ? k.x1 : k.y1, from = up ? k.y1 : k.x1, to = up ? k.y2 : k.x2, along = up ? b.y : b.x;
      if ((p < line) !== (q < line) && along > from && along < to) { s.spin[i] = Math.min(24, s.spin[i] + Math.abs(up ? b.vx : b.vy) * (up ? 0.03 : 0.055)); if (k.tag === 'cross') this.hit('cross', k.x1, (k.y1 + k.y2) / 2, i); }
    }
    const on = t.lamps.findIndex((l) => hyp(b.x - l.x, b.y - l.y) < 4);
    if (on !== b.lamp && (b.lamp = on) >= 0 && !s.lit[on] && !s.tilt) this.light(on);
    if (b.free > 0) return;
    if (this.drop(b)) return;
    for (let i = 0, k = t.rails[0]; i < t.rails.length; k = t.rails[++i]) {
      if (k.fork !== undefined && k.fork !== s.fork) continue;
      const [a, c] = k.at, l = hyp(c[0] - a[0], c[1] - a[1]), v = (b.vx * (c[0] - a[0]) + b.vy * (c[1] - a[1])) / l;
      if (hyp(b.x - a[0], b.y - a[1]) < 4.6 && v > 40) { b.rail = i; b.at = 0; b.v = v; return; }
    }
  }
  private drop(b: Ball): boolean {
    const { s, t } = this;
    for (let i = 0, h = t.holes[0]; i < t.holes.length; h = t.holes[++i]) if (!!h.deck === b.deck && (h.beast === undefined || s.beast[h.beast].open > 0) && hyp(b.x - h.x, b.y - h.y) < h.r * 0.8) { b.hole = i; b.wait = h.gun ? GUN.waits : h.beast !== undefined ? BEAST.chew : HOLD; b.x = h.x; b.y = h.y; b.vx = b.vy = 0; if (h.beast !== undefined) s.beast[h.beast].open = BEAST.chew + 1; if (h.gun) this.events.push({ e: 'caught' }); else this.hit(h.tag, h.x, h.y, i); if (h.lock) this.lock(b); return true; }
    return false;
  }
  /** On the deck there are only walls, bumpers, targets, holes and its own flippers. Past those it goes down. */
  private upstairs(b: Ball): void {
    const { t } = this;
    for (let i = 0, f = t.flips[0]; i < t.flips.length; f = t.flips[++i]) if (f.deck) this.flipper(b, f, i);
    const k = t.decks.find((q) => b.x > q.x0 - 1 && b.x < q.x1 + 1 && b.y > q.y0 - 3 && b.y < q.y1 + 3);
    if (!k) { b.deck = false; b.free = 0.1; b.vy = Math.min(b.vy, 60); return; }
    if (b.free <= 0) this.drop(b);
  }
  /** Paddles that turn: they give way to nobody and take the ball along. */
  private paddle(b: Ball, i: number): void {
    const { s, t } = this, k = t.arms[i], d0 = hyp(b.x - k.x, b.y - k.y);
    if (d0 > k.len + R + 1.2) return;
    const w = s.tilt ? 0 : ARM.turn * k.way, a = this.turned(i);
    for (let n = 0; n < k.n; n++) {
      const u = a + (n * Math.PI) / k.n, ex = Math.cos(u) * k.len, ey = Math.sin(u) * k.len, was = [b.vx, b.vy];
      const px = -(b.y - k.y) * w, py = (b.x - k.x) * w; b.vx -= px; b.vy -= py;
      const hard = this.off(b, k.x - ex, k.y - ey, k.x + ex, k.y + ey, 1.1, SPRING.pin);
      if (hard < 0) { [b.vx, b.vy] = was; continue; }
      b.vx += px; b.vy += py;
      if (hard > 14 && !s.tilt) { this.stray(b, 0.15); if (b.calm <= 0) { b.calm = 0.35; this.hit('arm', b.x, b.y, i); } }
    }
  }
  turned(i: number): number { const k = this.t.arms[i]; return i * 0.7 + this.secs * ARM.turn * k.way; }
  /** What kicks never kicks quite the same way, or a ball could go round and round for ever. */
  private stray(b: Ball, most: number): void { const a = this.rng.range(-most, most), c = Math.cos(a), q = Math.sin(a), { vx, vy } = b; b.vx = vx * c - vy * q; b.vy = vx * q + vy * c; }
  private peg(b: Ball, x: number, y: number, hard: number): void {
    if (hard > 22 && this.s.table === 'spam') this.hit('peg', x, y);
    // A ball that falls right onto a pin must not stand there.
    b.vx += this.rng.range(-3, 3);
  }
  private light(i: number): void {
    const { s, t } = this, l = t.lamps[i];
    s.lit[i] = true;
    this.hit('lane', l.x, l.y, i);
    if (t.lamps.some((q, k) => q.group === l.group && !s.lit[k])) return;
    t.lamps.forEach((q, k) => { if (q.group === l.group) s.lit[k] = false; });
    if (l.guard) { s.kick = [t.kicks, t.kicks]; s.post = POST; this.hit('guard', l.x, l.y); return; }
    this.hit('lanes', l.x, l.y);
    if (s.mult < MOST) { s.mult++; this.events.push({ e: 'mult', n: s.mult }); }
  }
  /** The first two stay in there and new ones come. The third lets all of them out. */
  private lock(b: Ball): void {
    const { s } = this;
    if (s.balls.length > 1 || s.feed > 0) return;
    if (s.locked < 2) { s.locked++; s.balls.splice(s.balls.indexOf(b), 1); this.bring(false); return; }
    s.locked = 0; s.multi = true;
    for (let k = 1; k < 3; k++) { this.bring(false); const q = s.balls[s.balls.length - 1]; Object.assign(q, { x: b.x, y: b.y, ox: b.x, oy: b.y, hole: b.hole, wait: HOLD + k * 0.5 }); }
    s.save = Math.max(s.save, 10);
    this.hit('multi', b.x, b.y);
  }
  private sit(b: Ball, dt: number): void {
    const h = this.t.holes[b.hole];
    b.wait -= dt;
    // Whoever aims shoots with a flipper, but not with one that was on its way already.
    if (b.wait > 0 && !(h.gun && this.fire && b.wait < GUN.waits - 0.25)) return;
    if (h.gun) { const a = aim(h.gun, this.secs); b.hole = -1; b.free = 0.5; b.vx = Math.cos(a) * GUN.shot; b.vy = Math.sin(a) * GUN.shot; this.hit('cannon', b.x, b.y, this.t.holes.indexOf(h)); return; }
    const to = h.to === undefined ? h : this.t.holes[h.to];
    b.x = b.ox = to.x; b.y = b.oy = to.y; b.hole = -1; b.free = 0.7; b.deck = !!to.deck;
    b.vx = to.out[0] + this.rng.range(-14, 14); b.vy = to.out[1] + this.rng.range(-8, 8);
  }
  private ride(b: Ball, dt: number): void {
    const k = this.t.rails[b.rail];
    let i = 1; while (i < k.way.length - 1 && k.way[i] < b.at) i++;
    const [p, q] = [k.at[i - 1], k.at[i]], l = k.way[i] - k.way[i - 1] || 1, ux = (q[0] - p[0]) / l, uy = (q[1] - p[1]) / l;
    // It leans less than the table, or few would get up.
    b.v += this.pull * 0.62 * uy * dt; b.v -= b.v * 0.12 * dt; b.at += b.v * dt;
    const u = Math.max(0, Math.min(1, (b.at - k.way[i - 1]) / l));
    b.x = p[0] + (q[0] - p[0]) * u; b.y = p[1] + (q[1] - p[1]) * u;
    if (b.at > 0 && b.at < k.long) return;
    const out = b.at >= k.long, v = Math.max(-140, Math.min(70, b.v));
    b.rail = -1; b.free = 0.35; b.deck = out && !!k.deck; b.vx = ux * v; b.vy = uy * v;
    if (out) { const n = this.t.rails.indexOf(k); if (k.fork !== undefined) this.s.fork = k.fork ? 0 : 1; this.hit(k.tag, b.x, b.y, n); }
  }
  private ring(b: Ball, k: Table['rings'][number], turn: number): void {
    const dx = b.x - k.x, dy = b.y - k.y, d = hyp(dx, dy), thick = 0.9 + R;
    if (Math.abs(d - k.r) > thick || d < 1) return;
    const each = (2 * Math.PI) / k.gaps, a = (((Math.atan2(dy, dx) - turn) % each) + each) % each;
    // A door goes from 0 to `wide`. Its posts are pins that move.
    if (a > k.wide) {
      const out = d >= k.r ? 1 : -1, nx = (dx / d) * out, ny = (dy / d) * out, vn = b.vx * nx + b.vy * ny, deep = thick - Math.abs(d - k.r);
      b.x += nx * deep; b.y += ny * deep;
      if (vn < 0) { b.vx -= nx * vn * (1 + SPRING.wall); b.vy -= ny * vn * (1 + SPRING.wall); if (vn < -60) this.events.push({ e: 'knock', hard: Math.min(1, -vn / 260), x: b.x, y: b.y }); }
      return;
    }
    for (let g = 0; g < k.gaps; g++) for (const e of [0, k.wide]) { const u = turn + g * each + e, x = k.x + k.r * Math.cos(u), y = k.y + k.r * Math.sin(u); this.off(b, x, y, x, y, 0.9, SPRING.wall); }
  }
  private flipper(b: Ball, f: Flip, i: number): void {
    const { s } = this, a = s.angle[i], [x, y] = tip(f, a), dx = x - f.x, dy = y - f.y, l = f.len * f.len;
    if (Math.abs(b.x - f.x) > f.len + 6 || Math.abs(b.y - f.y) > f.len + 6) return;
    const u = Math.max(0, Math.min(1, ((b.x - f.x) * dx + (b.y - f.y) * dy) / l)), thick = 2.1 - 0.6 * u + R;
    let nx = b.x - f.x - dx * u, ny = b.y - f.y - dy * u;
    const d = hyp(nx, ny);
    if (d >= thick || d < 1e-6) return;
    nx /= d; ny /= d;
    // How fast the flipper itself is where they touch.
    const w = s.held[i] && a > -FLIP.high ? -FLIP.up : !s.held[i] && a < FLIP.rest ? FLIP.back : 0, turn = w * -f.side, cx = -dy * u * turn, cy = dx * u * turn;
    b.x += nx * (thick - d); b.y += ny * (thick - d);
    const vn = (b.vx - cx) * nx + (b.vy - cy) * ny;
    if (vn >= 0) return;
    const e = vn > -12 ? 0 : SPRING.flip;
    b.vx -= nx * vn * (1 + e); b.vy -= ny * vn * (1 + e);
  }
  /** A ball against the one in a cage, which can only go along its cage. */
  private cage(b: Ball, i: number): void {
    const k = this.t.captives[i], c = this.s.cage[i], x = k.x + k.ux * c.at, y = k.y + k.uy * c.at, d = hyp(b.x - x, b.y - y);
    if (d >= 2 * R || d < 1e-6) return;
    const nx = (b.x - x) / d, ny = (b.y - y) / d, along = nx * k.ux + ny * k.uy, v = b.vx * nx + b.vy * ny - c.v * along;
    b.x += nx * (2 * R - d); b.y += ny * (2 * R - d);
    if (v >= 0) return;
    // It gives way only into the cage.
    const share = along < 0 ? along * along : 0, j = (-1.85 * v) / (1 + share);
    b.vx += nx * j; b.vy += ny * j; if (share) c.v -= j * along;
    if (v < -40) this.events.push({ e: 'knock', hard: Math.min(1, -v / 260), x, y });
  }
  private clash(a: Ball, b: Ball): void {
    if (a.hole >= 0 || b.hole >= 0 || a.deck !== b.deck || (a.rail >= 0) !== (b.rail >= 0)) return;
    const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy);
    if (d >= 2 * R || d < 1e-6) return;
    if (a.rail >= 0) { if (a.rail === b.rail) { const v = a.v; a.v = b.v; b.v = v; const back = (2 * R - d) / 2 * (a.at < b.at ? 1 : -1); a.at -= back; b.at += back; } return; }
    const nx = dx / d, ny = dy / d, deep = (2 * R - d) / 2, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    a.x -= nx * deep; a.y -= ny * deep; b.x += nx * deep; b.y += ny * deep;
    if (v >= 0) return;
    const j = v * 0.95; a.vx += nx * j; a.vy += ny * j; b.vx -= nx * j; b.vy -= ny * j;
    if (v < -50) this.events.push({ e: 'knock', hard: Math.min(1, -v / 260), x: a.x, y: a.y });
  }
  /** A ball that has come to lie somewhere is thrown on, unless the player holds it on a flipper. */
  private wake(b: Ball, dt: number): void {
    if (b.hole >= 0 || b.rail >= 0 || this.waits(b) || hyp(b.x - b.sx, b.y - b.sy) > 3) { b.still = 0; b.sx = b.x; b.sy = b.y; return; }
    if (this.t.flips.some((f, i) => this.s.held[i] && hyp(b.x - f.x, b.y - f.y) < f.len + 5)) return;
    if ((b.still += dt) < 2.5) return;
    b.still = 0; b.vx += this.rng.range(-70, 70); b.vy -= this.rng.range(60, 130);
  }
  private lose(): void {
    const { s, t } = this;
    for (let i = s.balls.length; i-- > 0;) if (s.balls[i].y > t.h + 4 || !Number.isFinite(s.balls[i].x + s.balls[i].y)) {
      s.balls.splice(i, 1);
      if (s.save > 0 && !s.tilt) { this.more(1); this.events.push({ e: 'saved' }); }
    }
    if (s.balls.length <= 1 && !s.feed) s.multi = false;
    if (s.balls.length || s.feed) return;
    s.left--; s.mult = 1; s.tilt = false; s.heat = 0; s.save = 0;
    this.events.push({ e: 'lost', left: s.left });
    if (s.left <= 0) { s.phase = 'over'; this.events.push({ e: 'over' }); return; }
    s.ball++;
    this.bring(false);
    this.events.push({ e: 'ball', n: s.ball });
  }
}
