// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts.
import type { State } from './sim';
/** For every stone that is gone, wherever it was. */
export const made = (s: State, me = 0): number => Math.floor((s.people[me]?.cleared ?? 0) * (s.mode === 'duel' ? 0.55 : 0.6));
export const prize = (s: State, me = 0): number => (s.phase !== 'over' || s.won !== me ? 0 : s.mode === 'level' ? 200 : s.mode === 'duel' ? 230 : 0);
