// What a game is worth in byte coins, at normal difficulty: see shared/content/pay.ts.
import type { State } from './sim';
/** For what was hit and for tasks, not for points: these are worth more and more. */
export const made = (s: State): number => Math.floor(s.hits * 0.3) + s.tasks * 50;
export const prize = (s: State): number => (s.clears ? 330 : 0);
