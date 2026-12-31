// The same deal for everybody: whoever clears it first has won. No page in here.
import type { RaceGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { GAMES } from './games';
import type { Rules, State } from './kit';
import { POOL } from './pool';

export const count = (g: Rules, m: number) => POOL[g.id][m].length * 4;
export const good = (g: Rules, n: number, m: number) => n >= 1 && n <= count(g, m) && !!((parseInt(POOL[g.id][m][(n - 1) >> 2], 16) >> ((n - 1) & 3)) & 1);
/** This deal, or the next one that is known to have a way to win. */
export function sure(g: Rules, n: number, m: number): number { while (!good(g, n, m)) n = (n % count(g, m)) + 1; return n; }

/** `no` is the deal. */
export interface Opts { id: string; mode: number; no: number }
export const online: RaceGame<null, Opts> = {
  race: true,
  seats: [1, 8],
  pick: () => null,
  opts(raw) {
    const g = GAMES.find((x) => x.id === one(raw?.id, GAMES.map((y) => y.id))) ?? GAMES[0], mode = whole(raw?.mode, 0, g.modes - 1) ?? 0;
    return { id: g.id, mode, no: sure(g, whole(raw?.no, 1, count(g, mode)) ?? 1, mode) };
  },
};
/** How far one is with a deal, in percent, by what is left to do. */
export const far = (g: Rules, s: State, first: State, mode: number): number => (g.won(s) ? 100 : Math.max(0, Math.min(99, Math.round(100 * (1 - g.guess(s, mode) / Math.max(1, g.guess(first, mode)))))));
