// What a game is worth in byte coins, at normal difficulty: see shared/content/pay.ts. A round takes about two minutes, a game about five rounds.
import type { Game } from './rules';
/** Every round played to its end, and more for every like that was left to others. */
export const made = (g: Game, me = 0): number => g.s.rounds.reduce((n, r) => n + 40 + 10 * Math.max(0, 13 - r.points[me]), 0);
/** The fewest likes in the end, by how many rounds it took. */
export const prize = (g: Game, me = 0): number => (g.s.phase === 'over' && g.winners().includes(me) ? 200 * g.s.rounds.length : 0);
