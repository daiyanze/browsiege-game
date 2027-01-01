// Plays by itself, for balancing and for the tests. It sees what a person sees, a moment late.
import { Rng } from '../../../shared/engine';
import { topAt } from './platforms';
import { LEVEL } from './level';
import { idle, type Input, type Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

export interface Skill {
  /** Share of the shots it gets out of the way of. */
  dodge: number;
  /** Ticks between two looks at the screen. */
  look: number;
  /** Which way at the fork. */
  high: boolean; car: boolean; bombs: boolean;
}
export const AVERAGE: Skill = { dodge: 0.55, look: 12, high: false, car: true, bombs: true };
export const GOOD: Skill = { dodge: 0.9, look: 6, high: true, car: true, bombs: true };

export class Bot {
  private rng: Rng;
  private now = idle();
  private seen = new Map<object, boolean>();
  private stuck = 0;
  private lastX = 0;
  private lastY = 0;
  /** The ledge it is jumping to. */
  private goal = -1;
  constructor(private skill: Skill, seed = 1) { this.rng = new Rng(seed); }

  think(sim: Sim): Input {
    const s = sim.s;
    const p = s.p;
    const o = idle();
    if (p.out > 0 || s.phase !== 'play') return o;
    const me = p.car ? s.car : p;
    const ground = me.on >= 0;

    // Whom to shoot at.
    const eye = p.y - 46;
    const near = s.foes.filter((f) => f.x > s.cam - 10 && f.x < s.cam + s.view.w - 10).sort((a, b) => hyp(a.x - p.x, (a.y - p.y) * 1.5) - hyp(b.x - p.x, (b.y - p.y) * 1.5));
    if (s.tick % this.skill.look === 0) {
      this.now = idle();
      let best = 0.16;
      const aims: [number, number, number, number][] = near.map((f) => [f.x - p.x, f.y - f.h / 2 - eye, 0, 0]);
      for (const t of s.things) if (t.x > s.cam && t.x < s.cam + s.view.w && Math.abs(t.x - p.x) < 480) aims.push([t.x - p.x, t.y - 42 - eye, 0, 0]);
      for (const q of s.shots) if (q.live && q.side && q.kind === 'plane' && hyp(q.x - p.x, q.y - p.y) < 420) aims.unshift([q.x - p.x, q.y - eye, 0, 0]);
      if (s.boss.on && s.boss.doing !== 'dead') { const m = sim.mouth(); aims.push([m.x + 60 - p.x, 0, 0, 0]); }
      for (const [dx, dy] of aims) {
        const a = Math.atan2(dy, Math.abs(dx));
        const n = Math.round(a / (Math.PI / 4));
        const off = Math.abs(a - (n * Math.PI) / 4) * Math.min(1, hyp(dx, dy) / 500);
        if (off > best || (n > 0 && ground)) continue;
        this.now.fire = true;
        this.now.y = n < 0 ? -1 : n > 0 ? 1 : 0;
        this.now.x = Math.abs(n) === 2 ? 0 : Math.sign(dx);
        best = off - 0.05;
        break;
      }
      const wall = near.find((f) => f.kind === 'wall' && Math.abs(f.x - p.x) < 420 && Math.abs(f.x - p.x) > 150);
      const jam = s.boss.doing === 'jam' && Math.abs(sim.bossLeft() - p.x) < 440;
      if (this.skill.bombs && (jam || (wall && p.bombs > 0) || near.filter((f) => Math.abs(f.x - p.x) < 460 && f.kind !== 'bell').length > 2)) this.now.bomb = true;
    }
    Object.assign(o, this.now);
    this.now.bomb = false;

    // Where to go.
    let go = 1;
    const front = near.find((f) => f.kind !== 'bell' && f.x > p.x && Math.abs(f.y - p.y) < 55);
    if (front && front.x - p.x < (p.car ? 0 : 260)) go = front.x - p.x < 150 ? -1 : 0;
    if (front?.kind === 'timer' && front.doing === 'count' && !p.car) go = -1;
    const gift = s.items.find((i) => i.t > 0.3 && i.t < 5 && Math.abs(i.x - p.x) < 420 && Math.abs(i.y - p.y) < 140);
    if (gift && !p.car) go = Math.abs(gift.x - p.x) < 20 ? 0 : Math.sign(gift.x - p.x);
    if (s.fight >= 0 && !gift) {
      // The edges are where they come from.
      const want = s.cam + s.view.w * 0.45;
      if (p.x > want + 200) go = -1;
      else if (p.x > want && go > 0) go = 0;
    }
    if (s.boss.on) {
      const want = s.boss.doing === 'jam' ? sim.bossLeft() - 330 : s.cam + s.view.w * 0.28;
      if (!gift) go = Math.abs(want - p.x) < 30 ? 0 : Math.sign(want - p.x);
      for (const q of s.shots) if (q.live && q.kind === 'ink') { const T = (LEVEL.ground - 60 - q.y) / 900; const land = q.x + q.vx * Math.max(0.2, T); if (Math.abs(land - p.x) < 75 && this.sees(q)) go = land > p.x ? -1 : 1; }
    }
    if (s.car.there && this.skill.car && !p.car && s.car.fuse <= 0 && !s.boss.on && s.car.x < sim.carEnd() - 120) {
      if (sim.nearCar()) o.enter = s.tick % 20 === 0;
      else if (Math.abs(s.car.x - p.x) < 500) go = Math.sign(s.car.x - p.x);
    }
    if (p.car && s.car.x > sim.carEnd() - 60) o.enter = s.tick % 20 === 0;
    // Going one way and shooting the other takes turns.
    if (!go) { if (o.fire) o.hold = ground && !p.car; else o.x = 0; } else if (!o.fire || !o.x || s.tick % 50 < 24) { if (o.x !== go && o.x) o.fire = false; o.x = go; } else if (o.x !== go) o.hold = ground && !p.car;

    // Over edges, up steps.
    if (!p.car) this.jumps(sim, o, go);
    else if (o.x && Math.abs(s.car.vx) < 40 && ground) o.jump = s.tick % 12 === 0;
    if (Math.abs(me.x - this.lastX) < 1 && o.x) this.stuck++; else this.stuck = 0;
    this.lastX = me.x;
    if (this.stuck > 8 && ground) { o.jump = s.tick % 2 === 0; o.y = 0; }

    // Out of the way of what comes.
    for (const q of s.shots) {
      if (!q.live || !q.side) continue;
      const dx = q.x - me.x;
      if (dx * q.vx > 0 && q.kind !== 'badge') continue;
      const T = Math.abs(dx) / Math.max(1, Math.abs(q.vx));
      const y = q.y + q.vy * T;
      if (q.kind === 'badge') { if (Math.abs(dx) < 50 && q.y < p.y - 90 && this.sees(q)) { o.x = dx > 0 ? -1 : 1; o.hold = false; } continue; }
      if (q.kind === 'ink' || T > 0.42 || y < me.y - 110 || y > me.y + 10 || !this.sees(q)) continue;
      if (p.car || y > p.y - 58) { if (T < (p.car ? 0.4 : 0.32) && ground) { o.jump = !p.was.jump; o.y = Math.min(0, o.y); } } else if (ground) { o.y = 1; o.hold = false; o.jump = false; }
    }
    return o;
  }

  private sees(q: object): boolean {
    // A shot is one object of a pool, so what was thought of it goes when it flies anew.
    const k = q as { t: number; x: number };
    let v = this.seen.get(q) as unknown as { v: boolean; t: number } | undefined;
    if (!v || k.t > v.t) { v = { v: this.rng.next() < this.skill.dodge, t: k.t }; }
    v.t = k.t;
    this.seen.set(q, v as unknown as boolean);
    return v.v;
  }

  private jumps(sim: Sim, o: Input, go: number): void {
    const s = sim.s;
    const p = s.p;
    const G = s.pieces;
    if (p.y < this.lastY - 150) this.goal = -1; // Put back after a fall.
    this.lastY = p.y;
    if (p.on < 0) {
      // In the air: over whatever it wants to land on.
      const below = G.some((q) => p.x > q.x + 8 && p.x < q.x + q.w - 8 && topAt(q, p.x) >= p.y - 4 && topAt(q, p.x) < LEVEL.pit);
      const to = G[this.goal];
      if (to && !below) { const x = Math.max(to.x + 45, Math.min(to.x + to.w - 45, p.x)); if (Math.abs(x - p.x) > 8) o.x = Math.sign(x - p.x); }
      const over = (x: number) => G.some((q) => x > q.x && x < q.x + q.w && topAt(q, x) >= p.y - 4 && topAt(q, x) < LEVEL.pit);
      if (!to && o.x && !over(p.x + o.x * 70)) o.x = over(p.x) ? 0 : -o.x;
      o.jump = p.vy < 0;
      return;
    }
    this.goal = -1;
    const here = G[p.on];
    if (go > 0 && this.skill.high && p.x < LEVEL.fork.x + 1700) {
      const up = G.find((q) => q.h === undefined && q.y < p.y - 50 && q.y > p.y - 165 && q.x > p.x - 120 && q.x < p.x + 170 && q.x < LEVEL.fork.x + 1900);
      if (up) { o.jump = !p.was.jump; o.y = 0; o.x = 1; this.goal = G.indexOf(up); return; }
    }
    const ends = here.x + here.w;
    const ahead = G.some((q) => q !== here && q.x <= ends + 6 && q.x + q.w > ends + 20 && Math.abs(topAt(q, ends + 10) - p.y) < 175 && (q.h !== undefined || Math.abs(q.y - p.y) < 20));
    if (ahead || go <= 0) { if (go < 0 && !G.some((q) => p.x - 60 > q.x && p.x - 60 < q.x + q.w && Math.abs(topAt(q, p.x - 60) - p.y) < 160)) o.x = 0; return; }
    if (ends - p.x > 34) return;
    const to = this.next(sim);
    const far = to ? to.x - p.x : 999;
    if (!to || far > 235 || to.y < p.y - 150) { if (!s.pieces.some((q) => q.h !== undefined && ends > q.x && ends < q.x + q.w - 30)) { o.x = ends - p.x < 24 ? -1 : 0; o.hold = false; o.y = Math.min(0, o.y); } return; }
    o.x = 1;
    o.y = 0;
    o.hold = false;
    o.jump = !p.was.jump;
    this.goal = G.indexOf(to);
  }
  private next(sim: Sim) {
    const p = sim.s.p;
    const from = sim.s.pieces[p.on].x + sim.s.pieces[p.on].w;
    return sim.s.pieces.filter((q) => q.x >= from && q.y > p.y - 170).sort((a, b) => a.x - b.x)[0];
  }
}
