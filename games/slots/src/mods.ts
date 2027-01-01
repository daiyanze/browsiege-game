// What a mod may change on the machines. No page in here: the tests look at mods with it too.
import { ModKind, group, num, type ModOf } from '../../../shared/engine/mods';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { HOUSE, tune, type Game, type Result } from './rules';

const share = num(0, 1000, true);
export const KIND = new ModKind({
  call: 'Slots', api: 1,
  parts: {
    /** Pulls of a match, the bet, a forced one in times of it and how many there are, what everybody begins with, and pulls for nothing and what they multiply. */
    house: group({}, { pulls: num(5, 200, true), bet: num(1, 1000, true), force: num(1, 50, true), forces: num(0, 100, true), stack: num(100, 1000000, true), free: num(1, 20, true), times: num(1, 20, true) }),
    /** What three alike give, in times of the bet. */
    pay: group({}, { W: share, L: share, F: share, G: share, C: share, P: share, D: share }),
    on: hooks('start', 'pull', 'miss', 'win', 'free', 'over'),
  },
  check(m) {
    const h = { ...HOUSE, ...m.house }, most = h.bet * (h.pulls - h.forces + h.forces * h.force);
    return h.forces > h.pulls ? [{ at: 'house.forces', text: 'cannot be more than pulls' }] : h.stack < most ? [{ at: 'house.stack', text: `has to be at least ${most}, or somebody could not play to the end` }] : [];
  },
});
export function apply(m: ModOf<typeof KIND>): void { tune(m.house, m.pay); }

/** Seat 0 is the player. */
export const RULES: Ruling<Game, never, object> = {
  hz: Infinity, step: 'pull',
  after: (g, _, all: Result[]) => [
    ...all.flatMap((r, p): [string, ...unknown[]][] => [['pull', p, r.all, r.bet, r.force], ...(r.free.length ? [['free', p] as [string, ...unknown[]]] : []), r.all ? ['win', p, r.all] : ['miss', p]]),
    ...(g.over ? [['over', g.place(0)] as [string, ...unknown[]]] : []),
  ],
  game: (g) => ({
    get pull() { return g.s.pull; }, get cash() { return g.s.seats.map((s) => s.cash); }, get forces() { return g.s.seats.map((s) => s.forces); }, place: (p: number) => (g.s.seats[p] ? g.place(p) : 0),
    /** Nothing is taken away: everybody has to be able to play to the end. */
    pay(p: number, n: number) { const s = g.s.seats[p]; if (s) s.cash += Math.round(amount(n, 0, 1e6)); },
    /** The reels may be held for the next pull. */
    hold(p: number) { const s = g.s.seats[p]; if (s && !g.over) s.can = true; },
  }),
};
