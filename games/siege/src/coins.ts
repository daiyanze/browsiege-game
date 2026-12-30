// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './sim';
/** Every wave that is over, and what lives are left. */
export const made = (s: State): number => (s.wave - s.owed.length) * 60;
export const prize = (s: State): number => (s.phase === 'won' ? 200 + s.lives * 10 : 0);
