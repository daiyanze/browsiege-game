// Exit 404 with friends: up to eight of the twelve who want out are people. Everybody spends their own bytes.
import type { LiveGame } from '../../../shared/online';
import { num, one, whole } from '../../../shared/online/check';
import { packed } from '../../../shared/content/kit';
import { boosts } from './boosts';
import { CAST, type HeroId } from './heroes';
import { MAP_IDS, type MapId } from './map';
import { SHELVES } from './shop';
import { Sim, type Input, type Level } from './sim';

/** `purse` is what somebody has saved up. It only ever buys things for themselves. */
/** `kit` is what somebody has brought along from the lobby. */
export interface Pick { hero: HeroId; purse: number; kit?: string[] }

/** `kit`: whether what people bring along counts. Whoever leads says so. */
export interface Opts { map: MapId; level: Level; kit?: boolean }

export const online: LiveGame<Sim, Input, Pick, Opts> = {
  seats: [1, 8],
  pick: (raw) => ({ hero: one(raw?.hero, CAST) ?? 'badger', purse: whole(raw?.purse, 0, 1e7) ?? 0, kit: packed(raw?.kit).map((g) => g.id) }),
  opts: (raw) => ({ map: one(raw?.map, MAP_IDS) ?? 'page', level: (whole(raw?.level, 0, 2) ?? 1) as Level, kit: raw?.kit === true }),
  start: (seed, picks, { map, level, kit }) => ({ sim: new Sim(seed, picks.map((_, i) => i), Object.fromEntries(picks.map((p, i) => [i, p.hero])), undefined, Object.fromEntries(picks.map((p, i) => [i, p.purse])), undefined, map, undefined, level, kit ? Object.fromEntries(picks.map((p, i) => [i, boosts.sum(packed(p.kit))])) : {}), seats: picks.map((_, i) => i) }),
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
