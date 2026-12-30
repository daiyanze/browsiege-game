// What a hand is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { Game } from './rules';
/** By the cards the player has laid. */
export const made = (g: Game, me = 0): number => 6 * (13 - g.s.hands[me].length);
/** For being the first without cards. */
export const prize = (g: Game, me = 0): number => (g.s.end?.winner === me ? 130 : 0);
