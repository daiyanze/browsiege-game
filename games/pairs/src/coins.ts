// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts.
import type { State } from './sim';
/** For each pair that is gone. */
export const made = (s: State): number => ((s.all - s.left) / 2) * 4.5;
export const prize = (s: State): number => (s.phase === 'won' ? Math.round((s.all / 2) * 4) : 0);
