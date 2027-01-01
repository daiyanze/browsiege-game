// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { GameState } from './rules';
/** What the player has beaten in fights, by the worth of the troops. */
export const made = (g: GameState, me = g.human): number => (g.players[me].beat ?? 0) * 0.2;
export const prize = (g: GameState, me = g.human): number => (g.over === me ? 4200 : 0);
