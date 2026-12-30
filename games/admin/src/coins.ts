// What a hand is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { Game } from './rules';
/** By the cards the player has laid. The admin began with three more. */
export const made = (g: Game, me = 0): number => (g.s.phase === 'bid' ? 0 : 5 * ((g.s.admin === me ? 20 : 17) - g.s.hands[me].length));
/** For being on the side that is first without cards. */
export const prize = (g: Game, me = 0): number => ((g.s.end?.points[me] ?? 0) > 0 ? 110 : 0);
