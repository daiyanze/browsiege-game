// What a mod may change at the admin's table. No page in here: the tests look at mods with it too.
import { ModKind, group, num, type ModOf } from '../../../shared/engine/mods';
import { change } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { shed } from '../../../shared/mods/cards';
import { HOUSE, SEATS, type Game } from './rules';

export const KIND = new ModKind({
  call: 'Admin', api: 1,
  parts: {
    /** Fewest cards in a run, pairs in a double run and threes in a plane, and the highest bid. */
    house: group({}, { run: num(3, 8, true), runs: num(2, 6, true), plane: num(2, 4, true), most: num(1, 3, true) }),
    on: hooks('start', 'bid', 'admin', 'play', 'pass', 'lead', 'over'),
  },
});
export function apply(m: ModOf<typeof KIND>): void { change(HOUSE, m.house); }

/** Seat 0 is the player. */
export const RULES: Ruling<Game, never, object> = {
  hz: Infinity, step: 'act', real: (g) => !g.trial,
  before: (g) => ({ n: g.s.log.length, end: g.s.end }),
  after: (g, was: { n: number; end: unknown }) => [
    ...g.s.log.slice(was.n).flatMap((e): [string, ...unknown[]][] => (e.act === 'bid' ? [['bid', e.seat, e.n]] : e.act === 'admin' || e.act === 'lead' ? [[e.act, e.seat]] : e.act === 'play' ? [['play', e.seat, g.s.top?.as.kind, e.cards!.length]] : e.act === 'no' && e.phase === 'play' ? [['pass', e.seat]] : [])),
    ...(g.s.end && !was.end ? [['over', g.s.end.winner, g.s.end.points[0]] as [string, ...unknown[]]] : []),
  ],
  game: (g) => ({
    get cards() { return g.s.hands.map((h) => h.length); }, get admin() { return g.s.phase === 'bid' ? -1 : g.s.admin; }, get bid() { return g.s.bid; }, get times() { return g.s.times; }, get turn() { return g.s.ask; },
    friends: (a: number, b: number) => SEATS.includes(a) && SEATS.includes(b) && g.friends(a, b),
    ...shed(() => g.s, () => g.s.phase === 'play'),
    /** What the hand is worth is multiplied. */
    double(n = 2) { if (g.s.phase === 'play') g.s.times = Math.min(1024, g.s.times * Math.round(amount(n, 1, 4))); },
  }),
};
