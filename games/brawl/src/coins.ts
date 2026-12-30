// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
export const made = (s: State, me = 0): number => s.fighters[me].kos * 40 + s.fighters[me].dealt * 0.25;
export const prize = (s: State, me = 0): number => (s.winner === s.fighters[me].team ? 310 : 0);
