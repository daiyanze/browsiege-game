// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { Game } from './rules';
/** Being there to the end. */
export const made = 60;
/** What a point is worth. Points lost cost nothing: coins are never at stake here. */
export const POINT = 80;
export const prize = (g: Game, me = 0): number => POINT * Math.max(0, g.s.end?.points[me] ?? 0);
