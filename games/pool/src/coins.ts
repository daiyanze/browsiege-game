// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import type { State } from './rules';
/** A frame of snooker takes three times as long, with all the red ones even longer. */
const frame = (s: State): number => (s.kind === 'snooker' ? 250 + s.reds * 75 : 250);
export const made = (s: State, me = 0): number => s.potted[me] * 45 + s.frames[me] * frame(s);
export const prize = (s: State, me = 0): number => (s.phase === 'match' && s.winner === me ? frame(s) * 0.7 : 0);
