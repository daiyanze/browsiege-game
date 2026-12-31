// Back to Top with friends: up to eight of the racers are people. Everybody climbs the same tower.
import type { LiveGame } from '../../../shared/online';
import { num, one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { HEIGHTS, LEVELS, RACERS } from './data';
import { Sim, type Input } from './sim';

export interface Opts { racers: number; floors: number; level: number; limit: boolean }

export const online: LiveGame<Sim, Input, HeroId, Opts> = {
  seats: [1, 8],
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ racers: whole(raw?.racers, RACERS.least, RACERS.most) ?? RACERS.most, floors: one(raw?.floors, HEIGHTS) ?? 30, level: whole(raw?.level, 0, LEVELS.length - 1) ?? 1, limit: raw?.limit !== false }),
  start: (seed, picks, opts) => ({ sim: new Sim({ seed, ...opts, racers: Math.max(opts.racers, picks.length), hero: picks[0], friends: picks.slice(1) }), seats: picks.map((_, i) => i) }),
  step(sim, inputs) {
    sim.step(inputs);
    // Nobody waits for the computer, but for the ten seconds it has left when there is a limit.
    if (!sim.set.limit && sim.s.racers.every((r) => r.done || r.mind)) sim.stop();
  },
  events: (sim) => sim.events,
  gone: (sim, seat) => sim.leave(seat),
  save: (sim) => sim.s,
  load(sim, s) { sim.s = s; },
  over: (sim) => sim.s.phase === 'over',
  check(r) {
    const x = num(r?.x, -1, 1), y = num(r?.y, -1, 1);
    return x === null || y === null ? null : { x: Math.sign(x), y: Math.sign(y), jump: r.jump === true };
  },
  glide: ['x', 'y'],
  leap: 220,
};
