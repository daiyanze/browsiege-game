// Versus with friends: two to four, each at their own board. The computer takes the boards that are free. No page in here.
import type { LiveGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { HEROES, N } from './data';
import type { HeroId } from '../../../shared/content/cast';
import { Sim, type Input } from './sim';

export interface Pick { hero: HeroId }
/** `many` at the table in all, and how well the computer plays. */
export interface Opts { many: number; effort: number }
export const idle = (): Input => ({ n: 0, do: 'swap', a: -1, b: -1 });
export const online: LiveGame<Sim, Input, Pick, Opts> = {
  seats: [1, 4],
  pick: (raw) => ({ hero: one(raw?.hero, HEROES) ?? 'fox' }),
  opts: (raw) => ({ many: whole(raw?.many, 2, 4) ?? 2, effort: whole(raw?.effort, 0, 2) ?? 1 }),
  start(seed, picks, { many, effort }) {
    const all: { hero: HeroId; bot?: number }[] = picks.map(({ hero }) => ({ hero }));
    for (let i = all.length; i < many; i++) all.push({ hero: HEROES[(Math.abs(seed) + i * 7) % HEROES.length], bot: effort });
    return { sim: new Sim({ seed, mode: 'duel', people: all }), seats: picks.map((_, i) => i) };
  },
  step: (sim, inputs) => sim.step(inputs),
  events: (sim) => sim.events,
  gone: (sim, seat) => sim.leave(seat),
  save: (sim) => sim.s,
  load: (sim, s) => { sim.s = s; },
  over: (sim) => sim.s.phase === 'over',
  check(r) {
    const n = whole(r?.n, 0, 1e6), a = whole(r?.a, -1, N - 1), b = whole(r?.b, -1, N - 1), what = one(r?.do, ['swap', 'skill'] as const);
    return n === null || a === null || b === null || !what ? null : { n, do: what, a, b };
  },
};
