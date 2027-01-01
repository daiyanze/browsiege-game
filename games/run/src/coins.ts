// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts.
import type { State } from './sim';
/** By what the foes are worth in points: 100 points are 4 coins. */
export const made = (s: State, p = s.p): number => p.own * 0.04;
export const prize = (s: State): number => (s.phase === 'won' ? 100 + s.saved.length * 25 : 0);
