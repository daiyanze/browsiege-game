// The match with friends: up to eight people, four on a side. Each steers one player and gets the one nearest to the ball; the
// computer has all the others. Red is played by the computer unless friends play against each other.
import { sit, type LiveGame } from '../../../shared/online';
import { one, stick } from '../../../shared/online/check';
import { FORMATIONS } from './data';
import { Sim, idle, type Input } from './sim';

export interface Opts { level: number; half: number; versus: boolean }
/** How good the players without a person are: the friends' side, then the other. */
const LEVELS: [number, number][] = [[0.6, 0.35], [0.55, 0.7], [0.5, 1]];

export const online: LiveGame<Sim, Input, string, Opts> = {
  seats: [1, 8],
  pick: (raw) => one(raw, Object.keys(FORMATIONS)) ?? '4-3-3',
  opts: (raw) => ({ level: one(raw?.level, [0, 1, 2]) ?? 1, half: one(raw?.half, [2, 3, 5]) ?? 3, versus: raw?.versus === true }),
  start(seed, picks, { level, half, versus }, teams) {
    const sides = sit(picks.length, 4, versus, teams).map((s) => (s < 4 ? 0 : 1) as 0 | 1), both = sides.includes(1), [a, b] = LEVELS[level];
    // The first one of a side says how it lines up.
    return { sim: new Sim({ seed, formation: picks[0], other: both ? picks[sides.indexOf(1)] : undefined, half: half * 60, level: both ? [a, a] : [a, b], human: true, sides }), seats: picks.map((_, i) => i) };
  },
  step: (sim, by) => sim.step(idle(), by),
  events: (sim) => sim.events,
  gone: (sim, seat) => sim.leave(seat),
  save: (sim) => sim.whole(),
  load: (sim, s) => sim.adopt(s),
  over: (sim) => sim.s.phase === 'over',
  check(r) {
    const s = stick(r);
    return s && { ...s, sprint: r.sprint === true, pass: r.pass === true, through: r.through === true, lob: r.lob === true, shoot: r.shoot === true, swap: r.swap === true, mind: one(r.mind, [0, 1, 2]) ?? -1 };
  },
  hold: (i) => ({ ...i, mind: -1 }),
  glide: ['x', 'y', 'z'],
  turn: ['face'],
  leap: 5,
};
