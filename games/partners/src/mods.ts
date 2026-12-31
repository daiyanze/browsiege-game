// What a mod may change among partners. No page in here: the tests look at mods with it too.
import { ModKind, group, num, type ModOf } from '../../../shared/engine/mods';
import { change } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { shed } from '../../../shared/mods/cards';
import { HOUSE, isRed10, read, type Game } from './rules';

export const KIND = new ModKind({
  call: 'Partners', api: 1,
  parts: {
    /** Fewest cards in a run and pairs in a double run, how many shuffles the plainest is taken of, and what everybody who is caught with cards is worth. And how many times that when one alone is out first. */
    house: group({}, { run: num(3, 8, true), runs: num(2, 6, true), shuffles: num(1, 20, true), each: num(1, 20, true), spring: num(1, 8, true) }),
    on: hooks('start', 'shown', 'raised', 'play', 'fork', 'hook', 'pass', 'lead', 'out', 'over'),
  },
});
export function apply(m: ModOf<typeof KIND>): void { change(HOUSE, m.house); }

/** Seat 0 is the player. Who belongs together is told by nobody. */
export const ON: Ruling<Game, never, object> = {
  hz: Infinity, step: 'act', real: (g) => !g.trial,
  before: (g) => ({ n: g.s.log.length, out: g.s.out.length, end: g.s.end }),
  after: (g, was: { n: number; out: number; end: unknown }) => [
    ...g.s.log.slice(was.n).flatMap((e): [string, ...unknown[]][] => (e.act === 'show' || e.act === 'call' ? [['shown', e.seat]] : e.act === 'raise' ? [['raised', e.seat]] : e.act === 'play' ? [['play', e.seat, read(e.cards!)?.kind, e.cards!.length]] : e.act === 'fork' || e.act === 'hook' || e.act === 'lead' ? [[e.act, e.seat]] : e.act === 'no' && e.phase === 'play' ? [['pass', e.seat]] : [])),
    ...g.s.out.slice(was.out).map((p): [string, ...unknown[]] => ['out', p]),
    ...(g.s.end && !was.end ? [['over', g.s.end.points[0]] as [string, ...unknown[]]] : []),
  ],
  game: (g) => ({
    get cards() { return g.s.hands.map((h) => h.length); }, get out() { return [...g.s.out]; }, get times() { return g.s.times; }, get open() { return g.s.open; }, get turn() { return g.s.ask; }, get rule() { return g.s.rule; },
    // The red tens say who belongs together, so they stay with whom they are.
    ...shed(() => g.s, () => g.s.phase === 'play', false, isRed10),
    double(n = 2) { if (g.s.phase === 'play') g.s.times = Math.min(1024, g.s.times * Math.round(amount(n, 1, 4))); },
  }),
};
