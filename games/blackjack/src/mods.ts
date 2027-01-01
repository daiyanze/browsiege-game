// What a mod may change at the table. No page in here: the tests look at mods with it too.
import { ModKind, group, list, num, type ModOf } from '../../../shared/engine/mods';
import { change } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { HOUSE, count, type Game } from './rules';

export const KIND = new ModKind({
  call: 'Blackjack', api: 1,
  parts: {
    /** What everybody begins with, how often somebody leaves, the least bets one after the other, the decks in the shoe, up to where the bank takes cards, and what a natural pays. */
    house: group({}, { stack: num(200, 100000, true), every: num(1, 30, true), least: list(num(20, 10000, true), 1, 12), decks: num(2, 8, true), stands: num(12, 21, true), natural: num(0, 10) }),
    on: hooks('start', 'bet', 'natural', 'hit', 'stand', 'double', 'split', 'bust', 'bank', 'end', 'left'),
  },
  check(m) {
    const out: { at: string; text: string }[] = [], { least = HOUSE.least, stack = HOUSE.stack } = m.house ?? {};
    if (least.some((n) => n % HOUSE.step)) out.push({ at: 'house.least', text: `has to be made of ${HOUSE.step}s` });
    if (least.some((n, i) => i && n < least[i - 1])) out.push({ at: 'house.least', text: 'must not go down' });
    if (stack % HOUSE.step) out.push({ at: 'house.stack', text: `has to be made of ${HOUSE.step}s` });
    return out;
  },
});
export function apply(m: ModOf<typeof KIND>): void { change(HOUSE, m.house); }

/** Seat 0 is the player. */
export const RULES: Ruling<Game, never, object> = {
  hz: Infinity, step: ['act', 'next'], real: (g) => !g.trial,
  before: (g) => ({ n: g.s.log.length, end: g.s.end, bust: busts(g) }),
  after: (g, was: { n: number; end: unknown; bust: number[] }) => [
    ...g.s.log.slice(was.n).flatMap((e): [string, ...unknown[]][] => (e.act === 'deal' ? g.left.filter((p) => g.s.hands[p][0]?.how === 'natural').map((p) => ['natural', p]) : e.act === 'open' || e.act === 'draw' ? [['bank', e.n]] : [[e.act, e.seat, e.n]])),
    ...busts(g).flatMap((n, p): [string, ...unknown[]][] => (n > was.bust[p] ? [['bust', p]] : [])),
    ...(g.s.end && !was.end ? [['end', g.s.stacks.map((n, p) => n - g.s.before[p])], ...g.s.end.out.map((p) => ['left', p])] as [string, ...unknown[]][] : []),
  ],
  game: (g) => {
    return {
      get hand() { return g.s.hand; }, get until() { return g.until; }, get least() { return g.least; }, get stacks() { return [...g.s.stacks]; }, get left() { return g.left; }, get bank() { return g.s.open ? count(g.s.bank).n : 0; }, get counts() { return g.s.hands.map((all) => all.map((h) => count(h.cards).n)); },
      /** Cookies for a seat, or away from it, once the hand is over. Nobody loses the last of them that way. */
      pay(p: number, n: number) { const s = g.s; if (s.end && !g.over && g.left.includes(p)) s.stacks[p] = Math.round(amount(s.stacks[p] + amount(n, -1e6, 1e6), 1, 1e7)); },
    };
  },
};
/** How many hands of each have more than twenty-one. */
const busts = (g: Game): number[] => g.s.hands.map((all) => all.filter((h) => h.how === 'bust').length);
