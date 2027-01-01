// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts.
import type { State } from './sim';
/** Foes drop coins now and then. The sum of what has dropped. */
export const made = (s: State): number => s.coins;
export const prize = (s: State): number => (s.phase === 'won' ? 170 : 0);
