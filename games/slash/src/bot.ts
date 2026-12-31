// Plays instead of a person, to see how hard it is. It knows what comes, and is as unsure in time and way as its skill says.
import { Rng } from '../../../shared/engine';
import { AGAINST, HZ, TO, WAYS } from './data';
import { Sim, type Cut } from './sim';

export interface Skill { /** How far off its cuts are, in seconds, for two out of three. */ off: number; /** How often it goes the wrong way, does not move at all, and cuts a letter. */ wrong: number; sleep: number; letter: number; /** Those shares grow by this much for every tenth of a second that there is less than 0.8 between two. */ haste: number; /** How often it falls for one that turns, and is too late for one that loads. */ fooled: number }
export const AVERAGE: Skill = { off: 0.085, wrong: 0.05, sleep: 0.05, letter: 0.2, haste: 0.03, fooled: 0.12 };
export const GOOD: Skill = { off: 0.05, wrong: 0.015, sleep: 0.015, letter: 0.05, haste: 0.012, fooled: 0.03 };
/** Swings all the time without looking, and not at all. */
export const WILD = 'wild', STILL = 'still';

export class Bot {
  private rng: Rng;
  private plans = new Map<number, { t: number; x: number; y: number } | null>();
  constructor(private skill: Skill | typeof WILD | typeof STILL, seed: number) { this.rng = new Rng(seed ^ 0x5bd1); }
  /** About normal, by the sum of several. */
  private bell(): number { let v = 0; for (let i = 0; i < 6; i++) v += this.rng.next(); return (v - 3) / 0.707; }
  think(sim: Sim): Cut[] {
    const { skill, rng } = this, { s } = sim;
    if (skill === STILL) return [];
    if (skill === WILD) { if (s.tick % 24) return []; const [x, y] = TO[WAYS[Math.floor(s.tick / 24) % 4]]; return [{ x, y, ago: 0 }]; }
    const cuts: Cut[] = [];
    for (const n of s.notes) {
      const id = n.id * 100 + n.done, due = Sim.due(n);
      if (!this.plans.has(id)) {
        const before = sim.chart.notes[n.id - 1], gap = n.done ? n.gap : before ? n.due - Sim.due({ ...before, done: before.ways.length - 1 }) : HZ, more = Math.max(0, 0.8 - gap / HZ) * 10 * skill.haste;
        const fooled = (n.kind === 'turn' || n.kind === 'load') && rng.next() < skill.fooled;
        const w = fooled && n.kind === 'turn' ? AGAINST[n.ways[0]] : n.ways[n.done], [x, y] = TO[rng.next() < skill.wrong + more ? (rng.next() < 0.5 ? AGAINST[w] : WAYS[rng.int(4)]) : w];
        this.plans.set(id, (n.kind === 'letter' ? rng.next() >= skill.letter : (fooled && n.kind === 'load') || rng.next() < skill.sleep + more) ? null : { t: Math.round(due + this.bell() * skill.off * HZ), x, y });
      }
      const p = this.plans.get(id);
      if (p && s.tick >= p.t) { this.plans.set(id, null); cuts.push({ x: p.x, y: p.y, ago: 0 }); }
    }
    return cuts;
  }
}
