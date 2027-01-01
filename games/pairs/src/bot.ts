// Plays instead of a person. How long people look for a pair is a guess: longer the more tiles there are for each pair that can go.
import { Rng } from '../../../shared/engine';
import { HZ } from './data';
import type { Input, Sim } from './sim';

export interface Skill { /** Seconds to press both. */ hand: number; /** Seconds to look at one tile. */ look: number; /** Presses a hint after so many seconds. */ stuck: number; /** How often two are pressed that do not go. */ slip: number }
export const SLOW: Skill = { hand: 1.1, look: 0.2, stuck: 14, slip: 0.12 };
export const AVERAGE: Skill = { hand: 0.9, look: 0.125, stuck: 11, slip: 0.08 };
export const GOOD: Skill = { hand: 0.7, look: 0.075, stuck: 9, slip: 0.04 };
export class Bot {
  private rng: Rng;
  private next = 0;
  private plan: [number, number] | null = null;
  constructor(private skill: Skill, seed: number) { this.rng = new Rng(seed); }
  think(sim: Sim): Input {
    const { s } = sim, { rng, skill } = this;
    if (!this.plan) {
      const all = sim.pairs();
      if (!all.length) return {};
      const [a, b] = rng.pick(all), looked = (s.left / (all.length + 1)) * -Math.log(1 - rng.next() * 0.98), secs = skill.hand * rng.range(0.8, 1.3) + skill.look * looked * 2;
      this.plan = [a.id, b.id];
      this.next = s.tick + secs * HZ;
      if (secs > skill.stuck && s.hints > 0) { this.next = s.tick + skill.stuck * HZ; return { hint: true }; }
    }
    if (s.tick < this.next) return {};
    if (rng.next() < skill.slip) { this.next += 0.8 * HZ; const o = s.at.find((t) => t && !t.cover && t.id !== this.plan![0] && t.id !== this.plan![1]); if (o) return { pair: [this.plan[0], o.id] }; }
    const pair = this.plan;
    this.plan = null;
    return { pair };
  }
}
