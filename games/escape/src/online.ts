// Exit 404 with friends: up to eight of the twelve who want out are people. Everybody spends their own bytes.
import type { LiveGame } from '../../../shared/online';
import { num, one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from './heroes';
import { SHELVES } from './shop';
import { Sim, type Input } from './sim';

/** `purse` is what somebody has saved up. It only ever buys things for themselves. */
export interface Pick { hero: HeroId; purse: number }

export const online: LiveGame<Sim, Input, Pick, null> = {
  seats: [1, 8],
  pick: (raw) => ({ hero: one(raw?.hero, CAST) ?? 'badger', purse: whole(raw?.purse, 0, 1e7) ?? 0 }),
  opts: () => null,
  start: (seed, picks) => ({ sim: new Sim(seed, picks.map((_, i) => i), Object.fromEntries(picks.map((p, i) => [i, p.hero])), undefined, Object.fromEntries(picks.map((p, i) => [i, p.purse]))), seats: picks.map((_, i) => i) }),
  step: (sim, inputs) => sim.step(inputs),
  events: (sim) => sim.events,
  gone: (sim, seat) => sim.leave(seat),
  save: (sim) => sim.keep(),
  load: (sim, s) => sim.take(s),
  over: (sim) => sim.s.phase === 'over',
  check(r) {
    const mx = num(r?.mx, -1, 1), my = num(r?.my, -1, 1), aim = num(r?.aim, -100, 100);
    return mx === null || my === null || aim === null ? null : { mx, my, aim, fire: r.fire === true, use: r.use === true, reload: r.reload === true, jump: r.jump === true, buy: one(r.buy, SHELVES), ready: r.ready === true };
  },
  hold: (i) => ({ ...i, jump: false, buy: null }),
  glide: ['x', 'y', 'up', 'crash'],
  turn: ['aim'],
  leap: 90,
};
