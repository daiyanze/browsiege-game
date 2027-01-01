// Reply All with friends: up to eight on one field, on one side, on two, or everybody for themselves. The computer has the rest.
import { both, room, sit, type LiveGame } from '../../../shared/online';
import { num, one, whole } from '../../../shared/online/check';
import { CAST, LEVELS, MATE, PLANS, SIDES, SKILLS, mayTake, type HeroId, type Mode, type Sides, type Skill } from './data';
import { Sim, type Input } from './sim';

export interface Pick { hero: HeroId; skill: Skill }
export interface Opts { mode: Mode; sides: Sides; map: number; level: number; versus: boolean }

export const online: LiveGame<Sim, Input, Pick, Opts> = {
  seats: [1, 8],
  pick: (raw) => ({ hero: one(raw?.hero, CAST) ?? 'badger', skill: one(raw?.skill, SKILLS) ?? '' }),
  opts: (raw) => ({ mode: raw?.mode === 'haul' ? 'haul' : 'clear', sides: one(raw?.sides, SIDES) ?? 'four', map: whole(raw?.map, -1, PLANS.length - 1) ?? -1, level: whole(raw?.level, 0, LEVELS.length - 1) ?? 0, versus: raw?.versus === true }),
  start(seed, picks, { mode, sides, map, level, versus }, teams) {
    const solo = sides === 'solo' && mode === 'clear', two = sides === 'two' && picks.length < 5 && (!teams || room(picks.length, versus, teams) < 3);
    const seats = solo ? picks.map((_, i) => i) : sit(picks.length, two ? 2 : 4, versus, teams);
    const people = seats.map((id, i) => ({ id, hero: picks[i].hero, skill: mayTake(picks[i].skill, solo) ? picks[i].skill : ('' as const) }));
    return { sim: new Sim({ seed, mode, sides: solo ? 'solo' : two ? 'two' : 'four', map, level, ...people[0], people, mates: !solo && both(seats, two ? 2 : 4) ? level : MATE }), seats };
  },
  step: (sim, inputs) => sim.step(inputs),
  events: (sim) => sim.events,
  gone: (sim, seat) => sim.leave(seat),
  save: (sim) => sim.s,
  load: (sim, s) => sim.load(s),
  over: (sim) => sim.s.phase === 'over',
  check(r) {
    const x = num(r?.x, -1, 1), y = num(r?.y, -1, 1);
    return x === null || y === null ? null : { x: Math.sign(x), y: Math.sign(y), drop: r.drop === true, use: r.use === true };
  },
  glide: ['x', 'y'],
  leap: 1.2,
};
