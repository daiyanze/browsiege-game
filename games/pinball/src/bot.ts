// Plays instead of the player: for the balance and the tests. It sees where a ball is going to be and flips, more or less in time.
import { Rng } from '../../../shared/engine';
import { HZ } from './data';
import { idle, type Input, type Sim } from './sim';

export interface Skill { /** How far off, in lengths, it sees a ball. */ off: number; /** How many balls it does not see coming at all. */ miss: number; /** Waits until the ball is further out on the flipper, for a better shot. */ aim: number; push: number; still?: boolean }
export const WEAK: Skill = { off: 3.6, miss: 0.3, aim: 0.3, push: 0 };
export const AVERAGE: Skill = { off: 2.2, miss: 0.13, aim: 0.4, push: 0.2 };
export const GOOD: Skill = { off: 0.7, miss: 0.02, aim: 0.36, push: 0.6 };
/** Shoots the ball and does nothing else. */
export const STILL: Skill = { off: 0, miss: 1, aim: 0, push: 0, still: true };
export class Bot {
  private rng: Rng; private up = [0, 0]; private blind = [0, 0]; private pulls = 0; private want = 0.9; private cool = 0;
  constructor(private skill: Skill, seed: number) { this.rng = new Rng(seed); }
  think(sim: Sim): Input {
    const { s, t } = sim, i = idle(), { rng, skill } = this;
    this.cool -= 1 / HZ;
    if (sim.ready) { if (!this.pulls) this.want = rng.range(0.55, 1); this.pulls++; i.pull = s.pull < this.want - 0.02; } else this.pulls = 0;
    if (skill.still) return i;
    for (const [k, f] of t.flips.entries()) {
      const n = f.side < 0 ? 0 : 1;
      if (this.up[n] > 0 || this.blind[n] > 0) continue;
      for (const b of s.balls) {
        if (b.deck !== !!f.deck || b.hole >= 0 || b.rail >= 0 || b.x > 91) continue;
        const ahead = 0.045, x = (b.x + b.vx * ahead - f.x) * -f.side, y = b.y + b.vy * ahead - f.y + rng.range(-1, 1) * skill.off, line = x * Math.tan(s.angle[k]);
        // Along the flipper, from where it is worth it to a little beyond its end.
        if (x < f.len * skill.aim || x > f.len + 1.5 || y > line + 2 || y < line - 6.5 || b.vy < -30) continue;
        if (rng.next() < skill.miss) { this.blind[n] = 0.35; continue; }
        this.up[n] = 0.16 + rng.range(0, 0.06);
      }
    }
    for (const n of [0, 1]) { this.up[n] -= 1 / HZ; this.blind[n] -= 1 / HZ; }
    i.left = this.up[0] > 0; i.right = this.up[1] > 0;
    // Straight down the middle: a push may help.
    if (skill.push && this.cool <= 0 && s.heat < 1.2) for (const b of s.balls) if (b.vy > 60 && b.y > t.h - 34 && b.y < t.h - 22 && (Math.abs(b.x - 46.5) < 3 || b.x < 8 || (b.x > 85 && b.x < 91))) { this.cool = 1.5; if (rng.next() < skill.push) i.push = b.x < 8 ? 1 : b.x > 85 ? -1 : rng.next() < 0.5 ? -1 : 1; }
    return i;
  }
}
