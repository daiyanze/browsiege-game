// What a round is worth in byte coins, at normal difficulty: see shared/content/pay.ts. Only the player's own deeds count.
import { HZ } from './data';
import type { State } from './sim';
export const made = (s: State, me = 0): number => { const p = s.people[me]; return p.kills * 40 + p.taken * 100; };
/** By how long it took, up to twenty minutes. */
export const prize = (s: State, me = 0): number => (s.over === s.people[me].team ? Math.min(20, s.tick / HZ / 60) * 110 : 0);
