// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
export const made = (s: State): number => s.own * 0.7;
export const prize = (s: State): number => (s.over === 'won' ? 200 : 0);
