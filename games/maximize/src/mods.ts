// What a mod may change here. No page in here: the tests look at mods with it too.
import { ModKind, group, num, type ModOf } from '../../../shared/engine/mods';
import { change } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { shed } from '../../../shared/mods/cards';
import { HOUSE, read, type Game } from './rules';

export const KIND = new ModKind({
  call: 'Maximize', api: 1,
  parts: {
    /** Where a match ends, and from how many cards on each costs double. */
    house: group({}, { goal: num(5, 300, true), double: num(2, 13, true) }),
    on: hooks('start', 'play', 'pass', 'lead', 'last', 'over'),
  },
});
export function apply(m: ModOf<typeof KIND>): void { change(HOUSE, m.house); }

/** Seat 0 is the player. */
export const RULES: Ruling<Game, never, object> = {
  hz: Infinity, step: 'act', real: (g) => !g.trial,
  before: (g) => ({ n: g.s.log.length, one: g.s.hands.map((h) => h.length === 1), end: g.s.end }),
  after: (g, was: { n: number; one: boolean[]; end: unknown }) => [
    ...g.s.log.slice(was.n).map((e): [string, ...unknown[]] => (e.act === 'play' ? ['play', e.seat, read(e.cards!)?.kind, e.cards!.length] : [e.act === 'no' ? 'pass' : 'lead', e.seat])),
    ...g.s.hands.flatMap((h, p): [string, ...unknown[]][] => (h.length === 1 && !was.one[p] ? [['last', p]] : [])),
    ...(g.s.end && !was.end ? [['over', g.s.end.winner, g.s.end.points[0]] as [string, ...unknown[]]] : []),
  ],
  game: (g) => ({
    get cards() { return g.s.hands.map((h) => h.length); }, get turn() { return g.s.ask; },
    // Not before the lowest card is out: the first play has to have it.
    ...shed(() => g.s, () => !g.s.end && !g.s.opens, true),
  }),
};
