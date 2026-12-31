// What a mod may change in hearts. No page in here: the tests look at mods with it too.
import { ModKind, flag, group, list, num, type ModOf } from '../../../shared/engine/mods';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { sum, tune, type Game } from './rules';

export const KIND = new ModKind({
  call: 'Hearts', api: 1,
  parts: {
    /** The two lengths of a game in likes, those of the queen, and how many cards are passed. Whether likes may fall in the first trick, and whether the queen opens the hearts too. */
    house: group({}, { limits: list(num(10, 1000, true), 2, 2), queen: num(1, 100, true), pass: num(1, 6, true), firstTrick: flag(), queenBreaks: flag() }),
    on: hooks('start', 'trick', 'round', 'viral', 'over'),
  },
});
export function apply(m: ModOf<typeof KIND>): void { tune(m.house); }

/** Seat 0 is the player. */
export const RULES: Ruling<Game, never, object> = {
  hz: Infinity, step: 'act',
  before: (g) => ({ tricks: g.s.tricks.length, rounds: g.s.rounds.length }),
  after: (g, was: { tricks: number; rounds: number }) => [
    ...g.s.tricks.slice(was.tricks).map((t): [string, ...unknown[]] => ['trick', t.winner, sum(t.plays.map((x) => x.card))]),
    ...g.s.rounds.slice(was.rounds).flatMap((r): [string, ...unknown[]][] => [...(r.viral >= 0 ? [['viral', r.viral] as [string, ...unknown[]]] : []), ['round', [...r.points]]]),
    ...(g.s.phase === 'over' ? [['over', g.winners()] as [string, ...unknown[]]] : []),
  ],
  game: (g) => ({
    get round() { return g.s.round + 1; }, get tricks() { return g.s.tricks.length; }, get total() { return [...g.s.total]; }, get limit() { return g.s.limit; },
    /** Likes that are written down for a seat, or taken off. */
    likes(seat: number, n: number) {
      const s = g.s;
      if (![0, 1, 2, 3].includes(seat)) return;
      s.total[seat] = Math.round(amount(s.total[seat] + amount(n, -1000, 1000), 0, 9999));
      if (s.phase === 'scored' || s.phase === 'over') s.phase = Math.max(...s.total) >= s.limit ? 'over' : 'scored';
    },
  }),
};
