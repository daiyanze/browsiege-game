// What a mod may change in this game. No page in here: the tests look at mods with it too.
import { ModKind, group, list, num, type ModOf } from '../../../shared/engine/mods';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { tune, type Game } from './rules';

export const KIND = new ModKind({
  call: 'Mahjong', api: 1,
  parts: {
    /** The three lengths of a game in hands. */
    lengths: list(num(1, 64, true), 3, 3),
    /** The official rules: points a hand needs, and what everybody pays on top of them. */
    gb: group({}, { least: num(1, 88, true), base: num(0, 100, true) }),
    /** Sichuan: the most a hand is worth, what a win with one's own tile adds, the pay for the three kinds of kong, and how many tiles change hands. */
    sc: group({}, { most: num(1, 1024, true), self: num(0, 100, true), kongs: list(num(0, 100, true), 3, 3), swap: num(1, 4, true) }),
    on: hooks('start', 'win', 'kong', 'hand', 'over'),
  },
});
export function apply(m: ModOf<typeof KIND>): void { tune(m); }

/** Seat 0 is the player. */
export const RULES: Ruling<Game, never, object> = {
  hz: Infinity, step: 'act',
  before: (g) => ({ wins: g.s.wins.length, told: g.s.told, phase: g.s.phase }),
  after: (g, was: { wins: number; told: number; phase: string }) => {
    const s = g.s, ended = s.phase !== was.phase && (s.phase === 'scored' || s.phase === 'over');
    return [
      ...s.wins.slice(was.wins).map((w): [string, ...unknown[]] => ['win', w.p, w.points, w.from]),
      ...(s.told > was.told ? s.news.slice(was.told - s.told) : []).flatMap((n): [string, ...unknown[]][] => (n.do === 'kong' ? [['kong', n.p]] : [])),
      ...(ended ? [['hand', [...s.now]] as [string, ...unknown[]]] : []),
      ...(ended && s.phase === 'over' ? [['over', g.winners()] as [string, ...unknown[]]] : []),
    ];
  },
  game: (g) => ({
    get rule() { return g.s.rule; }, get hand() { return g.s.hand + 1; }, get hands() { return g.s.length; }, get left() { return g.s.wall.length; }, get total() { return [...g.s.total]; },
    /** Points for a seat, or taken from it. */
    points(seat: number, n: number) { if ([0, 1, 2, 3].includes(seat)) g.s.total[seat] = Math.round(amount(g.s.total[seat] + amount(n, -1000, 1000), -99999, 99999)); },
  }),
};
