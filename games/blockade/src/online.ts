// Port Blocked with friends: up to eight ships with people on board, in one fleet or in both. The computer sails the rest.
import { both, room, sit, type LiveGame } from '../../../shared/online';
import { num, one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { CHARTS, type ChartId } from './chart';
import { DUELS, EDGE, FEWS, FULL, HZ, KINDS, PLANES, type Kind, type Mode } from './data';
import type { Paint } from './dress';
import { Sim, idle, type Order } from './sim';

const PAINTS: readonly Paint[] = ['plain', ...CAST];
/** The ship, who commands it, and what it looks like. */
export interface Pick { kind: Kind; hero: HeroId; paint: Paint }
export interface Opts { mode: Mode; /** Ships in a duel, or which of FEWS. */ size: number; chart: ChartId; level: number; versus: boolean }
/** The smallest battle of the few in which so many have a ship. Whoever is left over sails with the many. */
const atLeast = (size: number, n: number): number => { const at = FEWS.findIndex((f, i) => i >= size && f.us >= n); return at < 0 ? FEWS.length - 1 : at; };

export const online: LiveGame<Sim, Order, Pick, Opts> = {
  seats: [1, 8],
  pick: (raw) => ({ kind: one(raw?.kind, KINDS) ?? 'ca', hero: one(raw?.hero, CAST) ?? 'badger', paint: one(raw?.paint, PAINTS) ?? 'plain' }),
  opts(raw) {
    const mode = one<Mode>(raw?.mode, ['duel', 'few']) ?? 'duel';
    return { mode, size: mode === 'duel' ? one<number>(raw?.size, DUELS) ?? 9 : whole(raw?.size, 0, FEWS.length - 1) ?? 1, chart: one(raw?.chart, CHARTS) ?? 'strip', level: whole(raw?.level, 0, 2) ?? 1, versus: raw?.versus === true };
  },
  start(seed, picks, { mode, size, chart, level, versus }, teams) {
    const n = picks.length, few = mode === 'few', battle = few ? atLeast(size, room(n, versus, teams)) : size, each = few ? FEWS[battle].us : battle, places = sit(n, each, versus, teams);
    const people = picks.map((p, i) => ({ team: (places[i] < each ? 0 : 1) as 0 | 1, kind: p.kind, hero: p.hero }));
    // With people on both sides neither has the better computer.
    const sim = new Sim({ seed, mode, size: battle, chart, kind: picks[0].kind, hero: picks[0].hero, level: both(places, each) ? 1 : level, people });
    return { sim, seats: sim.seats };
  },
  // Whoever does not answer for a moment sails on as before.
  step: (sim, inputs) => sim.step(Object.fromEntries(sim.ships.filter((s) => s.alive && !sim.minds.has(s.id)).map((s) => [s.id, inputs[s.id] ?? { ...idle(), bell: s.bell, ammo: s.ammo }]))),
  events: (sim) => sim.events,
  gone(sim, seat) { if (sim.ships[seat].alive) sim.relieve(seat); },
  save: (sim) => sim.whole(),
  load: (sim, s) => sim.take(s),
  over: (sim) => sim.over,
  check(r) {
    const bell = whole(r?.bell, 0, FULL), helm = num(r?.helm, -1, 1), far = EDGE * 4;
    if (bell === null || helm === null) return null;
    const x = num(r.aim?.x, -far, far), z = num(r.aim?.z, -far, far), y = num(r.aim?.y, 0, 60), yaw = num(r.torp?.yaw, -7, 7), turn = num(r.fly?.turn, -1, 1), push = num(r.fly?.push, -1, 1);
    return {
      bell, helm, aim: x === null || z === null || y === null ? null : { x, z, y }, fire: (whole(r.fire, 0, 2) ?? 0) as 0 | 1 | 2, ammo: r.ammo === 'ap' ? 'ap' : 'he', torp: yaw === null ? null : { yaw, wide: r.torp.wide === true },
      control: r.control === true, use: [r.use?.[0] === true, r.use?.[1] === true], fly: turn === null || push === null ? null : { launch: one(r.fly.launch, PLANES), turn, push, strike: r.fly.strike === true, home: r.fly.home === true },
    };
  },
  hold: (o) => ({ ...o, fire: 0, torp: null, control: false, use: [false, false], fly: o.fly && { ...o.fly, launch: null, strike: false, home: false } }),
  hz: HZ,
  every: HZ / 10,
  glide: ['x', 'y', 'z'],
  turn: ['yaw'],
  leap: 60,
};
