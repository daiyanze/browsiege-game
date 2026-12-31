// The run with friends: up to four go through it together and share one view. Foes stand more; whoever has no life left is back
// after the next fight.
import type { LiveGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { HEROES, LEVELS, type HeroId, type Level } from './data';
import { Sim, idle, type Input, type State } from './sim';

export interface Opts { level: Level }
/** How much of the world everybody sees from left to right. */
export const WIDE = 1500;

export const online: LiveGame<Sim, Input, HeroId, Opts> = {
  seats: [1, 4],
  pick: (raw) => one(raw, HEROES) ?? 'badger',
  opts: (raw) => ({ level: one(raw?.level, Object.keys(LEVELS) as Level[]) ?? 'normal' }),
  start: (seed, picks, { level }) => ({ sim: new Sim(seed, picks[0], level, { w: WIDE, h: 900 }, picks.slice(1)), seats: picks.map((_, i) => i) }),
  step: (sim, by) => sim.step(by[0] ?? idle(), by),
  events: (sim) => sim.events,
  gone: (sim, seat) => sim.quit(seat),
  save: (sim) => sim.s,
  load: (sim, s: State) => sim.adopt(s),
  over: (sim) => sim.s.phase === 'over' || (sim.s.phase === 'won' && sim.s.left <= 0),
  check(r) {
    const x = whole(r?.x, -1, 1), y = whole(r?.y, -1, 1);
    return x === null || y === null ? null : { x, y, fire: r.fire === true, jump: r.jump === true, bomb: r.bomb === true, enter: r.enter === true, hold: r.hold === true };
  },
  glide: ['x', 'y', 'cam'],
  leap: 120,
};
