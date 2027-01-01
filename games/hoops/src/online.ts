// Popup Hoops with friends: up to six on one court, the first ones on the same side. The computer has the empty places.
import { Rng } from '../../../shared/engine';
import type { LiveGame } from '../../../shared/online';
import { stick } from '../../../shared/online/check';
import { HEROES, HERO_OF, type HeroId } from './data';
import { Sim, idle, type Ev, type Input } from './sim';

export interface Opts { level: number; /** Friends against each other, or all on one side while there is room. */ versus: boolean }
/** How good the two teams are: friends, then foes. */
export const LEVELS: [number, number][] = [[0.7, 0.1], [0.65, 0.5], [0.6, 0.8]];
const group = (h: HeroId): number => { const r = HERO_OF[h].role; return r === 'PG' || r === 'SG' ? 0 : r === 'C' ? 2 : 1; };

/**
 * Who stands where. Everybody keeps the animal they picked, even when there are two of a kind; the
 * computer fills up with positions that a team has not got yet. Centres go last: the tip needs one.
 */
export function places(picks: HeroId[], versus: boolean, rng: Rng, sides?: readonly number[]): { teams: [HeroId[], HeroId[]]; seats: number[] } {
  const slots: ({ hero: HeroId; who: number } | null)[][] = [[null, null, null], [null, null, null]];
  picks.forEach((hero, who) => {
    const want = sides ? sides[who] : versus || picks.length > 3 ? who % 2 : 0, g = group(hero);
    const team = slots[want].some((x) => !x) ? want : 1 - want;
    const at = slots[team][g] ? slots[team].findIndex((x) => !x) : g;
    slots[team][at] = { hero, who };
  });
  const seats: number[] = [];
  const teams = slots.map((t, team) => {
    const has = new Set(t.flatMap((x) => (x ? [group(x.hero)] : []))), open = [2, 0, 1].filter((g) => !has.has(g));
    return t.map((x, i) => {
      if (x) { seats[x.who] = team * 3 + i; return x.hero; }
      const g = open.shift() ?? i;
      return rng.pick(HEROES.filter((h) => group(h) === g && !picks.includes(h)));
    });
  }) as [HeroId[], HeroId[]];
  return { teams, seats };
}

export const online: LiveGame<Sim, Input, HeroId, Opts> = {
  seats: [1, 6],
  pick: (raw) => (HEROES.includes(raw) ? raw : 'badger'),
  opts: (raw) => ({ level: LEVELS[raw?.level] ? raw.level : 1, versus: raw?.versus === true }),
  start(seed, picks, { level, versus }, picked) {
    const { teams, seats } = places(picks, versus, new Rng(seed), picked), [a, b] = LEVELS[level];
    // With people on both sides, neither gets the better computer.
    const both = seats.some((s) => s > 2) && seats.some((s) => s < 3);
    return { sim: new Sim(seed, teams, [...seats].sort(), both ? [a, a] : [a, b]), seats };
  },
  step: (sim, inputs) => sim.step(inputs),
  events: (sim) => sim.events as Ev[],
  gone(sim, seat) { sim.s.humans = sim.s.humans.filter((h) => h !== seat); },
  save: (sim) => sim.s,
  load(sim, s) { sim.s = s; },
  over: (sim) => sim.s.phase === 'over',
  check(r) {
    const s = stick(r);
    return s && { ...idle(), ...s, shoot: r.shoot === true, pass: r.pass === true, move: r.move === true, guard: r.guard === true };
  },
  glide: ['x', 'y', 'z'],
  turn: ['face'],
  leap: 1.2,
};
