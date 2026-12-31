// What a mod may change at the table. No page in here: the tests look at mods with it too.
import { ModKind, group, list, num, type ModOf } from '../../../shared/engine/mods';
import { change } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { HOUSE, type Game } from './rules';

export const KIND = new ModKind({
  call: 'Poker', api: 1,
  parts: {
    /** What everybody begins with, after how many hands the blinds go up, and the big blind of each level. The small one is half of it. */
    house: group({}, { stack: num(100, 100000, true), every: num(1, 100, true), blinds: list(num(2, 50000, true), 1, 30) }),
    on: hooks('start', 'fold', 'check', 'call', 'bet', 'raise', 'allin', 'street', 'end', 'left'),
  },
  check(m) {
    const b = m.house?.blinds ?? HOUSE.blinds;
    return [...(b.some((n) => n % 2) ? [{ at: 'house.blinds', text: 'has to be even, as the small one is half of it' }] : []), ...(b.some((n, i) => i && n < b[i - 1]) ? [{ at: 'house.blinds', text: 'must not go down' }] : [])];
  },
});
export function apply(m: ModOf<typeof KIND>): void { change(HOUSE, m.house); }

/** Seat 0 is the player. */
export const RULES: Ruling<Game, never, object> = {
  hz: Infinity, step: ['act', 'next'],
  before: (g) => ({ n: g.s.log.length, street: g.s.street, end: g.s.end }),
  after: (g, was: { n: number; street: number; end: unknown }) => [
    ...g.s.log.slice(was.n).flatMap((e): [string, ...unknown[]][] => [[e.act, e.seat, e.paid], ...(e.all ? [['allin', e.seat] as [string, ...unknown[]]] : [])]),
    ...(g.s.street > was.street ? [['street', g.s.street] as [string, ...unknown[]]] : []),
    ...(g.s.end && !was.end ? [['end', g.s.stacks.map((n, p) => n - g.s.before[p]), g.s.end.shown], ...g.s.end.out.map((p) => ['left', p])] as [string, ...unknown[]][] : []),
  ],
  game: (g) => {
    return {
      get hand() { return g.s.hand; }, get big() { return g.s.big; }, get stacks() { return [...g.s.stacks]; }, get left() { return g.left; }, get live() { return g.live; }, get pot() { return g.s.put.reduce((a, b) => a + b, 0); }, get board() { return [...g.s.board]; }, get hole() { return [...(g.s.hole[0] ?? [])]; },
      /** Cookies for a seat, or away from it, once the hand is over. Nobody loses the last of them that way. */
      pay(p: number, n: number) { const s = g.s; if (s.end && !g.over && g.left.includes(p)) s.stacks[p] = Math.round(amount(s.stacks[p] + amount(n, -1e6, 1e6), 1, 1e7)); },
    };
  },
};
