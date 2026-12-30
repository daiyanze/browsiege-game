// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { Game } from './rules';
/** Being there to the end. */
export const made = 60;
/** By how high the hand was doubled, up to four times. */
export const prize = (g: Game, me = 0): number => (g.s.end?.won.includes(me) ? 160 * Math.min(4, g.s.times) : 0);
