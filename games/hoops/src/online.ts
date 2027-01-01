// Popup Hoops with friends: up to eight on one court, the first ones on the same side. The computer has the empty places.
import { Rng } from '../../../shared/engine';
import type { LiveGame } from '../../../shared/online';
import { one, stick } from '../../../shared/online/check';
import { GROUNDS, HEROES, HERO_OF, HZ, LENGTHS, SIZES, type Ground, type HeroId, type Size } from './data';
import { Sim, idle, rolesFor, slotOf, type Ev, type Input } from './sim';
import { allowed, type SkillId } from './skills';

export interface Pick { hero: HeroId; skills: SkillId[] }
export interface Opts { level: number; /** Friends against each other, or all on one side while there is room. */ versus: boolean; size: Size; ground: Ground; minutes: number }
/** How good the two teams are: friends, then foes. */
export const LEVELS: [number, number][] = [[0.7, 0.1], [0.65, 0.5], [0.6, 0.8]];

/** How many a team has: more friends than there are places make the teams larger. */
export const sizeFor = (size: Size, people: number): Size => SIZES.find((x) => x >= size && x * 2 >= people) ?? 4;
/**
 * Who stands where. Everybody keeps the animal they picked, even when there are two of a kind; the
 * computer fills up with positions that a team has not got yet. The big ones go last: the tip needs one.
 */
export function places(picks: Pick[], versus: boolean, n: Size, rng: Rng, sides?: readonly number[]): { teams: [HeroId[], HeroId[]]; seats: number[]; kits: (SkillId[] | undefined)[] } {
  const slots: (number | null)[][] = [Array(n).fill(null), Array(n).fill(null)], seats: number[] = [], kits: (SkillId[] | undefined)[] = [], used = picks.map((p) => p.hero);
  picks.slice(0, n * 2).forEach(({ hero, skills }, who) => {
    const want = sides ? sides[who] : versus || picks.length > n ? who % 2 : 0, slot = slotOf(HERO_OF[hero].role, n);
    const team = slots[want].includes(null) ? want : 1 - want, at = slots[team][slot] === null ? slot : slots[team].indexOf(null);
    slots[team][at] = who;
    seats[who] = team * n + at;
    kits[seats[who]] = skills;
  });
  const teams = slots.map((t) => {
    const has = new Set(t.flatMap((w) => (w === null ? [] : [slotOf(HERO_OF[picks[w].hero].role, n)]))), open = Array.from({ length: n }, (_, i) => n - 1 - i).filter((g) => !has.has(g));
    return t.map((w, i) => {
      if (w !== null) return picks[w].hero;
      const roles = rolesFor(n, open.shift() ?? i), h = rng.pick(HEROES.filter((o) => roles.includes(HERO_OF[o].role) && !used.includes(o)));
      used.push(h);
      return h;
    });
  }) as [HeroId[], HeroId[]];
  return { teams, seats, kits };
}

export const online: LiveGame<Sim, Input, Pick, Opts> = {
  seats: [1, 8],
  pick: (raw) => { const hero = one(raw?.hero, HEROES) ?? 'badger'; return { hero, skills: allowed(hero, raw?.skills) }; },
  opts: (raw) => ({ level: LEVELS[raw?.level] ? raw.level : 1, versus: raw?.versus === true, size: one(raw?.size, SIZES) ?? 3, ground: one(raw?.ground, GROUNDS) ?? 'half', minutes: one(raw?.minutes, LENGTHS) ?? 4 }),
  start(seed, picks, { level, versus, size, ground, minutes }, picked) {
    const n = sizeFor(size, picks.length);
    const { teams, seats, kits } = places(picks, versus, n, new Rng(seed), picked), [a, b] = LEVELS[level];
    // With people on both sides, neither gets the better computer.
    const both = seats.some((s) => s >= n) && seats.some((s) => s < n);
    return { sim: new Sim(seed, teams, [...seats].sort((x, y) => x - y), both ? [a, a] : [a, b], { ground, minutes, kits }), seats };
  },
  hz: HZ,
  step: (sim, inputs) => sim.step(inputs),
  events: (sim) => sim.events as Ev[],
  gone(sim, seat) { sim.s.humans = sim.s.humans.filter((h) => h !== seat); },
  save: (sim) => sim.s,
  load(sim, s) { sim.s = s; },
  over: (sim) => sim.s.phase === 'over',
  check(r) {
    const s = stick(r);
    return s && { ...idle(), ...s, shoot: r.shoot === true, pass: r.pass === true, move: r.move === true, guard: r.guard === true, run: r.run === true, box: r.box === true };
  },
  glide: ['x', 'y', 'z'],
  turn: ['face'],
  leap: 1.2,
};
