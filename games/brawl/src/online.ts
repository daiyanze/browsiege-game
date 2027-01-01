// Knocked Offline with friends: up to eight among the twelve on the page. The computer has the rest.
import { both, sit, type LiveGame } from '../../../shared/online';
import { num } from '../../../shared/online/check';
import { HEROES, type HeroId } from './data';
import { Sim, type Input } from './sim';

export interface Opts { level: number; versus: boolean }
/** How good foes and friends are. */
export const LEVELS = [[0.36, 0.5], [0.55, 0.55], [0.7, 0.6]] as const;

export const online: LiveGame<Sim, Input, HeroId, Opts> = {
  seats: [1, 8],
  pick: (raw) => (HEROES.includes(raw) ? raw : 'badger'),
  opts: (raw) => ({ level: LEVELS[raw?.level as 0] ? raw.level : 1, versus: raw?.versus === true }),
  start(seed, picks, { level, versus }, teams) {
    const seats = sit(picks.length, 6, versus, teams), [foes, friends] = LEVELS[level as 0];
    return { sim: new Sim(seed, seats, Object.fromEntries(seats.map((s, i) => [s, picks[i]])), foes, both(seats, 6) ? foes : friends), seats };
  },
  step: (sim, inputs) => sim.step(inputs),
  events: (sim) => sim.events,
  gone(sim, seat) { sim.s.fighters[seat].human = false; },
  save: (sim) => sim.s,
  load: (sim, s) => sim.load(s),
  over: (sim) => sim.s.phase === 'over',
  check(r) {
    const x = num(r?.x, -1, 1), y = num(r?.y, -1, 1);
    return x === null || y === null ? null : { x: Math.sign(x), y: Math.sign(y), jump: r.jump === true, hit: r.hit === true, trick: r.trick === true, guard: r.guard === true };
  },
  glide: ['x', 'y'],
  leap: 260,
};
