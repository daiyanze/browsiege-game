// Plays instead of a player, to see whether the game is fair. It only sees what a player sees and answers late.
import { Rng } from '../../../shared/engine';
import { CARD, FILM, FOES, HALF, HZ, LANES, WALK, WALL, type UpId } from './data';
import { idle, type Input, type Sim } from './sim';

export interface Skill { /** Seconds between two decisions. */ slow: number; /** How far off it may stand. */ off: number; /** How often it looks for the good things of the road at all. */ keen: number; /** What an open wall is worth to it, where a friend is 15. */ wall: number; way?: 'left' | 'right' | 'still' | 'middle' }
export const AVERAGE: Skill = { slow: 0.42, off: 0.55, keen: 0.75, wall: 40 };
export const GOOD: Skill = { slow: 0.16, off: 0.15, keen: 1, wall: 40 };
export const STILL: Skill = { slow: 1, off: 0, keen: 0, wall: 0, way: 'still' };

export class Bot {
  private to = 0;
  private wait = 0;
  private rng: Rng;
  constructor(private skill: Skill, seed = 1, /** The first of these that is on offer is taken. */ private likes: UpId[] = []) { this.rng = new Rng(seed); }

  think(sim: Sim): Input {
    const i = idle(), { s } = sim, { skill, rng } = this;
    if (s.phase === 'pick') { const n = s.offer.findIndex((u) => this.likes.includes(u)); i.pick = n >= 0 ? n : this.likes.length && s.redraws ? 3 : rng.int(3); return i; }
    if (skill.way === 'still') return i;
    if (--this.wait <= 0) {
      this.wait = Math.round(skill.slow * HZ * (0.7 + rng.next() * 0.6));
      let best = -1e9, at = s.x;
      for (let x = -HALF + 0.7; x <= HALF - 0.7; x += 0.5) { const v = this.worth(sim, x); if (v > best) { best = v; at = x; } }
      this.to = at + (rng.next() * 2 - 1) * skill.off;
    }
    i.to = this.to;
    return i;
  }
  private worth(sim: Sim, x: number): number {
    const { s } = sim, { skill } = this;
    const lane = skill.way && s.phase === 'run' ? { left: LANES[0], right: LANES[2], middle: 0, still: 0 }[skill.way] : null;
    let v = -Math.abs(x - s.x) * 0.25;
    if (lane !== null) v -= Math.abs(x - lane) * 60;
    // What it could shoot in a second, all of the team.
    const dps = sim.dps + (s.team.length - 1) * 2;
    for (const t of s.things) {
      const d = t.y - s.at, secs = d / WALK;
      if (t.done || d < 0 || d > 25) continue;
      if (t.is === 'bar' && secs < 1.7 && x > t.from - 0.4 && x < t.to + 0.4) v -= 90 / (0.5 + secs);
      if (t.is === 'film' && secs < 1.1) { const then = Math.sin(t.t + secs * 1.1) * (HALF - FILM.w / 2); if (Math.abs(then - x) < FILM.w / 2 + 0.8) v -= 80; }
      if (t.is === 'wall' && Math.abs(x - t.x) < WALL.w / 2 + 0.4) v += t.hp < dps * (secs - 0.3) ? skill.wall * skill.keen * (t.hp < t.max * 0.7 ? 1.6 : 1) : secs < 1.2 ? -90 : -2;
      if (t.is === 'card' && Math.abs(x - t.x) < CARD.w / 2 - 0.2 && t.hp < dps * secs) v += (t.hero ? 15 : 13) * skill.keen;
      if (t.is === 'gate' && Math.abs(x - t.x) < 1.2) v += 3 * skill.keen;
    }
    for (const f of s.foes) {
      const d = f.y - s.at, off = Math.abs(f.x - x), k = FOES[f.kind];
      if (d < -0.5 || d > 24) continue;
      // Near ones have to be shot, unless they are too near.
      if (off < k.r + 0.7) v += d < 1.8 ? -k.hurt * 0.8 : (k.hurt * 0.45) / (1 + d * 0.16);
      if (f.kind === 'unread' && d < 6 && off < 2.4) v -= 30;
    }
    for (const f of s.finds) { const d = f.y - s.at; if (d > 0 && d < 9 && Math.abs(f.x - x) < 0.8) v += (9 * skill.keen) / (1 + d * 0.2); }
    const b = s.boss;
    if (b) {
      v += Math.max(0, 9 - Math.abs(x - b.x - b.slot) * 4);
      if (b.doing === 'warn' && b.lanes.includes(Math.max(0, Math.min(2, Math.floor((x + HALF) / 4))))) v -= 120;
      for (const q of s.balls) { const secs = (q.y - s.at) / 8.5; if (secs > 0 && secs < 1 && Math.abs(q.x + q.vx * secs - x) < 1.1) v -= 50; }
    }
    return v;
  }
}
