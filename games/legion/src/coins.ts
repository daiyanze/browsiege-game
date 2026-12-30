// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
export const made = (s: State, me = 0): number => s.players[me].kills * 10;
export const prize = (s: State, won: boolean): number => (won ? 2900 : 0);
