// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. The camp is the player's own work, so what it brings down counts too.
import type { Sim } from './sim';
/** A night counts only with a dinosaur brought down for it, or whoever just stands there would be paid. */
export const made = (s: Sim): number => s.kills * 8 + s.parts.filter((p) => p.at === 'mast').length * 60 + Math.min(s.day - 1, s.kills) * 60;
export const prize = (s: Sim): number => (s.phase === 'won' ? 500 : 0);
