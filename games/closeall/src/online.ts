// Everything with friends: up to four fight side by side. They share the bag and the tries, and foes stand more; with fewer than
// three people the computer has the other heroes, as when alone.
import type { LiveGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { HEROES, type HeroId } from './data';
import { Sim, idle, type Input } from './sim';

export interface Opts { level: number }

export const online: LiveGame<Sim, Input, HeroId, Opts> = {
  seats: [1, 4],
  pick: (raw) => one(raw, HEROES) ?? 'badger',
  opts: (raw) => ({ level: one(raw?.level, [0, 1, 2]) ?? 1 }),
  start: (seed, picks, { level }) => ({ sim: new Sim(seed, [...picks, ...HEROES.filter((h) => !picks.includes(h)).slice(0, Math.max(0, 3 - picks.length))], level, -1, picks.length), seats: picks.map((_, i) => i) }),
  step: (sim, by) => sim.step(by[0] ?? idle(), by),
  events: (sim) => sim.events,
  gone: (sim, seat) => sim.leave(seat),
  save: (sim) => sim.s,
  load: (sim, s) => sim.adopt(s),
  over: (sim) => !!sim.s.over && sim.s.ending === 0,
  check(r) {
    const x = whole(r?.x, -1, 1), y = whole(r?.y, -1, 1);
    return x === null || y === null ? null : { x, y, hit: r.hit === true, jump: r.jump === true, trick: r.trick === true, item: r.item === true, swap: r.swap === true, over: r.over === true };
  },
  glide: ['x', 'y', 'z'],
  leap: 120,
};
