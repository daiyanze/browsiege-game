// End Task with friends: two people, a team of three each. Who comes third waits for the next bout.
import { Rng } from '../../../shared/engine';
import type { LiveGame } from '../../../shared/online';
import { num, whole } from '../../../shared/online/check';
import { HEROES, TEAM, type HeroId } from './data';
import { Sim, type Input } from './sim';

export interface Opts { level: number }
const START: HeroId[] = ['kangaroo', 'badger', 'penguin'];

export const online: LiveGame<Sim, Input, HeroId[], Opts> = {
  seats: [1, 2],
  pick: (raw) => (Array.isArray(raw) && raw.length === TEAM && raw.every((h) => HEROES.includes(h)) && new Set(raw).size === TEAM ? [...raw] : [...START]),
  opts: (raw) => ({ level: whole(raw?.level, 0, 2) ?? 1 }),
  start(seed, picks, { level }) {
    const teams = picks.slice(0, 2);
    // Alone at the table: three of all the others.
    if (teams.length < 2) teams.push(new Rng(seed ^ 0x5bd1e995).shuffle(HEROES.filter((h) => !picks[0].includes(h))).slice(0, TEAM));
    return { sim: Sim.start(seed, [[...teams[0]], [...teams[1]]], level, [true, picks.length > 1]), seats: picks.map((_, i) => i) };
  },
  step: (sim, inputs) => sim.step([inputs[0] ?? sim.s.bodies[0].pad.now, inputs[1] ?? sim.s.bodies[1].pad.now]),
  events: (sim) => sim.events,
  gone(sim, seat) { sim.s.teams[seat].human = false; },
  save: (sim) => ({ ...sim.s, rng: sim.rng.state }),
  load(sim, { rng, ...s }) { sim.s = s; sim.rng = new Rng(rng); },
  over: (sim) => sim.s.phase === 'over',
  check(r) {
    const x = num(r?.x, -1, 1), y = num(r?.y, -1, 1), on = (k: string) => r[k] === true;
    return x === null || y === null ? null : { x: Math.sign(x), y: Math.sign(y), jump: on('jump'), light: on('light'), heavy: on('heavy'), trick: on('trick'), roll: on('roll'), super: on('super') };
  },
  glide: ['x', 'y'],
  leap: 220,
};
