// What a game is worth in byte coins, at normal difficulty: see shared/content/pay.ts. A hand takes about two minutes and a half.
import type { Game } from './rules';
/** Every hand played to its end, and more for those that were won. */
export const made = (g: Game, me = 0): number => 160 * (g.s.hand + (g.s.phase === 'scored' || g.s.phase === 'over' ? 1 : 0)) + 200 * g.s.won[me];
/** The most points in the end, by how many hands it took. */
export const prize = (g: Game, me = 0): number => (g.s.phase === 'over' && g.winners().includes(me) ? 200 * g.s.length : 0);
