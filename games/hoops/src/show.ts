// What the animal beside the lists does with the ball while somebody chooses: every position has its own few things, one after
// another in no fixed order, with a few bounces between them. The moves are those of the game, only slower; the rest is here.
import { HERO_OF, type Move, type Role } from './data';
import { animate, type Motion, type Pose } from './body';
import { LEVEL, spun, type Turn, type V3 } from './solid';
import type { Player, Sim } from './sim';

/** Over in one paw, under one arm, on a fingertip, along the arms and shoulders, round the waist, a shot, a hook; and moves of the game. */
export type Trick = 'palm' | 'hug' | 'finger' | 'arms' | 'waist' | 'shot' | 'hook' | 'under' | 'behind' | 'cross';
export const SHOWS: Record<Role, readonly Trick[]> = {
  PG: ['under', 'behind', 'finger', 'arms', 'waist', 'cross'],
  SG: ['shot', 'finger', 'under', 'hug', 'behind'],
  SF: ['behind', 'palm', 'shot', 'arms', 'under'],
  PF: ['palm', 'hug', 'shot', 'finger', 'waist'],
  C: ['palm', 'hug', 'hook', 'finger'],
};
/** How many ticks of 1/60 second each takes, and the bounces between two. */
const LONG: Record<Trick, number> = { palm: 190, hug: 200, finger: 230, arms: 210, waist: 190, shot: 120, hook: 120, under: 62, behind: 62, cross: 58 }, REST = 95;
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const to = (a: V3, b: V3, t: number): void => { for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * t; };

export class Show {
  /** What it does now, or null while it only bounces the ball, and since when. */
  now: Trick | null = null;
  private t = 0;
  private clock = 0;
  /** Moves from one paw to the other come in a row. */
  private again = 0;
  private m?: Motion;
  private lies: Turn = LEVEL;
  private last: Trick | null = null;

  /** `still` for those who do not want to see things move: then it just holds the ball. */
  constructor(readonly sim: Sim, readonly still = false) { this.t = still ? 0 : REST - 35; if (still) this.now = 'hug'; }

  get player(): Player { return this.sim.s.players[0]; }
  private next(): void {
    const all = SHOWS[HERO_OF[this.player.hero].role].filter((k) => k !== this.last);
    this.last = this.now = all[Math.floor(Math.random() * all.length)];
    this.again = this.now === 'under' || this.now === 'behind' || this.now === 'cross' ? 3 : 0;
  }
  /** A moment later. */
  step(dt: number): { o: Pose; ball: Turn } {
    const p = this.player, ticks = Math.min(0.1, dt) * 60;
    if (!this.still) { this.t += ticks; this.clock += ticks; }
    if (!this.now) { if (this.t > REST) { this.next(); this.t = 0; } }
    else if (!this.still && this.t > LONG[this.now]) {
      this.t = 0;
      if (this.again) p.hand = p.hand > 0 ? -1 : 1;
      if (!this.again || !--this.again) this.now = null;
    }
    const k = this.now, t = this.t, a = p.act;
    p.z = 0; p.vz = 0;
    a.do = 'free'; a.t = 0;
    if (k === 'under' || k === 'behind' || k === 'cross') { a.do = 'drive'; a.how = k as Move; a.long = LONG[k]; a.t = t; }
    else if ((k === 'shot' || k === 'hook') && t < 70) {
      a.do = 'shot'; a.kind = k === 'hook' ? 'hook' : 'jump'; a.go = a.best = 26; a.long = 70; a.t = t;
      const up = (t - 12) / 32;
      if (up > 0 && up < 1) { p.z = up * (1 - up) * 1.1; p.vz = 1 - 2 * up; }
    }
    const { m, o } = animate(this.m, p, this.sim.s, this.clock, this.still ? 1 : Math.min(0.1, dt), (o) => this.pose(o, t));
    this.m = m;
    const axis: V3 = k === 'finger' ? [0, 1, 0] : k === 'arms' ? [0, 0, 1] : [1, 0, 0.3], fast = this.still || k === 'palm' || k === 'hug' ? 0 : k === 'finger' ? 0.3 : k === 'arms' ? 0.16 * Math.cos((t / LONG.arms) * Math.PI * 2) : 0.09;
    this.lies = spun(this.lies, axis, fast * ticks);
    return { o: { ...m.pose, ball: o.ball && m.pose.ball }, ball: this.lies };
  }
  /** What the game itself has no pose for. */
  private pose(o: Pose, t: number): void {
    const k = this.now, s = this.player.hand;
    if (!k || k === 'under' || k === 'behind' || k === 'cross') return;
    const on = s > 0 ? o.h1 : o.h0, off = s > 0 ? o.h0 : o.h1, long = LONG[k], u = this.still ? 1 : ease(t / 26) * (1 - ease((t - long + 26) / 26));
    if (k === 'shot' || k === 'hook') {
      // It goes up out of sight, and comes back down into both paws.
      if (t < 26) return;
      const back = (t - 26) / 66;
      if (back < 1) { const h = 38 + 300 * back * (1 - back) - 46 * back * back; to(o.ball, [s * 3, h, 12], 1); if (back > 0.45) { const w = ease((back - 0.45) / 0.35); to(o.h0, [-8, 12 - 20 * ease((back - 0.8) / 0.2), 11], w); to(o.h1, [8, 12 - 20 * ease((back - 0.8) / 0.2), 11], w); } }
      else { const w = 1 - ease((back - 1) / 0.4); to(o.ball, [0, -9, 13], w); to(o.h0, [-7, -11, 11], w); to(o.h1, [7, -11, 11], w); }
      return;
    }
    const sway = Math.sin(t * 0.045);
    o.hip += (1 - o.hip) * u; o.bend += (0.06 - o.bend) * u;
    if (k === 'palm') {
      // Held from above in one paw, out at the side and then ahead.
      const x = s * (25 - 5 * sway), z = 13 + 9 * sway, y = 3 + 5 * sway;
      to(on, [x, y, z], u); to(o.ball, [x, y - 9, z + 1], u); to(off, [-s * 14, -26, 3], u);
      o.twist += s * 0.16 * sway * u;
    } else if (k === 'hug') {
      to(o.ball, [s * 20, -19, 3], u); to(on, [s * 25, -23, 9], u); to(off, [-s * 15, -34, 4], u);
      o.roll -= s * 0.03 * u; o.hx -= s * 2 * u;
    } else if (k === 'finger') {
      to(on, [s * 24, 13 + sway * 2, 9], u); to(o.ball, [s * 24, 23 + sway * 2, 9], u); to(off, [-s * 15, -27, 4], u);
    } else if (k === 'arms') {
      // From one paw along the arm, over the shoulders, out to the other, and back.
      const x = s * 38 * Math.cos(Math.max(0, Math.min(1, (t - 30) / (long - 60))) * Math.PI * 2);
      to(o.h0, [-46, 1 - x * 0.1, 3], u); to(o.h1, [46, 1 + x * 0.1, 3], u);
      to(o.ball, [x, 9, 3 - Math.cos((x / 38) * 1.5) * 13], u);
      o.roll += x * 0.004 * u;
    } else {
      const c = (t / 42) * Math.PI * 2 * s, x = Math.sin(c) * 19, z = Math.cos(c) * 16;
      to(o.ball, [x, -19, z], u); to(o.h0, [x - 6, -19, z], u); to(o.h1, [x + 6, -19, z], u);
      o.hx -= x * 0.12 * u;
    }
  }
}
