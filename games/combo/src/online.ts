// The combo game with friends: up to four, one for each place in the team. The computer has the rest.
import type { LiveGame } from '../../../shared/online';
import { num, stick, whole } from '../../../shared/online/check';
import type { HeroId } from '../../../shared/content/cast';
import { BOT, HEROES, RUNS, SLOTS, TEAM } from './data';
import { Sim, type Input } from './sim';

/** How many levels the run has. */
export interface Opts { run: number }

export const online: LiveGame<Sim, Input, HeroId, Opts> = {
  seats: [1, TEAM],
  pick: (raw) => (HEROES.some((h) => h.id === raw) ? raw : 'badger'),
  opts: (raw) => ({ run: RUNS.includes(raw?.run) ? raw.run : RUNS[0] }),
  start(seed, picks, { run }) {
    const seats = picks.map((_, i) => i);
    return { sim: new Sim(seed, seats, Object.fromEntries(picks.map((h, i) => [i, h])), undefined, run), seats };
  },
  step: (sim, inputs) => sim.step(inputs),
  events: (sim) => sim.events,
  gone(sim, seat) { const p = sim.s.people[seat]; p.live = false; p.part = BOT; },
  save: (sim) => ({ ...sim.s, rng: sim.rng.state }),
  load(sim, s) { sim.s = s; sim.rng.state = s.rng; },
  over: (sim) => sim.s.phase === 'won' || sim.s.phase === 'lost',
  check(r) {
    const go = stick({ x: r?.mx, y: r?.my }), cast = whole(r?.cast, -1, SLOTS - 1);
    return !go || cast === null ? null : { mx: go.x, my: go.y, cast, drop: r.drop === true };
  },
  hold: (i) => ({ ...i, cast: -1, drop: false }),
  glide: ['x', 'y', 'ox', 'oy'],
  leap: 90,
};
