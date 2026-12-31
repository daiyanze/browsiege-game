// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
/** Opponents that are out. The last one does not move on, it ends the bout. */
const downed = (s: State, side: number): number => s.teams[1 - side].at + (s.won === side ? 1 : 0);
export const made = (s: State, side = 0): number => downed(s, side) * 70 + s.teams[side].dealt * 0.03;
export const prize = (s: State, side = 0): number => (s.won === side ? 200 : 0);
