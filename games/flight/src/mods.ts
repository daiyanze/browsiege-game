// What a mod may change on the board. No page in here: the tests look at mods with it too.
import { ModKind, group, num, type ModOf } from '../../../shared/engine/mods';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { HOME, tune, type Act, type Game } from './rules';

const side = num(1, 6, true);
export const KIND = new ModKind({
  call: 'Flight', api: 1,
  parts: {
    /** What is on the six sides of the die. */
    die: group({}, { a: side, b: side, c: side, d: side, e: side, f: side }),
    /** How many sixes in a row end the turn, and how many cells of one's own colour a jump goes on. */
    house: group({}, { sixes: num(1, 10, true), jump: num(0, 3, true) }),
    on: hooks('start', 'roll', 'move', 'hit', 'home', 'over'),
  },
  check: (m) => (m.die && ![m.die.a ?? 1, m.die.b ?? 2, m.die.c ?? 3, m.die.d ?? 4, m.die.e ?? 5, m.die.f ?? 6].includes(6) ? [{ at: 'die', text: 'needs a 6, or nobody can take off' }]
    : m.die && new Set([m.die.a ?? 1, m.die.b ?? 2, m.die.c ?? 3, m.die.d ?? 4, m.die.e ?? 5, m.die.f ?? 6]).size < 2 ? [{ at: 'die', text: 'needs at least two numbers' }] : []),
});
export function apply(m: ModOf<typeof KIND>): void {
  const d = m.die;
  tune({ ...(d ? { die: [d.a ?? 1, d.b ?? 2, d.c ?? 3, d.d ?? 4, d.e ?? 5, d.f ?? 6] } : {}), ...m.house });
}
/** Seat 0 is the player who sits below. */
export const RULES: Ruling<Game, never, object> = {
  hz: Infinity, step: 'act',
  after(g, _, done: boolean) {
    const h = g.heard, out: [string, ...unknown[]][] = [];
    if (!done || !h) return out;
    if (!h.legs) out.push(['roll', h.seat, h.die]);
    else {
      for (const l of h.legs) for (const [seat, i, from] of l.hits) out.push(['hit', h.seat, seat, i, from]);
      const to = g.s.at[h.seat][h.i!];
      out.push(['move', h.seat, h.i, h.from, to]);
      if (to === HOME) out.push(['home', h.seat, h.i]);
    }
    if (g.over) out.push(['over', g.s.done[0]]);
    return out;
  },
  game: (g) => ({
    get turn() { return g.s.turn; }, get die() { return g.s.die; }, get at() { return g.s.at.map((a) => [...a]); }, get seats() { return [...g.s.seats]; },
    /** Puts a plane somewhere: -1 is the hangar, 0 the pad, 1 to 50 the ring, up to 55 the last stretch. Nobody is hit by that, and none gets home. */
    put: (seat: number, i: number, to: number) => g.put(amount(seat, 0, 3) | 0, amount(i, 0, 3) | 0, amount(to, -1, HOME - 1)),
  }),
};
export type { Act };
