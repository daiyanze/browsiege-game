// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts.
import type { State } from './sim';
/** Every cut. A letter pays nothing, or standing still would. */
export const made = (s: State): number => s.cuts * 2;
export const prize = (s: State): number => (s.phase === 'won' ? 170 : 0);
